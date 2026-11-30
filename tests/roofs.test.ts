import { expect, it } from "vitest";
import {
  createProject,
  LIMIT,
  makeWall,
  remember,
  travel,
} from "../src/domain/project";
import {
  roofFaces,
  roofHeight,
  roofBounds,
  rotateRoof,
  resizeRoofCorner,
  setRoof,
  snapRoofPoint,
  validateRoof,
  roofProfile,
  type Roof,
} from "../src/domain/roofs";
import {
  duplicateFloor,
  removeFloor,
  editFloor,
  mergeFloorView,
} from "../src/domain/floors";
import { floorView } from "../src/domain/composition";
import {
  importedCopy,
  parseFile,
  serializeFile,
  validateProject,
} from "../src/persistence/document";
import { dehydrate, hydrate } from "../src/persistence/remote-document";
const project = () =>
  createProject("Telhados", { length: 2500, width: 1250, height: 700 });
export const fixtureRoof = (floorId: string): Roof => ({
  id: crypto.randomUUID(),
  floorId,
  name: "Telhado 1",
  x: 0,
  y: 0,
  width: 80000,
  depth: 60000,
  kind: "hip",
  orientation: "auto",
  height: 30000,
  pitch: 2500,
  eaves: { left: 6000, right: 6000, top: 6000, bottom: 6000 },
});
const area = (points: { x: number; y: number }[]) =>
  Math.abs(
    points.reduce((sum, p, i) => {
      const q = points[(i + 1) % points.length];
      return sum + p.x * q.y - q.x * p.y;
    }, 0),
  ) / 2;
