import type { Terrain } from "../domain/project";

// Original procedural materials. A tile covers 4 × 4 nominal metres.
// All marks wrap at tile boundaries; neither the image nor its scale depends on the ring.
export const TERRAIN_TILE_WORLD = 40_000;
// Tiles are shared by the terrain and its previews. Consumers only
// read these canvases; keeping one per material bounds memory across projects.
const textures: Partial<Record<Terrain["material"], HTMLCanvasElement>> = {};

export function terrainTexture(material: Terrain["material"]) {
  return (textures[material] ??= createTerrainTexture(material));
}

function createTerrainTexture(material: Terrain["material"]) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 800;
  const ctx = tile.getContext("2d")!;
  let seed = 1103;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const bases = {
    grass: [123, 148, 88],
    earth: [161, 124, 91],
    sand: [221, 204, 163],
    gravel: [166, 166, 158],
    pavers: [184, 181, 169],
    soft: [238, 243, 232],
  };
  const [r, g, b] = bases[material];
  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, 800, 800);
  // Verde suave is a uniform visual fill; keep the existing contour renderer.
  if (material === "soft") return tile;
  const wrap = (
    x: number,
    y: number,
    margin: number,
    draw: (x: number, y: number) => void,
  ) => {
    const xs = [x],
      ys = [y];
    if (x < margin) xs.push(x + 800);
    if (x > 800 - margin) xs.push(x - 800);
    if (y < margin) ys.push(y + 800);
    if (y > 800 - margin) ys.push(y - 800);
    xs.forEach((a) => ys.forEach((b) => draw(a, b)));
  };
  if (material !== "pavers") {
    for (let i = 0; i < 180; i++) {
      const x = random() * 800,
        y = random() * 800,
        radius = 12 + random() * 45;
      const light = random() > 0.5;
      wrap(x, y, radius, (a, b) => {
        const gradient = ctx.createRadialGradient(a, b, 0, a, b, radius);
        const color = light ? "255,243,201" : "55,48,26";
        gradient.addColorStop(0, `rgba(${color},0.055)`);
        gradient.addColorStop(1, `rgba(${color},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(a - radius, b - radius, radius * 2, radius * 2);
      });
    }
  }
  const count =
    material === "grass" ? 42000 : material === "gravel" ? 15000 : 55000;
  for (let i = 0; i < count; i++) {
    const x = random() * 800,
      y = random() * 800,
      variation = (random() - 0.5) * (material === "gravel" ? 120 : 80);
    ctx.fillStyle = `rgba(${r + variation},${g + variation},${b + variation},0.75)`;
    if (material === "grass") {
      const dx = (random() - 0.5) * 4,
        dy = 1 + random() * 4;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1 + random() * 0.8;
      wrap(x, y, 6, (a, b) => {
        ctx.beginPath();
        ctx.moveTo(a, b);
        ctx.lineTo(a + dx, b + dy);
        ctx.stroke();
      });
    } else if (material === "gravel") {
      const radius = 1.2 + random() * 3.2,
        angle = random() * Math.PI;
      wrap(x, y, 5, (a, b) => {
        ctx.beginPath();
        for (let j = 0; j < 6; j++) {
          const theta = angle + (j * Math.PI) / 3;
          const px = a + Math.cos(theta) * radius,
            py = b + Math.sin(theta) * radius * 0.7;
          if (j === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(60,61,55,0.45)";
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,239,0.4)";
        ctx.beginPath();
        ctx.moveTo(a - radius * 0.6, b - radius * 0.3);
        ctx.lineTo(a, b - radius * 0.7);
        ctx.lineTo(a + radius * 0.6, b - radius * 0.3);
        ctx.stroke();
      });
    } else {
      const size = material === "earth" ? 0.5 + random() * 1.5 : 0.5 + random();
      wrap(x, y, 3, (a, b) => ctx.fillRect(a, b, size, size));
    }
  }
  if (material === "grass") {
    // Small tufts survive reduction better than isolated subpixel strokes.
    for (let i = 0; i < 3600; i++) {
      const x = random() * 800,
        y = random() * 800,
        height = 3 + random() * 4;
      wrap(x, y, 9, (a, b) => {
        ctx.strokeStyle = "rgba(47,78,32,0.55)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(a - 2, b - height);
        ctx.lineTo(a, b);
        ctx.lineTo(a + 3, b - height * 0.7);
        ctx.stroke();
        ctx.strokeStyle = "rgba(191,207,116,0.65)";
        ctx.beginPath();
        ctx.moveTo(a + 1, b);
        ctx.lineTo(a + 1, b - height);
        ctx.stroke();
      });
    }
  } else if (material === "earth" || material === "sand") {
    // Shallow tonal grains, without adding geometric relief to the ground.
    for (let i = 0; i < 2400; i++) {
      const x = random() * 800,
        y = random() * 800,
        radius = 1.5 + random() * (material === "earth" ? 3 : 1.5);
      wrap(x, y, 6, (a, b) => {
        ctx.fillStyle =
          material === "earth" ? "rgba(83,54,32,0.3)" : "rgba(135,109,62,0.3)";
        ctx.beginPath();
        ctx.ellipse(a, b, radius, radius * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,243,201,0.4)";
        ctx.fillRect(a - radius / 2, b - radius / 2, radius, 1);
      });
    }
  }
  if (material === "pavers") {
    // Staggered 20 × 10 cm illustrative pavers; joints are visual, not a specification.
    ctx.strokeStyle = "rgba(65,67,59,.85)";
    ctx.lineWidth = 2.4;
    for (let row = 0; row < 40; row++) {
      const y = row * 20;
      for (let col = 0; col < 20; col++) {
        const x = col * 40 + (row % 2) * 20;
        // Per-block shade and bevel keep the existing 20 × 10 cm pattern.
        wrap(x + 20, y + 10, 22, (a, b) => {
          ctx.strokeRect(a - 20, b - 10, 40, 20);
          ctx.fillStyle = `rgba(75,75,62,${((row + col) % 4) * 0.025})`;
          ctx.fillRect(a - 18, b - 8, 36, 16);
          ctx.fillStyle = "rgba(255,255,245,.4)";
          ctx.fillRect(a - 18, b - 8, 36, 1.5);
          ctx.fillRect(a - 18, b - 8, 1.5, 16);
        });
      }
    }
  }
  return tile;
}
