import { expect, it } from "vitest";
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { createProject, makeWall, type Opening } from "../src/domain/project";
import {
  COBOGO_PATTERNS,
  cobogoCellHoles,
  cobogoHoles,
  type CobogoPattern,
} from "../src/domain/cobogo";
import { constructionView } from "../src/domain/construction-view";
import { constructionGeometry } from "../src/editor/three/ConstructionScene";
import { openingSymbolStrokes } from "../src/domain/opening-symbol";
import {
  constructionOpenings,
  validAppearance,
} from "../src/domain/opening-appearance";
import {
  parseFile,
  serializeFile,
  validateProject,
  importedCopy,
} from "../src/persistence/files";
import { duplicateFloor } from "../src/domain/floors";
import { generate } from "../src/domain/composition";
import { CURRENT_PROJECT_FORMAT } from "../src/domain/project-format";
import { DEFAULT_COBOGO_COLOR } from "../src/domain/cobogo";

const holeCounts: Record<CobogoPattern, number> = {
  square: 1,
  circle: 1,
  diamond: 1,
  cross: 1,
  hexagon: 1,
  flower: 1,
  "rectangular-weave": 5,
  "half-diagonal": 1,
  "square-corners": 5,
  "oblique-band": 4,
  "open-diagonal": 2,
  "floral-arcs": 5,
};

it("orientação da referência diagonal conserva o vazio superior no 3D", () => {
  const holes = cobogoHoles("half-diagonal", 2500, 2500);
  expect(holes).toHaveLength(1);
  const expected = [
    { x: 350, y: 2200 },
    { x: 2200, y: 2200 },
    { x: 2200, y: 350 },
  ];
  holes[0].forEach((p, i) => {
    expect(p.x).toBeCloseTo(expected[i].x, 8);
    expect(p.y).toBeCloseTo(expected[i].y, 8);
  });
});

it.each(COBOGO_PATTERNS)(
  "%s: tamanhos 3D preservam Médio e escalam os desenhos em 50%/150%",
  (pattern) => {
    const medium = cobogoHoles(pattern, 10000, 15000);
    expect(cobogoHoles(pattern, 10000, 15000, "medium")).toEqual(medium);
    const span = (ring: { x: number; y: number }[], axis: "x" | "y") =>
      Math.max(...ring.map((p) => p[axis])) -
      Math.min(...ring.map((p) => p[axis]));
    for (const [size, factor, count] of [
      ["small", 0.5, 96],
      ["large", 1.5, 8],
    ] as const) {
      const holes = cobogoHoles(pattern, 10000, 15000, size);
      expect(holes).toHaveLength(count * holeCounts[pattern]);
      for (const axis of ["x", "y"] as const)
        expect(span(holes[0], axis)).toBeCloseTo(
          span(medium[0], axis) * factor,
          8,
        );
    }
    for (const size of ["small", "medium", "large"] as const) {
      for (const [width, height] of [
        [10000, 15000],
        [100, 700],
        [1e8, 1e8],
      ]) {
        const holes = cobogoHoles(pattern, width, height, size);
        expect(holes.length).toBeLessThanOrEqual(1024);
        expect(
          holes
            .flat()
            .every((p) => p.x > 0 && p.x < width && p.y > 0 && p.y < height),
        ).toBe(true);
      }
    }
  },
);

