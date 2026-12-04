import type { Opening, Point } from "./project";
import { orientationCount } from "./opening-appearance";
import { cobogoCellHoles } from "./cobogo";

export type SymbolStroke = { points: Point[]; dashed: boolean };

// Shared schematic geometry, in the same units as the supplied opening box.
export function openingSymbolStrokes(
  o: Pick<Opening, "kind" | "appearance" | "cobogo">,
  horizontal: boolean,
  x: number,
  y: number,
  width: number,
  height: number,
): SymbolStroke[] {
  if (width <= 0 || height <= 0) return [];
  if (o.kind === "opening") {
    if (!o.cobogo) return [];
    const along = horizontal ? width : height,
      across = horizontal ? height : width;
    const count = Math.max(1, Math.min(16, Math.round(along / across)));
    const cell = along / count;
    const map = (u: number, v: number): Point =>
      horizontal ? { x: x + u, y: y + v } : { x: x + width - v, y: y + u };
    const strokes: SymbolStroke[] = [
      {
        points: [
          [0, 0],
          [along, 0],
          [along, across],
          [0, across],
          [0, 0],
        ].map(([u, v]) => map(u, v)),
        dashed: false,
      },
    ];
    const motif = cobogoCellHoles(o.cobogo);
    for (let i = 0; i < count; i++) {
      for (const hole of motif) {
        const points = hole.map((p) => map((i + p.x) * cell, p.y * across));
        strokes.push({ points: [...points, points[0]], dashed: false });
      }
    }
    return strokes;
  }
  if (!o.appearance) {
    if (o.kind === "door")
      return [
        {
          points: [
            { x, y },
            { x: x + width, y: y + height },
          ],
          dashed: false,
        },
      ];
    return [1 / 3, 2 / 3].map((r) => ({
      points: horizontal
        ? [
            { x, y: y + height * r },
            { x: x + width, y: y + height * r },
          ]
        : [
            { x: x + width * r, y },
            { x: x + width * r, y: y + height },
          ],
      dashed: false,
    }));
  }
  const a = o.appearance,
    length = horizontal ? width : height,
    t = horizontal ? height : width,
    half = length / 2,
    thin = Math.min(t * 0.22, length * 0.025),
    sx = orientationCount(a.type) === 4 && a.orientation % 2 ? -1 : 1,
    sy = (
      orientationCount(a.type) === 4 ? a.orientation >= 2 : a.orientation === 1
    )
      ? -1
      : 1;
  const strokes: SymbolStroke[] = [];
  const map = (u: number, v: number): Point =>
    horizontal
      ? { x: x + width / 2 + u * sx, y: y + height / 2 + v * sy }
      : { x: x + width / 2 - v * sy, y: y + height / 2 + u * sx };
  const line = (p: number[][], dashed = false) =>
    strokes.push({ points: p.map(([u, v]) => map(u, v)), dashed });
  const rect = (l: number, top: number, w: number, h: number) =>
    line([
      [l, top],
      [l + w, top],
      [l + w, top + h],
      [l, top + h],
      [l, top],
    ]);
  const arrow = (
    u: number,
    v: number,
    endU: number,
    endV: number,
    both = false,
  ) => {
    const angle = Math.atan2(endV - v, endU - u),
      size = Math.min(length * 0.055, Math.hypot(endU - u, endV - v) * 0.3);
    line([
      [u, v],
      [endU, endV],
    ]);
    line([
      [
        endU - size * Math.cos(angle - 0.45),
        endV - size * Math.sin(angle - 0.45),
      ],
      [endU, endV],
      [
        endU - size * Math.cos(angle + 0.45),
        endV - size * Math.sin(angle + 0.45),
      ],
    ]);
    if (both)
      line([
        [u + size * Math.cos(angle - 0.45), v + size * Math.sin(angle - 0.45)],
        [u, v],
        [u + size * Math.cos(angle + 0.45), v + size * Math.sin(angle + 0.45)],
      ]);
  };
  const arc = (center: number, radius: number, right = false) =>
    line(
      Array.from({ length: 33 }, (_, i) => {
        const angle = ((i / 32) * Math.PI) / 2;
        return [
          center + (right ? -1 : 1) * radius * Math.cos(angle),
          -radius * Math.sin(angle),
        ];
      }),
    );
  line([
    [-half, -t / 2],
    [-half, t / 2],
  ]);
  line([
    [half, -t / 2],
    [half, t / 2],
  ]);
  if (o.kind === "window") {
    line([
      [-half, -t * 0.4],
      [half, -t * 0.4],
    ]);
    line([
      [-half, t * 0.4],
      [half, t * 0.4],
    ]);
  }
  switch (a.type) {
    case "swing":
      rect(-half, -length, thin, length);
      arc(-half, length);
      break;
    case "double-swing":
      rect(-half, -half, thin, half);
      rect(half - thin, -half, thin, half);
      arc(-half, half);
      arc(half, half, true);
      break;
    case "sliding":
      if (o.kind === "window") {
        rect(-half, -t * 0.25, half, thin);
        rect(-length * 0.07, t * 0.2, length * 0.57, thin);
        arrow(
          length * 0.27,
          -t / 2 - length * 0.12,
          -length * 0.27,
          -t / 2 - length * 0.12,
        );
      } else {
        rect(-length * 1.08, -t / 2 - thin * 2, length, thin);
        arrow(
          length * 0.33,
          -t / 2 - length * 0.2,
          -length * 0.33,
          -t / 2 - length * 0.2,
        );
        line(
          [
            [-half, 0],
            [half, 0],
          ],
          true,
        );
      }
      break;
    case "double-sliding":
      // Stepped leaves meet at the center; a double-headed arrow indicates sliding.
      rect(-half, -thin, half, thin);
      rect(0, 0, half, thin);
      arrow(
        -length * 0.12,
        -t / 2 - length * 0.1,
        length * 0.12,
        -t / 2 - length * 0.1,
        true,
      );
      break;
    case "center-sliding":
      rect(-length * 0.95, -t / 2 - thin * 2, half, thin);
      rect(length * 0.45, -t / 2 - thin * 2, half, thin);
      arrow(
        -length * 0.1,
        -t / 2 - length * 0.2,
        -length * 0.65,
        -t / 2 - length * 0.2,
      );
      arrow(
        length * 0.1,
        -t / 2 - length * 0.2,
        length * 0.65,
        -t / 2 - length * 0.2,
      );
      line(
        [
          [-half, 0],
          [half, 0],
        ],
        true,
      );
      break;
    case "quad-sliding": {
      const quarter = length / 4;
      // Outer panels stay at the jambs; the inner pair slides outward on the other track.
      rect(-half, -t * 0.25, quarter, thin);
      rect(quarter, -t * 0.25, quarter, thin);
      rect(-length * 0.375, t * 0.2, quarter, thin);
      rect(length * 0.125, t * 0.2, quarter, thin);
      const arrowV = -t / 2 - length * 0.12;
      arrow(-length * 0.05, arrowV, -quarter, arrowV);
      arrow(length * 0.05, arrowV, quarter, arrowV);
      break;
    }
    case "tilt": {
      const depth = length * (o.kind === "door" ? 0.6 : 0.3);
      rect(-half, -thin / 2, length, thin);
      line(
        [
          [-half, -thin / 2],
          [-half, -depth],
          [half, -depth],
          [half, -thin / 2],
        ],
        true,
      );
      arrow(0, -depth * 0.2, 0, -depth * 0.85);
    }
  }
  return strokes;
}
