import { expect, it } from "vitest";
import {
  createProject,
  makeWall,
  type Opening,
  type Project,
} from "../src/domain/project";
import {
  constructionView,
  initialViewVisibility,
  visibleParts,
  viewPoint,
  type ViewPart,
} from "../src/domain/construction-view";
import {
  constructionGeometry,
  cameraClipping,
} from "../src/editor/three/ConstructionScene";
import {
  Mesh,
  MeshBasicMaterial,
  DoubleSide,
  Raycaster,
  Vector3,
  OrthographicCamera,
} from "three";
import { roofFaces, type Roof } from "../src/domain/roofs";

function fixture() {
  const doc = createProject("3D", { length: 2500, width: 1250, height: 700 });
  const floor = doc.model.floors[0];
  floor.level = 30000;
  const wall = makeWall(
    { x: 0, y: 0 },
    { x: 40000, y: 0 },
    1250,
    floor.id,
    28000,
    1,
  )!;
  doc.model.walls = [wall];
  return { doc, wall, floor };
}
const volume = (parts: ViewPart[]) =>
  parts.reduce(
    (sum, p) =>
      sum + (p.kind === "box" ? p.size.reduce((a, b) => a * b, 1) : 0),
    0,
  );
it("projeta cotas, espessura, coordenadas e não modifica intenção", () => {
  const { doc } = fixture(),
    before = structuredClone(doc),
    scene = constructionView(doc),
    p = scene.parts[0];
  expect(scene.issues).toEqual([]);
  expect(p.kind).toBe("box");
  if (p.kind === "box") {
    expect(p.min).toEqual([0, 0, 30000]);
    expect(p.size).toEqual([40000, 1250, 28000]);
  }
  expect(viewPoint([10000, 20000, 30000], [0, 0, 0])).toEqual([1, 3, 2]);
  expect(doc).toEqual(before);
});
it("recorta a janela na altura global correta e mantém vazio atravessando a parede", () => {
  const { doc, wall } = fixture();
  doc.model.openings = [
    {
      id: "window",
      wallId: wall.id,
      kind: "window",
      offset: 10000,
      width: 10000,
      base: 10000,
      height: 12000,
    },
  ];
  const { parts } = constructionView(doc),
    walls = parts.filter((p) => p.category === "walls");
  expect(volume(walls)).toBe(40000 * 1250 * 28000 - 10000 * 1250 * 12000);
  expect(
    walls.every(
      (p) =>
        p.kind !== "box" ||
        !(
          p.min[0] < 20000 &&
          p.min[0] + p.size[0] > 10000 &&
          p.min[2] < 52000 &&
          p.min[2] + p.size[2] > 40000
        ),
    ),
  ).toBe(true);
  expect(
    parts.some((p) => p.category === "openings" && p.material === "glass"),
  ).toBe(true);
});
it("união visual de vãos coincidentes não duplica o vazio e vão livre não ganha esquadria", () => {
  const { doc, wall } = fixture();
  const o: Opening = {
    id: "a",
    wallId: wall.id,
    kind: "opening",
    offset: 10000,
    width: 10000,
    base: 0,
    height: 21000,
  };
  doc.model.openings = [o, { ...o, id: "b", offset: 15000 }];
  const { parts } = constructionView(doc);
  expect(parts.every((p) => p.category === "walls")).toBe(true);
  expect(volume(parts)).toBe(40000 * 1250 * 28000 - 15000 * 1250 * 21000);
});
it("lado e sentido da parede preservam a posição mundial do vão", () => {
  const { doc, wall } = fixture();
  wall.a = { x: 5000, y: 40000 };
  wall.b = { x: 5000, y: 0 };
  wall.side = -1;
  doc.model.openings = [
    {
      id: "a",
      wallId: wall.id,
      kind: "opening",
      offset: 10000,
      width: 10000,
      base: 0,
      height: 21000,
    },
  ];
  const { parts } = constructionView(doc);
  expect(
    parts.every(
      (p) => p.kind === "box" && p.min[0] === 3750 && p.size[0] === 1250,
    ),
  ).toBe(true);
  expect(volume(parts)).toBe(40000 * 1250 * 28000 - 10000 * 1250 * 21000);
});
it("distingue porta de correr de uma folha e janela de correr de duas folhas", () => {
  const { doc, wall } = fixture();
  const o: Opening = {
    id: "a",
    wallId: wall.id,
    kind: "door",
    offset: 10000,
    width: 10000,
    base: 0,
    height: 21000,
    appearance: { type: "sliding", orientation: 0 },
  };
  doc.model.openings = [o];
  const door = constructionView(doc).parts.filter(
    (p) => p.category === "openings",
  );
  doc.model.openings = [{ ...o, kind: "window" }];
  const window = constructionView(doc).parts.filter(
    (p) => p.category === "openings",
  );
  expect(door.filter((p) => p.material === "neutral")).toHaveLength(1);
  expect(window.filter((p) => p.material === "glass")).toHaveLength(2);
});
it.each(["quad-sliding", "double-sliding", "sliding"] as const)(
  "%s mantém folhas fixas sem puxadores",
  (type) => {
    const { doc, wall } = fixture();
    doc.model.openings = [
      {
        id: "sliding",
        wallId: wall.id,
        kind: type === "sliding" ? "window" : "door",
        offset: 10000,
        width: 10000,
        base: 0,
        height: 21000,
        appearance: { type, orientation: 0 },
      },
    ];
    const parts = constructionView(doc).parts.filter(
      (p) => p.category === "openings",
    );
    expect(parts.filter((p) => p.material === "hardware")).toHaveLength(
      type === "quad-sliding" ? 2 : 1,
    );
    if (type === "quad-sliding") {
      const leaves = parts.filter(
        (p) => p.kind === "box" && p.material === "neutral",
      );
      expect(leaves).toHaveLength(4);
      const depth = leaves.map((p) => (p.kind === "box" ? p.min[1] : NaN));
      expect(depth[0]).toBe(depth[3]);
      expect(depth[1]).toBe(depth[2]);
      expect(depth[0]).not.toBe(depth[1]);
      const handles = parts.filter((p) => p.material === "hardware");
      expect(
        handles.every(
          (p) =>
            p.kind === "box" &&
            p.min[0] > 10000 + 10000 / 3 &&
            p.min[0] + p.size[0] < 10000 + 20000 / 3,
        ),
      ).toBe(true);
    }
  },
);
it("plano próximo acompanha o zoom sem cortar a construção e o distante inclui o terreno", () => {
  const distant = cameraClipping(30000, 40000),
    close = cameraClipping(0.1, 20000);
  expect(distant.near).toBeLessThan(1);
  expect(close.near).toBeGreaterThan(0);
  expect(close.near).toBeLessThan(0.1 / 100);
  expect(close.near).toBeLessThan(distant.near);
  expect(close.far).toBeGreaterThan(20000);
});
it("telhado soma a cota do proprietário sem cortar paredes", () => {
  const { doc, floor } = fixture();
  doc.model.roofs = [
    {
      id: "roof",
      name: "Cobertura",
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
    },
  ];
  const scene = constructionView(doc),
    points = scene.parts.flatMap((p) =>
      p.category === "roofs" && p.kind === "surface" ? p.points : [],
    );
  expect(Math.min(...points.map((p) => p.z))).toBe(58000);
  expect(Math.max(...points.map((p) => p.z))).toBe(66000);
  expect(volume(scene.parts.filter((p) => p.category === "walls"))).toBe(
    40000 * 1250 * 28000,
  );
});
it.each([
  ["sandwich", 500],
  ["fiber-cement", 500],
  ["metal", 1000],
  ["ceramic", 1000],
  ["other", 500],
  [undefined, 500],
] as const)(
  "%s usa espessura normal ilustrativa sem deslocar a superfície superior",
  (type, thickness) => {
    const { doc, floor } = fixture();
    const roof: Roof = {
      id: "cover",
      name: "Cobertura",
      floorId: floor.id,
      x: 0,
      y: 0,
      width: 40000,
      depth: 40000,
      height: 28000,
      pitch: 10000,
      kind: "gable",
      orientation: "y",
      eaves: { left: 0, right: 0, top: 0, bottom: 0 },
      covering: { type },
    };
    doc.model.roofs = [roof];
    const before = structuredClone(doc);
    const parts = constructionView(doc).parts.filter(
      (p) => p.category === "roofs",
    );
    expect(parts).toHaveLength(2);
    for (const part of parts) {
      expect(part.kind).toBe("surface");
      if (part.kind !== "surface") continue;
      expect(part.normalThickness).toBe(thickness);
      expect(part.depth).toBeCloseTo(thickness * Math.SQRT2);
      const face = roofFaces(roof).find((f) => part.id.endsWith(f.side))!;
      expect(part.points).toEqual(
        face.points.map((p) => ({ ...p, z: p.z + floor.level })),
      );
      expect(part.outerEdges?.filter(Boolean)).toHaveLength(3);
      const geometry = constructionGeometry(part, [0, 0, 0], doc.project.base);
      expect(geometry.getAttribute("uv").count).toBe(
        geometry.getAttribute("position").count,
      );
      expect(geometry.groups.map((g) => g.materialIndex)).toEqual([0, 1]);
      geometry.dispose();
    }
    expect(doc).toEqual(before);
  },
);
it("cobertura sólida tem topo e fundo, sem parede interna na cumeeira", () => {
  const { doc, floor } = fixture();
  floor.level = 0;
  doc.model.roofs = [
    {
      id: "cover",
      name: "Cobertura",
      floorId: floor.id,
      x: 0,
      y: 0,
      width: 40000,
      depth: 40000,
      height: 28000,
      pitch: 2000,
      kind: "gable",
      orientation: "y",
      eaves: { left: 0, right: 0, top: 0, bottom: 0 },
      covering: { type: "metal" },
    },
  ];
  const parts = constructionView(doc).parts.filter(
    (p) => p.category === "roofs",
  );
  const material = new MeshBasicMaterial({ side: DoubleSide });
  for (const part of parts) {
    const geometry = constructionGeometry(part, [0, 0, 0], doc.project.base),
      p = geometry.getAttribute("position");
    for (let i = 0; i < p.count; i += 3) {
      const onRidge = [i, i + 1, i + 2].every(
        (j) => Math.abs(p.getX(j) - 2) < 1e-6,
      );
      expect(onRidge).toBe(false);
    }
    if (part.id.endsWith("left")) {
      const mesh = new Mesh(geometry, material);
      mesh.updateMatrixWorld();
      const hits = new Raycaster(
        new Vector3(1.13, 10, 0.87),
        new Vector3(0, -1, 0),
      ).intersectObject(mesh);
      expect(hits).toHaveLength(2);
      expect(hits[0].point.y - hits[1].point.y).toBeCloseTo(
        0.1 * Math.sqrt(1.04),
        5,
      );
    }
    geometry.dispose();
  }
  material.dispose();
});
it("laje negativa mantém topo e fundo e sua abertura não é tampada pela triangulação", () => {
  const { doc, floor } = fixture();
  floor.level = -14000;
  doc.model.walls = [];
  doc.model.slabs = [
    {
      id: "slab",
      floorId: floor.id,
      thickness: 1200,
      contour: [
        { x: 0, y: 0 },
        { x: 40000, y: 0 },
        { x: 40000, y: 40000 },
        { x: 0, y: 40000 },
      ],
      openings: [
        {
          id: "hole",
          contour: [
            { x: 10000, y: 10000 },
            { x: 20000, y: 10000 },
            { x: 20000, y: 20000 },
            { x: 10000, y: 20000 },
          ],
        },
      ],
    },
  ];
  const scene = constructionView(doc),
    part = scene.parts[0];
  const geometry = constructionGeometry(part, [0, 0, 0], doc.project.base),
    material = new MeshBasicMaterial({ side: DoubleSide }),
    mesh = new Mesh(geometry, material);
  mesh.updateMatrixWorld();
  geometry.computeBoundingBox();
  expect(geometry.boundingBox!.max.y).toBeCloseTo(-1.4);
  expect(geometry.boundingBox!.min.y).toBeCloseTo(-1.52);
  expect(
    new Raycaster(
      new Vector3(1.5, 10, 1.5),
      new Vector3(0, -1, 0),
    ).intersectObject(mesh),
  ).toHaveLength(0);
  expect(
    new Raycaster(
      new Vector3(0.5, 10, 0.5),
      new Vector3(0, -1, 0),
    ).intersectObject(mesh).length,
  ).toBeGreaterThan(0);
  geometry.dispose();
  material.dispose();
});
it("planta assimétrica conserva lados, abertura e textura na vista superior 3D", () => {
  const { doc } = fixture();
  const contour = [
    { x: 10000, y: 20000 },
    { x: 70000, y: 20000 },
    { x: 70000, y: 40000 },
    { x: 30000, y: 40000 },
    { x: 30000, y: 70000 },
    { x: 10000, y: 70000 },
  ];
  const origin: [number, number, number] = [40000, 45000, 0];
  const camera = new OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
  camera.position.set(0, 10, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const screen = (x: number, y: number) => {
    const p = new Vector3(...viewPoint([x, y, 0], origin)).project(camera);
    return [p.x, -p.y];
  };
  // Literal screen directions, independent of the conversion under test.
  for (const [x, y, sx, sy] of [
    [10000, 20000, -0.6, -0.5],
    [70000, 20000, 0.6, -0.5],
    [10000, 70000, -0.6, 0.5],
  ]) {
    const projected = screen(x, y);
    expect(projected[0]).toBeCloseTo(sx, 6);
    expect(projected[1]).toBeCloseTo(sy, 6);
  }
  const part: ViewPart = {
    id: "asymmetric-slab",
    category: "slabs",
    material: "concrete",
    kind: "surface",
    points: contour.map((p) => ({ ...p, z: 0 })),
    depth: 1200,
    holes: [
      [
        { x: 15000, y: 25000 },
        { x: 25000, y: 25000 },
        { x: 25000, y: 35000 },
        { x: 15000, y: 35000 },
      ],
    ],
  };
  const geometry = constructionGeometry(part, origin, doc.project.base);
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const mesh = new Mesh(geometry, material);
  mesh.updateMatrixWorld();
  const hits = (x: number, z: number) =>
    new Raycaster(new Vector3(x, 10, z), new Vector3(0, -1, 0)).intersectObject(
      mesh,
    );
  expect(hits(-2, -1.5)).toHaveLength(0); // Upper-left opening.
  expect(hits(1, 1)).toHaveLength(0); // Missing lower-right arm of the L.
  expect(hits(-2, 1).length).toBeGreaterThan(0); // Lower-left solid arm.
  geometry.dispose();
  const ground = constructionGeometry(
    {
      ...part,
      category: "terrain",
      material: "terrain-soft",
      depth: 0,
      holes: [],
      textureOrigin: { x: 5000, y: 10000 },
    },
    origin,
    doc.project.base,
  );
  const position = ground.getAttribute("position"),
    uv = ground.getAttribute("uv");
  // Moving toward the bottom of the plan must advance terrain texture V.
  let top = 0,
    bottom = 0;
  for (let i = 0; i < position.count; i++) {
    if (position.getZ(i) < position.getZ(top)) top = i;
    if (position.getZ(i) > position.getZ(bottom)) bottom = i;
  }
  expect(position.getZ(top)).toBeCloseTo(-2.5);
  expect(position.getZ(bottom)).toBeCloseTo(2.5);
  expect(uv.getY(bottom)).toBeGreaterThan(uv.getY(top));
  ground.dispose();
  material.dispose();
});
it("terreno fica em zero, conserva material/origem e tem filtro independente", () => {
  const { doc } = fixture();
  doc.model.terrain = {
    id: "ground",
    revision: 1,
    material: "grass",
    textureOrigin: { x: 1000, y: 2000 },
    contour: [
      { x: 0, y: 0 },
      { x: 50000, y: 0 },
      { x: 50000, y: 50000 },
      { x: 0, y: 50000 },
    ],
  };
  const scene = constructionView(doc),
    terrain = scene.parts.find((p) => p.category === "terrain")!;
  expect(terrain.material).toBe("terrain-grass");
  if (terrain.kind === "surface") {
    expect(terrain.points.every((p) => p.z === 0)).toBe(true);
    expect(terrain.depth).toBe(0);
  }
  const v = initialViewVisibility();
  v.hiddenFloors = [doc.model.floors[0].id];
  expect(visibleParts(scene.parts, v)).toEqual([terrain]);
  v.terrain = false;
  expect(visibleParts(scene.parts, v)).toEqual([]);
});
it("não inventa terreno e informa geometria incompatível sem reparo silencioso", () => {
  const { doc } = fixture();
  doc.model.walls[0].height = -1;
  const scene = constructionView(doc);
  expect(scene.parts).toEqual([]);
  expect(scene.issues).toHaveLength(1);
  expect(doc.model.walls[0].height).toBe(-1);
  const empty: Project = { ...doc, model: { ...doc.model, walls: [] } };
  expect(constructionView(empty).origin).toEqual([0, 0, 0]);
});
