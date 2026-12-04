import type { Point } from "./project";

export const COBOGO_PATTERNS = [
  "square",
  "circle",
  "diamond",
  "cross",
  "hexagon",
  "flower",
  "rectangular-weave",
  "half-diagonal",
  "square-corners",
  "oblique-band",
  "open-diagonal",
  "floral-arcs",
] as const;
export type CobogoPattern = (typeof COBOGO_PATTERNS)[number];
export const COBOGO_SIZES = ["small", "medium", "large"] as const;
export type CobogoSize = (typeof COBOGO_SIZES)[number];
export const DEFAULT_COBOGO_COLOR = "#d8c9b1";
export const cobogoSizeOptions: { value: CobogoSize; label: string }[] = [
  { value: "small", label: "Pequeno (50%)" },
  { value: "medium", label: "Médio (padrão)" },
  { value: "large", label: "Grande (150%)" },
];
export const cobogoOptions: { value: CobogoPattern; label: string }[] = [
  { value: "square", label: "Quadrado" },
  { value: "circle", label: "Circular" },
  { value: "diamond", label: "Losango" },
  { value: "cross", label: "Cruz" },
  { value: "hexagon", label: "Hexagonal" },
  { value: "flower", label: "Flor" },
  { value: "rectangular-weave", label: "Trama Retangular" },
  { value: "half-diagonal", label: "Meia Diagonal" },
  { value: "square-corners", label: "Cantos Quadrados" },
  { value: "oblique-band", label: "Faixa Oblíqua" },
  { value: "open-diagonal", label: "Diagonal Vazada" },
  { value: "floral-arcs", label: "Arcos Florais" },
];

/** Unit-cell perforation, centered at (0.5, 0.5). Presentation only. */
function singleHole(pattern: CobogoPattern): Point[] {
  const polygon = (points: number[][]) => points.map(([x, y]) => ({ x, y }));
  if (pattern === "square")
    return polygon([
      [0.17, 0.17],
      [0.83, 0.17],
      [0.83, 0.83],
      [0.17, 0.83],
    ]);
  if (pattern === "diamond")
    return polygon([
      [0.5, 0.1],
      [0.9, 0.5],
      [0.5, 0.9],
      [0.1, 0.5],
    ]);
  if (pattern === "cross")
    return polygon([
      [0.36, 0.12],
      [0.64, 0.12],
      [0.64, 0.36],
      [0.88, 0.36],
      [0.88, 0.64],
      [0.64, 0.64],
      [0.64, 0.88],
      [0.36, 0.88],
      [0.36, 0.64],
      [0.12, 0.64],
      [0.12, 0.36],
      [0.36, 0.36],
    ]);
  const count = pattern === "hexagon" ? 6 : 32;
  return Array.from({ length: count }, (_, i) => {
    const angle = (i * 2 * Math.PI) / count;
    const radius =
      pattern === "flower" ? 0.31 + 0.1 * Math.cos(4 * angle) : 0.38;
    return {
      x: 0.5 + radius * Math.cos(angle),
      y: 0.5 + radius * Math.sin(angle),
    };
  });
}

