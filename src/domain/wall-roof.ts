import {
  bounds,
  length,
  LIMIT,
  type Project,
  type LocalProject,
  type Wall,
} from "./project";
import { roofBounds, roofPlanes, type Roof } from "./roofs";

/** Integer affine numerators in local wall coordinates; heights divide by 20000.
 * This preserves roof pitches and half-unit roof origins without sampling the roof. */
export type WallRoof = {
  mode: "steps" | "cut";
  roofId?: string;
  lines: { slope: number; intercept: number }[];
};
export type ProfilePoint = { s: number; z: number };
export class RoofFitError extends Error {}
const divisor = 20000;
const safe = (n: bigint) => {
  if (
    n > BigInt(Number.MAX_SAFE_INTEGER) ||
    n < -BigInt(Number.MAX_SAFE_INTEGER)
  )
    throw new Error("Perfil de fechamento fora da precisão numérica segura.");
  return Number(n);
};
export const wallPosition = (w: Wall, p: { x: number; y: number }) =>
  w.a.y === w.b.y ? p.x - Math.min(w.a.x, w.b.x) : p.y - Math.min(w.a.y, w.b.y);
export function wallTop(w: Wall, s: number): number {
  return w.roofCompletion
    ? Math.min(
        ...w.roofCompletion.lines.map(
          (l) => (l.slope * s + l.intercept) / divisor,
        ),
      )
    : w.height;
}
export function wallProfile(w: Wall, from = 0, to = length(w)): ProfilePoint[] {
  const lines = w.roofCompletion?.lines ?? [
    { slope: 0, intercept: w.height * divisor },
  ];
  const cuts = new Set([from, to]);
  for (const a of lines)
    for (const b of lines) {
      if (a.slope === b.slope) continue;
      const s = (b.intercept - a.intercept) / (a.slope - b.slope);
      if (s > from && s < to) cuts.add(s);
    }
  return [...cuts].sort((a, b) => a - b).map((s) => ({ s, z: wallTop(w, s) }));
}
export const wallMaximum = (w: Wall) =>
  w.roofCompletion ? Math.max(...wallProfile(w).map((p) => p.z)) : w.height;
export const wallMinimum = (w: Wall, from = 0, to = length(w)) =>
  Math.min(wallTop(w, from), wallTop(w, to));

export function fitWallToRoof(
  w: Wall,
  roof: Roof,
  thickness: number,
  mode: WallRoof["mode"],
): WallRoof {
  if (roof.floorId !== w.floorId)
    throw new RoofFitError("Escolha um telhado do mesmo pavimento.");
  const b = bounds(w, thickness),
    r = roofBounds(roof);
  if (
    b.x < r.x ||
    b.y < r.y ||
    b.x + b.width > r.x + r.width ||
    b.y + b.height > r.y + r.height
  )
    throw new RoofFitError(
      "O telhado deve cobrir toda a extensão e espessura da parede.",
    );
  const horizontal = w.a.y === w.b.y;
  const lines = roofPlanes(roof)
    .map((plane) => {
      const side = plane.side;
      const increasing = side === "left" || side === "top";
      const xAxis = side === "left" || side === "right";
      const along = horizontal === xAxis;
      const coordinate = xAxis ? b.x : b.y;
      const extent = xAxis ? b.width : b.height;
      const low = xAxis ? roof.x : roof.y;
      const high = low + (xAxis ? roof.width : roof.depth);
      const start = along || increasing ? coordinate : coordinate + extent;
      const delta2 = Math.round(2 * (increasing ? start - low : high - start));
      return {
        slope: along ? (increasing ? 2 : -2) * roof.pitch : 0,
        intercept: safe(
          BigInt(roof.height) * 20000n + BigInt(roof.pitch) * BigInt(delta2),
        ),
      };
    })
    .sort((a, b) => a.slope - b.slope || a.intercept - b.intercept);
  const completion: WallRoof = { mode, roofId: roof.id, lines };
  const candidate = { ...w, roofCompletion: completion };
  if (wallMinimum(candidate) < w.height)
    throw new RoofFitError(
      "A face inferior do telhado não pode ficar abaixo da altura original da parede.",
    );
  return completion;
}