it.each([0, 1, 2, 3])(
  "T-046 revisão: alça %s preserva canto oposto após giro com coordenadas fracionárias",
  (corner) => {
    const r = rotateRoof({ ...fixtureRoof("f"), width: 40001, depth: 30000 });
    const left = corner === 0 || corner === 3,
      top = corner < 2;
    const fixed = {
      x: left ? r.x + r.width : r.x,
      y: top ? r.y + r.depth : r.y,
    };
    const pointer = {
      x: left ? r.x - 1250.5 : r.x + r.width + 1250.5,
      y: top ? r.y - 1250.5 : r.y + r.depth + 1250.5,
    };
    const next = resizeRoofCorner(r, corner, pointer);
    expect(Number.isInteger(next.width)).toBe(true);
    expect(Number.isInteger(next.depth)).toBe(true);
    expect(left ? next.x + next.width : next.x).toBe(fixed.x);
    expect(top ? next.y + next.depth : next.y).toBe(fixed.y);
    expect(next.eaves).toEqual(r.eaves);
    expect(() => validateRoof(next, 0)).not.toThrow();
  },
);
it.each([0, 1, 2, 3])(
  "T-046 revisão: alça %s não inverte os lados ao ultrapassar o canto fixo",
  (corner) => {
    const r = fixtureRoof("f");
    const left = corner === 0 || corner === 3,
      top = corner < 2;
    const pointer = {
      x: left ? r.x + r.width + 1 : r.x - 1,
      y: top ? r.y + r.depth + 1 : r.y - 1,
    };
    expect(resizeRoofCorner(r, corner, pointer)).toBe(r);
  },
);
it("T-046 calcula uma e duas águas pelos exemplos independentes de inclinação", () => {
  const r = {
    ...fixtureRoof("f"),
    width: 40000,
    depth: 30000,
    kind: "shed" as const,
    orientation: "left" as const,
  };
  expect(roofHeight(r, { x: 40000, y: 0 })).toBe(40000);
  expect(roofHeight(r, { x: -6000, y: 0 })).toBe(28500);
  const g = { ...r, kind: "gable" as const, orientation: "y" as const };
  expect(roofHeight(g, { x: 20000, y: 10000 })).toBe(35000);
  expect(roofHeight(g, { x: 0, y: 10000 })).toBe(30000);
  expect(roofHeight({ ...g, orientation: "x" }, { x: 0, y: 15000 })).toBe(
    33750,
  );
});
it("T-046 quatro águas mantém cumeeira e cobre sem lacunas com beirais assimétricos", () => {
  const r = fixtureRoof("f"),
    asym = { ...r, eaves: { left: 0, right: 8000, top: 4000, bottom: 2000 } };
  for (const candidate of [r, asym]) {
    const faces = roofFaces(candidate),
      box = roofBounds(candidate);
    expect(faces).toHaveLength(4);
    expect(faces.reduce((sum, f) => sum + area(f.points), 0)).toBeCloseTo(
      box.width * box.height,
      2,
    );
    expect(Math.max(...faces.flatMap((f) => f.points.map((p) => p.z)))).toBe(
      37500,
    );
    for (const f of faces)
      for (const p of f.points)
        expect(p.z).toBeCloseTo(roofHeight(candidate, p), 6);
  }
  expect(roofHeight(asym, { x: 0, y: -4000 })).toBe(29000);
  expect(roofHeight(asym, { x: 88000, y: -4000 })).toBe(28000);
  expect(roofHeight(r, { x: -6000, y: -6000 })).toBe(28500);
});
it("T-046 base quadrada tem ápice comum e quatro faces", () => {
  const r = { ...fixtureRoof("f"), width: 60000 };
  expect(roofFaces(r)).toHaveLength(4);
  for (const f of roofFaces(r))
    expect(
      f.points.some((p) => p.x === 30000 && p.y === 30000 && p.z === 37500),
    ).toBe(true);
});
it.each(["shed", "gable", "hip"] as const)(
  "T-046 giro exato restaura %s com dimensões ímpares e beirais distintos",
  (kind) => {
    const r = {
      ...fixtureRoof("f"),
      kind,
      orientation:
        kind === "shed"
          ? ("left" as const)
          : kind === "gable"
            ? ("y" as const)
            : ("auto" as const),
      x: 1250,
      y: -700,
      width: 40001,
      depth: 30000,
      eaves: { left: 0, top: 100, right: 200, bottom: 300 },
    };
    let next = rotateRoof(r);
    expect(next.x % 1).not.toBe(0);
    expect(next.eaves).toEqual({ left: 300, top: 0, right: 100, bottom: 200 });
    expect(next.x + next.width / 2).toBe(r.x + r.width / 2);
    for (let i = 0; i < 3; i++) next = rotateRoof(next);
    expect(next).toEqual(r);
  },
);
it("T-046 valida entradas e alturas derivadas sem restrição física de beiral", () => {
  const r = fixtureRoof("f");
  expect(() => validateRoof({ ...r, height: 0 }, 0)).not.toThrow();
  for (const patch of [
    { pitch: 0 },
    { width: 0 },
    { height: -1 },
    { pitch: 1.2 },
    { orientation: "x" },
    { x: 0.25 },
    { eaves: { ...r.eaves, left: -1 } },
    { x: LIMIT },
    { height: LIMIT },
  ])
    expect(() => validateRoof({ ...r, ...patch } as Roof, 0)).toThrow();
  expect(() =>
    validateRoof({ ...r, pitch: LIMIT, width: LIMIT, depth: LIMIT }, 0),
  ).toThrow();
  expect(() =>
    validateRoof(
      {
        ...r,
        x: LIMIT - 1,
        width: 1,
        depth: 1,
        height: 0,
        pitch: LIMIT,
        eaves: { left: 0, right: 0, top: 0, bottom: 0 },
      },
      0,
    ),
  ).toThrow("numérico seguro");
});
it("T-046 perfis mudam por direção/sentido e conservam intenção", () => {
  const r = {
      ...fixtureRoof("f"),
      eaves: { left: 0, right: 8000, top: 4000, bottom: 2000 },
    },
    before = structuredClone(r);
  const x = roofProfile(r, "x", false),
    opposite = roofProfile(r, "x", true),
    y = roofProfile(r, "y", false);
  expect(x.length).toBeGreaterThan(0);
  expect(opposite.length).toBeGreaterThan(0);
  expect(x).not.toEqual(y);
  expect(x).not.toEqual(opposite);
  expect(r).toEqual(before);
});
it("T-046 encaixe em face/canto de parede prevalece sobre malha", () => {
  const d = project(),
    f = d.model.floors[0];
  d.model.walls = [
    makeWall({ x: 0, y: 0 }, { x: 10000, y: 0 }, 1250, f.id, 28000, -1)!,
  ];
  const b = roofBounds(fixtureRoof(f.id));
  expect(b.width).toBe(92000);
  expect(snapRoofPoint(d, f.id, { x: 10020, y: -1230 }, 100)).toEqual({
    point: { x: 10000, y: -1250 },
    snapped: true,
  });
  expect(snapRoofPoint(d, f.id, { x: 5040, y: 5030 }, 100)).toEqual({
    point: { x: 5000, y: 5000 },
    snapped: false,
  });
});
it("T-046 contrato de formatos: arquivo, cópia, transporte, legados e rejeição de telhado em envelope anterior", () => {
  const d = project(),
    r = rotateRoof({ ...fixtureRoof(d.model.floors[0].id), width: 80001 });
  const next = setRoof(d, r);
  expect(parseFile(serializeFile(next).text)).toEqual(next);
  expect(hydrate(dehydrate(next, {}), {})).toEqual(next);
  const copy = importedCopy(next);
  copy.model.roofs![0].eaves.left = 99;
  expect(next.model.roofs![0].eaves.left).not.toBe(99);
  expect(() => validateProject({ ...next, schemaVersion: 40 })).toThrow(
    "telhados em formato anterior",
  );
  const old = { ...structuredClone(d), schemaVersion: 40 };
  delete old.model.roofs;
  expect(validateProject(old).model.roofs).toEqual([]);
  expect(() =>
    validateProject({
      ...next,
      model: { ...next.model, roofs: [r, { ...r }] },
    }),
  ).toThrow("duplicados");
  expect(() =>
    validateProject({
      ...next,
      model: { ...next.model, roofs: [{ ...r, floorId: crypto.randomUUID() }] },
    }),
  ).toThrow("pavimento ausente");
});
it("T-046 formato e cópia de pavimento conservam telhados independentes, cota, exclusão e histórico", () => {
  const d = project(),
    floor = d.model.floors[0],
    r = fixtureRoof(floor.id),
    a = setRoof(d, r);
  const copy = duplicateFloor(a, floor.id, 28000, "Superior"),
    other = copy.model.floors[1];
  expect(copy.model.roofs).toHaveLength(2);
  expect(copy.model.roofs![1].id).not.toBe(r.id);
  copy.model.roofs![1].eaves.left = 0;
  expect(a.model.roofs![0].eaves.left).toBe(6000);
  const changed = editFloor(copy, other.id, { level: 56000 });
  expect(changed.model.roofs).toEqual(copy.model.roofs);
  const removed = removeFloor(changed, other.id);
  expect(removed.model.roofs).toHaveLength(1);
  expect(
    travel(remember({ past: [], future: [] }, changed), removed)!.doc.model
      .roofs,
  ).toHaveLength(2);
  const local = floorView(copy, other.id);
  const roof = local.model.roofs![0];
  const merged = mergeFloorView(copy, {
    ...local,
    model: { ...local.model, roofs: [{ ...roof, height: 40000 }] },
  });
  expect(merged.model.roofs!.find((n) => n.id === r.id)).toEqual(r);
  expect(merged.model.roofs!.find((n) => n.id === roof.id)!.height).toBe(40000);
});
