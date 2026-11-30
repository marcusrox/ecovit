import { describe, expect, it } from "vitest";
import { createProject, length, makeWall } from "../src/domain/project";
import { floorView, generate } from "../src/domain/composition";
import {
  wallConstruction,
  constructionHits,
  constructionElevationLabels,
  constructionSections,
  constructionBarExtent,
  type ConstructionElement,
} from "../src/editor/wall-construction";

function fixture(vertical = false, m = 1250, reversed = false) {
  const d = createProject("Vista", { length: 2 * m, width: m, height: 700 });
  const a = { x: 0, y: 0 },
    b = vertical ? { x: 0, y: 8 * m } : { x: 8 * m, y: 0 };
  const w = makeWall(
    reversed ? b : a,
    reversed ? a : b,
    m,
    d.model.floors[0].id,
    2100,
    1,
  )!;
  d.model.walls = [w];
  d.project.channelLevels = [];
  d.project.groutSettings = {
    junctions: false,
    openings: false,
    ends: false,
    intervals: false,
    distance: 10000,
  };
  d.generated = generate(d);
  d.generationState = {
    status: "current",
    diagnostics: d.generated.diagnostics,
  };
  return { d, w, local: floorView(d, w.floorId) };
}

describe("T-045 projeção construtiva", () => {
  it("prolonga somente o desenho do aço até o ponto adjacente da mesma fiada, com seleção coerente", () => {
    const line: ConstructionElement = {
      id: "line",
      label: "Armadura horizontal · fiada 5",
      layer: "steel",
      kind: "bar",
      course: 5,
      from: 0,
      to: 10000,
      bottom: 2800,
      top: 3500,
      details: ["Extensão nominal: 100 cm"],
    };
    const right = { ...line, id: "right", endOn: true, from: 10625, to: 10625 };
    const left = { ...right, id: "left", from: -625, to: -625 };
    const elements = [line, left, right],
      before = JSON.stringify(elements);
    expect(constructionBarExtent(line, elements, 1250)).toEqual({
      from: -625,
      to: 10625,
    });
    expect(constructionHits(elements, 10300, 3255, 10, 1250)).toEqual([line]);
    expect(constructionBarExtent(right, elements, 1250)).toEqual({
      from: 10625,
      to: 10625,
    });
    expect(
      constructionBarExtent(
        line,
        [line, { ...right, course: 6 }, { ...left, top: 4200 }],
        1250,
      ),
    ).toEqual({ from: 0, to: 10000 });
    expect(
      constructionBarExtent(
        line,
        [line, { ...right, from: 11875, to: 11875 }],
        1250,
      ),
    ).toEqual({ from: 0, to: 10000 });
    expect(JSON.stringify(elements)).toBe(before);
  });
  it("recorta o excesso antes do ponto interno sem criar uma quebra entre barras colineares", () => {
    const line: ConstructionElement = {
      id: "line",
      label: "Armadura horizontal · fiada 32",
      layer: "steel",
      kind: "bar",
      course: 32,
      from: 0,
      to: 10000,
      bottom: 21700,
      top: 22400,
      details: [],
    };
    const point = { ...line, id: "point", endOn: true, from: 625, to: 625 };
    expect(constructionBarExtent(line, [line, point], 1250)).toEqual({
      from: 625,
      to: 10000,
    });
    const preceding = { ...line, id: "preceding", from: -2500, to: 0 };
    expect(constructionBarExtent(line, [line, point, preceding], 1250)).toEqual(
      { from: 0, to: 10000 },
    );
    const separated = { ...preceding, to: -1250 };
    expect(constructionBarExtent(line, [line, point, separated], 1250)).toEqual(
      { from: 625, to: 10000 },
    );
    const short = { ...line, to: 1250 };
    expect(constructionBarExtent(short, [short, point], 1250)).toEqual({
      from: 625,
      to: 1250,
    });
  });
  it("identifica aberturas por tipo e posição na parede, preservando nomes ao inverter a vista", () => {
    const { local, w } = fixture();
    const opening = (
      id: string,
      kind: "window" | "door" | "opening",
      offset: number,
    ) => ({
      id,
      kind,
      wallId: w.id,
      offset,
      width: 1250,
      base: 0,
      height: 2100,
    });
    local.model.openings = [
      opening("window-right", "window", 3750),
      opening("door", "door", 6250),
      opening("window-left", "window", 0),
      opening("opening", "opening", 8750),
    ];
    const before = JSON.stringify(local);
    const projected = wallConstruction(local, w).openings;
    expect(projected.map((o) => [o.id, o.label])).toEqual([
      ["window-left", "Janela 1"],
      ["window-right", "Janela 2"],
      ["door", "Porta 1"],
      ["opening", "Vão 1"],
    ]);
    expect(wallConstruction(local, { ...w, a: w.b, b: w.a }).openings).toEqual(
      projected,
    );
    expect(JSON.stringify(local)).toBe(before);
  });
  it("separa cotas coincidentes e próximas junto às bordas, preservando suas alturas de referência", () => {
    const labels = [
      { anchor: 35, text: "Topo" },
      { anchor: 95, text: "V1 topo" },
      { anchor: 95, text: "V2 topo" },
      { anchor: 97, text: "V3 topo" },
      { anchor: 295, text: "Base" },
      { anchor: 295, text: "V1 base" },
      { anchor: 295, text: "V2 base" },
    ];
    const placed = constructionElevationLabels(labels, 300);
    expect(placed.map(({ anchor, text }) => ({ anchor, text }))).toEqual(
      labels,
    );
    expect(placed[0].y).toBeGreaterThanOrEqual(12);
    expect(placed.at(-1)!.y).toBeLessThanOrEqual(292);
    expect(placed.slice(1).every((v, i) => v.y - placed[i].y >= 14)).toBe(true);
  });
  it.each([false, true])(
    "preserva paginação A/B/A e coordenadas crescentes, vertical=%s",
    (vertical) => {
      const { local, w } = fixture(vertical);
      const p = wallConstruction(local, w);
      const row = (n: number) =>
        p.elements
          .filter((e) => e.course === n && e.layer === "masonry")
          .map((e) => [e.from, e.to])
          .sort((a, b) => a[0] - b[0]);
      expect(row(1)).toEqual([
        [0, 2500],
        [2500, 5000],
        [5000, 7500],
        [7500, 10000],
      ]);
      expect(row(2)).toEqual([
        [0, 1250],
        [1250, 3750],
        [3750, 6250],
        [6250, 8750],
        [8750, 10000],
      ]);
      expect(row(3)).toEqual(row(1));
      expect(
        p.elements
          .filter((e) => e.course === 3)
          .every((e) => e.bottom === 1400 && e.top === 2100),
      ).toBe(true);
      const reverse = wallConstruction(local, { ...w, a: w.b, b: w.a });
      expect(reverse).toEqual(p);
    },
  );

  it("recorta peça perpendicular preservando identidade e dimensões completas", () => {
    const { local, w } = fixture();
    local.generated!.courses[0].pieces = [
      {
        id: "shared",
        x: 0,
        y: 0,
        width: 1250,
        height: 2500,
        kind: "whole",
        wallIds: [w.id, "neighbor"],
      },
    ];
    const p = wallConstruction(local, w).elements[0];
    expect(p).toMatchObject({
      id: "piece:1:shared",
      from: 0,
      to: 1250,
      continuation: true,
    });
    expect(p.details.join(" ")).toContain("25 × 12,5 × 7 cm");
  });

  it("graute respeita intervalos globais, altura própria e centros fracionários", () => {
    const { local, w } = fixture(false, 1251);
    local.model.floors[0].level = 7000;
    local.generated!.grouts = [
      {
        id: "axis",
        x: 0,
        y: 0,
        wallIds: [w.id],
        origins: ["manual:adjustment"],
        intervals: [
          { bottom: 7000, top: 7700 },
          { bottom: 8400, top: 10500 },
        ],
      },
      {
        id: "outside",
        x: 0,
        y: 1251,
        wallIds: [w.id],
        origins: [],
        intervals: [{ bottom: 7000, top: 10500 }],
      },
    ];
    const p = wallConstruction(local, w).elements.filter(
      (e) => e.kind === "grout",
    );
    expect(p.map((e) => [e.from, e.bottom, e.top])).toEqual([
      [625.5, 0, 700],
      [625.5, 1400, 2100],
    ]);
    expect(p[0].details).toContain("Inclusão manual");
  });

  it("preenchimento não depende do aço e trechos colineares são recortados", () => {
    const { local, w } = fixture();
    const row = local.generated!.courses[0];
    row.pieces = [
      {
        id: "channel",
        x: 0,
        y: 0,
        width: 12500,
        height: 1250,
        kind: "channel",
        wallIds: [w.id],
      },
    ];
    local.generated!.channels = [
      {
        id: "band",
        wallId: w.id,
        course: 1,
        top: 700,
        cells: Array.from({ length: 10 }, (_, i) => ({
          x: i * 1250,
          y: 0,
          origins: ["level:configured"],
        })),
      },
    ];
    const p = wallConstruction(local, w);
    expect(p.elements.filter((e) => e.kind === "bar")).toHaveLength(0);
    expect(p.elements.find((e) => e.kind === "horizontal")).toMatchObject({
      from: 0,
      to: 10000,
    });
    expect(p.elements.find((e) => e.kind === "horizontal")!.details).toContain(
      "Trecho completo: 125 cm",
    );
  });

  it("classifica grampos pela geometria das pontas, não pela associação ampla ao conjunto", () => {
    const { local, w } = fixture();
    const common = {
      course: 2,
      top: 1400,
      diameter: 63,
      length: 3250,
      leg: 1000,
      origins: [],
      wallIds: [w.id],
    };
    local.generated!.clamps = [
      { ...common, id: "parallel", a: { x: 0, y: 0 }, b: { x: 1250, y: 0 } },
      {
        ...common,
        id: "perp",
        a: { x: 0, y: 0 },
        b: { x: 0, y: 1250 },
        pending: "um dos furos previstos não está grauteado.",
      },
      {
        ...common,
        id: "unrelated",
        a: { x: 0, y: 2500 },
        b: { x: 1250, y: 2500 },
      },
      {
        ...common,
        id: "too-high",
        course: 4,
        top: 2800,
        a: { x: 0, y: 0 },
        b: { x: 1250, y: 0 },
      },
    ];
    const p = wallConstruction(local, w).elements.filter(
      (e) => e.kind === "clamp",
    );
    expect(p).toHaveLength(2);
    expect(p[0]).toMatchObject({
      perpendicular: false,
      bottom: 400,
      top: 1400,
      points: [625, 400, 625, 1400, 1875, 1400, 1875, 400],
    });
    expect(p[1]).toMatchObject({
      perpendicular: true,
      pending: "um dos furos previstos não está grauteado.",
    });
    expect(constructionHits(p, 625, 1400, 50)).toHaveLength(2);
    expect(constructionHits([p[1]], 625, 500, 50)).toHaveLength(0);
  });

  it("não inventa composição nem mistura peças antigas com intenção atual; consulta não escreve", () => {
    const { local, w } = fixture();
    const before = JSON.stringify(local);
    wallConstruction(local, w);
    expect(JSON.stringify(local)).toBe(before);
    const reference = local.generated;
    local.generationState.status = "outdated";
    expect(wallConstruction(local, w).elements).toEqual([]);
    expect(wallConstruction(local, w, reference)).toMatchObject({
      previous: true,
      generated: true,
    });
    local.generated = null;
    expect(wallConstruction(local, w)).toMatchObject({
      generated: false,
      courses: 3,
      elements: [],
    });
  });

  it("consulta barras geradas com identidade de pavimento e origens de canaleta de janela", () => {
    const { d, w } = fixture();
    w.height = 7000;
    d.model.floors[0].channelReinforcement = {
      enabled: true,
      count: 2,
      diameter: 100,
    };
    d.model.openings = [
      {
        id: crypto.randomUUID(),
        wallId: w.id,
        kind: "window",
        offset: 2500,
        width: 2500,
        base: 2100,
        height: 2100,
      },
    ];
    d.generated = generate(d);
    const local = floorView(d, w.floorId),
      before = JSON.stringify(d);
    const p = wallConstruction(local, w);
    const bars = p.elements.filter((e) => e.kind === "bar");
    expect(bars.length).toBeGreaterThan(0);
    expect(
      bars.every(
        (e) => e.count === 2 && e.details.includes("2 barra(s) · Ø 10 mm"),
      ),
    ).toBe(true);
    expect(bars.flatMap((e) => e.details)).toContain(
      "Janela 1 · faixa superior",
    );
    expect(bars.flatMap((e) => e.details)).toContain(
      "Janela 1 · faixa inferior",
    );
    expect(
      p.elements
        .filter((e) => e.layer === "masonry" && e.course === 4)
        .some((e) => e.from < 5000 && e.to > 2500),
    ).toBe(false);
    expect(JSON.stringify(d)).toBe(before);
  });

  it.each(["L", "T", "cross"] as const)(
    "recorta encontro %s real com alturas diferentes e sem duplicar identidades",
    (kind) => {
      const { d, w } = fixture();
      w.height = 2800;
      if (kind === "T" || kind === "cross") {
        w.a.x = -5000;
        w.b.x = 5000;
      }
      d.model.walls.push(
        makeWall(
          { x: 0, y: kind === "cross" ? -5000 : kind === "L" ? 0 : 1250 },
          { x: 0, y: 5000 },
          1250,
          w.floorId,
          2100,
          1,
        )!,
      );
      d.generated = generate(d);
      for (const wall of d.model.walls) {
        const p = wallConstruction(floorView(d, wall.floorId), wall);
        const pieces = p.elements.filter((e) => e.layer === "masonry");
        expect(pieces.length).toBeGreaterThan(0);
        expect(new Set(pieces.map((e) => e.id)).size).toBe(pieces.length);
        expect(
          pieces.every(
            (e) =>
              e.bottom >= 0 &&
              e.top <= p.height &&
              e.from >= 0 &&
              e.to <= p.span,
          ),
        ).toBe(true);
        for (let n = 1; n <= wall.height / d.project.base.height; n++)
          expect(
            pieces
              .filter((e) => e.course === n)
              .reduce(
                (sum, e) =>
                  sum +
                  Math.max(
                    0,
                    Math.min(e.to, p.selectedTo) -
                      Math.max(e.from, p.selectedFrom),
                  ),
                0,
              ),
          ).toBe(length(wall));
      }
    },
  );
});

