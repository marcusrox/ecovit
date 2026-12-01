import { LIMIT, bounds, snap, type Point, type Project } from "./project";
import { z } from "zod";

export const roofCoverTypes = [
  "ceramic",
  "sandwich",
  "fiber-cement",
  "metal",
  "other",
] as const;
export const roofCoverLabels: Record<(typeof roofCoverTypes)[number], string> =
  {
    ceramic: "Cerâmica",
    sandwich: "Sanduíche",
    "fiber-cement": "Fibrocimento",
    metal: "Metálica simples",
    other: "Outra",
  };
export const roofCoverSchema = z
  .object({
    type: z.enum(roofCoverTypes).optional(),
    description: z.string().trim().max(160).optional(),
  })
  .strict();
const roofPrice = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const roofBudgetSchema = z
  .object({
    coverPrice: roofPrice.optional(),
    structurePrice: roofPrice.optional(),
  })
  .strict();

export type RoofSide = "left" | "right" | "top" | "bottom";
export type Roof = {
  id: string;
  floorId: string;
  name: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  kind: "shed" | "gable" | "hip";
  orientation: RoofSide | "x" | "y" | "auto";
  height: number;
  pitch: number;
  eaves: Record<RoofSide, number>;
  covering?: z.infer<typeof roofCoverSchema>;
  budget?: z.infer<typeof roofBudgetSchema>;
};
export const roofSides: RoofSide[] = ["left", "right", "top", "bottom"];
export const roofSideNames: Record<RoofSide, string> = {
  left: "Esquerdo",
  right: "Direito",
  top: "Superior",
  bottom: "Inferior",
};
export type RoofVertex = Point & { z: number };
export type RoofFace = {
  side: RoofSide;
  points: RoofVertex[];
  a: number;
  b: number;
  c: number;
};

export function roofPlanes(r: Roof) {
  const s = r.pitch / 10000;
  return [
    { side: "left" as const, a: s, b: 0, c: r.height - s * r.x },
    { side: "right" as const, a: -s, b: 0, c: r.height + s * (r.x + r.width) },
    { side: "top" as const, a: 0, b: s, c: r.height - s * r.y },
    { side: "bottom" as const, a: 0, b: -s, c: r.height + s * (r.y + r.depth) },
  ].filter(
    (p) =>
      r.kind === "hip" ||
      (r.kind === "shed"
        ? p.side === r.orientation
        : r.orientation === "y"
          ? p.b === 0
          : p.a === 0),
  );
}
export function roofBounds(r: Roof) {
  return {
    x: r.x - r.eaves.left,
    y: r.y - r.eaves.top,
    width: r.width + r.eaves.left + r.eaves.right,
    height: r.depth + r.eaves.top + r.eaves.bottom,
  };
}
export function roofHeight(r: Roof, p: Point) {
  return Math.min(...roofPlanes(r).map((f) => f.a * p.x + f.b * p.y + f.c));
}
export function roofFaces(r: Roof): RoofFace[] {
  const box = roofBounds(r),
    active = roofPlanes(r);
  return active
    .map((f) => {
      let poly: Point[] = [
        { x: box.x, y: box.y },
        { x: box.x + box.width, y: box.y },
        { x: box.x + box.width, y: box.y + box.height },
        { x: box.x, y: box.y + box.height },
      ];
      for (const other of active) {
        if (f === other) continue;
        const value = (p: Point) =>
          (f.a - other.a) * p.x + (f.b - other.b) * p.y + f.c - other.c;
        const clipped: Point[] = [];
        poly.forEach((p, i) => {
          const q = poly[(i + 1) % poly.length],
            u = value(p),
            v = value(q);
          if (u <= 0) clipped.push(p);
          if ((u < 0 && v > 0) || (u > 0 && v < 0)) {
            const t = u / (u - v);
            clipped.push({
              x: p.x + (q.x - p.x) * t,
              y: p.y + (q.y - p.y) * t,
            });
          }
        });
        poly = clipped;
      }
      return {
        ...f,
        points: poly.map((p) => ({ ...p, z: f.a * p.x + f.b * p.y + f.c })),
      };
    })
    .filter((f) => f.points.length >= 3);
}