it("contrato de formatos: tamanho e cor exclusivos do 3D, padrões antigos e cópias", () => {
  const { doc, opening } = fixture();
  opening.cobogo = "flower";
  const previous = structuredClone(doc);
  const old = validateProject({ ...previous, schemaVersion: 45 });
  expect(old.model.openings[0].cobogoSize).toBeUndefined();
  expect(old.model.openings[0].cobogoColor).toBeUndefined();
  const originalPart = constructionView(old).parts.find(
    (p) => p.id === `${opening.id}:cobogo`,
  )!;
  expect(originalPart.color).toBe(DEFAULT_COBOGO_COLOR);
  const originalSymbol = openingSymbolStrokes(opening, true, 0, 0, 100, 12.5);
  opening.cobogoSize = "small";
  opening.cobogoColor = "#3477aa";
  expect(openingSymbolStrokes(opening, true, 0, 0, 100, 12.5)).toEqual(
    originalSymbol,
  );
  expect(constructionOpenings(doc.model.openings)).toEqual(
    constructionOpenings(previous.model.openings),
  );
  expect(generate(doc)).toEqual(generate(previous));
  const part = constructionView(doc).parts.find(
    (p) => p.id === `${opening.id}:cobogo`,
  )!;
  expect(part.color).toBe("#3477aa");
  expect(part).not.toEqual(originalPart);
  const loaded = parseFile(serializeFile(doc).text);
  expect(loaded.model.openings[0]).toEqual(opening);
  expect(importedCopy(loaded).model.openings[0]).toEqual(opening);
  const duplicated = duplicateFloor(
    loaded,
    loaded.model.floors[0].id,
    56000,
    "Cópia",
  );
  expect(
    duplicated.model.openings.every(
      (o) => o.cobogoSize === "small" && o.cobogoColor === "#3477aa",
    ),
  ).toBe(true);
  expect(() => validateProject({ ...doc, schemaVersion: 45 })).toThrow(
    /tamanho ou cor/,
  );
  for (const kind of ["door", "window"] as const) {
    const invalid = structuredClone(doc);
    invalid.model.openings[0].kind = kind;
    delete invalid.model.openings[0].cobogo;
    expect(validAppearance(invalid.model.openings[0])).toBe(false);
    expect(() => validateProject(invalid)).toThrow();
  }
  for (const fields of [
    { cobogoSize: "huge" },
    { cobogoColor: "red" },
    { cobogoColor: "#abc" },
    { cobogoSize: null },
    { cobogoColor: null },
  ])
    expect(() =>
      validateProject({
        ...doc,
        model: { ...doc.model, openings: [{ ...opening, ...fields }] },
      }),
    ).toThrow();
});

function fixture(vertical = false, side: 1 | -1 = 1) {
  const doc = createProject("Cobogó", {
    length: 2500,
    width: 1250,
    height: 700,
  });
  const floor = doc.model.floors[0];
  floor.level = 28000;
  const wall = makeWall(
    { x: 10000, y: 20000 },
    vertical ? { x: 10000, y: 60000 } : { x: 50000, y: 20000 },
    1250,
    floor.id,
    28000,
    side,
  )!;
  doc.model.walls = [wall];
  const opening: Opening = {
    id: crypto.randomUUID(),
    wallId: wall.id,
    kind: "opening",
    offset: 5000,
    width: 10000,
    base: 7000,
    height: 14000,
  };
  doc.model.openings = [opening];
  return { doc, opening, wall };
}

it("doze padrões distintos, com os recortes de cada referência e detalhe limitado", () => {
  expect(COBOGO_PATTERNS).toHaveLength(12);
  const motifs = COBOGO_PATTERNS.map(cobogoCellHoles);
  expect(new Set(motifs.map((h) => JSON.stringify(h))).size).toBe(12);
  for (const pattern of COBOGO_PATTERNS) {
    const holes = cobogoCellHoles(pattern);
    expect(holes).toHaveLength(holeCounts[pattern]);
    for (const ring of holes) {
      if (pattern === "half-diagonal" || pattern === "open-diagonal")
        expect(ring).toHaveLength(3);
      else expect(ring.length).toBeGreaterThanOrEqual(4);
      expect(ring.every((p) => p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1)).toBe(
        true,
      );
    }
  }
  expect(cobogoHoles("flower", 1e8, 1e8)).toHaveLength(256);
});

it.each(COBOGO_PATTERNS)(
  "%s: Planta reconhecível, rotacionada e restrita ao vão",
  (pattern) => {
    const o = { kind: "opening" as const, cobogo: pattern };
    const h = openingSymbolStrokes(o, true, 0, 0, 100, 12.5);
    const v = openingSymbolStrokes(o, false, 0, 0, 12.5, 100);
    expect(h.length).toBeGreaterThan(1);
    expect(v).toEqual(
      h.map((s) => ({
        ...s,
        points: s.points.map((p) => ({ x: 12.5 - p.y, y: p.x })),
      })),
    );
    expect(
      h
        .flatMap((s) => s.points)
        .every((p) => p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 12.5),
    ).toBe(true);
    expect(
      openingSymbolStrokes({ kind: "opening" }, true, 0, 0, 100, 12.5),
    ).toEqual([]);
  },
);

