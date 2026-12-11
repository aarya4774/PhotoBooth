import { STRIP_TEMPLATES } from "./constants";
import type {
  CapturedShotPair,
  StickerId,
  StripCustomization,
  StripTemplateId,
} from "./types";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function getLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return 0.9;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawEmptyHalf(
  ctx: CanvasRenderingContext2D,
  name: string,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();
  ctx.fillStyle = "#2E2625";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "rgba(247, 241, 232, 0.75)";
  ctx.font = `italic 500 ${Math.round(w * 0.09)}px "Cormorant Garamond", Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillText(name || "In Frame", x + w / 2, y + h / 2);
  ctx.restore();
}

export async function renderCompositeShotFrame(
  shot: CapturedShotPair,
  width = 1000,
  height = 680
): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#282322";
  ctx.fillRect(0, 0, width, height);

  const halfW = width / 2;
  if (shot.hostFrameDataUrl) {
    try {
      const hostImg = await loadImage(shot.hostFrameDataUrl);
      drawCoverImage(ctx, hostImg, 0, 0, halfW, height);
    } catch {
      drawEmptyHalf(ctx, shot.hostName, 0, 0, halfW, height);
    }
  } else {
    drawEmptyHalf(ctx, shot.hostName, 0, 0, halfW, height);
  }

  if (shot.guestFrameDataUrl) {
    try {
      const guestImg = await loadImage(shot.guestFrameDataUrl);
      drawCoverImage(ctx, guestImg, halfW, 0, halfW, height);
    } catch {
      drawEmptyHalf(ctx, shot.guestName, halfW, 0, halfW, height);
    }
  } else {
    drawEmptyHalf(ctx, shot.guestName, halfW, 0, halfW, height);
  }

  // Subtle center seam line so the two cities sit in one unified frame
  ctx.fillStyle = "rgba(247, 241, 232, 0.42)";
  ctx.fillRect(halfW - 1, 0, 2, height);

  return canvas.toDataURL("image/png");
}

function drawStickerOnCanvas(
  ctx: CanvasRenderingContext2D,
  sticker: StickerId,
  x: number,
  y: number,
  size: number,
  accentColor: string,
  inkColor: string
) {
  ctx.save();
  ctx.translate(x, y);

  switch (sticker) {
    case "heart-seal": {
      ctx.fillStyle = "#542D3A";
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(247, 241, 232, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.37, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#F7F1E8";
      ctx.font = `${Math.round(size * 0.44)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("❦", 0, 1);
      break;
    }
    case "starburst": {
      ctx.fillStyle = accentColor;
      ctx.font = `${Math.round(size * 0.72)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦", 0, 0);
      break;
    }
    case "crescent": {
      ctx.fillStyle = inkColor;
      ctx.font = `${Math.round(size * 0.68)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("☾", 0, 0);
      break;
    }
    case "film-reel": {
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(-size * 0.42, -size * 0.3, size * 0.84, size * 0.6);
      ctx.fillStyle = accentColor;
      ctx.fillRect(-size * 0.28, -size * 0.16, size * 0.22, size * 0.32);
      ctx.fillRect(size * 0.06, -size * 0.16, size * 0.22, size * 0.32);
      break;
    }
    case "postage": {
      ctx.rotate(-0.08);
      ctx.strokeStyle = "#8A7167";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(-size * 0.52, -size * 0.36, size * 1.04, size * 0.72);
      ctx.setLineDash([]);
      ctx.fillStyle = "#542D3A";
      ctx.font = `600 ${Math.round(size * 0.22)}px "IBM Plex Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("AIR MAIL", 0, 0);
      break;
    }
    case "ribbon": {
      ctx.fillStyle = "#E8BFC5";
      ctx.font = `${Math.round(size * 0.66)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("⋈", 0, 0);
      break;
    }
    case "camera-mark": {
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "sparkle-duo": {
      ctx.fillStyle = accentColor;
      ctx.font = `${Math.round(size * 0.62)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✧", -size * 0.14, -size * 0.08);
      ctx.font = `${Math.round(size * 0.42)}px Georgia, serif`;
      ctx.fillText("✦", size * 0.22, size * 0.18);
      break;
    }
  }

  ctx.restore();
}

function drawPaperGrainOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  grainAmount: number
) {
  if (grainAmount <= 0) return;
  const gw = Math.max(120, Math.floor(w / 3));
  const gh = Math.max(120, Math.floor(h / 3));
  const gc = document.createElement("canvas");
  gc.width = gw;
  gc.height = gh;
  const gctx = gc.getContext("2d");
  if (!gctx) return;
  const img = gctx.createImageData(gw, gh);
  const alpha = Math.round((grainAmount / 100) * 34);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 200;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = alpha;
  }
  gctx.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.drawImage(gc, 0, 0, w, h);
  ctx.restore();
}

function drawFilmSprockets(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  holeColor: string
) {
  const holeW = 20;
  const holeH = 28;
  const step = 62;
  ctx.save();
  ctx.fillStyle = holeColor;
  for (let y = 36; y < h - 48; y += step) {
    ctx.beginPath();
    ctx.roundRect(14, y, holeW, holeH, 4);
    ctx.roundRect(w - 14 - holeW, y, holeW, holeH, 4);
    ctx.fill();
  }
  ctx.restore();
}

function getTemplateColors(templateId: StripTemplateId, customBg: string) {
  const def = STRIP_TEMPLATES.find((t) => t.id === templateId) ?? STRIP_TEMPLATES[0];
  const bg = customBg || def.defaultBg;
  const lum = getLuminance(bg);
  const isDark = lum < 0.38;

  return {
    bg,
    isDark,
    textColor: isDark ? "#F7F1E8" : templateId === "soft-pink" ? "#542D3A" : "#282322",
    subColor: isDark ? "rgba(247, 241, 232, 0.72)" : "#8A7167",
    accentColor:
      templateId === "y2k-disposable"
        ? "#F28D52"
        : templateId === "vintage-film"
        ? "#D9A86C"
        : templateId === "purikura"
        ? "#D98695"
        : isDark
        ? "#E8BFC5"
        : "#542D3A",
    frameBorder: isDark ? "rgba(247, 241, 232, 0.2)" : "rgba(40, 35, 34, 0.16)",
  };
}

export async function renderPhotoboothStrip(
  shots: (CapturedShotPair | null)[],
  customization: StripCustomization
): Promise<string> {
  if (typeof document !== "undefined" && document.fonts) {
    await document.fonts.ready.catch(() => undefined);
  }

  const isLandscape = customization.layout === "landscape";
  const width = isLandscape ? 2100 : 1120;
  const height = isLandscape ? 1480 : 3280;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const colors = getTemplateColors(
    customization.templateId,
    customization.backgroundColor
  );

  // 1. Paper Base
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative template background touches
  if (customization.templateId === "purikura") {
    ctx.save();
    ctx.strokeStyle = "rgba(217, 134, 149, 0.35)";
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 10]);
    ctx.strokeRect(24, 24, width - 48, height - 48);
    ctx.restore();
  } else if (customization.templateId === "editorial") {
    ctx.save();
    ctx.strokeStyle = "rgba(138, 113, 103, 0.25)";
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, width - 64, height - 64);
    ctx.restore();
  } else if (customization.templateId === "vintage-film") {
    drawFilmSprockets(
      ctx,
      width,
      height,
      colors.isDark ? "rgba(247, 241, 232, 0.14)" : "rgba(40, 35, 34, 0.14)"
    );
  } else if (customization.templateId === "y2k-disposable") {
    const flare = ctx.createRadialGradient(width, 0, 20, width, 0, width * 0.45);
    flare.addColorStop(0, "rgba(242, 141, 82, 0.24)");
    flare.addColorStop(1, "rgba(242, 141, 82, 0)");
    ctx.fillStyle = flare;
    ctx.fillRect(0, 0, width, height);
  }

  // Border geometry
  const padMap = {
    tight: isLandscape ? 64 : 56,
    classic: isLandscape ? 92 : 84,
    editorial: isLandscape ? 128 : 114,
  };
  const sidePad =
    customization.templateId === "vintage-film"
      ? Math.max(padMap[customization.borderSize], 86)
      : padMap[customization.borderSize];
  const topHeaderH = isLandscape ? 110 : 120;
  const footerH = isLandscape ? 200 : 370;

  // Top Header Metadata
  ctx.save();
  ctx.fillStyle = colors.subColor;
  ctx.font = `500 22px "IBM Plex Mono", monospace`;
  ctx.textAlign = "left";
  ctx.fillText("TOGETHER BOOTH", sidePad, 72);

  ctx.textAlign = "right";
  const tplMeta =
    STRIP_TEMPLATES.find((t) => t.id === customization.templateId)?.badgeLabel ??
    "ANALOG STRIP";
  ctx.fillStyle = colors.accentColor;
  ctx.fillText(tplMeta, width - sidePad, 72);
  ctx.restore();

  // Compute 4 frame rectangles
  const frameRects: { x: number; y: number; w: number; h: number }[] = [];
  if (!isLandscape) {
    const gap = customization.borderSize === "tight" ? 32 : 48;
    const availH = height - topHeaderH - footerH;
    const frameW = width - sidePad * 2;
    const frameH = Math.floor((availH - gap * 3) / 4);
    for (let i = 0; i < 4; i += 1) {
      frameRects.push({
        x: sidePad,
        y: topHeaderH + i * (frameH + gap),
        w: frameW,
        h: frameH,
      });
    }
  } else {
    const gapX = customization.borderSize === "tight" ? 36 : 54;
    const gapY = customization.borderSize === "tight" ? 44 : 60;
    const availW = width - sidePad * 2;
    const availH = height - topHeaderH - footerH;
    const frameW = Math.floor((availW - gapX) / 2);
    const frameH = Math.floor((availH - gapY) / 2);
    for (let i = 0; i < 4; i += 1) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      frameRects.push({
        x: sidePad + col * (frameW + gapX),
        y: topHeaderH + row * (frameH + gapY),
        w: frameW,
        h: frameH,
      });
    }
  }

  // Render each of the 4 paired frames
  for (let i = 0; i < 4; i += 1) {
    const rect = frameRects[i];
    const shot = shots[i];

    // Inner photo card shadow for tactile print feel
    ctx.save();
    ctx.fillStyle = colors.isDark ? "#191514" : "#FFFFFF";
    ctx.fillRect(rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 8);
    ctx.strokeStyle = colors.frameBorder;
    ctx.lineWidth = 2;
    ctx.strokeRect(rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 8);
    ctx.restore();

    if (shot) {
      const pairDataUrl = await renderCompositeShotFrame(shot, rect.w, rect.h);
      if (pairDataUrl) {
        const pairImg = await loadImage(pairDataUrl);
        ctx.drawImage(pairImg, rect.x, rect.y, rect.w, rect.h);
      }
    } else {
      ctx.fillStyle = "#2E2625";
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    }

    // Film / frame number accent
    if (customization.templateId === "vintage-film" || customization.showTimestamps) {
      ctx.save();
      ctx.fillStyle =
        customization.templateId === "vintage-film"
          ? "#D9A86C"
          : customization.templateId === "y2k-disposable"
          ? "#F28D52"
          : colors.subColor;
      ctx.font = `500 20px "IBM Plex Mono", monospace`;
      ctx.textAlign = "left";
      ctx.fillText(`0${i + 1}A`, rect.x + 8, rect.y - 11);
      ctx.restore();
    }

    // Handwritten caption under each frame
    const note = (customization.handwrittenNotes[i] ?? "").trim();
    if (note) {
      ctx.save();
      ctx.fillStyle = colors.textColor;
      ctx.font = `500 32px "Caveat", Georgia, serif`;
      ctx.textAlign = "center";
      ctx.fillText(note.slice(0, 44), rect.x + rect.w / 2, rect.y + rect.h + 31);
      ctx.restore();
    }
  }

  // Render Stickers at curated anchor positions around margins/corners
  const stickerAnchors: { x: number; y: number }[] = isLandscape
    ? [
        { x: sidePad + 28, y: topHeaderH - 12 },
        { x: width - sidePad - 32, y: topHeaderH - 12 },
        { x: sidePad + 32, y: height - 92 },
        { x: width - sidePad - 36, y: height - 92 },
        { x: width / 2, y: topHeaderH + (height - topHeaderH - footerH) / 2 },
        { x: sidePad - 28, y: height / 2 },
        { x: width - sidePad + 28, y: height / 2 },
        { x: width / 2 + 240, y: height - 96 },
      ]
    : [
        { x: width - sidePad - 24, y: frameRects[0].y + 18 },
        { x: sidePad + 24, y: frameRects[1].y + frameRects[1].h - 14 },
        { x: width - sidePad - 28, y: frameRects[2].y + 20 },
        { x: sidePad + 28, y: frameRects[3].y + frameRects[3].h - 14 },
        { x: width - sidePad - 34, y: height - 118 },
        { x: sidePad + 34, y: height - 118 },
        { x: width / 2, y: height - 66 },
        { x: width - sidePad - 96, y: height - 180 },
      ];

  customization.stickers.forEach((sticker, idx) => {
    const anchor = stickerAnchors[idx % stickerAnchors.length];
    drawStickerOnCanvas(
      ctx,
      sticker,
      anchor.x,
      anchor.y,
      isLandscape ? 58 : 64,
      colors.accentColor,
      colors.textColor
    );
  });

  // Footer Typographic Lockup
  const footerStartY = height - footerH + (isLandscape ? 52 : 76);

  // Delicate divider line
  ctx.save();
  ctx.strokeStyle = colors.frameBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sidePad + 60, footerStartY - 26);
  ctx.lineTo(width - sidePad - 60, footerStartY - 26);
  ctx.stroke();
  ctx.restore();

  // Couple Names
  ctx.save();
  ctx.fillStyle = colors.textColor;
  const isModernSans =
    customization.templateId === "editorial" ||
    customization.templateId === "y2k-disposable";
  ctx.font = isModernSans
    ? `400 ${isLandscape ? 42 : 46}px "Inter", -apple-system, BlinkMacSystemFont, sans-serif`
    : `600 ${isLandscape ? 50 : 54}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.fillText(
    (customization.coupleNames || "TOGETHER").toUpperCase(),
    width / 2,
    footerStartY + 34
  );

  // Custom Message
  if (customization.customMessage.trim()) {
    ctx.fillStyle = colors.accentColor;
    ctx.font = isModernSans
      ? `300 ${isLandscape ? 26 : 28}px "Inter", -apple-system, BlinkMacSystemFont, sans-serif`
      : `italic 400 ${isLandscape ? 30 : 32}px Georgia, serif`;
    ctx.fillText(
      customization.customMessage.trim().slice(0, 68),
      width / 2,
      footerStartY + 84
    );
  }

  // Location + Date line
  const metaParts = [
    customization.locationLabel.trim(),
    customization.dateLabel.trim(),
  ].filter(Boolean);
  if (metaParts.length > 0) {
    ctx.fillStyle = colors.subColor;
    ctx.font = `500 22px "IBM Plex Mono", monospace`;
    ctx.fillText(
      metaParts.join("  •  ").toUpperCase(),
      width / 2,
      footerStartY + (customization.customMessage.trim() ? 132 : 92)
    );
  }
  ctx.restore();

  // Subtle paper/film grain across the entire strip
  drawPaperGrainOverlay(ctx, width, height, customization.grainAmount);

  return canvas.toDataURL("image/png");
}