/** Shared front-view cutouts. Multiple rings describe separate through-holes. */
export function cobogoCellHoles(pattern: CobogoPattern): Point[][] {
  const ring = (points: number[][]) => points.map(([x, y]) => ({ x, y }));
  const rect = (x: number, y: number, w: number, h: number) =>
    ring([
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ]);
  const rotate = (points: Point[], turns: number) =>
    points.map((point) => {
      let { x, y } = point;
      for (let i = 0; i < turns; i++) [x, y] = [1 - y, x];
      return { x, y };
    });
  if (pattern === "rectangular-weave")
    return [
      rect(0.12, 0.12, 0.5, 0.2),
      rect(0.7, 0.12, 0.18, 0.5),
      rect(0.38, 0.7, 0.5, 0.18),
      rect(0.12, 0.4, 0.18, 0.48),
      rect(0.38, 0.4, 0.24, 0.22),
    ];
  if (pattern === "half-diagonal")
    return [
      ring([
        [0.14, 0.12],
        [0.88, 0.12],
        [0.88, 0.86],
      ]),
    ];
  if (pattern === "square-corners") {
    const corner = ring([
      [0.14, 0.14],
      [0.43, 0.14],
      [0.43, 0.25],
      [0.25, 0.25],
      [0.25, 0.43],
      [0.14, 0.43],
    ]);
    return [
      rect(0.4, 0.4, 0.2, 0.2),
      ...Array.from({ length: 4 }, (_, i) => rotate(corner, i)),
    ];
  }
  if (pattern === "oblique-band")
    return [
      ring([
        [0.12, 0.12],
        [0.28, 0.12],
        [0.36, 0.29],
        [0.12, 0.29],
      ]),
      ring([
        [0.43, 0.12],
        [0.88, 0.12],
        [0.88, 0.6],
        [0.65, 0.6],
      ]),
      ring([
        [0.12, 0.4],
        [0.42, 0.4],
        [0.65, 0.88],
        [0.12, 0.88],
      ]),
      ring([
        [0.72, 0.72],
        [0.88, 0.72],
        [0.88, 0.88],
        [0.8, 0.88],
      ]),
    ];
  if (pattern === "open-diagonal")
    return [
      ring([
        [0.3, 0.16],
        [0.84, 0.16],
        [0.84, 0.7],
      ]),
      ring([
        [0.16, 0.3],
        [0.7, 0.84],
        [0.16, 0.84],
      ]),
    ];
  if (pattern === "floral-arcs") {
    const corner = [
      { x: 0.12, y: 0.12 },
      ...Array.from({ length: 13 }, (_, i) => {
        const a = (i * Math.PI) / 24;
        return { x: 0.12 + 0.3 * Math.cos(a), y: 0.12 + 0.3 * Math.sin(a) };
      }),
    ];
    const edge = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8,
        s = 1 - t;
      return {
        x: s * s * 0.5 + 2 * s * t * 0.56 + t * t * 0.73,
        y: s * s * 0.27 + 2 * s * t * 0.44 + t * t * 0.5,
      };
    });
    const center = Array.from({ length: 4 }, (_, i) =>
      rotate(edge.slice(0, -1), i),
    ).flat();
    return [center, ...Array.from({ length: 4 }, (_, i) => rotate(corner, i))];
  }
  return [singleHole(pattern)];
}

/** 25 cm visual repeat; bounded detail, never a product size or quantity. */
export function cobogoHoles(
  pattern: CobogoPattern,
  width: number,
  height: number,
  size: CobogoSize = "medium",
): Point[][] {
  const motif = cobogoCellHoles(pattern);
  // Keep the existing perforation budget even for motifs with several cutouts.
  const limit = Math.max(1, Math.floor(16 / Math.sqrt(motif.length)));
  const mediumCols = Math.max(1, Math.min(limit, Math.round(width / 2500)));
  const mediumRows = Math.max(1, Math.min(limit, Math.round(height / 2500)));
  const factor = size === "small" ? 0.5 : size === "large" ? 1.5 : 1;
  const cellWidth = (width / mediumCols) * factor,
    cellHeight = (height / mediumRows) * factor;
  // Center complete motifs. Solid margins absorb the remainder without stretching
  // the requested scale or opening a hole at the edge of the panel.
  const cols = Math.max(1, Math.floor(mediumCols / factor));
  const rows = Math.max(1, Math.floor(mediumRows / factor));
  const offsetX = (width - cols * cellWidth) / 2;
  const offsetY = (height - rows * cellHeight) / 2;
  const holes = Array.from({ length: cols * rows }, (_, i) =>
    motif.map((hole) =>
      hole.map((p) => ({
        x: offsetX + ((i % cols) + p.x) * cellWidth,
        // Motif Y grows downward in the preview; 3D height grows upward.
        y: height - (offsetY + (Math.floor(i / cols) + p.y) * cellHeight),
      })),
    ),
  ).flat();
  // A single enlarged motif can exceed a very narrow panel: crop it inside
  // a solid edge, preserving the motif's scale rather than stretching it.
  if (cellWidth <= width && cellHeight <= height) return holes;
  return holes
    .map((ring) => {
      for (const [axis, edge, sign] of [
        ["x", width * 0.01, 1],
        ["x", width * 0.99, -1],
        ["y", height * 0.01, 1],
        ["y", height * 0.99, -1],
      ] as const) {
        const clipped: Point[] = [];
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i],
            b = ring[(i + 1) % ring.length];
          const insideA = (a[axis] - edge) * sign >= 0;
          const insideB = (b[axis] - edge) * sign >= 0;
          if (insideA) clipped.push(a);
          if (insideA !== insideB) {
            const t = (edge - a[axis]) / (b[axis] - a[axis]);
            clipped.push({
              x: a.x + t * (b.x - a.x),
              y: a.y + t * (b.y - a.y),
              [axis]: edge,
            });
          }
        }
        ring = clipped;
      }
      return ring;
    })
    .filter(
      (ring) =>
        ring.length >= 3 &&
        Math.abs(
          ring.reduce((area, p, i) => {
            const q = ring[(i + 1) % ring.length];
            return area + p.x * q.y - q.x * p.y;
          }, 0),
        ) > 1e-10,
    );
}
