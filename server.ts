import { createServer } from "http";
import next from "next";
import { Server as IOServer } from "socket.io";
import { registerSocketHandlers } from "./src/server/socketHandler";

const dev = process.argv.includes("--dev");
const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    handle(req, res);
  });

  const io = new IOServer(httpServer, {
    path: "/socket.io",
    maxHttpBufferSize: 15 * 1024 * 1024, // Support 4 high-res frames cleanly
    pingInterval: 10000,
    pingTimeout: 20000,
  });

  registerSocketHandlers(io);

  httpServer.listen(port, hostname, () => {
    console.log(`> Together Booth ready on http://localhost:${port}`);
  });
});