for (const vertical of [false, true])
  for (const side of [1, -1] as const)
    it.each(
      COBOGO_PATTERNS.flatMap((pattern) =>
        (["small", "medium", "large"] as const).map(
          (size) => [pattern, size] as const,
        ),
      ),
    )(
      `%s %s: perfurações 3D atravessam a espessura (vertical=${vertical}, side=${side})`,
      (pattern, size) => {
        const { doc, opening } = fixture(vertical, side);
        opening.cobogo = pattern;
        opening.cobogoSize = size;
        const before = structuredClone(doc);
        const scene = constructionView(doc);
        expect(scene.issues).toEqual([]);
        const part = scene.parts.find((p) => p.id === `${opening.id}:cobogo`)!;
        expect(part.kind).toBe("surface");
        if (part.kind !== "surface") throw Error("Superfície ausente");
        expect(part.holes.length).toBeGreaterThan(0);
        const origin: [number, number, number] = [10000, 20000, 28000];
        const geometry = constructionGeometry(part, origin, doc.project.base);
        const material = new MeshBasicMaterial({ side: DoubleSide });
        const mesh = new Mesh(geometry, material);
        mesh.updateMatrixWorld(true);
        const hit = (u: number, z: number, reverse = false) => {
          const cross = reverse ? 1 : -1;
          const position = vertical
            ? new Vector3(cross, z / 10000, u / 10000)
            : new Vector3(u / 10000, z / 10000, cross);
          const direction = vertical
            ? new Vector3(reverse ? -1 : 1, 0, 0)
            : new Vector3(0, 0, reverse ? -1 : 1);
          return new Raycaster(position, direction).intersectObject(mesh)
            .length;
        };
        // First cell center is open; its lower left web remains solid, from both faces.
        for (const reverse of [false, true]) {
          for (const hole of part.holes.slice(0, holeCounts[pattern])) {
            // Each template starts at a convex corner: sample just inside it,
            // including the concave L cutouts where the vertex mean is outside.
            const sample = (axis: "x" | "y") =>
              hole[0][axis] * 0.8 +
              hole[1][axis] * 0.1 +
              hole.at(-1)![axis] * 0.1;
            const u = sample("x") - (vertical ? origin[1] : origin[0]);
            const z = sample("y") - origin[2];
            expect(hit(u, z, reverse)).toBe(0);
          }
          expect(hit(5050, 7050, reverse)).toBeGreaterThan(0);
        }
        geometry.dispose();
        material.dispose();
        expect(doc).toEqual(before);
      },
    );

it.each(COBOGO_PATTERNS)(
  "%s: contrato de formatos, cópia e composição preservados",
  (pattern) => {
    const { doc, opening } = fixture();
    const original = generate(doc);
    opening.cobogo = pattern;
    expect(validAppearance(opening)).toBe(true);
    expect(constructionOpenings([opening])[0]).not.toHaveProperty("cobogo");
    expect(generate(doc)).toEqual(original);
    const loaded = parseFile(serializeFile(doc).text);
    expect(loaded.schemaVersion).toBe(CURRENT_PROJECT_FORMAT);
    expect(loaded.model.openings[0].cobogo).toBe(pattern);
    if (COBOGO_PATTERNS.indexOf(pattern) >= 6)
      expect(() => validateProject({ ...doc, schemaVersion: 46 })).toThrow(
        /novo padrão/,
      );
    else
      expect(
        validateProject({ ...doc, schemaVersion: 46 }).model.openings[0].cobogo,
      ).toBe(pattern);
    expect(importedCopy(loaded).model.openings[0].cobogo).toBe(pattern);
    const duplicated = duplicateFloor(
      loaded,
      loaded.model.floors[0].id,
      56000,
      "Cópia",
    );
    expect(duplicated.model.openings.map((o) => o.cobogo)).toEqual([
      pattern,
      pattern,
    ]);
    const old = { ...structuredClone(doc), schemaVersion: 44 };
    expect(() => validateProject(old)).toThrow(/cobogó em formato anterior/);
    delete old.model.openings[0].cobogo;
    expect(validateProject(old).model.openings[0].cobogo).toBeUndefined();
    for (const kind of ["door", "window"] as const) {
      const invalid = structuredClone(doc);
      invalid.model.openings[0].kind = kind;
      expect(validAppearance(invalid.model.openings[0])).toBe(false);
      expect(() => validateProject(invalid)).toThrow();
    }
  },
);

it("recusa padrões desconhecidos e valores malformados", () => {
  for (const value of ["unknown", "", null, {}, 1]) {
    const { doc } = fixture();
    const invalid = JSON.parse(JSON.stringify(doc));
    invalid.model.openings[0].cobogo = value;
    expect(() => validateProject(invalid)).toThrow();
  }
});
