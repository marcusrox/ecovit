import { expect, it } from "vitest";
import { CURRENT_PROJECT_FORMAT } from "../src/domain/project-format";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createProject, remember, travel } from "../src/domain/project";
import { roofBudget, roofCost, withRoofPrice } from "../src/domain/roof-budget";
import { rotateRoof, roofFaces, type Roof } from "../src/domain/roofs";
import { duplicateFloor, removeFloor } from "../src/domain/floors";
import {
  importedCopy,
  parseFile,
  serializeFile,
  validateProject,
} from "../src/persistence/document";
import { dehydrate, hydrate } from "../src/persistence/remote-document";
import { renderBudgetMarkup } from "../src/app/budget-report/model";
import { RoofBudget, type useRoofBudget } from "../src/app/RoofBudget";
export function fixture() {
  const doc = createProject("Coberturas T-048", {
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
    depth: 30000,
    kind: "gable",
    orientation: "y",
    height: 30000,
    pitch: 2000,
    eaves: { left: 5000, right: 5000, top: 5000, bottom: 5000 },
    covering: { type: "ceramic", description: "Colonial" },
    budget: { coverPrice: 10000, structurePrice: 5000 },
  };
  doc.model.roofs = [roof];
  return doc;
}
it("T-048 área e centavos da referência, sem composição e sem arredondar área", () => {
  const doc = fixture(),
    before = structuredClone(doc),
    report = roofBudget(doc);
  expect(report.rows[0].area).toBeCloseTo(20.3960780543711, 12);
  expect(report.rows[0].costs).toEqual({
    coverPrice: 203961,
    structurePrice: 101980,
  });
  expect(report.cost).toBe(305941);
  expect(doc).toEqual(before);
  const roof = {
    ...doc.model.roofs![0],
    pitch: 7500,
    width: 1000,
    depth: 400,
    eaves: { left: 0, right: 0, top: 0, bottom: 0 },
  };
  expect(roofCost(roof, 100)).toBe(1); // exactly half a cent, rounded up
  expect(roofCost(roof, 99)).toBe(0);
  expect(roofCost(roof, 101)).toBe(1);
});
it.each([
  ["shed", "left"],
  ["gable", "y"],
  ["hip", "auto"],
] as const)(
  "T-048 área coincide com as faces %s e conserva giro, cota e altura",
  (kind, orientation) => {
    const doc = fixture(),
      roof = {
        ...doc.model.roofs![0],
        kind,
        orientation,
        eaves: { left: 0, right: 8500, top: 4000, bottom: 1000 },
      };
    doc.model.roofs = [roof];
    const area = roofFaces(roof).reduce((sum, f) => {
      const p = f.points[0];
      for (let i = 1; i + 1 < f.points.length; i++) {
        const q = f.points[i],
          r = f.points[i + 1];
        const u = { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z },
          v = { x: r.x - p.x, y: r.y - p.y, z: r.z - p.z };
        sum +=
          Math.hypot(
            u.y * v.z - u.z * v.y,
            u.z * v.x - u.x * v.z,
            u.x * v.y - u.y * v.x,
          ) /
          2 /
          1e8;
      }
      return sum;
    }, 0);
    const original = roofBudget(doc);
    expect(original.rows[0].area).toBeCloseTo(area, 10);
    doc.model.roofs = [rotateRoof({ ...roof, height: 31000 })];
    doc.model.floors[0].level = 7000;
    expect(roofBudget(doc).rows[0].area).toBe(original.rows[0].area);
    expect(roofBudget(doc).cost).toBe(original.cost);
  },
);
it("T-048 ausências, zeros, invalidez e identificação têm efeitos independentes", () => {
  const doc = fixture(),
    roof = doc.model.roofs![0];
  delete roof.covering;
  delete roof.budget;
  expect(roofBudget(doc).rows[0]).toMatchObject({ costs: {} });
  expect(roofBudget(doc).rows[0].known).toBeUndefined();
  expect(roofBudget(doc).cost).toBeUndefined();
  const withZero = withRoofPrice(doc, roof.id, "coverPrice", 0);
  expect(roofBudget(withZero).rows[0].known).toBe(0);
  expect(roofBudget(withZero).cost).toBeUndefined();
  const complete = withRoofPrice(withZero, roof.id, "structurePrice", 5000);
  expect(roofBudget(complete).cost).toBe(101980); // no type required for cost
  expect(
    roofBudget(complete, false, { [roof.id]: { coverPrice: "Preço inválido" } })
      .rows[0].costs,
  ).toEqual({ structurePrice: 101980 });
  expect(roofBudget(complete, true).rows[0].area).toBeUndefined();
  expect(roofBudget(createProject("Vazio", doc.project.base)).cost).toBe(0);
  expect(withRoofPrice(complete, roof.id, "structurePrice", 5000)).toBe(
    complete,
  );
  expect(() =>
    withRoofPrice(complete, roof.id, "structurePrice", -1),
  ).toThrow();
});
it("T-048 sobreposições são integrais e limites de parcelas/somas preservam conhecidos", () => {
  const doc = fixture(),
    roof = doc.model.roofs![0];
  doc.model.roofs!.push({ ...structuredClone(roof), id: crypto.randomUUID() });
  expect(roofBudget(doc).cost).toBe(611882);
  roof.budget!.coverPrice = Number.MAX_SAFE_INTEGER;
  const report = roofBudget(doc);
  expect(report.cost).toBeUndefined();
  expect(report.rows[0].costs.structurePrice).toBe(101980);
  expect(report.rows[0].errors.coverPrice).toMatch(/segura/);
  const small = {
    ...roof,
    width: 8000,
    depth: 10000,
    pitch: 7500,
    eaves: { left: 0, right: 0, top: 0, bottom: 0 },
    budget: { coverPrice: Number.MAX_SAFE_INTEGER, structurePrice: 0 },
  };
  doc.model.roofs = [
    small,
    { ...structuredClone(small), id: crypto.randomUUID() },
  ];
  expect(
    roofBudget(doc).rows.every((r) => r.total === Number.MAX_SAFE_INTEGER),
  ).toBe(true);
  expect(roofBudget(doc).error).toMatch(/segura/);
});
it("T-048 contrato de formatos: legado, validação estrita e transporte preservam cobertura e preços", () => {
  const doc = fixture(),
    roof = doc.model.roofs![0];
  expect(parseFile(serializeFile(doc).text).model.roofs).toEqual(
    doc.model.roofs,
  );
  expect(hydrate(dehydrate(doc, {}), {}).model.roofs).toEqual(doc.model.roofs);
  expect(importedCopy(doc).model.roofs?.[0].budget).toEqual(roof.budget);
  const old = { ...structuredClone(doc), schemaVersion: 41 };
  expect(() => validateProject(old)).toThrow(/formato anterior/);
  delete old.model.roofs![0].covering;
  delete old.model.roofs![0].budget;
  const migrated = validateProject(old);
  expect(migrated.model.roofs![0]).toEqual(old.model.roofs![0]);
  expect(migrated.schemaVersion).toBe(CURRENT_PROJECT_FORMAT);
  for (const patch of [
    { covering: { type: "unknown" } },
    { covering: { description: "x".repeat(161) } },
    { budget: { coverPrice: -1 } },
    { budget: { structurePrice: 0.5 } },
    { budget: { extra: 1 } },
  ]) {
    expect(() =>
      validateProject({
        ...doc,
        model: { ...doc.model, roofs: [{ ...roof, ...patch }] },
      }),
    ).toThrow();
  }
});
it("T-048 cópias, exclusão e histórico conservam dados independentes", () => {
  const doc = fixture(),
    roof = doc.model.roofs![0],
    next = withRoofPrice(doc, roof.id, "coverPrice", 12345);
  expect(next.model.roofs![0].covering).toEqual(roof.covering);
  expect(next.model.roofs![0].budget).toEqual({
    coverPrice: 12345,
    structurePrice: 5000,
  });
  const history = { past: [], future: [] };
  const h = remember(history, doc);
  expect(travel(h, next)!.doc.model.roofs).toEqual(doc.model.roofs);
  const copied = duplicateFloor(doc, roof.floorId, 35000, "Cópia");
  copied.model.roofs![1].covering!.description = "Outra";
  copied.model.roofs![1].budget!.coverPrice = 1;
  expect(roof.covering!.description).toBe("Colonial");
  expect(roof.budget!.coverPrice).toBe(10000);
  expect(removeFloor(copied, roof.floorId).model.roofs).toHaveLength(1);
});
it("T-048 relatório compartilha custos, identificação e pendências sem escrita", () => {
  const doc = fixture(),
    before = structuredClone(doc),
    printed = renderBudgetMarkup(doc);
  expect(printed).toContain("Colonial");
  expect(printed).toContain("Cerâmica");
  expect(printed).toContain("2.039,61");
  expect(printed).toContain("1.019,80");
  expect(printed).toContain("3.059,41");
  expect(doc).toEqual(before);
  delete doc.model.roofs![0].covering;
  delete doc.model.roofs![0].budget;
  const incomplete = renderBudgetMarkup(doc);
  expect(incomplete).toContain(
    "Tipo de cobertura não informado (identificação)",
  );
  expect(incomplete).toContain("Informe preço da cobertura");
  const model = {
    report: roofBudget(doc),
    drafts: {},
    blocked: true,
  } as ReturnType<typeof useRoofBudget>;
  expect(renderToStaticMarkup(createElement(RoofBudget, { model }))).toContain(
    "Subtotal do telhado: <strong>Incompleto</strong>",
  );
});