/** Exact quarter-turn of intention, including half-unit positions. */
export function rotateRoof(r: Roof): Roof {
  const turn: Record<RoofSide, RoofSide> = {
    left: "top",
    top: "right",
    right: "bottom",
    bottom: "left",
  };
  return {
    ...r,
    x: r.x + (r.width - r.depth) / 2,
    y: r.y + (r.depth - r.width) / 2,
    width: r.depth,
    depth: r.width,
    orientation:
      r.orientation === "x"
        ? "y"
        : r.orientation === "y"
          ? "x"
          : r.orientation === "auto"
            ? "auto"
            : turn[r.orientation],
    eaves: {
      left: r.eaves.bottom,
      top: r.eaves.left,
      right: r.eaves.top,
      bottom: r.eaves.right,
    },
  };
}

/** Pointer resizing preserves the opposite corner and the precision of dimensions. */
export function resizeRoofCorner(
  r: Roof,
  corner: number,
  pointer: Point,
): Roof {
  const left = corner === 0 || corner === 3,
    top = corner < 2;
  const fixed = { x: left ? r.x + r.width : r.x, y: top ? r.y + r.depth : r.y };
  const width = Math.round(left ? fixed.x - pointer.x : pointer.x - fixed.x);
  const depth = Math.round(top ? fixed.y - pointer.y : pointer.y - fixed.y);
  // Crossing the fixed corner must not invert the identity of the four sides.
  if (width <= 0 || depth <= 0) return r;
  return {
    ...r,
    x: left ? fixed.x - width : fixed.x,
    y: top ? fixed.y - depth : fixed.y,
    width,
    depth,
  };
}

export function validateRoof(r: Roof, level: number) {
  roofCoverSchema.optional().parse(r.covering);
  roofBudgetSchema.optional().parse(r.budget);
  if (!r.name.trim() || r.name.trim().length > 100)
    throw new Error("Informe um nome com até 100 caracteres.");
  if (
    ![r.x, r.y].every(
      (n) => Number.isSafeInteger(n * 2) && Math.abs(n) <= LIMIT,
    )
  )
    throw new Error("Posição do telhado fora do limite do editor.");
  if (
    ![r.width, r.depth, r.pitch].every(
      (n) => Number.isSafeInteger(n) && n > 0 && n <= LIMIT,
    ) ||
    ![r.height, ...roofSides.map((s) => r.eaves[s])].every(
      (n) => Number.isSafeInteger(n) && n >= 0 && n <= LIMIT,
    )
  )
    throw new Error(
      "Dimensões e inclinação devem ser positivas; altura e beirais não negativos, dentro do limite do editor.",
    );
  if (
    !(r.kind === "shed"
      ? roofSides.includes(r.orientation as RoofSide)
      : r.kind === "gable"
        ? ["x", "y"].includes(r.orientation)
        : r.kind === "hip" && r.orientation === "auto")
  )
    throw new Error("Escolha tipo e orientação válidos para o telhado.");
  const box = roofBounds(r);
  if (
    ![box.x, box.y, box.x + box.width, box.y + box.height].every(
      (n) => Number.isFinite(n) && Math.abs(n) <= LIMIT,
    ) ||
    ![
      r.width,
      r.depth,
      box.width,
      box.height,
      r.x * 2,
      r.y * 2,
      (r.x + r.width) * 2,
      (r.y + r.depth) * 2,
    ].every((n) => Number.isSafeInteger(n * r.pitch))
  )
    throw new Error("Cobertura fora do limite numérico seguro.");
  const heights = roofFaces(r).flatMap((f) => f.points.map((p) => p.z + level));
  if (
    !heights.length ||
    heights.some((z) => !Number.isFinite(z) || Math.abs(z) > LIMIT)
  )
    throw new Error("Altura resultante fora do limite do editor.");
}
export function setRoof(
  doc: Project,
  roof: Roof | null,
  id = roof?.id,
): Project {
  if (roof) {
    const floor = doc.model.floors.find((f) => f.id === roof.floorId);
    if (!floor) throw new Error("Pavimento do telhado ausente.");
    validateRoof(roof, floor.level);
  }
  return {
    ...doc,
    model: {
      ...doc.model,
      measurements: roof
        ? doc.model.measurements
        : doc.model.measurements.map((m) => {
            if (m.mode !== "roof" || m.roofId !== id) return m;
            const orphan = { ...m };
            delete orphan.roofId;
            return orphan;
          }),
      roofs: roof
        ? (doc.model.roofs ?? []).some((r) => r.id === id)
          ? (doc.model.roofs ?? []).map((r) =>
              r.id === id ? structuredClone(roof) : r,
            )
          : [...(doc.model.roofs ?? []), structuredClone(roof)]
        : (doc.model.roofs ?? []).filter((r) => r.id !== id),
    },
  };
}

