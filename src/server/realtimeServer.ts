import { createServer, type IncomingMessage, type ServerResponse } from "http";
import { Server as IOServer } from "socket.io";
import { getRoomStore } from "./roomStore";
import { registerSocketHandlers } from "./socketHandler";

const port = parseInt(process.env.PORT || "3001", 10);
const hostname = process.env.HOSTNAME || "0.0.0.0";

function getAllowedOrigins(): string[] | "*" {
  const raw = process.env.ALLOWED_ORIGINS?.trim();
  if (!raw) return "*";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function applyCors(req: IncomingMessage, res: ServerResponse) {
  const allowed = getAllowedOrigins();
  const origin = req.headers.origin;
  if (allowed === "*") {
    res.setHeader("Access-Control-Allow-Origin", origin || "*");
  } else if (origin && allowed.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  res.setHeader("Access-Control-Allow-Credentials", "true");
}

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(data));
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 1024 * 64) {
        reject(new Error("Request body too large."));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });
    req.on("error", reject);
  });
}

const httpServer = createServer(async (req, res) => {
  applyCors(req, res);

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.pathname === "/health") {
    sendJson(res, 200, { ok: true, service: "together-booth-realtime" });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/rooms") {
    try {
      const body = await readJsonBody(req);
      const store = getRoomStore();
      const { room, inviteToken } = store.createRoom({
        surpriseMode: Boolean(body.surpriseMode),
        teaserNote: typeof body.teaserNote === "string" ? body.teaserNote : undefined,
        passcode: typeof body.passcode === "string" ? body.passcode : undefined,
        ttlHours: typeof body.ttlHours === "number" ? body.ttlHours : undefined,
      });

      const appOrigin =
        (typeof body.appOrigin === "string" && body.appOrigin) ||
        req.headers.origin ||
        process.env.NEXT_PUBLIC_APP_URL ||
        "http://localhost:3000";

      const boothPath = `/booth/${room.roomId}?invite=${encodeURIComponent(inviteToken)}`;
      const surprisePath = `/invite/${room.roomId}?invite=${encodeURIComponent(
        inviteToken
      )}`;
      const boothUrl = `${appOrigin}${boothPath}`;
      const surpriseUrl = `${appOrigin}${surprisePath}`;

      sendJson(res, 201, {
        roomId: room.roomId,
        inviteToken,
        surpriseMode: room.surpriseMode,
        expiresAt: room.expiresAt,
        boothPath,
        surprisePath,
        shareUrl: room.surpriseMode ? surpriseUrl : boothUrl,
        boothUrl,
        surpriseUrl,
      });
    } catch (err) {
      sendJson(res, 400, {
        error: err instanceof Error ? err.message : "Failed to create room.",
      });
    }
    return;
  }

  const roomMatch = /^\/api\/rooms\/([^/]+)$/.exec(url.pathname);
  if (req.method === "GET" && roomMatch) {
    const roomId = decodeURIComponent(roomMatch[1]);
    const invite = url.searchParams.get("invite");
    const store = getRoomStore();
    const result = store.getPublicSummary(roomId, invite);
    if (!result.ok) {
      sendJson(res, result.code, { error: result.error });
      return;
    }
    sendJson(res, 200, { room: result.summary });
    return;
  }

  const validateMatch = /^\/api\/rooms\/([^/]+)\/validate$/.exec(url.pathname);
  if (req.method === "POST" && validateMatch) {
    try {
      const roomId = decodeURIComponent(validateMatch[1]);
      const body = await readJsonBody(req);
      const invite = typeof body.inviteToken === "string" ? body.inviteToken : null;
      const store = getRoomStore();
      const check = store.validateInvite(roomId, invite);
      if (!check.ok) {
        sendJson(res, check.code, { error: check.error });
        return;
      }
      sendJson(res, 200, { ok: true });
    } catch {
      sendJson(res, 400, { error: "Invalid request." });
    }
    return;
  }

  sendJson(res, 404, { error: "Not found" });
});

const allowed = getAllowedOrigins();
const io = new IOServer(httpServer, {
  path: "/socket.io",
  maxHttpBufferSize: 15 * 1024 * 1024,
  pingInterval: 10000,
  pingTimeout: 20000,
  cors: {
    origin: allowed === "*" ? true : allowed,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

registerSocketHandlers(io);

httpServer.listen(port, hostname, () => {
  console.log(`> Together Booth Realtime Server listening on http://${hostname}:${port}`);
});
