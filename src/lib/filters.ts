import { FILTER_MAP } from "./constants";
import type { FilterId } from "./types";

function drawCoverCrop(
  ctx: CanvasRenderingContext2D,
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  srcW: number,
  srcH: number,
  destW: number,
  destH: number,
  mirrored: boolean
) {
  const srcRatio = srcW / srcH;
  const destRatio = destW / destH;
  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcRatio > destRatio) {
    sw = srcH * destRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / destRatio;
    sy = (srcH - sh) / 2;
  }

  ctx.save();
  if (mirrored) {
    ctx.translate(destW, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, destW, destH);
  ctx.restore();
}

function applyFilmGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  strength: number
) {
  if (strength <= 0.01) return;
  // Render grain at 1/2 resolution then composite for authentic film clump texture and speed
  const gw = Math.max(64, Math.floor(width / 2));
  const gh = Math.max(64, Math.floor(height / 2));
  const grainCanvas = document.createElement("canvas");
  grainCanvas.width = gw;
  grainCanvas.height = gh;
  const gctx = grainCanvas.getContext("2d");
  if (!gctx) return;

  const img = gctx.createImageData(gw, gh);
  const data = img.data;
  const alpha = Math.min(90, Math.round(strength * 155));

  for (let i = 0; i < data.length; i += 4) {
    const n = (Math.random() - 0.5) * 255;
    const v = Math.max(0, Math.min(255, 128 + n));
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = alpha;
  }
  gctx.putImageData(img, 0, 0);

  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.drawImage(grainCanvas, 0, 0, width, height);
  ctx.restore();
}

function applyVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opacity: number
) {
  if (opacity <= 0) return;
  const cx = width / 2;
  const cy = height / 2;
  const inner = Math.min(width, height) * 0.34;
  const outer = Math.hypot(cx, cy);
  const grad = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
  grad.addColorStop(0, "rgba(24, 18, 17, 0)");
  grad.addColorStop(1, `rgba(24, 18, 17, ${opacity.toFixed(2)})`);
  ctx.save();
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export function applyFilterPostEffects(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  filterId: FilterId
) {
  const def = FILTER_MAP[filterId] ?? FILTER_MAP.original;

  if (def.tintOverlay) {
    ctx.save();
    ctx.globalCompositeOperation = def.tintBlend ?? "soft-light";
    ctx.fillStyle = def.tintOverlay;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  if (filterId === "dreamy-blur") {
    // Subtle halation bloom copy
    const bloom = document.createElement("canvas");
    bloom.width = Math.floor(width / 4);
    bloom.height = Math.floor(height / 4);
    const bctx = bloom.getContext("2d");
    if (bctx) {
      bctx.filter = "blur(6px) brightness(1.15)";
      bctx.drawImage(ctx.canvas, 0, 0, bloom.width, bloom.height);
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.globalCompositeOperation = "screen";
      ctx.drawImage(bloom, 0, 0, width, height);
      ctx.restore();
    }
  }

  if (filterId === "disposable") {
    // Warm flash center falloff + slight edge light leak
    const leak = ctx.createLinearGradient(0, 0, width * 0.25, height * 0.35);
    leak.addColorStop(0, "rgba(242, 134, 72, 0.22)");
    leak.addColorStop(1, "rgba(242, 134, 72, 0)");
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = leak;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  applyVignette(ctx, width, height, def.vignetteOpacity);
  applyFilmGrain(ctx, width, height, def.grainStrength);

  if (def.dateStamp) {
    const now = new Date();
    const stamp = `'${String(now.getFullYear()).slice(-2)} ${String(
      now.getMonth() + 1
    ).padStart(2, "0")} ${String(now.getDate()).padStart(2, "0")}`;
    ctx.save();
    ctx.font = `600 ${Math.round(width * 0.036)}px "IBM Plex Mono", monospace`;
    ctx.fillStyle = "rgba(255, 138, 61, 0.92)";
    ctx.shadowColor = "rgba(255, 90, 20, 0.65)";
    ctx.shadowBlur = 6;
    ctx.textAlign = "right";
    ctx.fillText(stamp, width - Math.round(width * 0.05), height - Math.round(height * 0.05));
    ctx.restore();
  }
}

export function captureFilteredVideoFrame(
  video: HTMLVideoElement,
  filterId: FilterId,
  options: {
    width?: number;
    height?: number;
    mirrored?: boolean;
  } = {}
): string | null {
  if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const targetW = options.width ?? 720;
  const targetH = options.height ?? 900;
  const mirrored = options.mirrored ?? true;
  const def = FILTER_MAP[filterId] ?? FILTER_MAP.original;

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.save();
  ctx.filter = def.cssFilter;
  drawCoverCrop(
    ctx,
    video,
    video.videoWidth,
    video.videoHeight,
    targetW,
    targetH,
    mirrored
  );
  ctx.restore();

  applyFilterPostEffects(ctx, targetW, targetH, filterId);
  return canvas.toDataURL("image/jpeg", 0.92);
}

export function createPlaceholderCapture(
  name: string,
  filterId: FilterId,
  width = 720,
  height = 900
): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "#3E1F2A");
  grad.addColorStop(1, "#282322");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(232, 191, 197, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  ctx.fillStyle = "#F7F1E8";
  ctx.font = `italic 500 ${Math.round(width * 0.07)}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillText(name || "Camera Off", width / 2, height / 2 - 10);

  ctx.fillStyle = "#E8BFC5";
  ctx.font = `400 ${Math.round(width * 0.032)}px monospace`;
  ctx.fillText("WITH YOU IN SPIRIT", width / 2, height / 2 + 34);

  applyFilterPostEffects(ctx, width, height, filterId);
  return canvas.toDataURL("image/jpeg", 0.9);
}
