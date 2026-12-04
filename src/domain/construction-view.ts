import { bounds, type Project, type Point, type Opening } from "./project";
import { roofBounds, roofFaces, validateRoof } from "./roofs";
import { validateSlab } from "./slabs";
import { validateTerrain } from "./terrain";
import { orientationCount } from "./opening-appearance";
import { wallEffectiveProfile, profileArea } from "./wall-roof";
import { cobogoHoles, DEFAULT_COBOGO_COLOR } from "./cobogo";
import { finishLevels, validateFloorFinishes } from "./floor-finishes";

export type ViewCategory = "walls" | "openings" | "slabs" | "roofs" | "terrain" | "floorFinishes";
export type ViewBox = {
  kind: "box";
  min: [number, number, number];
  size: [number, number, number];
  wallStart?: number;
  floorLevel?: number;
  horizontal?: boolean;
};
export type ViewSurface = {
  finishTile?: { patternId: string; length: number; width: number; origin: Point };
  kind: "surface";
  points: { x: number; y: number; z: number }[];
  holes: Point[][];
  depth: number;
  wallPrism?: {
    axis: "x" | "y";
    thickness: number;
    start: number;
    floor: number;
  };
  textureOrigin?: Point;
  normalThickness?: number;
  outerEdges?: boolean[];
  textureProjection?: {
    origin: Point;
    across: Point;
    down: Point;
    width: number;
    length: number;
  };
};
export type ViewPart = (ViewBox | ViewSurface) & {
  id: string;
  floorId?: string;
  category: ViewCategory;
  material: string;
  color?: string;
};
export type ViewVisibility = {
  hiddenFloors: string[];
  roofs: boolean;
  slabs: boolean;
  terrain: boolean;
};
export const initialViewVisibility = (): ViewVisibility => ({
  hiddenFloors: [],
  roofs: true,
  slabs: true,
  terrain: true,
});
export function visibleParts(parts: ViewPart[], v: ViewVisibility) {
  return parts.filter(
    (p) =>
      (!p.floorId || !v.hiddenFloors.includes(p.floorId)) &&
      (p.category !== "roofs" || v.roofs) &&
      (p.category !== "slabs" || v.slabs) &&
      (p.category !== "terrain" || v.terrain),
  );
}

