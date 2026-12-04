import { describe, expect, it } from "vitest";
import {
  createProject,
  defaultGroutSettings,
  makeWall,
  type Project,
} from "../src/domain/project";
import { generate, floorView } from "../src/domain/composition";
import { parseFile } from "../src/persistence/document";
import { displayDiagnostics } from "../src/editor/diagnostics";
import { fitWallToRoof } from "../src/domain/wall-roof";
import { toggleGrout } from "../src/domain/grout";

function fixture() {
  const d = createProject("Sobreposição", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  d.project.channelLevels = [];
  d.project.groutSettings = defaultGroutSettings(false);
  const wall = (a: [number, number], b: [number, number]) =>
    makeWall(
      { x: a[0], y: a[1] },
      { x: b[0], y: b[1] },
      1250,
      d.model.floors[0].id,
      2100,
      1,
    )!;
  d.model.walls = [
    wall([-42500, 13750], [-28750, 13750]),
    wall([-30000, 13750], [77500, 13750]),
    wall([-30000, -20000], [-30000, 15000]),
    wall([0, 30000], [10000, 30000]),
  ];
  return d;
}
function current(d: Project) {
  d.generated = generate(d);
  d.generationState = {
    status: "current",
    diagnostics: d.generated.diagnostics,
  };
  return d;
}

function blockedRoofFixture() {
  const d = fixture();
  const floorId = d.model.floors[0].id;
  d.model.walls = [
    makeWall({ x: 0, y: 0 }, { x: 0, y: 20000 }, 1250, floorId, 28000, 1)!,
    makeWall({ x: 1250, y: 0 }, { x: 20000, y: 0 }, 1250, floorId, 28000, 1)!,
  ];
  const roof = {
    id: crypto.randomUUID(),
    floorId,
    name: "Cobertura",
    x: 0,
    y: 0,
    width: 20000,
    depth: 20000,
    height: 30000,
    pitch: 2000,
    kind: "shed" as const,
    orientation: "right" as const,
    eaves: { left: 0, right: 0, top: 0, bottom: 0 },
  };
  d.model.roofs = [roof];
  for (const w of d.model.walls)
    w.roofCompletion = fitWallToRoof(w, roof, 1250, "cut");
  // Shared ordinary bricks now compose. A channel crossed by the roof still
  // suspends masonry, so dependent grout diagnostics must remain distinguishable.
  d.project.channelLevels = [{ id: crypto.randomUUID(), top: 30800 }];
  return toggleGrout(
    d,
    { x: 0, y: 10000, wallIds: [d.model.walls[0].id] },
    false,
  );
}

describe("Graute dependente de recorte bloqueante", () => {
  it("explica verificação indisponível sem acusar ausência de parede ou alterar o arquivo", () => {
    const d = current(blockedRoofFixture());
    const before = JSON.stringify(d);
    expect(
      d.generated!.diagnostics.some((r) => r.code === "roof-cut-incompatible"),
    ).toBe(true);
    expect(d.generated!.floors[0].courses.every((r) => !r.pieces.length)).toBe(
      true,
    );
    const row = displayDiagnostics(d).find(
      (r) => r.code === "grout-adjustment-target-missing",
    )!;
    expect(row).toMatchObject({
      severity: "info",
      adjustmentIds: [d.adjustments.grout[0].id],
    });
    expect(row.message).toContain("Resolva o recorte para verificar o alvo");
    expect(
      displayDiagnostics(floorView(d, d.model.floors[0].id)).find(
        (r) => r.code === "grout-adjustment-target-missing",
      )!.severity,
    ).toBe("info");
    expect(JSON.stringify(d)).toBe(before);
    expect(parseFile(before)).toEqual(d);
    const restored = structuredClone(d);
    for (const w of restored.model.walls) delete w.roofCompletion;
    current(restored);
    expect(
      displayDiagnostics(restored).some(
        (r) => r.code === "grout-adjustment-target-missing",
      ),
    ).toBe(false);
    expect(restored.generated!.floors[0].grouts).toContainEqual(
      expect.objectContaining({
        x: 0,
        y: 10000,
        origins: [expect.stringContaining("manual:")],
      }),
    );
    expect(restored.adjustments).toEqual(d.adjustments);
  });

  it("mantém erro de alvo ausente em parede independente do recorte", () => {
    let d = blockedRoofFixture();
    const independent = makeWall(
      { x: 40000, y: 0 },
      { x: 50000, y: 0 },
      1250,
      d.model.floors[0].id,
      28000,
      1,
    )!;
    d.model.walls.push(independent);
    d = toggleGrout(d, { x: 55000, y: 0, wallIds: [independent.id] }, false);
    const rows = displayDiagnostics(current(d)).filter(
      (r) => r.code === "grout-adjustment-target-missing",
    );
    expect(rows).toHaveLength(2);
    expect(
      rows.find((r) => r.wallIds.includes(d.model.walls[0].id))!.severity,
    ).toBe("info");
    const missing = rows.find((r) => r.wallIds.includes(independent.id))!;
    expect(missing.severity).toBe("error");
    expect(missing.message).toContain("sem alvenaria");
  });

  it("não confunde recorte de outro pavimento nem componente ainda composto", () => {
    const d = current(blockedRoofFixture());
    const causes = d.generationState.diagnostics.filter(
      (r) => r.code === "roof-cut-incompatible",
    );
    const floorId = causes[0].floorId;
    for (const cause of causes) cause.floorId = crypto.randomUUID();
    expect(
      displayDiagnostics(d).find(
        (r) => r.code === "grout-adjustment-target-missing",
      )!.severity,
    ).toBe("error");
    for (const cause of causes) cause.floorId = floorId;
    d.generated!.floors[0].courses[0].pieces.push({
      id: "probe",
      x: 0,
      y: 0,
      width: 1250,
      height: 1250,
      kind: "half",
      wallIds: [d.model.walls[0].id],
    });
    expect(
      displayDiagnostics(d).find(
        (r) => r.code === "grout-adjustment-target-missing",
      )!.severity,
    ).toBe("error");
  });
});

describe("T-020 diagnóstico localizado de sobreposição", () => {
  it("identifica somente o par e a região real, preservando a suspensão e os resultados salvos", () => {
    const d = current(fixture()),
      before = JSON.stringify(d);
    const [diagnostic] = displayDiagnostics(d);
    expect(diagnostic.wallIds).toEqual(
      d.model.walls
        .slice(0, 2)
        .map((w) => w.id)
        .sort(),
    );
    expect(diagnostic.region).toEqual({
      x: -30000,
      y: 13750,
      width: 1250,
      height: 1250,
    });
    expect(diagnostic.focus).toEqual({ x: -29375, y: 14375 });
    expect(diagnostic.message).toContain("paredes 1 e 2");
    expect(diagnostic.message).toContain("3 paredes conectadas");
    expect(diagnostic.message).toContain("12,5 × 12,5 cm");
    expect(
      d.generated!.floors[0].courses.every((c) =>
        c.pieces.every((p) => p.wallIds.includes(d.model.walls[3].id)),
      ),
    ).toBe(true);
    expect(d.generated!.floors[0].courses[0].pieces).toHaveLength(4);
    expect(JSON.stringify(d)).toBe(before);
    expect(parseFile(before)).toEqual(d);
  });

  it("localiza a mesma região com ordem e sentido das paredes invertidos", () => {
    const d = fixture(),
      expected = displayDiagnostics(current(d))[0];
    d.model.walls.reverse();
    d.model.walls.forEach((w) => {
      const a = w.a;
      w.a = w.b;
      w.b = a;
    });
    const actual = displayDiagnostics(current(d))[0];
    expect(actual.region).toEqual(expected.region);
    expect(actual.focus).toEqual(expected.focus);
    expect(actual.wallIds).toEqual(expected.wallIds);
  });

  it("separa múltiplos pares sobrepostos sem apontar paredes apenas conectadas", () => {
    const d = fixture();
    d.model.walls.push({ ...d.model.walls[0], id: crypto.randomUUID() });
    const rows = displayDiagnostics(current(d));
    expect(rows).toHaveLength(3);
    expect(
      rows.every(
        (r) =>
          r.wallIds.length === 2 && !r.wallIds.includes(d.model.walls[2].id),
      ),
    ).toBe(true);
    expect(new Set(rows.map((r) => r.wallIds.join())).size).toBe(3);
  });

  it("considera a faixa física de paredes verticais com lado negativo", () => {
    const d = fixture();
    d.model.walls = d.model.walls.slice(0, 2).map((w, i) => ({
      ...w,
      a: { x: 1250, y: i * 2500 },
      b: { x: 1250, y: 10000 + i * 2500 },
      side: -1,
    }));
    expect(displayDiagnostics(current(d))[0].region).toEqual({
      x: 0,
      y: 2500,
      width: 1250,
      height: 7500,
    });
  });

  it("não acusa contato colinear sem área nem encontro ortogonal normal", () => {
    const d = fixture();
    d.model.walls[0].b.x = -30000;
    expect(
      displayDiagnostics(current(d)).some((r) => r.code === "overlap"),
    ).toBe(false);
    expect(
      d.generated!.floors[0].courses[0].pieces.some((p) =>
        p.wallIds.includes(d.model.walls[0].id),
      ),
    ).toBe(true);
  });

  it("mantém outros diagnósticos e isola paredes de pavimentos distintos", () => {
    const d = current(fixture());
    const other = {
      ...d.model.floors[0],
      id: crypto.randomUUID(),
      name: "Superior",
      level: 28000,
    };
    d.model.floors.push(other);
    d.model.walls.push({
      ...d.model.walls[0],
      id: crypto.randomUUID(),
      floorId: other.id,
    });
    const original = d.generationState.diagnostics[0];
    d.generationState.diagnostics.push({
      ...original,
      code: "height",
      floorId: other.id,
    });
    const rows = displayDiagnostics(d);
    expect(rows).toHaveLength(2);
    expect(rows[0].wallIds).not.toContain(d.model.walls[4].id);
    expect(rows[1]).toMatchObject({
      code: "height",
      focus: { x: original.x, y: original.y },
    });
  });
});
