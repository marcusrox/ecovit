import { finishPattern } from "../domain/floor-finish-catalog";
import type { FloorFinish } from "../domain/floor-finishes";
import type { DrawingCamera } from "./drawing/shared";

const cache = new Map<string, HTMLCanvasElement>();
export function floorFinishTexture(id: string) {
  const saved = cache.get(id);
  if (saved) return saved;
  const p = finishPattern(id);
  if (!p) throw Error("Padrão de piso desconhecido.");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  let seed = Number(id.slice(-2)) * 7919;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let row = 0; row < 2; row++)
    for (let col = 0; col < 2; col++) {
      ctx.save();
      ctx.translate(col * 256, row * 256);
      ctx.beginPath();
      ctx.rect(0, 0, 256, 256);
      ctx.clip();
      ctx.fillStyle = p.base;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = p.ink;
      ctx.fillStyle = p.ink;
      const v = p.variant;
      if (p.family === "cement") {
        for (let i = 0; i < 400; i++) {
          ctx.globalAlpha = 0.015 + random() * 0.075;
          const x = random() * 256,
            y = random() * 256;
          ctx.beginPath();
          ctx.ellipse(
            x,
            y,
            v === 1 ? 15 + random() * 30 : 1 + random() * (v === 3 ? 36 : 6),
            1 + random() * (v === 3 ? 24 : 4),
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        if (v === 2) {
          ctx.globalAlpha = 0.25;
          ctx.lineWidth = 1;
          ctx.strokeRect(9, 9, 238, 238);
          [16, 240].forEach((x) =>
            [16, 240].forEach((y) => {
              ctx.beginPath();
              ctx.arc(x, y, 2, 0, 7);
              ctx.fill();
            }),
          );
        }
        if (v === 4) {
          ctx.globalAlpha = 0.25;
          for (let i = 0; i < 160; i++)
            ctx.fillRect(random() * 256, random() * 256, 1, 1);
        }
      } else if (p.family === "marble") {
        for (let i = 0; i < (v === 3 ? 22 : 12); i++) {
          ctx.globalAlpha = 0.15 + random() * 0.5;
          ctx.lineWidth = 0.4 + random() * (v === 2 ? 5 : 2);
          ctx.beginPath();
          const y = random() * 300 - 20;
          ctx.moveTo(-10, y);
          for (let x = 0; x <= 270; x += 8)
            ctx.lineTo(
              x,
              y +
                (v === 3
                  ? Math.sin(x / 35 + i) * 18
                  : x * (0.3 + v * 0.12) + Math.sin(x / 23 + i) * 14),
            );
          ctx.stroke();
        }
      } else if (p.family === "stone") {
        for (let i = 0; i < 450; i++) {
          ctx.globalAlpha = random() * 0.18;
          const x = random() * 256,
            y = random() * 256;
          if (v === 0 || v === 3)
            ctx.fillRect(x, y, 20 + random() * 70, 0.5 + random() * 3);
          else {
            ctx.beginPath();
            ctx.ellipse(
              x,
              y,
              1 + random() * (v === 1 ? 20 : 4),
              1 + random() * 4,
              random() * Math.PI,
              0,
              7,
            );
            ctx.fill();
          }
        }
        if (v === 4) {
          ctx.globalAlpha = 0.3;
          for (let i = 0; i < 14; i++) {
            ctx.beginPath();
            ctx.arc(random() * 256, random() * 256, 2 + random() * 4, 0, 5);
            ctx.stroke();
          }
        }
      } else if (p.family === "wood") {
        for (let i = 0; i < 100; i++) {
          ctx.globalAlpha = 0.1 + random() * 0.3;
          ctx.lineWidth = 0.3 + random() * 1.2;
          const y = random() * 256;
          ctx.beginPath();
          ctx.moveTo(0, y);
          for (let x = 0; x <= 256; x += 4)
            ctx.lineTo(x, y + Math.sin(x / (18 + v * 7) + i) * (2 + v));
          ctx.stroke();
        }
        ctx.globalAlpha = 0.25;
        for (let i = 0; i <= v; i++) {
          ctx.beginPath();
          ctx.ellipse(
            40 + random() * 170,
            30 + random() * 190,
            18 + random() * 20,
            3 + random() * 7,
            0,
            0,
            7,
          );
          ctx.stroke();
        }
      } else if (p.family === "terrazzo") {
        for (let i = 0; i < (v === 0 || v === 2 ? 600 : 120); i++) {
          ctx.globalAlpha = 0.3 + random() * 0.6;
          ctx.fillStyle =
            v === 3
              ? [p.ink, "#5e8076", "#e8b971", "#eee8d9"][i % 4]
              : i % 3
                ? p.ink
                : "#eee8da";
          const x = random() * 256,
            y = random() * 256,
            r = v === 0 || v === 2 ? 1 + random() * 2 : 3 + random() * 12;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + r, y - r * 0.4);
          ctx.lineTo(x + r * 1.3, y + r * 0.8);
          ctx.lineTo(x - r * 0.3, y + r);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        ctx.globalAlpha = 0.85;
        const step = 128;
        for (let y = 0; y < 256; y += step)
          for (let x = 0; x < 256; x += step) {
            ctx.beginPath();
            if (v === 0) {
              ctx.moveTo(x, y);
              ctx.lineTo(x + step, y);
              ctx.lineTo(x, y + step);
              ctx.closePath();
              ctx.fill();
            }
            if (v === 1) {
              ctx.lineWidth = 28;
              ctx.arc(x, y, step * 0.7, 0, Math.PI / 2);
              ctx.stroke();
            }
            if (v === 2) {
              ctx.moveTo(x + 64, y + 10);
              ctx.lineTo(x + 118, y + 64);
              ctx.lineTo(x + 64, y + 118);
              ctx.lineTo(x + 10, y + 64);
              ctx.closePath();
              ctx.fill();
            }
            if (v === 3 && ((x + y) / step) % 2 === 0)
              ctx.fillRect(x, y, step, step);
            if (v === 4) {
              for (let i = 0; i < 6; i++) {
                const a = (i * Math.PI) / 3;
                const px = x + 64 + 45 * Math.cos(a),
                  py = y + 64 + 45 * Math.sin(a);
                if (i) ctx.lineTo(px, py);
                else ctx.moveTo(px, py);
              }
              ctx.closePath();
              ctx.lineWidth = 10;
              ctx.stroke();
            }
          }
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#a8a49a";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(0, 0, 256, 256);
      ctx.restore();
    }
  cache.set(id, canvas);
  return canvas;
}
export function drawFloorFinish(
  ctx: CanvasRenderingContext2D,
  finish: FloorFinish,
  camera: DrawingCamera,
) {
  const tile = floorFinishTexture(finish.patternId);
  ctx.save();
  ctx.beginPath();
  finish.contour.forEach((p, i) => {
    const x = p.x * camera.scale + camera.x,
      y = p.y * camera.scale + camera.y;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.closePath();
  const pattern = ctx.createPattern(tile, "repeat")!;
  const origin = finish.contour[0];
  pattern.setTransform(
    new DOMMatrix([
      ((finish.pieceLength * 2) / tile.width) * camera.scale,
      0,
      0,
      ((finish.pieceWidth * 2) / tile.height) * camera.scale,
      origin.x * camera.scale + camera.x,
      origin.y * camera.scale + camera.y,
    ]),
  );
  ctx.fillStyle = pattern;
  ctx.fill();
  // Texture seams shrink below one pixel at normal plan zoom. Draw the piece
  // boundaries independently in screen space, with the same origin and scale.
  ctx.save();
  ctx.clip();
  const inverse = ctx.getTransform().inverse();
  const view = [
    new DOMPoint(0, 0),
    new DOMPoint(ctx.canvas.width, 0),
    new DOMPoint(0, ctx.canvas.height),
    new DOMPoint(ctx.canvas.width, ctx.canvas.height),
  ].map((p) => p.matrixTransform(inverse));
  const xs = finish.contour.map((p) => p.x * camera.scale + camera.x);
  const ys = finish.contour.map((p) => p.y * camera.scale + camera.y);
  const left = Math.max(Math.min(...xs), Math.min(...view.map((p) => p.x)));
  const right = Math.min(Math.max(...xs), Math.max(...view.map((p) => p.x)));
  const top = Math.max(Math.min(...ys), Math.min(...view.map((p) => p.y)));
  const bottom = Math.min(Math.max(...ys), Math.max(...view.map((p) => p.y)));
  ctx.beginPath();
  const stepX = finish.pieceLength * camera.scale,
    stepY = finish.pieceWidth * camera.scale;
  const anchorX = origin.x * camera.scale + camera.x,
    anchorY = origin.y * camera.scale + camera.y;
  if (stepX >= 4)
    for (
      let n = Math.ceil((left - anchorX) / stepX);
      anchorX + n * stepX <= right;
      n++
    ) {
      const x = anchorX + n * stepX;
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
  if (stepY >= 4)
    for (
      let n = Math.ceil((top - anchorY) / stepY);
      anchorY + n * stepY <= bottom;
      n++
    ) {
      const y = anchorY + n * stepY;
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
  ctx.strokeStyle = "#8b8980";
  ctx.lineWidth = 0.8;
  ctx.setLineDash([]);
  ctx.stroke();
  ctx.restore();
  // Restore the outer contour path after drawing the clipped piece grid.
  ctx.beginPath();
  finish.contour.forEach((p, i) => {
    const x = p.x * camera.scale + camera.x,
      y = p.y * camera.scale + camera.y;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.closePath();
  ctx.strokeStyle = "#69756b";
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.restore();
}