export function validateWallRoof(doc: Project, wall: Wall) {
  const c = wall.roofCompletion;
  if (!c) return;
  if (
    !c.lines.length ||
    c.lines.length > 4 ||
    !["steps", "cut"].includes(c.mode)
  )
    throw new Error("Complemento de parede inválido.");
  for (const l of c.lines) {
    if (
      ![l.slope, l.intercept].every(Number.isSafeInteger) ||
      Math.abs(l.slope) > LIMIT * 2
    )
      throw new Error("Plano de fechamento inválido.");
    safe(BigInt(l.slope) * BigInt(length(wall)) + BigInt(l.intercept));
  }
  const floor = doc.model.floors.find((f) => f.id === wall.floorId)!;
  if (
    wallMinimum(wall) < wall.height ||
    !wallProfile(wall).every(
      (p) => Number.isFinite(p.z) && Math.abs(floor.level + p.z) <= LIMIT,
    )
  )
    throw new Error(
      "Perfil de parede fora dos limites ou abaixo da altura original.",
    );
  if (c.roofId) {
    const roof = doc.model.roofs?.find((r) => r.id === c.roofId);
    if (!roof) throw new Error("Referência de telhado da parede ausente.");
    const expected = fitWallToRoof(wall, roof, doc.project.base.width, c.mode);
    if (JSON.stringify(expected.lines) !== JSON.stringify(c.lines))
      throw new Error("Perfil da parede não corresponde ao telhado vinculado.");
  }
}

const geometry = (w: Wall) =>
  JSON.stringify([w.a, w.b, w.side, w.height, w.floorId]);
const roofGeometry = (r: Roof) =>
  JSON.stringify([
    r.x,
    r.y,
    r.width,
    r.depth,
    r.height,
    r.pitch,
    r.kind,
    r.orientation,
    r.eaves,
  ]);
export function reconcileWallRoofs(
  previous: Project,
  next: Project,
  allowCopiedWalls = false,
): Project {
  let changed = false;
  const walls = next.model.walls.map((wall) => {
    const old = previous.model.walls.find((w) => w.id === wall.id);
    const c = wall.roofCompletion;
    if (!c) return wall;
    const remove = () => {
      changed = true;
      const { roofCompletion: ignored, ...rest } = wall;
      void ignored;
      return rest;
    };
    if (!old && !allowCopiedWalls) return remove();
    if (old && geometry(old) !== geometry(wall)) return remove();
    if (!c.roofId || !old?.roofCompletion?.roofId) return wall;
    const before = previous.model.roofs?.find((r) => r.id === c.roofId);
    const after = next.model.roofs?.find((r) => r.id === c.roofId);
    if (!after) return remove();
    if (!before || roofGeometry(before) === roofGeometry(after)) return wall;
    try {
      const roofCompletion = fitWallToRoof(
        wall,
        after,
        next.project.base.width,
        c.mode,
      );
      changed = true;
      return { ...wall, roofCompletion };
    } catch (e) {
      if (!(e instanceof RoofFitError)) throw e;
      changed = true;
      return {
        ...wall,
        roofCompletion: { mode: c.mode, lines: structuredClone(c.lines) },
      };
    }
  });
  return changed ? { ...next, model: { ...next.model, walls } } : next;
}

/** The cut polygon uses local longitudinal distance and floor-relative height. */
export function clipProfile(
  points: ProfilePoint[],
  from: number,
  to: number,
  bottom: number,
  top: number,
): ProfilePoint[] {
  let polygon = [
    { s: from, z: bottom },
    { s: to, z: bottom },
    { s: to, z: top },
    { s: from, z: top },
  ];
  // Lower envelopes are concave, hence clipping against each affine segment is exact.
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    const slope = (b.z - a.z) / (b.s - a.s);
    const value = (p: ProfilePoint) => a.z + slope * (p.s - a.s) - p.z;
    const result: ProfilePoint[] = [];
    for (let j = 0; j < polygon.length; j++) {
      const p = polygon[j],
        q = polygon[(j + 1) % polygon.length];
      const dp = value(p),
        dq = value(q);
      if (dp >= 0) result.push(p);
      if (dp < 0 !== dq < 0) {
        const t = dp / (dp - dq);
        result.push({ s: p.s + t * (q.s - p.s), z: p.z + t * (q.z - p.z) });
      }
    }
    polygon = result;
    if (polygon.length < 3) return [];
  }
  return polygon;
}
export function profileArea(p: ProfilePoint[]) {
  return (
    Math.abs(
      p.reduce((n, a, i) => {
        const b = p[(i + 1) % p.length];
        return n + a.s * b.z - b.s * a.z;
      }, 0),
    ) / 2
  );
}