export function snapRoofPoint(
  doc: Project,
  floorId: string,
  p: Point,
  tolerance: number,
) {
  const result = {
    x: snap(p.x, doc.project.base.width),
    y: snap(p.y, doc.project.base.width),
  };
  let snapped = false;
  for (const axis of ["x", "y"] as const) {
    let distance = tolerance;
    for (const wall of doc.model.walls.filter((w) => w.floorId === floorId)) {
      const b = bounds(wall, doc.project.base.width);
      const orth = axis === "x" ? "y" : "x";
      if (
        p[orth] < b[orth] - tolerance ||
        p[orth] > b[orth] + (orth === "x" ? b.width : b.height) + tolerance
      )
        continue;
      for (const value of [
        b[axis],
        b[axis] + (axis === "x" ? b.width : b.height),
      ]) {
        if (Math.abs(p[axis] - value) < distance) {
          result[axis] = value;
          distance = Math.abs(p[axis] - value);
          snapped = true;
        }
      }
    }
  }
  return { point: result, snapped };
}

/** Visible projected face edges, splitting at every projected vertex. */
export function roofProfile(r: Roof, axis: "x" | "y", inverted: boolean) {
  const faces = roofFaces(r),
    orth = axis === "x" ? "y" : "x";
  const edges = faces.flatMap((f) =>
    f.points.map((p, i) => [p, f.points[(i + 1) % f.points.length]] as const),
  );
  const cuts = [...new Set(edges.flatMap((e) => e.map((p) => p[axis])))].sort(
    (a, b) => a - b,
  );
  const segments: { a: Point; b: Point }[] = [];
  const seen = new Set<string>();
  for (const [a, b] of edges) {
    if (Math.abs(a[axis] - b[axis]) < 1e-7) continue;
    const low = Math.min(a[axis], b[axis]),
      high = Math.max(a[axis], b[axis]);
    const xs = cuts.filter((x) => x >= low - 1e-7 && x <= high + 1e-7);
    for (let i = 1; i < xs.length; i++) {
      const u = xs[i - 1],
        v = xs[i],
        mid = (u + v) / 2;
      const at = (t: number) => {
        const k = (t - a[axis]) / (b[axis] - a[axis]);
        return {
          depth: a[orth] + k * (b[orth] - a[orth]),
          z: a.z + k * (b.z - a.z),
        };
      };
      const sample = at(mid);
      let hidden = false;
      for (const face of faces) {
        const crossings: number[] = [];
        face.points.forEach((p, j) => {
          const q = face.points[(j + 1) % face.points.length];
          if (
            (p[axis] <= mid && q[axis] > mid) ||
            (q[axis] <= mid && p[axis] > mid)
          )
            crossings.push(
              p[orth] +
                ((q[orth] - p[orth]) * (mid - p[axis])) / (q[axis] - p[axis]),
            );
        });
        if (crossings.length < 2) continue;
        const lo = Math.min(...crossings),
          hi = Math.max(...crossings);
        const slope = orth === "x" ? face.a : face.b;
        const fixed =
          axis === "x" ? face.a * mid + face.c : face.b * mid + face.c;
        if (Math.abs(slope) > 1e-12) {
          const depth = (sample.z - fixed) / slope;
          if (
            depth >= lo - 1e-6 &&
            depth <= hi + 1e-6 &&
            (inverted
              ? depth > sample.depth + 1e-6
              : depth < sample.depth - 1e-6)
          )
            hidden = true;
        } else if (
          Math.abs(sample.z - fixed) < 1e-6 &&
          (inverted ? hi > sample.depth + 1e-6 : lo < sample.depth - 1e-6)
        )
          hidden = true;
      }
      const start = { x: u, y: at(u).z },
        end = { x: v, y: at(v).z };
      const key = [u, start.y, v, end.y].map((n) => n.toFixed(5)).join(":");
      if (!hidden && !seen.has(key)) {
        seen.add(key);
        segments.push({ a: start, b: end });
      }
    }
  }
  return segments;
}
