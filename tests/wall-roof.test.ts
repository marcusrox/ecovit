import { describe, expect, it } from "vitest";
import { createProject, makeWall, type Project } from "../src/domain/project";
import type { Roof } from "../src/domain/roofs";
import {
  fitWallToRoof,
  reconcileWallRoofs,
  wallTop,
  wallMaximum,
  wallGrossArea,
  wallEffectiveProfile,
} from "../src/domain/wall-roof";
import { generate, floorView } from "../src/domain/composition";
import { relevantCourses } from "../src/domain/relevant-courses";
import { preparePages } from "../src/app/drawing-export/pages";
import { wallBudgetAreas } from "../src/domain/wall-budget-area";
import { quantities } from "../src/domain/quantities";
import { settlementBudget } from "../src/domain/settlement-budget";
import { surfaceBudget } from "../src/domain/surface-budget";
import { validateProject, importedCopy } from "../src/persistence/document";
import { duplicateFloor } from "../src/domain/floors";
import { constructionView } from "../src/domain/construction-view";
import { constructionGeometry } from "../src/editor/three/ConstructionScene";
import { Mesh, MeshBasicMaterial, DoubleSide, Raycaster, Vector3 } from "three";
import {
  wallConstruction,
  constructionHits,
} from "../src/editor/wall-construction";

