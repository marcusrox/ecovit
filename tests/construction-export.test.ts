import { describe, expect, it } from "vitest";
import { createProject, makeWall } from "../src/domain/project";
import { floorView, generate } from "../src/domain/composition";
import {
  constructionChains,
  preparePages,
  type ExportOptions,
  HIGH_DETAIL_SCALE,
} from "../src/app/drawing-export/pages";
import { constructionPageLayout } from "../src/app/drawing-export/construction-pdf";
import { constructionSections } from "../src/editor/wall-construction";

function fixture() {
  const doc = createProject("PDF construtivo", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  const floorId = doc.model.floors[0].id;
  const wall = (
    x: number,
    y: number,
    endX: number,
    endY: number,
    height = 28000,
  ) => makeWall({ x, y }, { x: endX, y: endY }, 1250, floorId, height, 1)!;
  doc.model.walls = [
    wall(0, 0, 10000, 0),
    wall(10000, 0, 20000, 0, 21000),
    wall(20000, 0, 30000, 0),
    wall(10000, 1250, 10000, 11250),
  ];
  doc.project.channelLevels = [];
  doc.generated = generate(doc);
  doc.generationState = {
    status: "current",
    diagnostics: doc.generated.diagnostics,
  };
  const options: ExportOptions = {
    floorId,
    content: "construction",
    selection: "current",
    first: "999",
    last: "-1",
    paper: "A3",
    landscape: true,
    planScale: 50,
    courseScale: 20,
    constructionScale: 20,
    furniture: true,
    terrain: true,
    image: false,
  };
  return { doc, options, wall };
}

describe("T-047 preparação das vistas", () => {
  it("Máxima enquadra somente o símbolo do grampo perpendicular, sem reservar sua perna oculta", () => {
    const { doc, options } = fixture();
    const clamp = {
      id: "perpendicular-pending",
      course: 5,
      top: 3500,
      a: { x: 10000, y: 0 },
      b: { x: 10000, y: 1250 },
      diameter: 63,
      length: 10000,
      leg: 3500,
      origins: [],
      wallIds: [doc.model.walls[1].id, doc.model.walls[3].id],
      pending: "Descida insuficiente",
    };
    doc.generated!.floors[0].clamps = [clamp];
    const p = preparePages(doc, {
      ...options,
      paper: "A4",
      landscape: false,
      constructionScale: "maximum",
    });
    const short = constructionPageLayout(
      p,
      p.constructions[0],
      "maximum",
      (s) => s.length * 5,
      doc.project.name,
    );
    doc.generated!.floors[0].clamps = [
      { ...clamp, leg: 1_000_000, length: 2_001_250 },
    ];
    const q = preparePages(doc, {
      ...options,
      paper: "A4",
      landscape: false,
      constructionScale: "maximum",
    });
    const long = constructionPageLayout(
      q,
      q.constructions[0],
      "maximum",
      (s) => s.length * 5,
      doc.project.name,
    );
    expect(
      long.projection.elements.find((e) => e.id.includes(clamp.id))
        ?.perpendicular,
    ).toBe(true);
    expect(long.effectiveScale).toBeCloseTo(short.effectiveScale, 6);
    expect(long.fittedBounds).toEqual(short.fittedBounds);
  });
  it("Máxima centraliza cada vista, preserva alto detalhe e permite escalas diferentes", () => {
    const { doc, options, wall } = fixture();
    doc.model.walls.push(wall(0, 40000, 100000, 40000, 7000));
    doc.generated = generate(doc);
    const before = JSON.stringify(doc);
    const prepared = preparePages(doc, {
      ...options,
      paper: "A4",
      landscape: true,
      constructionScale: "maximum",
    });
    const layouts = prepared.constructions.map((id) =>
      constructionPageLayout(
        prepared,
        id,
        "maximum",
        (s) => s.length * 5,
        doc.project.name,
      ),
    );
    expect(new Set(layouts.map((v) => v.effectiveScale)).size).toBeGreaterThan(
      1,
    );
    for (const view of layouts) {
      const box = view.fittedBounds!;
      const top = (24 * 96) / 25.4 + view.heading.length * 15;
      const bottom = ((prepared.height - 74) * 96) / 25.4;
      expect(view.camera.scale).toBeGreaterThanOrEqual(HIGH_DETAIL_SCALE);
      expect(view.heading.join(" ")).toContain("Máxima");
      expect(view.heading.join(" ")).toContain("Escala aprox.");
      expect(box.x + box.width / 2).toBeCloseTo(
        (prepared.width * 96) / 25.4 / 2,
        5,
      );
      expect(box.y + box.height / 2).toBeCloseTo((top + bottom) / 2, 5);
      expect(box.width).toBeLessThanOrEqual(
        ((prepared.width - 20) * 96) / 25.4 + 1e-6,
      );
      expect(box.height).toBeLessThanOrEqual(bottom - top + 1e-6);
      expect(
        Math.max(
          box.width / (((prepared.width - 20) * 96) / 25.4),
          box.height / (bottom - top),
        ),
      ).toBeCloseTo(1, 6);
      expect(view.effectiveScale).toBeCloseTo(
        (0.1 * 96) / 25.4 / (view.camera.scale * view.transform!.scale),
        6,
      );
    }
    expect(JSON.stringify(doc)).toBe(before);
  });
  it("aproxima rótulos dos topos individuais, inclusive da parede frontal mais baixa", () => {
    const { doc, options } = fixture();
    const prepared = preparePages(doc, options);
    const view = constructionPageLayout(
      prepared,
      prepared.constructions[0],
      20,
      (s) => s.length * 5,
      doc.project.name,
    );
    const low = doc.model.walls[1];
    const label = view.printLabels.sections[low.id];
    expect(
      view.camera.y - low.height * view.camera.scale - label.y,
    ).toBeCloseTo(10);
    expect(label.y).toBeGreaterThan(
      view.printLabels.sections[doc.model.walls[0].id].y,
    );
  });
  it("distribui nomes de paredes curtas sem sobreposição e mantém identificações completas", () => {
    const { doc, options, wall } = fixture();
    doc.model.walls = Array.from({ length: 8 }, (_, i) =>
      wall(i * 1250, 0, (i + 1) * 1250, 0),
    );
    doc.generated = generate(doc);
    const p = preparePages(doc, options);
    const v = constructionPageLayout(
      p,
      p.constructions[0],
      20,
      (s) => s.length * 6,
      doc.project.name.repeat(8),
    );
    const positions = Object.values(v.printLabels.sections);
    expect(positions).toHaveLength(8);
    expect(new Set(positions.map((pos) => pos.y)).size).toBeGreaterThan(1);
    expect(v.heading.join(" ")).toContain("Parede 8");
    for (const a of positions)
      for (const b of positions)
        if (a !== b && a.y === b.y)
          expect(Math.abs(a.x - b.x)).toBeGreaterThan(50);
    expect(v.camera.y - v.projection.height * v.camera.scale).toBeGreaterThan(
      v.printLabels.top,
    );
  });
  it("deduplica a cadeia transitiva em T, preserva a folha frontal da perpendicular e alturas", () => {
    const { doc, options } = fixture(),
      before = JSON.stringify(doc);
    const prepared = preparePages(doc, options);
    expect(prepared.drawings).toEqual([]);
    expect(prepared.constructions).toEqual([
      doc.model.walls[0].id,
      doc.model.walls[3].id,
    ]);
    const sets = doc.model.walls.slice(0, 3).map((w) =>
      constructionSections(prepared.local, w)
        .sections.filter((s) => !s.profile)
        .map((s) => s.wallId),
    );
    expect(sets[0]).toEqual(sets[1]);
    expect(sets[1]).toEqual(sets[2]);
    expect(
      constructionSections(prepared.local, doc.model.walls[0]).sections.map(
        (s) => s.height,
      ),
    ).toContain(21000);
    expect(JSON.stringify(doc)).toBe(before);
  });
  it("não une folga, faixa paralela ou pavimento diferente e conserva o L em duas folhas", () => {
    const { doc, options, wall } = fixture();
    doc.model.walls = [
      doc.model.walls[0],
      doc.model.walls[3],
      wall(11250, 0, 21250, 0),
      wall(0, 2500, 10000, 2500),
    ];
    const other = { ...wall(0, 0, 10000, 0), floorId: "other" };
    doc.model.walls.push(other);
    expect(constructionChains(floorView(doc, options.floorId))).toEqual(
      doc.model.walls.slice(0, 4).map((w) => w.id),
    );
  });
  it("vão não divide a cadeia nem as duas hospedeiras com nomes de abertura iguais", () => {
    const { doc, options } = fixture();
    doc.model.openings = doc.model.walls.slice(0, 2).map((w) => ({
      id: crypto.randomUUID(),
      wallId: w.id,
      kind: "window" as const,
      offset: 2500,
      width: 5000,
      base: 7000,
      height: 7000,
    }));
    doc.generated = generate(doc);
    const prepared = preparePages(doc, options),
      layout = constructionPageLayout(
        prepared,
        prepared.constructions[0],
        20,
        (s) => s.length * 5,
        doc.project.name,
      );
    expect(prepared.constructions).toHaveLength(2);
    expect(layout.projection.openings.map((o) => o.label)).toEqual([
      "Janela 1 · Parede 1",
      "Janela 1 · Parede 2",
    ]);
  });
  it("respeita escala física, independentemente dos controles de fiadas, e recusa qualquer vista que não caiba", () => {
    const { doc, options } = fixture();
    const prepared = preparePages(doc, options);
    const view = constructionPageLayout(
      prepared,
      prepared.constructions[0],
      20,
      (s) => s.length * 5,
      doc.project.name,
    );
    expect((view.camera.scale * 10000) / (96 / 25.4)).toBeCloseTo(50); // 100 cm → 50 mm a 1:20.
    const small = preparePages(doc, {
      ...options,
      paper: "A4",
      landscape: false,
    });
    expect(() =>
      constructionPageLayout(
        small,
        small.constructions[0],
        10,
        (s) => s.length * 5,
        doc.project.name,
      ),
    ).toThrow("não cabe inteira");
  });
  it("mantém cadeia sem peças como referência e avisos associados, sem recorrer a resultado anterior", () => {
    const { doc, options } = fixture();
    doc.generated!.floors[0].courses = [];
    doc.generationState.diagnostics = [
      {
        code: "unsupported",
        severity: "error",
        message: "Componente sem solução",
        course: 0,
        x: 0,
        y: 0,
        wallIds: [doc.model.walls[0].id],
        floorId: options.floorId,
      },
    ];
    const p = preparePages(doc, options),
      v = constructionPageLayout(
        p,
        p.constructions[0],
        20,
        (s) => s.length * 5,
        doc.project.name,
      );
    expect(p.constructions).toHaveLength(2);
    expect(v.projection.generated).toBe(false);
    expect(v.notes).toContain("Componente sem solução");
    expect(v.notes[0]).toContain("Sem peças geradas");
  });
  it("bloqueia composição desatualizada, pavimento vazio e escala inválida", () => {
    const { doc, options } = fixture();
    expect(() =>
      preparePages(doc, { ...options, constructionScale: 13 }),
    ).toThrow("escalas disponíveis");
    doc.generationState.status = "outdated";
    expect(() => preparePages(doc, options)).toThrow(
      "Vistas construtivas indisponíveis",
    );
    doc.model.walls = [];
    expect(() => preparePages(doc, options)).toThrow("não tem paredes");
  });
});
