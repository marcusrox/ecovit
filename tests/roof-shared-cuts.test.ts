import { describe, expect, it } from "vitest";
import {
  createProject,
  defaultGroutSettings,
  makeWall,
  type Project,
} from "../src/domain/project";
import { generate } from "../src/domain/composition";
import { parseFile } from "../src/persistence/document";
import { quantities } from "../src/domain/quantities";
import { courseCells } from "../src/domain/grout";

function fixture(phase: 0 | 1 = 1) {
  const d = createProject("Recorte compartilhado", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  d.project.channelLevels = [];
  d.project.groutSettings = defaultGroutSettings(false);
  const floorId = d.model.floors[0].id;
  const a = makeWall(
    { x: 0, y: 0 },
    { x: 10000, y: 0 },
    1250,
    floorId,
    28000,
    1,
  )!;
  const b = makeWall(
    { x: 10000, y: 0 },
    { x: 20000, y: 0 },
    1250,
    floorId,
    28000,
    1,
  )!;
  // Left wall: 357.5 -> 337.5 cm. Right wall: 395 cm. The shared
  // brick must stop at 337.5, not the extrapolated 335 cm at x=112.5.
  a.roofCompletion = {
    mode: "cut",
    lines: [{ slope: -4000, intercept: 715000000 }],
  };
  b.roofCompletion = {
    mode: "cut",
    lines: [{ slope: 0, intercept: 790000000 }],
  };
  const corner = makeWall(
    { x: 0, y: 0 },
    { x: 0, y: 10000 },
    1250,
    floorId,
    28000,
    1,
  )!;
  d.model.walls = [a, b, corner];
  const c = generate(d).floors[0].components[0];
  d.adjustments.junctions = [
    {
      id: crypto.randomUUID(),
      floorId,
      anchor: { x: c.x, y: c.y },
      binding: "active",
      componentId: c.id,
      signature: c.signature,
      wallIds: c.wallIds,
      phase,
    },
  ];
  return d;
}
function ready(d: Project) {
  const generated = generate(d);
  return {
    ...d,
    generated,
    generationState: {
      status: "current" as const,
      diagnostics: generated.diagnostics,
    },
  };
}

describe("Recorte horizontal mínimo em encontros", () => {
  it("omite somente a peça sem altura útil e mantém as fiadas do conjunto em L", () => {
    const d = fixture(0);
    const floorId = d.model.floors[0].id;
    const a = makeWall(
      { x: 0, y: 0 },
      { x: 0, y: 20000 },
      1250,
      floorId,
      28000,
      1,
    )!;
    const b = makeWall(
      { x: 1250, y: 0 },
      { x: 20000, y: 0 },
      1250,
      floorId,
      28000,
      1,
    )!;
    a.roofCompletion = {
      mode: "cut",
      lines: [{ slope: 0, intercept: 675000000 }],
    };
    b.roofCompletion = {
      mode: "cut",
      lines: [{ slope: -4000, intercept: 675000000 }],
    };
    d.model.walls = [a, b];
    d.adjustments.junctions = [];
    const output = generate(d);
    expect(output.diagnostics.filter((d) => d.severity === "error")).toEqual(
      [],
    );
    expect(output.floors[0].courses[0].pieces.length).toBeGreaterThan(0);
    expect(
      output.floors[0].courses[48].pieces.some((p) => p.x === 0 && p.y === 0),
    ).toBe(false);
    const c = output.floors[0].components[0];
    d.adjustments.junctions = [
      {
        id: crypto.randomUUID(),
        floorId,
        anchor: { x: c.x, y: c.y },
        binding: "active",
        componentId: c.id,
        signature: c.signature,
        wallIds: c.wallIds,
        phase: 1,
      },
    ];
    const shared = generate(d).floors[0].courses[47].pieces.find(
      (p) => p.x === 0 && p.y === 0,
    )!;
    expect(shared.cut!.polygon.map((p) => p.z)).toEqual([
      32900, 32900, 33500, 33500,
    ]);
  });
  it("usa somente a extensão real de cada parede, preserva origem e aplica o limite aos grautes", () => {
    const d = fixture();
    const before = JSON.stringify(d);
    const r = ready(d);
    expect(
      r.generated.diagnostics.filter((d) => d.severity === "error"),
    ).toEqual([]);
    const row = r.generated.floors[0].courses[48];
    const p = row.pieces.find((p) => p.x === 8750)!;
    expect(p).toMatchObject({
      x: 8750,
      y: 0,
      width: 2500,
      height: 1250,
      kind: "whole",
      cut: {
        axis: "x",
        polygon: [
          { s: 8750, z: 33600 },
          { s: 11250, z: 33600 },
          { s: 11250, z: 33750 },
          { s: 8750, z: 33750 },
        ],
      },
    });
    expect(p.wallIds).toHaveLength(2);
    expect(row.pieces.filter((v) => v.id === p.id)).toHaveLength(1);
    expect(
      courseCells(
        d,
        { ...r.generated.floors[0], convention: r.generated.convention },
        49,
      ).find((c) => c.x === 8750)?.top,
    ).toBe(33750);
    expect(quantities(r).available).toBe(true);
    expect(JSON.stringify(d)).toBe(before);
    expect(parseFile(JSON.stringify(r))).toEqual(r);
  });

  it.each([0, 1] as const)(
    "compõe ambas as fases sem depender da ordem das paredes: %s",
    (phase) => {
      const d = fixture(phase);
      const expected = ready(d);
      d.model.walls.reverse();
      const actual = ready(d);
      expect(actual.generated).toEqual(expected.generated);
      expect(
        actual.generated.diagnostics.filter((d) => d.severity === "error"),
      ).toEqual([]);
      expect(
        actual.generated.floors[0].courses[0].pieces.length,
      ).toBeGreaterThan(0);
    },
  );

  it.each([
    { transpose: false, negativeSide: false },
    { transpose: false, negativeSide: true },
    { transpose: true, negativeSide: false },
    { transpose: true, negativeSide: true },
  ])(
    "preserva o limite com eixos, lados e coordenadas invertidos: %j",
    ({ transpose, negativeSide }) => {
      const d = fixture();
      for (const w of d.model.walls) {
        if (negativeSide) {
          const transverse = w.a.y === w.b.y ? "y" : "x";
          w.a[transverse] += 1250;
          w.b[transverse] += 1250;
          w.side = -1;
        }
        const transform = (p: { x: number; y: number }) => ({
          x: (transpose ? p.y : p.x) - 50000,
          y: (transpose ? p.x : p.y) - 60000,
        });
        const a = transform(w.a);
        w.a = transform(w.b);
        w.b = a;
      }
      d.model.floors[0].level = -14000;
      d.adjustments.junctions = [];
      const component = generate(d).floors[0].components[0];
      d.adjustments.junctions = [
        {
          id: crypto.randomUUID(),
          floorId: d.model.floors[0].id,
          anchor: { x: component.x, y: component.y },
          binding: "active",
          componentId: component.id,
          signature: component.signature,
          wallIds: component.wallIds,
          phase: 1,
        },
      ];
      const r = ready(d);
      expect(
        r.generated.diagnostics.filter((d) => d.severity === "error"),
      ).toEqual([]);
      const piece = r.generated.floors[0].courses[48].pieces.find(
        (p) =>
          p.x === (transpose ? -50000 : -41250) &&
          p.y === (transpose ? -51250 : -60000),
      )!;
      expect(piece.cut?.axis).toBe(transpose ? "y" : "x");
      expect(piece.cut?.polygon.map((p) => p.z)).toEqual([
        33600, 33600, 33750, 33750,
      ]);
      expect(parseFile(JSON.stringify(r))).toEqual(r);
    },
  );

  it.each([
    { top: 33600, expected: "absent" },
    { top: 34300, expected: "whole" },
    { top: 33750.5, expected: "cut" },
  ])(
    "trata os limites exatos da fiada e conserva a precisão: %j",
    ({ top, expected }) => {
      const d = fixture();
      d.model.walls[0].roofCompletion!.lines[0].intercept =
        top * 20000 + 4000 * 10000;
      const r = ready(d);
      expect(
        r.generated.diagnostics.filter((d) => d.severity === "error"),
      ).toEqual([]);
      const piece = r.generated.floors[0].courses[48].pieces.find(
        (p) => p.x === 8750,
      );
      if (expected === "absent") expect(piece).toBeUndefined();
      else if (expected === "whole") {
        expect(piece).toBeDefined();
        expect(piece!.cut).toBeUndefined();
      } else {
        expect(piece!.cut!.polygon.map((p) => p.z)).toEqual([
          33600,
          33600,
          top,
          top,
        ]);
        expect(
          courseCells(
            d,
            { ...r.generated.floors[0], convention: r.generated.convention },
            49,
          ).find((c) => c.x === 8750)?.top,
        ).toBe(33750);
      }
      expect(parseFile(JSON.stringify(r))).toEqual(r);
    },
  );

  it("não muda a geometria quando os IDs das paredes são permutados", () => {
    const d = fixture();
    const geometry = (doc: Project) =>
      generate(doc).floors[0].courses.map((r) =>
        r.pieces.map((p) => ({
          x: p.x,
          y: p.y,
          width: p.width,
          height: p.height,
          kind: p.kind,
          cut: p.cut,
        })),
      );
    const expected = geometry(d);
    const ids = d.model.walls.map((w) => w.id).reverse();
    d.model.walls.forEach((w, i) => {
      w.id = ids[i];
    });
    d.adjustments.junctions = [];
    const component = generate(d).floors[0].components[0];
    d.adjustments.junctions = [
      {
        id: crypto.randomUUID(),
        floorId: d.model.floors[0].id,
        anchor: { x: component.x, y: component.y },
        binding: "active",
        componentId: component.id,
        signature: component.signature,
        wallIds: component.wallIds,
        phase: 1,
      },
    ];
    expect(geometry(d)).toEqual(expected);
  });

  it("mantém Peças completas sem corte e canaletas incompatíveis bloqueantes", () => {
    const d = fixture();
    for (const w of d.model.walls)
      if (w.roofCompletion) w.roofCompletion.mode = "steps";
    expect(
      generate(d)
        .floors[0].courses.flatMap((r) => r.pieces)
        .some((p) => p.cut),
    ).toBe(false);
    for (const w of d.model.walls)
      if (w.roofCompletion) w.roofCompletion.mode = "cut";
    d.project.channelLevels = [{ id: crypto.randomUUID(), top: 34300 }];
    expect(
      generate(d).diagnostics.some((d) => d.code === "roof-cut-incompatible"),
    ).toBe(true);
  });

  it("contrato de formatos: descarta resultado v15, preserva intenção e recusa v16 adulterado", () => {
    const r = ready(fixture());
    const old = JSON.parse(JSON.stringify(r));
    old.generated.convention = "nominal-v15";
    const loaded = parseFile(JSON.stringify(old));
    expect(loaded.generated).toBeNull();
    expect(loaded.generationState).toEqual({
      status: "outdated",
      diagnostics: [],
    });
    expect(loaded.model).toEqual(r.model);
    expect(loaded.adjustments).toEqual(r.adjustments);
    const bad = JSON.parse(JSON.stringify(r));
    const cut = bad.generated.floors[0].courses[48].pieces.find(
      (p: { x: number }) => p.x === 8750,
    ).cut;
    cut.polygon[2].z++;
    expect(() => parseFile(JSON.stringify(bad))).toThrow();
  });
});