function fixture(mode: "cut" | "steps" = "cut") {
  const doc = createProject("Complemento", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  doc.project.channelLevels = [];
  doc.project.groutSettings = {
    junctions: false,
    openings: false,
    ends: false,
    intervals: false,
    distance: 10000,
  };
  const floor = doc.model.floors[0];
  const wall = makeWall(
    { x: 0, y: 0 },
    { x: 40000, y: 0 },
    1250,
    floor.id,
    28000,
    1,
  )!;
  const roof: Roof = {
    id: crypto.randomUUID(),
    name: "Referência",
    floorId: floor.id,
    x: 0,
    y: 0,
    width: 40000,
    depth: 40000,
    height: 28000,
    pitch: 2000,
    kind: "shed",
    orientation: "left",
    eaves: { left: 0, right: 0, top: 0, bottom: 0 },
  };
  doc.model.roofs = [roof];
  doc.model.walls = [wall];
  wall.roofCompletion = fitWallToRoof(wall, roof, 1250, mode);
  return { doc, wall, roof, floor };
}
function compose(doc: Project) {
  const generated = generate(doc);
  return {
    ...doc,
    generated,
    generationState: {
      status: "current" as const,
      diagnostics: generated.diagnostics,
    },
  };
}

describe("T-051 perfil, peças e áreas", () => {
  it.each(["cut", "steps"] as const)(
    "PDF relevante usa o término efetivo do complemento em %s",
    (mode) => {
      const { doc, floor } = fixture(mode);
      const ready = compose(doc);
      const local = floorView(ready, floor.id);
      const expected = mode === "cut" ? [1, 52] : [1, 51, 52];
      // Em degraus, 51 é a última ocupada; 52 é a primeira seguinte existente.
      expect(local.generated!.courses[50].pieces.length).toBeGreaterThan(0);
      expect(local.generated!.courses[51].pieces.length > 0).toBe(
        mode === "cut",
      );
      expect(relevantCourses(local)).toEqual(expected);
      const pdf = preparePages(ready, {
        floorId: floor.id,
        content: "course",
        selection: "relevant",
        first: "1",
        last: "52",
        paper: "A4",
        landscape: false,
        planScale: 50,
        courseScale: 20,
        constructionScale: 20,
        object: true,
        terrain: true,
        image: false,
      });
      expect(pdf.drawings.map((p) => p.course)).toEqual(expected);
    },
  );
  it.each(["cut", "steps"] as const)(
    "vista construtiva inclui somente a última fiada ocupada em %s",
    (mode) => {
      const { doc, floor, wall } = fixture(mode);
      const ready = compose(doc);
      const view = wallConstruction(floorView(ready, floor.id), wall);
      const expected = mode === "cut" ? 52 : 51;
      expect(
        view.elements.some(
          (e) => e.layer === "masonry" && e.course === expected,
        ),
      ).toBe(true);
      expect(view.courses).toBe(expected);
    },
  );
  it.each([false, true])(
    "projeta corte compartilhado nos dois eixos, IDs invertidos=%s",
    (reverseIds) => {
      const { doc, wall, roof, floor } = fixture();
      const ids = [
        "00000000-0000-4000-8000-000000000001",
        "00000000-0000-4000-8000-000000000002",
      ];
      if (reverseIds) ids.reverse();
      wall.id = ids[0];
      const vertical = makeWall(
        { x: 0, y: 0 },
        { x: 0, y: 20000 },
        1250,
        floor.id,
        28000,
        1,
      )!;
      vertical.id = ids[1];
      doc.model.walls.push(vertical);
      roof.kind = "hip";
      roof.orientation = "auto";
      roof.height = 30000;
      for (const w of doc.model.walls)
        w.roofCompletion = fitWallToRoof(w, roof, 1250, "cut");
      const ready = compose(doc);
      expect(
        ready.generated.diagnostics.filter((d) => d.severity === "error"),
      ).toEqual([]);
      const local = floorView(ready, floor.id);
      for (const w of local.model.walls) {
        const view = wallConstruction(local, w);
        const shared = view.elements.find(
          (e) => e.course === 43 && e.from === 0 && e.layer === "masonry",
        )!;
        expect(shared).toBeDefined();
        expect(shared.cutProfile).toBeDefined();
        expect(Math.max(...shared.cutProfile!.map((p) => p.z))).toBe(30000);
        expect(constructionHits([shared], 625, 30050, 0)).toEqual([]);
        expect(constructionHits([shared], 625, 29700, 0)).toEqual([shared]);
        expect(view.courses).toBe(43);
      }
    },
  );
  it("E02 mantém altura original e usa o limite longitudinal, sem alterar intenção", () => {
    const { doc, wall } = fixture();
    const before = structuredClone(doc);
    expect([
      wallTop(wall, 0),
      wallTop(wall, 20000),
      wallTop(wall, 40000),
    ]).toEqual([28000, 32000, 36000]);
    expect(wall.height).toBe(28000);
    expect(wallMaximum(wall)).toBe(36000);
    const area = wallGrossArea(wall, doc);
    expect(area.n / area.d).toBe(1280000000n);
    expect(doc).toEqual(before);
  });
  it.each([1, -1] as const)(
    "E03 usa o menor lado transversal e considera side=%s",
    (side) => {
      const { doc, wall, roof } = fixture();
      wall.side = side;
      roof.y = -1250;
      roof.orientation = "top";
      roof.height = 30000;
      wall.roofCompletion = fitWallToRoof(wall, roof, 1250, "cut");
      const expected = side === 1 ? 30250 : 30000;
      expect(wallTop(wall, 0)).toBe(expected);
      expect(wallTop(wall, 40000)).toBe(expected);
      expect(wallGrossArea(wall, doc).n).toBe(BigInt(expected * 40000));
    },
  );
  it.each(["shed", "gable", "hip"] as const)(
    "suporta %s e preserva quebras de águas",
    (kind) => {
      const { wall, roof } = fixture();
      roof.kind = kind;
      roof.orientation = kind === "shed" ? "left" : "y";
      wall.roofCompletion = fitWallToRoof(wall, roof, 1250, "cut");
      expect(wallTop(wall, 0)).toBe(28000);
      expect(wallTop(wall, 40000)).toBe(kind === "shed" ? 36000 : 28000);
      if (kind === "gable") expect(wallTop(wall, 20000)).toBe(32000);
    },
  );
  it("integra exatamente a cumeeira em posição fracionária", () => {
    const { wall, roof, doc } = fixture();
    roof.kind = "gable";
    roof.orientation = "y";
    roof.width = 40001;
    roof.pitch = 3333;
    wall.roofCompletion = fitWallToRoof(wall, roof, 1250, "cut");
    const area = wallGrossArea(wall, doc);
    const expectedNumerator = 28000n * 40000n * 40000n + 3333n * 1600079999n;
    expect(area.n * 40000n).toBe(expectedNumerator * area.d);
    expect(area.d).toBeGreaterThan(1n);
    doc.project.settlement = {
      ac1: { percent: 10000, yield: 10000, price: 3000 },
    };
    doc.project.surface = {
      waterproofing: { percent: 10000, yield: 1000, price: 123 },
    };
    const ready = compose(doc);
    const budget = wallBudgetAreas(ready);
    expect(budget.available).toBe(true);
    if (budget.available)
      expect(budget.net * area.d).toBe(area.n * (budget.denominator ?? 1n));
    const settlement = settlementBudget(ready);
    if (!settlement.available) throw new Error(settlement.reason);
    const packageDenominator = 40000n * 100000000n * 1000n * 20n;
    const packages =
      (expectedNumerator * 10000n + packageDenominator - 1n) /
      packageDenominator;
    expect(settlement.rows.find((r) => r.key === "ac1")!.packages).toBe(
      Number(packages),
    );
    const surface = surfaceBudget(ready).rows.find(
      (r) => r.key === "waterproofing",
    )!;
    const surfaceDenominator = 40000n * 100000000n;
    const surfacePackages =
      (expectedNumerator * 2n + surfaceDenominator - 1n) / surfaceDenominator;
    expect(surface.packages).toBe(Number(surfacePackages));
    expect(surface.cost).toBe(Number(surfacePackages * 123n));
  });
  it("recusa cobertura parcial, outro pavimento e teto abaixo da parede", () => {
    const { wall, roof } = fixture();
    expect(() =>
      fitWallToRoof(wall, { ...roof, depth: 1000 }, 1250, "cut"),
    ).toThrow(/espessura/);
    expect(() =>
      fitWallToRoof(
        wall,
        { ...roof, floorId: crypto.randomUUID() },
        1250,
        "cut",
      ),
    ).toThrow(/pavimento/);
    expect(() =>
      fitWallToRoof(wall, { ...roof, height: 27000 }, 1250, "cut"),
    ).toThrow(/original/);
  });
  it("gera fiadas recortadas, sem peças acima do perfil, com compra por origem", () => {
    const { doc } = fixture();
    const ready = compose(doc);
    expect(
      ready.generated.diagnostics.filter((d) => d.severity === "error"),
    ).toEqual([]);
    const rows = ready.generated.floors[0].courses;
    expect(rows).toHaveLength(52);
    const pieces = rows.flatMap((r) => r.pieces);
    expect(pieces.some((p) => p.cut)).toBe(true);
    expect(new Set(pieces.map((p) => p.id)).size).toBe(pieces.length);
    for (const p of pieces)
      for (const point of p.cut?.polygon ?? [])
        expect(point.z).toBeLessThanOrEqual(28000 + 0.2 * point.s + 1e-9);
    const q = quantities(ready);
    expect(q.available).toBe(true);
    if (q.available) {
      expect(q.counts.total).toBe(pieces.length);
      expect(q.cutCounts!.total).toBe(pieces.filter((p) => p.cut).length);
    }
    const projection = wallConstruction(
      floorView(ready, doc.model.floors[0].id),
      doc.model.walls[0],
    );
    expect(projection.elements.some((e) => e.cutProfile)).toBe(true);
    const cut = projection.elements.find(
      (e) => e.cutProfile && 28000 + 0.2 * ((e.from + e.to) / 2) < e.top,
    )!;
    const middle = (cut.from + cut.to) / 2;
    const limit = 28000 + middle * 0.2;
    expect(constructionHits([cut], middle, (limit + cut.top) / 2, 0)).toEqual(
      [],
    );
    expect(
      constructionHits([cut], middle, (limit + cut.bottom) / 2, 0),
    ).toEqual([cut]);
  });
  it("degraus não recorta peças nem contabiliza a faixa residual", () => {
    const { doc, wall } = fixture("steps");
    const ready = compose(doc);
    expect(
      ready.generated.floors[0].courses
        .flatMap((r) => r.pieces)
        .some((p) => p.cut),
    ).toBe(false);
    const area = wallGrossArea(wall, ready);
    expect(area.n / area.d).toBeLessThan(1280000000n);
    expect(area.n / area.d).toBeGreaterThan(1120000000n);
    expect(
      wallEffectiveProfile(wall, ready).every((p) => p.z <= 28000 + p.s * 0.2),
    ).toBe(true);
    const caps = constructionView(ready).parts.filter(
      (p) => p.kind === "surface" && p.wallPrism,
    );
    expect(caps).toHaveLength(1);
    if (caps[0].kind === "surface")
      expect(caps[0].points.every((p) => p.z % 700 === 0)).toBe(true);
  });
  it("encontro em L com corte horizontal comum mantém cobertura e origem únicas", () => {
    const { doc, wall, roof, floor } = fixture();
    roof.kind = "hip";
    roof.orientation = "auto";
    roof.height = 30000;
    const perpendicular = makeWall(
      { x: 0, y: 0 },
      { x: 0, y: 20000 },
      1250,
      floor.id,
      28000,
      1,
    )!;
    wall.roofCompletion = fitWallToRoof(wall, roof, 1250, "cut");
    perpendicular.roofCompletion = fitWallToRoof(
      perpendicular,
      roof,
      1250,
      "cut",
    );
    doc.model.walls.push(perpendicular);
    const result = generate(doc);
    expect(result.diagnostics.filter((d) => d.severity === "error")).toEqual(
      [],
    );
    const top = result.floors[0].courses.at(-1)!;
    expect(top.pieces.some((p) => p.wallIds.length === 2 && p.cut)).toBe(true);
    expect(new Set(top.pieces.map((p) => p.id)).size).toBe(top.pieces.length);
    expect(
      top.pieces.every((p) => p.cut?.polygon.every((v) => v.z <= 30000)),
    ).toBe(true);
  });
  it("E10 desconta a união de vãos e compartilha A/2A com os orçamentos", () => {
    const { doc, wall, roof } = fixture();
    roof.orientation = "top";
    roof.height = 30000;
    wall.roofCompletion = fitWallToRoof(wall, roof, 1250, "cut");
    doc.model.openings = [
      {
        id: crypto.randomUUID(),
        wallId: wall.id,
        kind: "opening",
        offset: 10000,
        width: 10000,
        base: 0,
        height: 20000,
      },
    ];
    doc.project.settlement = {
      ac1: { percent: 10000, yield: 1400, price: 3000 },
    };
    doc.project.surface = {
      waterproofing: { percent: 10000, yield: 30000, price: 15000 },
      jointing: { percent: 10000, yield: 20000, price: 8000 },
    };
    const ready = compose(doc);
    const area = wallBudgetAreas(ready);
    if (!area.available) throw new Error(area.reason);
    expect(area.net).toBe(1000000000n);
    const settlement = settlementBudget(ready);
    if (!settlement.available) throw new Error(settlement.reason);
    expect(settlement.net).toBe(1000000000n);
    const surface = surfaceBudget(ready);
    expect(surface.rows.find((r) => r.key === "waterproofing")!.area).toBe(
      2000000000n * 10000n,
    );
  });
  it("mostra o complemento com igual altura nas duas faces e espessura do telhado acima", () => {
    const { doc, wall, roof } = fixture();
    roof.orientation = "top";
    roof.height = 30000;
    wall.roofCompletion = fitWallToRoof(wall, roof, 1250, "cut");
    const scene = constructionView(doc);
    const cap = scene.parts.find((p) => p.id.endsWith(":roof-completion"))!;
    const geometry = constructionGeometry(cap, [0, 0, 0], doc.project.base);
    const material = new MeshBasicMaterial({ side: DoubleSide });
    const mesh = new Mesh(geometry, material);
    mesh.updateMatrixWorld();
    for (const z of [0.001, 0.124]) {
      const hits = new Raycaster(
        new Vector3(2, 10, z),
        new Vector3(0, -1, 0),
      ).intersectObject(mesh);
      expect(hits[0].point.y).toBeCloseTo(3);
    }
    geometry.dispose();
    material.dispose();
    const part = scene.parts.find((p) => p.category === "roofs")!;
    const rg = constructionGeometry(part, [0, 0, 0], doc.project.base);
    rg.computeBoundingBox();
    expect(rg.boundingBox!.min.y).toBeCloseTo(3);
    expect(rg.boundingBox!.max.y).toBeGreaterThan(3.8);
    rg.dispose();
  });
  it("canaleta cortada é diagnosticada sem solução fictícia", () => {
    const { doc } = fixture();
    doc.project.channelLevels = [{ id: crypto.randomUUID(), top: 29400 }];
    const ready = compose(doc);
    expect(
      ready.generated.diagnostics.some(
        (d) => d.code === "roof-cut-incompatible",
      ),
    ).toBe(true);
    expect(
      ready.generated.floors[0].courses.every((r) => !r.pieces.length),
    ).toBe(true);
  });
});

describe("T-051 vínculo, operações e persistência", () => {
  it("atualiza telhado compatível e ignora alterações somente visuais/financeiras", () => {
    const { doc, wall } = fixture();
    const next = structuredClone(doc);
    next.model.roofs![0].height += 700;
    const updated = reconcileWallRoofs(doc, next);
    expect(wallTop(updated.model.walls[0], 40000)).toBe(36700);
    const visual = structuredClone(doc);
    visual.model.roofs![0].covering = { type: "metal" };
    expect(
      reconcileWallRoofs(doc, visual).model.walls[0].roofCompletion,
    ).toEqual(wall.roofCompletion);
  });
  it("E05 exclui e restaura a parede; E06 congela ao perder cobertura e não reassocia", () => {
    const { doc, wall } = fixture();
    const deleted = structuredClone(doc);
    deleted.model.roofs = [];
    const restored = reconcileWallRoofs(doc, deleted).model.walls[0];
    expect(restored.height).toBe(28000);
    expect(restored.roofCompletion).toBeUndefined();
    const moved = structuredClone(doc);
    moved.model.roofs![0].x = 50000;
    const frozen = reconcileWallRoofs(doc, moved);
    expect(frozen.model.walls[0].roofCompletion!.roofId).toBeUndefined();
    expect(frozen.model.walls[0].roofCompletion!.lines).toEqual(
      wall.roofCompletion!.lines,
    );
    const later = structuredClone(frozen);
    later.model.roofs = [];
    expect(
      reconcileWallRoofs(frozen, later).model.walls[0].roofCompletion,
    ).toEqual(frozen.model.walls[0].roofCompletion);
    expect(validateProject(frozen).model.walls[0].roofCompletion).toEqual(
      frozen.model.walls[0].roofCompletion,
    );
  });
  it("E07 remove complemento antes de editar altura; mudanças sem efeito e modalidade conservam", () => {
    const { doc } = fixture();
    const next = structuredClone(doc);
    next.model.walls[0].height = 29400;
    const edited = reconcileWallRoofs(doc, next).model.walls[0];
    expect(edited.height).toBe(29400);
    expect(edited.roofCompletion).toBeUndefined();
    expect(
      reconcileWallRoofs(doc, structuredClone(doc)).model.walls[0]
        .roofCompletion,
    ).toEqual(doc.model.walls[0].roofCompletion);
    const mode = structuredClone(doc);
    mode.model.walls[0].roofCompletion!.mode = "steps";
    expect(
      reconcileWallRoofs(doc, mode).model.walls[0].roofCompletion!.mode,
    ).toBe("steps");
  });
  it("arquivo e cópias independentes preservam e remapeiam vínculos", () => {
    const { doc, wall, floor } = fixture();
    const ready = compose(doc);
    expect(
      validateProject(JSON.parse(JSON.stringify(ready))).model.walls[0]
        .roofCompletion,
    ).toEqual(wall.roofCompletion);
    const copy = importedCopy(ready);
    copy.model.walls[0].roofCompletion!.lines[0].intercept++;
    expect(ready.model.walls[0].roofCompletion).toEqual(wall.roofCompletion);
    const duplicated = duplicateFloor(ready, floor.id, 35000, "Superior");
    const second = duplicated.model.walls.find((w) => w.floorId !== floor.id)!;
    expect(second.roofCompletion!.roofId).not.toBe(wall.roofCompletion!.roofId);
    expect(
      duplicated.model.roofs!.find(
        (r) => r.id === second.roofCompletion!.roofId,
      )!.floorId,
    ).toBe(second.floorId);
    validateProject({
      ...duplicated,
      generated: null,
      generationState: { status: "outdated", diagnostics: [] },
    });
  });
  it("recusa perfis adulterados, referências órfãs e campos em formato antigo", () => {
    const { doc } = fixture();
    const changed = structuredClone(doc);
    changed.model.walls[0].roofCompletion!.lines[0].intercept++;
    expect(() => validateProject(changed)).toThrow(/corresponde/);
    const orphan = structuredClone(doc);
    orphan.model.roofs = [];
    expect(() => validateProject(orphan)).toThrow(/ausente/);
    expect(() => validateProject({ ...doc, schemaVersion: 43 })).toThrow(
      /formato anterior/,
    );
    const ready = compose(doc);
    const piece = ready.generated.floors[0].courses
      .flatMap((r) => r.pieces)
      .find((p) => p.cut)!;
    piece.cut!.polygon[0].z++;
    expect(() => validateProject(ready)).toThrow();
  });
  it("cotas negativas e paredes sem complemento mantêm sua intenção", () => {
    const { doc, floor } = fixture();
    floor.level = -14000;
    const ready = compose(doc);
    validateProject(ready);
    expect(ready.generated.floors[0].courses[0].bottom).toBe(0);
    const plain = structuredClone(doc);
    delete plain.model.walls[0].roofCompletion;
    expect(generate(plain).floors[0].courses).toHaveLength(40);
  });
});
