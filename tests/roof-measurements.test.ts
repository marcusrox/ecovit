import { expect, it, vi } from "vitest";
import { sceneBounds, type Scene } from "../src/editor/drawing/scene";
import { drawMeasurements } from "../src/editor/drawing/elements";
import {
  createProject,
  remember,
  travel,
  type Measurement,
} from "../src/domain/project";
import {
  roofSurfaceLength,
  roofMeasurementTargets,
  roofMeasurementText,
  withRoofMeasurement,
} from "../src/domain/roof-measurements";
import {
  measurementTargets,
  attractMeasurement,
  validMeasurement,
} from "../src/domain/measurements";
import { roofFaces, rotateRoof, setRoof, type Roof } from "../src/domain/roofs";
import {
  duplicateFloor,
  removeFloor,
  mergeFloorView,
} from "../src/domain/floors";
import { floorView } from "../src/domain/composition";
import { floorPlanBounds } from "../src/domain/floor-reference";
import {
  validateProject,
  serializeFile,
  parseFile,
  importedCopy,
} from "../src/persistence/document";
import { dehydrate, hydrate } from "../src/persistence/remote-document";
import { CURRENT_PROJECT_FORMAT } from "../src/domain/project-format";

function fixture() {
  const doc = createProject("Medidas T-049", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  const roof: Roof = {
    id: crypto.randomUUID(),
    floorId: doc.model.floors[0].id,
    name: "Casa",
    x: 0,
    y: 0,
    width: 40000,
    depth: 40000,
    kind: "gable",
    orientation: "y",
    height: 30000,
    pitch: 2000,
    eaves: { left: 0, right: 0, top: 0, bottom: 0 },
  };
  const m: Measurement = {
    id: crypto.randomUUID(),
    mode: "roof",
    roofId: roof.id,
    floorId: roof.floorId,
    a: { x: 0, y: 20000 },
    b: { x: 40000, y: 20000 },
    offset: 5000,
  };
  doc.model.roofs = [roof];
  doc.model.measurements = [m];
  return { doc, roof, m };
}
it("T-049 exportação de Planta exclui desenho e limites de medidas de Telhado", () => {
  const { doc, roof, m } = fixture();
  const stroke = vi.fn(),
    fillText = vi.fn();
  const ctx = new Proxy(
    { stroke, fillText, measureText: (s: string) => ({ width: s.length * 8 }) },
    { get: (object, key) => Reflect.get(object, key) ?? (() => {}) },
  ) as unknown as CanvasRenderingContext2D;
  const scene: Scene = {
    doc: floorView(doc, roof.floorId),
    mode: "plan",
    course: 1,
    labels: {
      door: true,
      window: true,
      opening: true,
      wall: true,
      measure: true,
      terrain: true,
    },
    object: false,
    image: false,
    terrain: false,
  };
  expect(sceneBounds(scene, ctx)).toEqual({
    x: 0,
    y: 0,
    width: 1000,
    height: 1000,
  });
  drawMeasurements(ctx, [m], { x: 0, y: 0, scale: 0.012 }, true);
  expect(stroke).not.toHaveBeenCalled();
  expect(fillText).not.toHaveBeenCalled();
  const plan = {
    ...m,
    id: crypto.randomUUID(),
    mode: "plan" as const,
    roofId: undefined,
  };
  drawMeasurements(ctx, [m, plan], { x: 0, y: 0, scale: 0.012 }, true);
  expect(stroke).toHaveBeenCalledTimes(1);
  expect(fillText).toHaveBeenCalledWith(
    "400 cm",
    expect.any(Number),
    expect.any(Number),
  );
});
it("T-049 exemplos de subida, altura constante, oblíqua e travessia da cumeeira", () => {
  const { roof, m } = fixture();
  expect(roofSurfaceLength(m, roof).length).toBeCloseTo(40792.15610874228, 8);
  expect(roofMeasurementText(m, [roof])).toEqual({
    horizontal: "Horizontal: 400 cm",
    coverage: "Cobertura: 407,92 cm",
  });
  const shed: Roof = { ...roof, kind: "shed", orientation: "left" };
  expect(roofSurfaceLength(m, shed).length).toBeCloseTo(40792.15610874228, 8);
  expect(
    roofSurfaceLength(
      { ...m, a: { x: 10000, y: 0 }, b: { x: 10000, y: 40000 } },
      shed,
    ).length,
  ).toBe(40000);
  expect(
    roofSurfaceLength(
      { ...m, a: { x: 0, y: 0 }, b: { x: 30000, y: 40000 } },
      shed,
    ).length,
  ).toBeCloseTo(Math.sqrt(2536000000), 8);
});
it.each(["shed", "gable", "hip"] as const)(
  "T-049 %s concorda com integração das faces, beirais e inversão",
  (kind) => {
    const { roof, m } = fixture();
    roof.kind = kind;
    roof.orientation =
      kind === "hip" ? "auto" : kind === "shed" ? "bottom" : "x";
    roof.depth = 30000;
    roof.eaves = { left: 2000, right: 4000, top: 0, bottom: 5000 };
    const line = { ...m, a: { x: -2000, y: 1000 }, b: { x: 44000, y: 34000 } };
    const result = roofSurfaceLength(line, roof).length!;
    // Integrate each face's clipped interval independently from the active-plane algorithm.
    let sum = 0;
    for (const f of roofFaces(roof)) {
      const dx = line.b.x - line.a.x,
        dy = line.b.y - line.a.y;
      let low = 0,
        high = 1;
      const signedArea = f.points.reduce((s, p, i) => {
        const q = f.points[(i + 1) % f.points.length];
        return s + p.x * q.y - q.x * p.y;
      }, 0);
      for (let i = 0; i < f.points.length; i++) {
        const a = f.points[i],
          b = f.points[(i + 1) % f.points.length],
          sign = Math.sign(signedArea);
        const start =
          sign *
          ((b.x - a.x) * (line.a.y - a.y) - (b.y - a.y) * (line.a.x - a.x));
        const delta = sign * ((b.x - a.x) * dy - (b.y - a.y) * dx);
        if (delta > 0) low = Math.max(low, -start / delta);
        else if (delta < 0) high = Math.min(high, -start / delta);
        else if (start < 0) high = -1;
      }
      if (high > low)
        sum += (high - low) * Math.hypot(dx, dy, f.a * dx + f.b * dy);
    }
    expect(result).toBeCloseTo(sum, 7);
    expect(
      roofSurfaceLength({ ...line, a: line.b, b: line.a }, roof).length,
    ).toBeCloseTo(result, 8);
    expect(
      roofSurfaceLength(
        { ...line, offset: -500000 },
        { ...roof, height: 40000 },
      ).length,
    ).toBe(result);
  },
);
it("T-049 bordas, ápice e encontros coincidentes não duplicam trecho", () => {
  const { roof, m } = fixture();
  roof.kind = "hip";
  roof.orientation = "auto";
  const diagonal = { ...m, a: { x: 0, y: 0 }, b: { x: 40000, y: 40000 } };
  expect(roofSurfaceLength(diagonal, roof).length).toBeCloseTo(
    2 * Math.hypot(20000, 20000, 4000),
    8,
  );
  expect(
    roofSurfaceLength({ ...m, a: { x: 0, y: 0 }, b: { x: 40000, y: 0 } }, roof)
      .length,
  ).toBe(40000);
  roof.kind = "gable";
  roof.orientation = "y";
  expect(
    roofSurfaceLength(
      { ...m, a: { x: 20000, y: 0 }, b: { x: 20000, y: 40000 } },
      roof,
    ).length,
  ).toBe(40000);
});
it("T-049 fora da cobertura ou sem referência conserva XY e não usa outro telhado", () => {
  const { m, roof } = fixture();
  expect(
    roofSurfaceLength({ ...m, b: { x: 40000.5, y: 20000 } }, roof),
  ).toEqual({ reason: "Segmento fora da cobertura de referência." });
  expect(roofSurfaceLength(m)).toEqual({
    reason: "Sem telhado de referência.",
  });
  expect(
    roofMeasurementText(m, [{ ...roof, id: crypto.randomUUID() }]).horizontal,
  ).toBe("Horizontal: 400 cm");
  expect(
    roofMeasurementText(m, [{ ...roof, id: crypto.randomUUID() }]).coverage,
  ).toContain("indisponível");
});
it("T-049 precisão por modo, atração e alvos de Planta são independentes", () => {
  const { doc, m, roof } = fixture();
  const rotated = rotateRoof({ ...roof, width: 40001 });
  doc.model.roofs = [rotated];
  const corner = { x: rotated.x, y: rotated.y };
  const targets = roofMeasurementTargets(doc, roof.floorId, m.id);
  expect(attractMeasurement(corner, targets, 0.012, false, 0.5).point).toEqual(
    corner,
  );
  expect(targets.vertices).not.toContainEqual(m.a);
  const fine = { ...m, a: { x: 0.5, y: 1 }, b: { x: 40000.5, y: 1 } };
  expect(validMeasurement(fine)).toBe(true);
  expect(validMeasurement({ ...fine, mode: "plan", roofId: undefined })).toBe(
    false,
  );
  expect(validMeasurement({ ...fine, a: { x: 0.25, y: 1 } })).toBe(false);
  expect(validMeasurement({ ...fine, offset: 0.5 })).toBe(false);
  expect(measurementTargets(doc, roof.floorId).vertices).toEqual([]);
  expect(floorPlanBounds(doc, [roof.floorId], true, roof.floorId)).toBeNull();
  const plan = {
    ...m,
    id: crypto.randomUUID(),
    mode: "plan" as const,
    roofId: undefined,
  };
  doc.model.measurements.push(plan);
  expect(measurementTargets(doc, roof.floorId).vertices).toContainEqual(plan.a);
  expect(
    attractMeasurement({ x: 0.4, y: 1.2 }, targets, 0.012, true, 0.5),
  ).toEqual({ point: { x: 0.5, y: 1 }, snapped: false });
});
it("T-049 exclusão, histórico e cópia de pavimento remapeiam ou limpam a referência", () => {
  const { doc, m, roof } = fixture();
  const removed = setRoof(doc, null, roof.id);
  expect(removed.model.measurements[0].roofId).toBeUndefined();
  expect(removed.model.measurements[0].a).toEqual(m.a);
  expect(
    travel(remember({ past: [], future: [] }, doc), removed)!.doc.model
      .measurements,
  ).toEqual(doc.model.measurements);
  expect(validateProject(removed).model.measurements[0].mode).toBe("roof");
  const copy = duplicateFloor(doc, roof.floorId, 35000, "Cópia");
  expect(copy.model.measurements[1].roofId).toBe(copy.model.roofs![1].id);
  expect(copy.model.measurements[1].roofId).not.toBe(roof.id);
  copy.model.measurements[1].a.x = 12;
  expect(m.a.x).toBe(0);
  const local = floorView(copy, copy.model.floors[1].id),
    moved = withRoofMeasurement(local, {
      ...local.model.measurements[0],
      offset: 8000,
    });
  const merged = mergeFloorView(copy, moved);
  expect(merged.model.measurements.find((n) => n.id === m.id)).toEqual(m);
  expect(
    merged.model.measurements.find(
      (n) => n.id === local.model.measurements[0].id,
    )?.offset,
  ).toBe(8000);
  expect(removeFloor(copy, roof.floorId).model.measurements).toHaveLength(1);
});
it("T-049 contrato de formatos: leitores, cópias, transporte, legado e validação estrita", () => {
  const { doc, m, roof } = fixture();
  doc.model.measurements[0] = {
    ...m,
    a: { x: 0.5, y: 20000 },
    b: { x: 39999.5, y: 20000 },
  };
  expect(parseFile(serializeFile(doc).text)).toEqual(doc);
  expect(hydrate(dehydrate(doc, {}), {})).toEqual(doc);
  const copy = importedCopy(doc);
  copy.model.measurements[0].a.x = 11;
  expect(doc.model.measurements[0].a.x).toBe(0.5);
  const old = { ...doc, schemaVersion: 42 };
  expect(() => validateProject(old)).toThrow(/formato anterior/);
  const plan = { id: m.id, floorId: m.floorId, a: m.a, b: m.b };
  old.model = { ...doc.model, measurements: [plan] };
  expect(validateProject(old).model.measurements).toEqual([plan]);
  expect(validateProject(old).schemaVersion).toBe(CURRENT_PROJECT_FORMAT);
  for (const patch of [
    { mode: "other" },
    { mode: "plan" },
    { roofId: crypto.randomUUID() },
    { a: { x: 0.25, y: 0 } },
    { a: m.b },
    { offset: 0.5 },
  ]) {
    expect(() =>
      validateProject({
        ...doc,
        model: { ...doc.model, measurements: [{ ...m, ...patch }] },
      }),
    ).toThrow();
  }
  const other = {
    ...roof,
    id: crypto.randomUUID(),
    floorId: crypto.randomUUID(),
  };
  expect(() => withRoofMeasurement(doc, { ...m, roofId: other.id })).toThrow();
});
