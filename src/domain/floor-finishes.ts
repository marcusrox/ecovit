import { LIMIT, type EditableProject, type Point } from "./project";
import { ringEdges, validateRing } from "./slabs";
import { finishPattern } from "./floor-finish-catalog";

export type FloorFinish = {
  id: string;
  floorId: string;
  contour: Point[];
  screedThickness: number;
  finishThickness: number;
  pieceLength: number;
  pieceWidth: number;
  patternId: string;
  offset: number;
};
export function finishLevels(finish: FloorFinish, floorLevel: number) {
  const bottom = floorLevel + finish.offset;
  const screedTop = bottom + finish.screedThickness;
  return { bottom, screedTop, top: screedTop + finish.finishThickness };
}
function intervals(ring: Point[], y: number): [number, number][] {
  const xs = ringEdges(ring)
    .filter(
      ([a, b]) =>
        a.x === b.x && y > Math.min(a.y, b.y) && y < Math.max(a.y, b.y),
    )
    .map(([a]) => a.x)
    .sort((a, b) => a - b);
  return xs.filter((_, i) => i % 2 === 0).map((x, i) => [x, xs[i * 2 + 1]]);
}
/** Compare open interiors by horizontal bands; shared edges are permitted. */
export function ringsOverlap(a: Point[], b: Point[]) {
  const ys = [...new Set([...a, ...b].map((p) => p.y))].sort((x, y) => x - y);
  return ys.slice(1).some((y, i) => {
    const mid = (ys[i] + y) / 2;
    return intervals(a, mid).some(([l, r]) =>
      intervals(b, mid).some(([u, v]) => Math.max(l, u) < Math.min(r, v)),
    );
  });
}
export function ringContained(inner: Point[], outer: Point[]) {
  const ys = [...new Set([...inner, ...outer].map((p) => p.y))].sort(
    (a, b) => a - b,
  );
  return ys.slice(1).every((y, i) => {
    const mid = (ys[i] + y) / 2;
    const outside = intervals(outer, mid);
    return intervals(inner, mid).every(([l, r]) =>
      outside.some(([u, v]) => l >= u && r <= v),
    );
  });
}
export function validateFloorFinishes(doc: EditableProject) {
  const finishes = doc.model.floorFinishes ?? [];
  for (const f of finishes) {
    const floor = doc.model.floors.find((p) => p.id === f.floorId);
    if (!floor) throw Error("Pavimento do piso ausente.");
    validateRing(f.contour, doc.project.base.width);
    if (
      ![
        f.screedThickness,
        f.finishThickness,
        f.pieceLength,
        f.pieceWidth,
      ].every((n) => Number.isSafeInteger(n) && n > 0 && n <= LIMIT)
    )
      throw Error(
        "Espessuras e dimensões das peças devem ser positivas e respeitar a precisão do editor.",
      );
    if (
      !Number.isSafeInteger(f.offset) ||
      Math.abs(f.offset) > LIMIT ||
      !Object.values(finishLevels(f, floor.level)).every(
        (n) => Number.isSafeInteger(n) && Math.abs(n) <= LIMIT,
      )
    )
      throw Error("Nível do piso fora do limite do editor.");
    if (!finishPattern(f.patternId))
      throw Error("Padrão de piso desconhecido.");
    const slab = doc.model.slabs.find((s) => s.floorId === f.floorId);
    if (
      slab &&
      (!ringContained(f.contour, slab.contour) ||
        slab.openings.some((o) => ringsOverlap(f.contour, o.contour)))
    )
      throw Error(
        "O piso deve ficar dentro da área da laje, sem cobrir suas aberturas.",
      );
    if (
      finishes.some(
        (other) =>
          other.id !== f.id &&
          other.floorId === f.floorId &&
          ringsOverlap(f.contour, other.contour),
      )
    )
      throw Error("Pisos do mesmo pavimento não podem se sobrepor.");
  }
}
export function putFloorFinish<T extends EditableProject>(
  doc: T,
  finish: FloorFinish,
): T {
  const result = {
    ...doc,
    model: {
      ...doc.model,
      floorFinishes: doc.model.floorFinishes?.some((f) => f.id === finish.id)
        ? doc.model.floorFinishes.map((f) => (f.id === finish.id ? finish : f))
        : [...(doc.model.floorFinishes ?? []), finish],
    },
  };
  validateFloorFinishes(result);
  return result;
}
export function removeFloorFinish<T extends EditableProject>(
  doc: T,
  id: string,
): T {
  return {
    ...doc,
    model: {
      ...doc.model,
      floorFinishes: (doc.model.floorFinishes ?? []).filter((p) => p.id !== id),
    },
  };
}