describe("T-045 paredes vizinhas na vista", () => {
  it.each([1, -1] as const)(
    "revela o ponto esquerdo no canto, mantendo o prolongamento limitado ao ponto, lado %s",
    (side) => {
      const { d, w } = fixture();
      d.model.walls.push(
        makeWall(
          { x: 0, y: 0 },
          { x: 0, y: 10000 },
          1250,
          w.floorId,
          2100,
          side,
        )!,
      );
      d.project.channelLevels = [{ id: crypto.randomUUID(), top: 1400 }];
      d.model.floors[0].channelReinforcement = {
        enabled: true,
        count: 2,
        diameter: 100,
      };
      d.generated = generate(d);
      const local = floorView(d, w.floorId),
        before = JSON.stringify(local);
      const p = wallConstruction(local, w);
      const point = p.elements.find((e) => e.kind === "bar" && e.endOn)!;
      expect(point).toBeDefined();
      expect(point.from).toBe(625);
      const line = p.elements.find((e) => e.kind === "bar" && !e.endOn)!;
      const extent = constructionBarExtent(line, p.elements, 1250);
      expect(line.from).toBe(side === -1 ? 1250 : 0);
      expect(extent.from).toBe(point.from);
      expect(extent.from).toBeGreaterThan(0);
      const steel = p.elements.filter((e) => e.layer === "steel");
      expect(constructionHits(steel, 900, 1155, 10, 1250)).toContain(line);
      expect(constructionHits(steel, 100, 1155, 10, 1250)).not.toContain(line);
      expect(JSON.stringify(local)).toBe(before);
    },
  );
  function context() {
    const { d, w } = fixture();
    const neighbor = makeWall(
      { x: 10000, y: 0 },
      { x: 10000, y: 20000 },
      1250,
      w.floorId,
      2800,
      1,
    )!;
    d.model.walls.push(neighbor);
    d.generated = generate(d);
    const local = floorView(d, w.floorId);
    return { d, w, neighbor, local };
  }
  it("mostra somente um módulo da perpendicular de perfil e respeita a altura de cada parede", () => {
    const { local, w, neighbor } = context();
    const before = JSON.stringify(local),
      p = wallConstruction(local, w);
    expect(p).toMatchObject({
      span: 11250,
      height: 2800,
      selectedFrom: 0,
      selectedTo: 10000,
    });
    expect(p.sections.find((s) => s.wallId === neighbor.id)).toMatchObject({
      profile: true,
      from: 10000,
      to: 11250,
      box: { x: 10000, y: 0, width: 1250, height: 1250 },
    });
    const pieces = p.elements.filter((e) => e.layer === "masonry");
    for (const course of [1, 2, 3])
      expect(
        pieces
          .filter((e) => e.course === course)
          .reduce((sum, e) => sum + e.to - e.from, 0),
      ).toBe(11250);
    expect(
      pieces
        .filter((e) => e.course === 4)
        .map((e) => [e.from, e.to, e.bottom, e.top]),
    ).toEqual([[10000, 11250, 2100, 2800]]);
    expect(new Set(pieces.map((e) => e.id)).size).toBe(pieces.length);
    expect(JSON.stringify(local)).toBe(before);
    expect(wallConstruction(local, { ...w, a: w.b, b: w.a })).toEqual(p);
  });
  it("inclui perfil antes do início da selecionada, sem duplicar a peça compartilhada", () => {
    const { d, w } = fixture();
    d.model.walls.push(
      makeWall(
        { x: -1250, y: 0 },
        { x: -1250, y: 10000 },
        1250,
        w.floorId,
        2100,
        1,
      )!,
    );
    d.generated = generate(d);
    const p = wallConstruction(floorView(d, w.floorId), w);
    expect(p).toMatchObject({
      span: 11250,
      selectedFrom: 1250,
      selectedTo: 11250,
    });
    const row = p.elements.filter(
      (e) => e.course === 1 && e.layer === "masonry",
    );
    expect(row.reduce((sum, e) => sum + e.to - e.from, 0)).toBe(11250);
    expect(new Set(row.map((e) => e.id)).size).toBe(row.length);
  });
  it.each([1250, 1251])(
    "projeta vizinha de uma parede vertical e preserva centros de módulo %s",
    (m) => {
      const { d, w } = fixture(true, m);
      const neighbor = makeWall(
        { x: 0, y: 8 * m },
        { x: 16 * m, y: 8 * m },
        m,
        w.floorId,
        2800,
        1,
      )!;
      d.model.walls.push(neighbor);
      d.generated = generate(d);
      const local = floorView(d, w.floorId),
        p = wallConstruction(local, w);
      expect(p.span).toBe(9 * m);
      expect(p.sections.find((s) => s.profile)?.box).toEqual({
        x: 0,
        y: 8 * m,
        width: m,
        height: m,
      });
      const upper = p.elements.filter(
        (e) => e.layer === "masonry" && e.course === 4,
      );
      expect(upper.map((e) => [e.from, e.to])).toEqual([[8 * m, 9 * m]]);
    },
  );
  it("mostra barras de perfil de ponta, sem projetar o comprimento da parede perpendicular", () => {
    const { d, w, neighbor } = context();
    d.project.channelLevels = [{ id: crypto.randomUUID(), top: 2800 }];
    d.model.floors[0].channelReinforcement = {
      enabled: true,
      count: 2,
      diameter: 100,
    };
    d.generated = generate(d);
    const p = wallConstruction(floorView(d, w.floorId), w);
    const bars = p.elements.filter((e) => e.kind === "bar");
    expect(bars).toHaveLength(1);
    expect(bars[0]).toMatchObject({
      endOn: true,
      from: 10625,
      to: 10625,
      course: 4,
      count: 2,
      wallIds: [neighbor.id],
    });
    expect(bars[0].details).toContain("Trecho completo: 200 cm");
    expect(constructionHits(bars, 10625, 2100 + 700 * 0.65, 50)).toEqual(bars);
  });
  it("acompanha a cadeia colinear, com alturas e vãos próprios, sem incluir paredes separadas", () => {
    const { d, w } = fixture();
    const add = (from: number, to: number, y: number, height: number) =>
      makeWall({ x: from, y }, { x: to, y }, 1250, w.floorId, height, 1)!;
    const left = add(-5000, 0, 0, 1400),
      right = add(10000, 15000, 0, 2800);
    const gap = add(16250, 20000, 0, 2100),
      parallel = add(0, 10000, 1250, 2100);
    d.model.walls.push(left, right, gap, parallel);
    d.model.openings.push({
      id: crypto.randomUUID(),
      wallId: right.id,
      kind: "window",
      offset: 1250,
      width: 1250,
      base: 700,
      height: 700,
    });
    d.generated = generate(d);
    const local = floorView(d, w.floorId),
      p = wallConstruction(local, w);
    expect(p.sections.map((s) => s.wallId)).toEqual([left.id, w.id, right.id]);
    expect(p).toMatchObject({
      span: 20000,
      height: 2800,
      selectedFrom: 5000,
      selectedTo: 15000,
    });
    expect(p.openings).toMatchObject([
      {
        wallId: right.id,
        label: "Janela 1 · Parede 3",
        from: 16250,
        to: 17500,
      },
    ]);
    const pieces = p.elements.filter((e) => e.layer === "masonry");
    for (const row of [1, 3, 4])
      expect(
        pieces
          .filter((e) => e.course === row)
          .reduce((sum, e) => sum + e.to - e.from, 0),
      ).toBe(row === 1 ? 20000 : row === 3 ? 15000 : 5000);
    expect(
      pieces
        .filter((e) => e.course === 2)
        .some((e) => e.from < 17500 && e.to > 16250),
    ).toBe(false);
  });
  it("não atravessa intervalos vazios, contato por vértice ou outros pavimentos", () => {
    const { local, w } = fixture();
    const add = (x: number, y0: number, y1: number) =>
      makeWall({ x, y: y0 }, { x, y: y1 }, 1250, w.floorId, 2100, 1)!;
    local.model.walls.push(add(10000, 1250, 10000), add(11250, 0, 10000), {
      ...add(10000, 0, 10000),
      floorId: "other-floor",
    });
    expect(
      constructionSections(local, w).sections.map((s) => s.wallId),
    ).toEqual([w.id]);
  });
  it("o perfil consulta somente a faixa junto ao encontro, sem trazer grautes de regiões distantes", () => {
    const { local, w, neighbor } = context();
    local.generated!.grouts = [
      {
        id: "near",
        x: 10000,
        y: 0,
        wallIds: [neighbor.id],
        origins: [],
        intervals: [{ bottom: 0, top: 2800 }],
      },
      {
        id: "far",
        x: 10000,
        y: 10000,
        wallIds: [neighbor.id],
        origins: [],
        intervals: [{ bottom: 0, top: 2800 }],
      },
    ];
    const grautes = wallConstruction(local, w).elements.filter(
      (e) => e.kind === "grout",
    );
    expect(grautes).toMatchObject([
      { id: "grout:near:0", from: 10625, to: 10625, bottom: 0, top: 2800 },
    ]);
    local.generated = null;
    const reference = wallConstruction(local, w);
    expect(reference.sections).toHaveLength(2);
    expect(reference.elements).toEqual([]);
  });
});
