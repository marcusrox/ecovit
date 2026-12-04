import { afterEach, expect, it, vi } from "vitest";
vi.mock("../src/persistence/remote", () => ({
  forgetProject: vi.fn(),
  pendingErrorKind: () => "falhou",
  saveProject: vi.fn().mockResolvedValue({
    projectId: "test",
    revision: "1",
    operationId: "test",
  }),
  loadProject: vi.fn(),
}));
import { createProject, LIMIT } from "../src/domain/project";
import {
  finishLevels,
  putFloorFinish,
  ringsOverlap,
  ringContained,
  validateFloorFinishes,
  type FloorFinish,
} from "../src/domain/floor-finishes";
import { FLOOR_FINISH_PATTERNS } from "../src/domain/floor-finish-catalog";
import {
  duplicateFloor,
  mergeFloorView,
  removeFloor,
  editFloor,
  addFloor,
} from "../src/domain/floors";
import {
  parseFile,
  serializeFile,
  validateProject,
  importedCopy,
} from "../src/persistence/files";
import { CURRENT_PROJECT_FORMAT } from "../src/domain/project-format";
import { constructionView } from "../src/domain/construction-view";
import { constructionGeometry } from "../src/editor/three/ConstructionScene";
import { useStore } from "../src/state/store";
import { saveProject } from "../src/persistence/remote";
import * as engine from "../src/domain/composition";
import { floorView } from "../src/domain/composition";
const rect = (x: number, y: number, w: number, h: number) => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
];
function fixture() {
  const doc = createProject("Pisos", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  const finish: FloorFinish = {
    id: crypto.randomUUID(),
    floorId: doc.model.floors[0].id,
    contour: rect(0, 0, 10000, 10000),
    screedThickness: 300,
    finishThickness: 200,
    pieceLength: 6000,
    pieceWidth: 3000,
    offset: 0,
    patternId: FLOOR_FINISH_PATTERNS[0].id,
  };
  return { doc: putFloorFinish(doc, finish), finish };
}
afterEach(() => {
  useStore.getState().close();
  vi.restoreAllMocks();
  vi.mocked(saveProject).mockReset().mockResolvedValue({
    projectId: "test",
    revision: "1",
    operationId: "test",
  });
});

it("catálogo nativo contém 30 opções estáveis, variadas e com fonte", () => {
  expect(FLOOR_FINISH_PATTERNS).toHaveLength(30);
  expect(new Set(FLOOR_FINISH_PATTERNS.map((p) => p.id)).size).toBe(30);
  expect(new Set(FLOOR_FINISH_PATTERNS.map((p) => p.family)).size).toBe(6);
  expect(
    FLOOR_FINISH_PATTERNS.every(
      (p) => p.name && p.reference && p.source.startsWith("https://"),
    ),
  ).toBe(true);
});
it("cotas derivadas preservam 3 cm + 2 cm e deslocamento de ambas as camadas", () => {
  const { finish } = fixture();
  expect(finishLevels(finish, 0)).toEqual({
    bottom: 0,
    screedTop: 300,
    top: 500,
  });
  expect(finishLevels({ ...finish, offset: 1000 }, 28000)).toEqual({
    bottom: 29000,
    screedTop: 29300,
    top: 29500,
  });
  expect(finishLevels({ ...finish, offset: -500 }, 0)).toEqual({
    bottom: -500,
    screedTop: -200,
    top: 0,
  });
});
it("geometria concava, contenção e bordas compartilhadas sem sobreposição", () => {
  const l = [
    { x: 0, y: 0 },
    { x: 20000, y: 0 },
    { x: 20000, y: 5000 },
    { x: 5000, y: 5000 },
    { x: 5000, y: 20000 },
    { x: 0, y: 20000 },
  ];
  expect(ringContained(rect(0, 0, 5000, 20000), l)).toBe(true);
  expect(ringContained(rect(0, 0, 10000, 10000), l)).toBe(false);
  expect(ringsOverlap(l, rect(5000, 5000, 10000, 10000))).toBe(false);
  expect(ringsOverlap(l, rect(3750, 5000, 10000, 10000))).toBe(true);
  const { doc, finish } = fixture();
  const adjacent = {
    ...finish,
    id: crypto.randomUUID(),
    contour: rect(10000, 0, 10000, 10000),
  };
  expect(putFloorFinish(doc, adjacent).model.floorFinishes).toHaveLength(2);
  expect(() =>
    putFloorFinish(doc, {
      ...adjacent,
      offset: 5000,
      contour: rect(8750, 0, 10000, 10000),
    }),
  ).toThrow(/sobrepor/);
});
it("piso não ultrapassa laje, concavidade ou abertura e mudar laje não apaga piso", async () => {
  const { doc, finish } = fixture();
  doc.model.slabs = [
    {
      id: crypto.randomUUID(),
      floorId: finish.floorId,
      thickness: 2100,
      contour: rect(0, 0, 20000, 20000),
      openings: [],
    },
  ];
  validateFloorFinishes(doc);
  expect(() =>
    putFloorFinish(doc, { ...finish, contour: rect(-1250, 0, 10000, 10000) }),
  ).toThrow(/dentro/);
  const withHole = structuredClone(doc);
  withHole.model.slabs[0].openings = [
    { id: crypto.randomUUID(), contour: rect(2500, 2500, 2500, 2500) },
  ];
  expect(() => validateProject(withHole)).toThrow(/aberturas/);
  await useStore.getState().open(doc, true);
  const before = useStore.getState().doc!;
  await useStore.getState().commit(
    {
      ...before,
      model: {
        ...before.model,
        slabs: [{ ...before.model.slabs[0], contour: rect(0, 0, 5000, 5000) }],
      },
    },
    "slab",
  );
  expect(useStore.getState().doc).toEqual(before);
});
it("contrato de formatos: migração, round-trip, cópias e piso órfão/inválido", () => {
  const { doc, finish } = fixture();
  const round = parseFile(serializeFile(doc).text);
  expect(round.model.floorFinishes).toEqual([finish]);
  expect(round.schemaVersion).toBe(CURRENT_PROJECT_FORMAT);
  expect(importedCopy(doc).model.floorFinishes).toEqual([finish]);
  const copied = duplicateFloor(doc, finish.floorId, 28000, "Superior");
  expect(copied.model.floorFinishes).toHaveLength(2);
  expect(copied.model.floorFinishes![1].id).not.toBe(finish.id);
  expect(removeFloor(copied, finish.floorId).model.floorFinishes).toHaveLength(
    1,
  );
  expect(() => validateProject({ ...doc, schemaVersion: 47 })).toThrow(
    /formato anterior/,
  );
  const old = structuredClone(doc);
  delete old.model.floorFinishes;
  expect(
    validateProject({ ...old, schemaVersion: 47 }).model.floorFinishes ?? [],
  ).toEqual([]);
  for (const patch of [
    { patternId: "unknown" },
    { floorId: crypto.randomUUID() },
    { pieceLength: 0 },
    { screedThickness: -1 },
    { finishThickness: 1.5 },
    { offset: LIMIT },
    { contour: rect(0, 0, 10001, 10000) },
  ]) {
    const invalid = structuredClone(doc);
    invalid.model.floorFinishes = [{ ...finish, ...patch }];
    expect(() => validateProject(invalid)).toThrow();
  }
  const duplicate = structuredClone(doc);
  duplicate.model.floorFinishes!.push(structuredClone(finish));
  expect(() => validateProject(duplicate)).toThrow();
});
it("piso acompanha cota e preserva deslocamento com ou sem laje", () => {
  const { doc, finish } = fixture();
  finish.offset = -500;
  doc.model.floorFinishes = [finish];
  const next = editFloor(doc, finish.floorId, { level: 28000 });
  expect(next.model.floorFinishes![0].offset).toBe(-500);
  expect(
    finishLevels(next.model.floorFinishes![0], next.model.floors[0].level).top,
  ).toBe(28000);
  const bad = { ...finish, offset: LIMIT - 500 };
  const valid = putFloorFinish(doc, bad);
  expect(() => editFloor(valid, finish.floorId, { level: 28000 })).toThrow(
    /limite/,
  );
});
it.each(FLOOR_FINISH_PATTERNS)(
  "$name: duas camadas 3D e UV por dimensão da peça",
  (pattern) => {
    const { doc, finish } = fixture();
    finish.patternId = pattern.id;
    doc.model.floorFinishes = [finish];
    const scene = constructionView(doc);
    expect(scene.issues).toEqual([]);
    const parts = scene.parts.filter((p) => p.category === "floorFinishes");
    expect(parts).toHaveLength(2);
    expect(parts[0].material).toBe("concrete");
    const part = parts[1];
    if (part.kind !== "surface") throw Error();
    expect(part.points.every((p) => p.z === 500)).toBe(true);
    const geometry = constructionGeometry(part, [0, 0, 0], doc.project.base);
    const bounds = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < bounds.count; i++) {
      expect(uv.getX(i)).toBeCloseTo((bounds.getX(i) * 10000) / 12000, 5);
      expect(uv.getY(i)).toBeCloseTo((-bounds.getZ(i) * 10000) / 6000, 5);
    }
    geometry.dispose();
  },
);
it("histórico, falhas e edição local preservam outros pavimentos e não chamam motor", async () => {
  const { doc, finish } = fixture();
  const root = addFloor(doc, {
    name: "Superior",
    level: 28000,
    defaultHeight: 28000,
  });
  await useStore.getState().open(root, true);
  const initial = useStore.getState().doc!,
    generated = structuredClone(initial.generated);
  const spy = vi.spyOn(engine, "generate");
  spy.mockClear();
  const local = floorView(initial, finish.floorId);
  await useStore
    .getState()
    .commit(putFloorFinish(local, { ...finish, patternId: "finish-30" }));
  expect(useStore.getState().doc!.model.floors).toHaveLength(2);
  expect(mergeFloorView(root, local).model.floorFinishes).toEqual([finish]);
  await useStore.getState().undo();
  expect(useStore.getState().doc!.model.floorFinishes![0].patternId).toBe(
    finish.patternId,
  );
  await useStore.getState().undo(true);
  expect(useStore.getState().doc!.model.floorFinishes![0].patternId).toBe(
    "finish-30",
  );
  expect(spy).not.toHaveBeenCalled();
  expect(useStore.getState().doc!.generated).toEqual(generated);
  vi.mocked(saveProject).mockRejectedValueOnce(
    new Error("Falha de salvamento"),
  );
  await useStore
    .getState()
    .commit(
      putFloorFinish(useStore.getState().doc!, { ...finish, offset: -500 }),
    );
  expect(useStore.getState().saved).toBe("error");
  expect(useStore.getState().doc!.model.floorFinishes![0].offset).toBe(-500);
  useStore.setState({ readonly: true });
  const before = useStore.getState().doc;
  await useStore.getState().commit(doc);
  expect(useStore.getState().doc).toBe(before);
});