export function wallEffectiveProfile(
  w: Wall,
  doc: { generated: Project["generated"] | LocalProject["generated"] },
): ProfilePoint[] {
  if (w.roofCompletion?.mode !== "steps") return wallProfile(w);
  const output =
    doc.generated &&
    ("floors" in doc.generated
      ? doc.generated.floors.find((f) => f.floorId === w.floorId)
      : doc.generated);
  const pieces =
    output?.courses.flatMap((r) =>
      r.pieces
        .filter((p) => p.wallIds.includes(w.id))
        .map((p) => ({ p, top: r.top })),
    ) ?? [];
  const axis = w.a.y === w.b.y ? "x" : "y",
    start = Math.min(w.a[axis], w.b[axis]),
    end = length(w);
  const cuts = [
    ...new Set([
      0,
      end,
      ...pieces.flatMap(({ p }) => [
        Math.max(0, p[axis] - start),
        Math.min(end, p[axis] - start + (axis === "x" ? p.width : p.height)),
      ]),
    ]),
  ].sort((a, b) => a - b);
  return cuts.slice(1).flatMap((to, i) => {
    const from = cuts[i],
      mid = (from + to) / 2;
    const z = Math.max(
      w.height,
      ...pieces
        .filter(
          ({ p }) =>
            p[axis] - start <= mid &&
            p[axis] - start + (axis === "x" ? p.width : p.height) > mid,
        )
        .map((p) => p.top),
    );
    return [
      { s: from, z },
      { s: to, z },
    ];
  });
}

export type ProfileArea = { n: bigint; d: bigint };
export const profileGcd = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a || 1n;
};
const fraction = (n: bigint, d = 1n): ProfileArea => {
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = profileGcd(n, d);
  return { n: n / g, d: d / g };
};
const add = (a: ProfileArea, b: ProfileArea) =>
  fraction(a.n * b.d + b.n * a.d, a.d * b.d);
const multiply = (a: ProfileArea, b: ProfileArea) =>
  fraction(a.n * b.n, a.d * b.d);
const compare = (a: ProfileArea, b: ProfileArea) =>
  a.n * b.d < b.n * a.d ? -1 : a.n * b.d > b.n * a.d ? 1 : 0;

/** Exact area in project units squared. No intermediate rounding at roof ridges. */
export function wallGrossArea(
  w: Wall,
  doc: Parameters<typeof wallEffectiveProfile>[1],
): ProfileArea {
  if (!w.roofCompletion) return fraction(BigInt(length(w)) * BigInt(w.height));
  if (w.roofCompletion.mode === "steps") {
    const p = wallEffectiveProfile(w, doc);
    let n = 0n;
    for (let i = 1; i < p.length; i++)
      n += BigInt(p[i].s - p[i - 1].s) * BigInt(p[i].z + p[i - 1].z);
    return fraction(n, 2n);
  }
  const lines = w.roofCompletion.lines;
  const cuts = new Map<string, ProfileArea>();
  const put = (r: ProfileArea) => {
    if (r.n >= 0n && r.n <= BigInt(length(w)) * r.d)
      cuts.set(`${r.n}/${r.d}`, r);
  };
  put(fraction(0n));
  put(fraction(BigInt(length(w))));
  for (const a of lines)
    for (const b of lines)
      if (a.slope !== b.slope)
        put(
          fraction(
            BigInt(b.intercept) - BigInt(a.intercept),
            BigInt(a.slope) - BigInt(b.slope),
          ),
        );
  const points = [...cuts.values()].sort(compare);
  const height = (l: (typeof lines)[number], s: ProfileArea) =>
    fraction(BigInt(l.slope) * s.n + BigInt(l.intercept) * s.d, 20000n * s.d);
  let area = fraction(0n);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      mid = multiply(add(a, b), fraction(1n, 2n));
    const line = lines.reduce((best, l) =>
      compare(height(l, mid), height(best, mid)) < 0 ? l : best,
    );
    const width = fraction(b.n * a.d - a.n * b.d, b.d * a.d);
    area = add(
      area,
      multiply(
        multiply(add(height(line, a), height(line, b)), width),
        fraction(1n, 2n),
      ),
    );
  }
  return area;
}

export function pieceRange(
  p: { cut?: { polygon: ProfilePoint[] } },
  s: number,
  bottom: number,
  top: number,
) {
  if (!p.cut) return { bottom, top };
  const polygon = p.cut.polygon;
  const values: number[] = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i],
      b = polygon[(i + 1) % polygon.length];
    if (s < Math.min(a.s, b.s) || s > Math.max(a.s, b.s)) continue;
    if (a.s === b.s) {
      values.push(a.z, b.z);
      continue;
    }
    values.push(a.z + (b.z - a.z) * ((s - a.s) / (b.s - a.s)));
  }
  return values.length
    ? { bottom: Math.min(...values), top: Math.max(...values) }
    : null;
}