/** All geometry remains in project units, XY horizontal and Z up. No graphics dependencies. */
export function constructionView(doc: Project) {
  const parts: ViewPart[] = [],
    issues: string[] = [];
  const floors = new Map(doc.model.floors.map((f) => [f.id, f]));
  const addBox = (
    id: string,
    floorId: string,
    category: ViewCategory,
    material: string,
    min: [number, number, number],
    size: [number, number, number],
    extra: Partial<ViewBox> = {},
  ) => {
    if (
      !min.every(Number.isFinite) ||
      !size.every((n) => Number.isFinite(n) && n > 0)
    )
      throw Error("Volume incompatível");
    parts.push({
      kind: "box",
      id,
      floorId,
      category,
      material,
      min,
      size,
      ...extra,
    });
  };
  for (const [index, wall] of doc.model.walls.entries()) {
    const startIndex = parts.length;
    try {
      const floor = floors.get(wall.floorId);
      if (!floor) throw Error("Pavimento ausente");
      const horizontal = wall.a.y === wall.b.y;
      if (!Number.isFinite(wall.height) || wall.height <= 0)
        throw Error("Altura incompatível");
      if (!horizontal && wall.a.x !== wall.b.x)
        throw Error("Parede não ortogonal");
      const b = bounds(wall, doc.project.base.width),
        length = horizontal ? b.width : b.height;
      if (wall.roofCompletion) {
        if (
          wall.roofCompletion.mode === "steps" &&
          (!doc.generated ||
            doc.generationState.status !== "current" ||
            doc.generationState.diagnostics.some(
              (d) => d.severity === "error" && d.wallIds.includes(wall.id),
            ))
        )
          issues.push(
            "Complemento em degraus: composição atual indisponível; exibida somente a altura original.",
          );
        else {
          const profile = wallEffectiveProfile(wall, doc);
          const polygon = [
            { s: 0, z: wall.height },
            { s: length, z: wall.height },
            ...[...profile].reverse(),
          ];
          if (profileArea(polygon) > 0)
            parts.push({
              id: `${wall.id}:roof-completion`,
              floorId: wall.floorId,
              category: "walls",
              material: "brick",
              kind: "surface",
              points: polygon.map((p) => ({
                x: b.x + (horizontal ? p.s : 0),
                y: b.y + (horizontal ? 0 : p.s),
                z: floor.level + p.z,
              })),
              holes: [],
              depth: 0,
              wallPrism: {
                axis: horizontal ? "x" : "y",
                thickness: doc.project.base.width,
                start: horizontal ? b.x : b.y,
                floor: floor.level,
              },
            });
        }
      }
      if (
        ![b.x, b.y, b.width, b.height, floor.level].every(Number.isFinite) ||
        b.width <= 0 ||
        b.height <= 0
      )
        throw Error("Contorno incompatível");
      const openings = doc.model.openings.filter((o) => o.wallId === wall.id);
      for (const o of openings)
        if (
          ![o.offset, o.base, o.width, o.height].every(Number.isFinite) ||
          o.offset < 0 ||
          o.base < 0 ||
          o.width <= 0 ||
          o.height <= 0 ||
          o.offset + o.width > length ||
          o.base + o.height > wall.height
        )
          throw Error("Vão fora da parede");
      const cuts = [
        ...new Set([
          0,
          length,
          ...openings.flatMap((o) => [o.offset, o.offset + o.width]),
        ]),
      ].sort((a, b) => a - b);
      const box = (
        u: number,
        z: number,
        w: number,
        h: number,
        normal = 0,
        thickness = doc.project.base.width,
      ) => ({
        min: [
          b.x + (horizontal ? u : normal),
          b.y + (horizontal ? normal : u),
          floor.level + z,
        ] as [number, number, number],
        size: [horizontal ? w : thickness, horizontal ? thickness : w, h] as [
          number,
          number,
          number,
        ],
      });
      for (let i = 1; i < cuts.length; i++) {
        const u = cuts[i - 1],
          end = cuts[i];
        const voids = openings
          .filter((o) => o.offset < end && o.offset + o.width > u)
          .map((o) => [o.base, o.base + o.height])
          .sort((a, b) => a[0] - b[0]);
        let bottom = 0;
        for (const [a, top] of [...voids, [wall.height, wall.height]]) {
          if (a > bottom) {
            const volume = box(u, bottom, end - u, a - bottom);
            addBox(
              `${wall.id}:${i}:${bottom}`,
              wall.floorId,
              "walls",
              "brick",
              volume.min,
              volume.size,
              {
                horizontal,
                wallStart: horizontal ? b.x : b.y,
                floorLevel: floor.level,
              },
            );
          }
          bottom = Math.max(bottom, top);
        }
      }
      for (const o of openings) {
        if (o.kind === "opening") {
          if (o.cobogo) {
            const start = (horizontal ? b.x : b.y) + o.offset;
            const bottom = floor.level + o.base;
            const point = (u: number, z: number) => ({
              x: horizontal ? start + u : b.x,
              y: horizontal ? b.y : start + u,
              z: bottom + z,
            });
            parts.push({
              id: `${o.id}:cobogo`,
              floorId: wall.floorId,
              category: "openings",
              material: "cobogo",
              color: o.cobogoColor ?? DEFAULT_COBOGO_COLOR,
              kind: "surface",
              points: [
                point(0, 0),
                point(o.width, 0),
                point(o.width, o.height),
                point(0, o.height),
              ],
              holes: cobogoHoles(o.cobogo, o.width, o.height, o.cobogoSize).map(
                (ring) =>
                  ring.map((p) => ({ x: start + p.x, y: bottom + p.y })),
              ),
              depth: 0,
              wallPrism: {
                axis: horizontal ? "x" : "y",
                thickness: doc.project.base.width,
                start,
                floor: floor.level,
              },
            });
          }
          continue;
        }
        // These dimensions are illustrative frame details, never construction specifications.
        const rim = Math.min(500, o.width / 12, o.height / 12),
          depth = Math.min(400, doc.project.base.width / 3);
        const normal = (doc.project.base.width - depth) / 2;
        const material = openingMaterial(o);
        const frame = o.material?.kind?.startsWith("wood")
          ? "wood"
          : "aluminium";
        let piece = 0;
        const add = (
          u: number,
          z: number,
          w: number,
          h: number,
          mat: string,
          n = normal,
          d = depth,
        ) => {
          const volume = box(o.offset + u, o.base + z, w, h, n, d);
          addBox(
            `${o.id}:${piece++}`,
            wall.floorId,
            "openings",
            mat,
            volume.min,
            volume.size,
          );
        };
        add(0, 0, rim, o.height, frame);
        add(o.width - rim, 0, rim, o.height, frame);
        add(rim, o.height - rim, o.width - 2 * rim, rim, frame);
        if (o.kind === "window") add(rim, 0, o.width - 2 * rim, rim, frame);
        const type =
          o.appearance?.type ?? (o.kind === "window" ? "sliding" : "swing");
        const count =
          type === "quad-sliding"
            ? 4
            : ["double-swing", "double-sliding", "center-sliding"].includes(
                  type,
                ) ||
                (type === "sliding" && o.kind === "window")
              ? 2
              : 1;
        const leafWidth = (o.width - 2 * rim) / count,
          low = o.kind === "window" ? rim : 0;
        const orientation = o.appearance?.orientation ?? 0;
        const opposite =
          orientationCount(type) === 4 ? orientation >= 2 : orientation === 1;
        const face = (horizontal ? !opposite : opposite) ? -1 : 1;
        for (let leaf = 0; leaf < count; leaf++) {
          const u = rim + leaf * leafWidth;
          const moving =
            type === "quad-sliding"
              ? leaf === 1 || leaf === 2
              : type === "double-sliding" ||
                  (type === "sliding" && o.kind === "window")
                ? leaf === (orientation % 2 === 0 ? 1 : 0)
                : true;
          const track =
            type === "quad-sliding" ? (moving ? 1 : -1) : leaf % 2 ? 1 : -1;
          add(
            u,
            low,
            leafWidth,
            o.height - rim - low,
            material,
            normal +
              depth * 0.25 +
              (type.includes("sliding") ? track * face * depth * 0.12 : 0),
            depth * 0.5,
          );
          if (leaf) add(u - rim / 4, low, rim / 2, o.height - rim - low, frame);
          // Closed leaves still show the chosen hinge/track face through a small handle.
          const handleAtStart =
            type === "quad-sliding"
              ? leaf === 2
              : count === 1
                ? orientation % 2 !== 0
                : leaf % 2 !== 0;
          if (moving)
            add(
              u + (handleAtStart ? rim / 2 : leafWidth - rim),
              low + (o.height - rim - low) * 0.48,
              rim / 2,
              rim * 1.6,
              "hardware",
              normal + (face < 0 ? 0 : depth * 0.8),
              depth * 0.2,
            );
        }
      }
    } catch {
      parts.splice(startIndex);
      issues.push(
        `Parede ${index + 1} · ${floors.get(wall.floorId)?.name ?? "Pavimento ausente"}: geometria incompatível; parede e esquadrias omitidas.`,
      );
    }
  }
  for (const [i, slab] of doc.model.slabs.entries()) {
    try {
      const floor = floors.get(slab.floorId);
      if (!floor) throw Error();
      validateSlab(slab, doc.project.base.width, floor.level);
      parts.push({
        kind: "surface",
        id: slab.id,
        floorId: slab.floorId,
        category: "slabs",
        material: "concrete",
        points: slab.contour.map((p) => ({ ...p, z: floor.level })),
        holes: slab.openings.map((o) => o.contour),
        depth: slab.thickness,
      });
    } catch {
      issues.push(`Laje ${i + 1}: geometria incompatível; laje omitida.`);
    }
  }
  try {
    validateFloorFinishes(doc);
    for (const finish of doc.model.floorFinishes ?? []) {
      const floor = floors.get(finish.floorId)!;
      const levels = finishLevels(finish, floor.level);
      for (const layer of ["screed", "finish"] as const) parts.push({
        kind: "surface", id: `${finish.id}:${layer}`, floorId: finish.floorId, category: "floorFinishes",
        material: layer === "screed" ? "concrete" : "floor-finish",
        points: finish.contour.map((p) => ({ ...p, z: layer === "screed" ? levels.screedTop : levels.top })),
        holes: [], depth: layer === "screed" ? finish.screedThickness : finish.finishThickness,
        ...(layer === "finish" ? { finishTile: { patternId: finish.patternId, length: finish.pieceLength, width: finish.pieceWidth, origin: finish.contour[0] } } : {}),
      });
    }
  } catch { issues.push("Pisos: geometria incompatível; camadas omitidas."); }
  for (const roof of doc.model.roofs ?? []) {
    try {
      const floor = floors.get(roof.floorId);
      if (!floor) throw Error();
      validateRoof(roof, floor.level);
      const cover = roof.covering?.type;
      const thickness = cover === "metal" || cover === "ceramic" ? 1000 : 500;
      const box = roofBounds(roof);
      for (const face of roofFaces(roof)) {
        const slope = Math.hypot(face.a, face.b);
        parts.push({
          kind: "surface",
          id: `${roof.id}:${face.side}`,
          floorId: roof.floorId,
          category: "roofs",
          material: `roof-${roof.covering?.type ?? "other"}`,
          points: face.points.map((p) => ({ ...p, z: p.z + floor.level })),
          holes: [],
          depth: thickness * Math.hypot(1, face.a, face.b),
          normalThickness: thickness,
          outerEdges: face.points.map((p, i) => {
            const q = face.points[(i + 1) % face.points.length];
            return (
              (p.x === q.x && (p.x === box.x || p.x === box.x + box.width)) ||
              (p.y === q.y && (p.y === box.y || p.y === box.y + box.height))
            );
          }),
          textureProjection: {
            origin: { x: roof.x, y: roof.y },
            across: { x: face.b / slope, y: -face.a / slope },
            down: {
              x: (-face.a / slope) * Math.hypot(1, slope),
              y: (-face.b / slope) * Math.hypot(1, slope),
            },
            width: 6000,
            length: cover === "ceramic" ? 12000 : 6000,
          },
        });
      }
    } catch {
      issues.push(`${roof.name}: geometria incompatível; telhado omitido.`);
    }
  }
  const terrain = doc.model.terrain;
  if (terrain) {
    try {
      validateTerrain(terrain);
      parts.push({
        kind: "surface",
        id: terrain.id,
        category: "terrain",
        material: `terrain-${terrain.material}`,
        points: terrain.contour.map((p) => ({ ...p, z: 0 })),
        holes: [],
        depth: 0,
        textureOrigin: terrain.textureOrigin,
      });
    } catch {
      issues.push("Terreno: geometria incompatível; superfície omitida.");
    }
  }
  const points = parts.flatMap((p) =>
    p.kind === "box"
      ? [p.min, p.min.map((v, i) => v + p.size[i])]
      : p.points.flatMap((v) => [
          [v.x, v.y, v.z],
          [v.x, v.y, v.z - p.depth],
        ]),
  );
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (const p of points)
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p[i]);
      max[i] = Math.max(max[i], p[i]);
    }
  const origin: [number, number, number] = points.length
    ? (min.map((v, i) => (v + max[i]) / 2) as [number, number, number])
    : [0, 0, 0];
  return { parts, issues, origin };
}
function openingMaterial(o: Opening) {
  const kind = o.material?.kind;
  if (kind === "wood-hollow" || kind === "wood-solid") return "wood";
  if (kind === "aluminium") return "aluminium";
  if (kind === "other") return "neutral";
  if (kind?.includes("glass")) return "glass";
  return o.kind === "window" ? "glass" : "neutral";
}

export function viewPoint(
  p: [number, number, number],
  origin: [number, number, number],
): [number, number, number] {
  return [
    (p[0] - origin[0]) / 10000,
    (p[2] - origin[2]) / 10000,
    (p[1] - origin[1]) / 10000,
  ];
}
