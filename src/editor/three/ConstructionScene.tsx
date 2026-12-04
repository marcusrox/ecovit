import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
  type RefObject,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  MOUSE,
  Path,
  PerspectiveCamera,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Project } from "../../domain/project";
import {
  constructionView,
  viewPoint,
  visibleParts,
  type ViewPart,
  type ViewVisibility,
} from "../../domain/construction-view";
import type { ViewCamera } from "../ThreeView";
import styles from "../ThreeView.module.css";
import { Icon } from "../../ui/Icon";
import ui from "../../ui/App.module.css";
import { terrainTexture, TERRAIN_TILE_WORLD } from "../terrain-textures";
import { roofTexture } from "./roof-textures";
import { floorFinishTexture } from "../floor-finish-textures";

type Action =
  | "fit"
  | "left"
  | "right"
  | "up"
  | "down"
  | "in"
  | "out"
  | "pan-left"
  | "pan-right"
  | "pan-up"
  | "pan-down";
type Origin = [number, number, number];
const colors: Record<string, string> = {
  brick: "#bc8b60",
  wood: "#a77b51",
  aluminium: "#b7c3ca",
  glass: "#9bc2ce",
  neutral: "#c1c3bb",
  hardware: "#64736e",
  concrete: "#babbb2",
  cobogo: "#d8c9b1",
  "roof-ceramic": "#bb7752",
  "roof-sandwich": "#ba8264",
  "roof-metal": "#b8c6ce",
  "roof-fiber-cement": "#b2b3ad",
  "roof-other": "#be9275",
  "terrain-grass": "#829261",
  "terrain-earth": "#ad8a65",
  "terrain-sand": "#d5c49e",
  "terrain-gravel": "#a9aaa1",
  "terrain-pavers": "#b7b1a3",
  "terrain-soft": "#eef3e8",
};

function brickTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#c89970";
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = "#805331";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(512, 0);
  ctx.moveTo(0, 128);
  ctx.lineTo(512, 128);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  for (const x of [0, 256, 512]) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
  }
  for (const x of [128, 384]) {
    ctx.moveTo(x, 128);
    ctx.lineTo(x, 256);
  }
  ctx.stroke();
  const t = new CanvasTexture(canvas);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.colorSpace = SRGBColorSpace;
  return t;
}
export function constructionGeometry(
  part: ViewPart,
  origin: Origin,
  base: Project["project"]["base"],
) {
  if (part.kind === "box") {
    const g = new BoxGeometry(
      part.size[0] / 10000,
      part.size[2] / 10000,
      part.size[1] / 10000,
    );
    if (part.material === "brick") {
      const pos = g.attributes.position,
        uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const along =
          (part.horizontal
            ? pos.getX(i) * 10000 + part.min[0] + part.size[0] / 2
            : pos.getZ(i) * 10000 + part.min[1] + part.size[1] / 2) -
          (part.wallStart ?? 0);
        const z =
          pos.getY(i) * 10000 +
          part.min[2] +
          part.size[2] / 2 -
          (part.floorLevel ?? 0);
        uv.setXY(i, along / (base.length * 2), z / (base.height * 2));
      }
    }
    return g;
  }
  if (part.wallPrism) {
    const prism = part.wallPrism,
      horizontal = prism.axis === "x",
      coordinate = horizontal ? "x" : "y",
      oi = horizontal ? 0 : 1;
    const points = part.points.filter(
      (p, i, all) =>
        i === 0 ||
        p.x !== all[i - 1].x ||
        p.y !== all[i - 1].y ||
        p.z !== all[i - 1].z,
    );
    if (
      points.length > 1 &&
      JSON.stringify(points[0]) === JSON.stringify(points.at(-1))
    )
      points.pop();
    const shape = new Shape(
      points.map(
        (p) =>
          new Vector2(
            (p[coordinate] - origin[oi]) / 10000,
            (p.z - origin[2]) / 10000,
          ),
      ),
    );
    for (const ring of part.holes) {
      const hole = new Path(
        ring.map(
          (p) =>
            new Vector2((p.x - origin[oi]) / 10000, (p.y - origin[2]) / 10000),
        ),
      );
      hole.closePath();
      shape.holes.push(hole);
    }
    const g = new ExtrudeGeometry(shape, {
      depth: prism.thickness / 10000,
      bevelEnabled: false,
      steps: 1,
    });
    const positions = g.getAttribute("position"),
      uv = g.getAttribute("uv");
    const cross =
      (horizontal
        ? part.points[0].y - origin[1]
        : part.points[0].x - origin[0]) / 10000;
    for (let i = 0; i < positions.count; i++) {
      const s = positions.getX(i),
        z = positions.getY(i),
        normal = positions.getZ(i) + cross;
      uv.setXY(
        i,
        (s * 10000 + origin[oi] - prism.start) / (base.length * 2),
        (z * 10000 + origin[2] - prism.floor) / (base.height * 2),
      );
      positions.setXYZ(i, horizontal ? s : normal, z, horizontal ? normal : s);
    }
    g.computeVertexNormals();
    return g;
  }
  const shape = new Shape(
    part.points.map(
      (p) => new Vector2((p.x - origin[0]) / 10000, (p.y - origin[1]) / 10000),
    ),
  );
  // Plan Y grows down the screen; keep it as world Z, with extrusion downward.
  for (const ring of part.holes) {
    const hole = new Path();
    ring.forEach((p, i) =>
      i
        ? hole.lineTo((p.x - origin[0]) / 10000, (p.y - origin[1]) / 10000)
        : hole.moveTo((p.x - origin[0]) / 10000, (p.y - origin[1]) / 10000),
    );
    hole.closePath();
    shape.holes.push(hole);
  }
  if (part.category === "roofs") {
    const g = new BufferGeometry(),
      points = part.points.map((p) =>
        viewPoint([p.x, p.y, p.z + part.depth], origin),
      ),
      lower = part.points.map((p) => viewPoint([p.x, p.y, p.z], origin)),
      positions: number[] = [],
      uvs: number[] = [];
    const coordinates = part.points.map((p) => {
      const t = part.textureProjection;
      if (!t) return [0, 0];
      const dx = p.x - t.origin.x,
        dy = p.y - t.origin.y;
      return [
        (dx * t.across.x + dy * t.across.y) / t.width,
        (dx * t.down.x + dy * t.down.y) / t.length,
      ];
    });
    const triangle = (
      vertices: number[][],
      a: number,
      b: number,
      c: number,
    ) => {
      positions.push(...vertices[a], ...vertices[b], ...vertices[c]);
      uvs.push(...coordinates[a], ...coordinates[b], ...coordinates[c]);
    };
    for (let i = 1; i < points.length - 1; i++) triangle(points, 0, i, i + 1);
    const topCount = positions.length / 3;
    g.addGroup(0, topCount, 0);
    if (part.depth > 0) {
      for (let i = 1; i < lower.length - 1; i++) triangle(lower, 0, i + 1, i);
      for (let i = 0; i < points.length; i++) {
        if (!part.outerEdges?.[i]) continue;
        const j = (i + 1) % points.length;
        positions.push(
          ...points[i],
          ...lower[i],
          ...lower[j],
          ...points[i],
          ...lower[j],
          ...points[j],
        );
        uvs.push(0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1);
      }
      g.addGroup(topCount, positions.length / 3 - topCount, 1);
    }
    g.setAttribute("position", new Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
    g.computeVertexNormals();
    return g;
  }
  const g = part.depth
    ? new ExtrudeGeometry(shape, {
        depth: part.depth / 10000,
        bevelEnabled: false,
        steps: 1,
      })
    : new ShapeGeometry(shape);
  g.rotateX(Math.PI / 2);
  g.translate(0, (part.points[0].z - origin[2]) / 10000, 0);
  if (part.finishTile) {
    const tile = part.finishTile,
      pos = g.attributes.position,
      uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++)
      uv.setXY(
        i,
        (pos.getX(i) * 10000 + origin[0] - tile.origin.x) / (tile.length * 2),
        -(pos.getZ(i) * 10000 + origin[1] - tile.origin.y) / (tile.width * 2),
      );
  }
  if (part.category === "terrain" && part.textureOrigin) {
    const pos = g.attributes.position,
      uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++)
      uv.setXY(
        i,
        (pos.getX(i) * 10000 + origin[0] - part.textureOrigin.x) /
          TERRAIN_TILE_WORLD,
        (pos.getZ(i) * 10000 + origin[1] - part.textureOrigin.y) /
          TERRAIN_TILE_WORLD,
      );
  }
  return g;
}
function Part({
  part,
  origin,
  base,
  brick,
  terrain,
  roofMaps,
  finishMaps,
}: {
  part: ViewPart;
  origin: Origin;
  base: Project["project"]["base"];
  brick: CanvasTexture;
  terrain: CanvasTexture | null;
  roofMaps: Record<string, CanvasTexture | null>;
  finishMaps: Record<string, CanvasTexture>;
}) {
  const g = useMemo(
    () => constructionGeometry(part, origin, base),
    [part, origin, base],
  );
  useEffect(() => () => g.dispose(), [g]);
  const outline = useMemo(
    () =>
      part.category === "terrain" && part.kind === "surface"
        ? new BufferGeometry().setFromPoints(
            part.points.map(
              (p) => new Vector3(...viewPoint([p.x, p.y, p.z], origin)),
            ),
          )
        : null,
    [part, origin],
  );
  useEffect(() => () => outline?.dispose(), [outline]);
  const position: Origin =
    part.kind === "box"
      ? viewPoint(
          part.min.map((v, i) => v + part.size[i] / 2) as Origin,
          origin,
        )
      : [0, 0, 0];
  return (
    <mesh
      geometry={g}
      position={position}
      userData={{ entity: part.id, category: part.category }}
    >
      {outline && (
        <lineLoop geometry={outline}>
          <lineBasicMaterial color="#64736e" toneMapped={false} />
        </lineLoop>
      )}
      {part.category === "terrain" ? (
        <meshBasicMaterial
          color="#ffffff"
          map={terrain}
          toneMapped={false}
          side={DoubleSide}
          polygonOffset
          polygonOffsetFactor={2}
          polygonOffsetUnits={2}
        />
      ) : part.category === "roofs" ? (
        <>
          <meshStandardMaterial
            attach="material-0"
            color={roofMaps[part.material] ? "#ffffff" : colors[part.material]}
            map={roofMaps[part.material] ?? null}
            side={DoubleSide}
            roughness={part.material === "roof-metal" ? 0.4 : 0.9}
            metalness={part.material === "roof-metal" ? 0.5 : 0}
          />
          <meshStandardMaterial
            attach="material-1"
            color={colors[part.material]}
            side={DoubleSide}
            roughness={0.9}
          />
        </>
      ) : (
        <meshStandardMaterial
          color={
            part.material === "brick" || part.material === "floor-finish"
              ? "#ffffff"
              : (part.color ?? colors[part.material] ?? "#b9b9af")
          }
          map={
            part.material === "brick"
              ? brick
              : part.kind === "surface" && part.finishTile
                ? finishMaps[part.finishTile.patternId]
                : null
          }
          side={DoubleSide}
          roughness={
            part.material.includes("metal") || part.material === "aluminium"
              ? 0.4
              : 0.9
          }
          metalness={
            part.material.includes("metal") || part.material === "aluminium"
              ? 0.5
              : 0
          }
          transparent={part.material === "glass"}
          opacity={part.material === "glass" ? 0.45 : 1}
          depthWrite={part.material !== "glass"}
        />
      )}
    </mesh>
  );
}
function boundsFor(parts: ViewPart[], origin: Origin) {
  const bounds = new Box3();
  for (const p of parts) {
    if (p.kind === "box") {
      bounds.expandByPoint(new Vector3(...viewPoint(p.min, origin)));
      bounds.expandByPoint(
        new Vector3(
          ...viewPoint(p.min.map((v, i) => v + p.size[i]) as Origin, origin),
        ),
      );
    } else
      for (const v of p.points) {
        bounds.expandByPoint(
          new Vector3(...viewPoint([v.x, v.y, v.z], origin)),
        );
        bounds.expandByPoint(
          new Vector3(
            ...viewPoint(
              [v.x, v.y, v.z + (p.category === "roofs" ? p.depth : -p.depth)],
              origin,
            ),
          ),
        );
      }
  }
  return bounds;
}
/** Keep close inspection possible after fitting a large terrain. */
export function cameraClipping(distance: number, furthest: number) {
  return {
    near: Math.max(0.0001, Math.min(0.05, distance / 1000)),
    far: Math.max(100, furthest * 1.1),
  };
}
function Navigation({
  parts,
  origin,
  memory,
  commands,
  onZoomChange,
}: {
  parts: ViewPart[];
  origin: Origin;
  memory: RefObject<ViewCamera | null>;
  commands: RefObject<((a: Action) => void) | null>;
  onZoomChange: Dispatch<SetStateAction<number | null>>;
}) {
  const { camera, gl, invalidate, size } = useThree();
  const sceneBounds = useMemo(() => boundsFor(parts, origin), [parts, origin]);
  const latest = useRef({ bounds: sceneBounds, origin, size });
  latest.current = { bounds: sceneBounds, origin, size };
  const orbit = useRef<OrbitControls | null>(null);
  const synchronize = useRef<() => void>(() => {});
  const previousOrigin = useRef(origin);
  useEffect(() => {
    const c = camera as PerspectiveCamera,
      controls = new OrbitControls(c, gl.domElement);
    orbit.current = controls;
    controls.enableDamping = false;
    controls.minPolarAngle = 0.06;
    controls.maxPolarAngle = Math.PI - 0.06;
    controls.minDistance = 0.1;
    controls.mouseButtons.MIDDLE = MOUSE.PAN;
    const releaseSpace = () => {
      controls.mouseButtons.LEFT = MOUSE.ROTATE;
    };
    const keyDown = (event: KeyboardEvent) => {
      if (
        event.code !== "Space" ||
        document.querySelector("dialog[open]") ||
        (event.target instanceof Element &&
          event.target.closest(
            "input, textarea, select, button, [contenteditable]",
          ))
      )
        return;
      event.preventDefault();
      controls.mouseButtons.LEFT = MOUSE.PAN;
    };
    const keyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") releaseSpace();
    };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", releaseSpace);
    let referenceDistance = memory.current?.zoomReference ?? 0;
    const fit = () => {
      const b = latest.current.bounds;
      if (b.isEmpty()) return;
      const center = b.getCenter(new Vector3()),
        span = b.getSize(new Vector3()).length();
      const halfFov = Math.atan(
        Math.tan((c.fov * Math.PI) / 360) *
          Math.min(
            1,
            latest.current.size.width / Math.max(1, latest.current.size.height),
          ),
      );
      const distance = Math.max(1, (span / 2 / Math.sin(halfFov)) * 1.15);
      controls.target.copy(center);
      c.position
        .copy(center)
        .add(new Vector3(1, 0.8, 1).normalize().multiplyScalar(distance));
      controls.maxDistance = Math.max(1000, span * 40, distance);
      referenceDistance = distance;
    };
    const saved = memory.current;
    if (saved) {
      const delta = viewPoint(saved.origin, latest.current.origin);
      c.position.set(...saved.position).add(new Vector3(...delta));
      controls.target.set(...saved.target).add(new Vector3(...delta));
    } else fit();
    // Keep the target constraint centered on the restored target, avoiding
    // subtract/add rounding of its coordinates when reopening the same view.
    controls.cursor.copy(controls.target);
    const change = () => {
      const distance = c.position.distanceTo(controls.target);
      if (referenceDistance <= 0) referenceDistance = distance;
      onZoomChange(Math.round((referenceDistance / distance) * 1000) / 10);
      const b = latest.current.bounds,
        extent = b.isEmpty() ? 0 : b.getSize(new Vector3()).length();
      const furthest = b.isEmpty()
        ? 0
        : c.position.distanceTo(b.getCenter(new Vector3())) + extent / 2;
      const clipping = cameraClipping(
        c.position.distanceTo(controls.target),
        furthest,
      );
      if (c.near !== clipping.near || c.far !== clipping.far) {
        c.near = clipping.near;
        c.far = clipping.far;
        c.updateProjectionMatrix();
      }
      controls.maxDistance = Math.max(
        1000,
        extent * 40,
        c.position.distanceTo(controls.target),
      );
      memory.current = {
        position: c.position.toArray() as Origin,
        target: controls.target.toArray() as Origin,
        origin: latest.current.origin,
        zoomReference: referenceDistance,
      };
      gl.domElement.dataset.camera = JSON.stringify(memory.current);
      gl.domElement.dataset.clipping = JSON.stringify(clipping);
      invalidate();
    };
    synchronize.current = change;
    controls.addEventListener("change", change);
    controls.update();
    change();
    commands.current = (a) => {
      if (a === "fit") fit();
      else if (a === "in" || a === "out")
        c.position
          .sub(controls.target)
          .multiplyScalar(a === "in" ? 0.8 : 1.25)
          .add(controls.target);
      else if (a.startsWith("pan")) {
        const movement = new Vector3();
        const amount = c.position.distanceTo(controls.target) * 0.08;
        c.updateMatrixWorld();
        movement
          .setFromMatrixColumn(
            c.matrix,
            a === "pan-left" || a === "pan-right" ? 0 : 1,
          )
          .multiplyScalar(
            amount * (a === "pan-left" || a === "pan-down" ? -1 : 1),
          );
        c.position.add(movement);
        controls.target.add(movement);
      } else {
        const offset = c.position.clone().sub(controls.target),
          radius = offset.length();
        let theta = Math.atan2(offset.x, offset.z),
          phi = Math.acos(offset.y / radius);
        if (a === "left" || a === "right")
          theta += ((a === "left" ? -1 : 1) * Math.PI) / 12;
        else
          phi = Math.max(
            0.06,
            Math.min(
              Math.PI - 0.06,
              phi + ((a === "up" ? -1 : 1) * Math.PI) / 12,
            ),
          );
        c.position
          .copy(controls.target)
          .add(
            new Vector3(
              radius * Math.sin(phi) * Math.sin(theta),
              radius * Math.cos(phi),
              radius * Math.sin(phi) * Math.cos(theta),
            ),
          );
      }
      controls.update();
      change();
    };
    return () => {
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", releaseSpace);
      change();
      commands.current = null;
      controls.dispose();
      orbit.current = null;
      synchronize.current = () => {};
    };
  }, [camera, gl, invalidate, memory, commands, onZoomChange]);
  useEffect(() => {
    const delta = viewPoint(previousOrigin.current, origin);
    previousOrigin.current = origin;
    if (orbit.current && delta.some((v) => v !== 0)) {
      camera.position.add(new Vector3(...delta));
      orbit.current.target.add(new Vector3(...delta));
      orbit.current.cursor.add(new Vector3(...delta));
      orbit.current.update();
      invalidate();
    }
  }, [origin, camera, invalidate]);
  useEffect(() => synchronize.current(), [sceneBounds]);
  return null;
}

function TextureFiltering({
  brick,
  roofs,
  terrain,
}: {
  brick: CanvasTexture;
  roofs: Record<string, CanvasTexture | null>;
  terrain: CanvasTexture | null;
}) {
  const { gl, invalidate } = useThree();
  useEffect(() => {
    const anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy());
    for (const texture of [brick, terrain, ...Object.values(roofs)]) {
      if (!texture || texture.anisotropy === anisotropy) continue;
      texture.anisotropy = anisotropy;
      texture.needsUpdate = true;
    }
    invalidate();
  }, [gl, invalidate, brick, roofs, terrain]);
  return null;
}

function ContextMonitor({ lost }: { lost: () => void }) {
  const { gl } = useThree();
  useFrame(() => {
    gl.domElement.dataset.frames = String(gl.info.render.frame + 1);
  });
  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      lost();
    };
    gl.domElement.addEventListener("webglcontextlost", handler);
    return () => gl.domElement.removeEventListener("webglcontextlost", handler);
  }, [gl, lost]);
  return null;
}

export default function ConstructionScene({
  doc,
  visibility,
  setVisibility,
  cameraMemory,
}: {
  doc: Project;
  visibility: ViewVisibility;
  setVisibility: Dispatch<SetStateAction<ViewVisibility>>;
  cameraMemory: RefObject<ViewCamera | null>;
}) {
  const scene = useMemo(() => constructionView(doc), [doc]);
  const parts = useMemo(
    () => visibleParts(scene.parts, visibility),
    [scene, visibility],
  );
  const brick = useMemo(brickTexture, []);
  useEffect(() => () => brick.dispose(), [brick]);
  const terrainMaterial = doc.model.terrain?.material;
  const terrain = useMemo(() => {
    if (!terrainMaterial) return null;
    const t = new CanvasTexture(terrainTexture(terrainMaterial));
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [terrainMaterial]);
  useEffect(() => () => terrain?.dispose(), [terrain]);
  const roofKeys = [
    ...new Set(
      scene.parts.filter((p) => p.category === "roofs").map((p) => p.material),
    ),
  ]
    .sort()
    .join("|");
  const roofMaps = useMemo(
    () =>
      Object.fromEntries(
        roofKeys
          ? roofKeys.split("|").map((key) => [key, roofTexture(key)])
          : [],
      ),
    [roofKeys],
  );
  useEffect(
    () => () => Object.values(roofMaps).forEach((t) => t?.dispose()),
    [roofMaps],
  );
  const commands = useRef<((a: Action) => void) | null>(null);
  const finishKeys = [
    ...new Set((doc.model.floorFinishes ?? []).map((f) => f.patternId)),
  ]
    .sort()
    .join("|");
  const finishMaps = useMemo(
    () =>
      Object.fromEntries(
        finishKeys
          ? finishKeys.split("|").map((id) => {
              const texture = new CanvasTexture(floorFinishTexture(id));
              texture.wrapS = texture.wrapT = RepeatWrapping;
              texture.colorSpace = SRGBColorSpace;
              return [id, texture];
            })
          : [],
      ),
    [finishKeys],
  );
  useEffect(
    () => () => Object.values(finishMaps).forEach((t) => t.dispose()),
    [finishMaps],
  );
  const [failed, setFailed] = useState(false),
    [ready, setReady] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [zoomPercent, setZoomPercent] = useState<number | null>(null);
  const update = (key: "roofs" | "slabs" | "terrain", value: boolean) =>
    setVisibility((v) => ({ ...v, [key]: value }));
  const actions: [Action, string][] = [
    ["left", "Girar à esquerda"],
    ["right", "Girar à direita"],
    ["up", "Inclinar para cima"],
    ["down", "Inclinar para baixo"],
    ["pan-left", "Deslocar à esquerda"],
    ["pan-right", "Deslocar à direita"],
    ["pan-up", "Deslocar para cima"],
    ["pan-down", "Deslocar para baixo"],
  ];
  return (
    <>
      <div
        className={styles.surface}
        data-testid="scene3d"
        data-ready={ready}
        data-parts={parts.length}
      >
        {failed ? (
          <p role="alert">
            A visualização 3D perdeu o contexto gráfico. Volte ao 2D e abra
            novamente. Seu projeto foi preservado.
          </p>
        ) : (
          <Canvas
            frameloop="demand"
            dpr={[1, 1.5]}
            camera={{ fov: 45, position: [10, 8, 10], near: 0.01, far: 10000 }}
            fallback={
              <p role="alert">
                WebGL 2 indisponível. Volte ao 2D para continuar.
              </p>
            }
            onCreated={() => setReady(true)}
          >
            <ContextMonitor lost={() => setFailed(true)} />
            <TextureFiltering
              brick={brick}
              roofs={{ ...roofMaps, ...finishMaps }}
              terrain={terrain}
            />
            <color attach="background" args={["#edf1ec"]} />
            <ambientLight intensity={1.5} />
            <directionalLight position={[8, 15, 6]} intensity={2} />
            <directionalLight position={[-8, 5, -5]} intensity={0.7} />
            <Navigation
              parts={parts}
              origin={scene.origin}
              memory={cameraMemory}
              commands={commands}
              onZoomChange={setZoomPercent}
            />
            {parts.map((p) => (
              <Part
                key={p.id}
                part={p}
                origin={scene.origin}
                base={doc.project.base}
                brick={brick}
                terrain={terrain}
                roofMaps={roofMaps}
                finishMaps={finishMaps}
              />
            ))}
          </Canvas>
        )}
        <div className={`${ui.canvasBottom} ${styles.bottom}`}>
          <div className={styles.notice} role="status">
            {failed
              ? "Consulta 3D indisponível. Retorne ao 2D para continuar."
              : scene.issues.length
                ? "Consulta 3D parcial · Há elementos incompatíveis. Consulte os avisos nos controles 3D."
                : !scene.parts.length
                  ? "O projeto ainda não tem elementos para mostrar em 3D."
                  : !parts.length
                    ? "Todos os elementos estão ocultos. Ative a visibilidade no painel."
                    : !ready
                      ? "Preparando a cena 3D…"
                      : "Arraste para girar · Roda: zoom · Meio/direito ou Espaço + arraste: mover"}
          </div>
          <div
            className={ui.zoom}
            role="group"
            aria-label="Zoom da visualização 3D"
          >
            <button
              className={ui.iconButton}
              disabled={!ready || failed || !parts.length}
              aria-label="Reduzir zoom"
              title="Reduzir zoom"
              data-tooltip="Reduzir zoom"
              onClick={() => commands.current?.("out")}
            >
              <Icon name="minus" />
            </button>
            <span
              data-testid="3d-zoom-percentage"
              title="100% corresponde ao último enquadramento 3D"
            >
              {zoomPercent === null || !ready || failed || !parts.length
                ? "—"
                : `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(zoomPercent)}%`}
            </span>
            <button
              className={ui.iconButton}
              disabled={!ready || failed || !parts.length}
              aria-label="Ampliar zoom"
              title="Ampliar zoom"
              data-tooltip="Ampliar zoom"
              onClick={() => commands.current?.("in")}
            >
              <Icon name="plus" />
            </button>
            <button
              className={ui.iconText}
              disabled={!ready || failed || !parts.length}
              onClick={() => commands.current?.("fit")}
            >
              <Icon name="fit" /> Enquadrar
            </button>
          </div>
        </div>
      </div>
      {collapsed ? (
        <button
          className={styles.reopen}
          onClick={() => setCollapsed(false)}
          aria-label="Mostrar controles 3D"
        >
          <Icon name="left" /> Controles 3D
        </button>
      ) : (
        <aside
          className={styles.panel}
          aria-label="Controles da visualização 3D"
        >
          <button
            className={styles.collapse}
            onClick={() => setCollapsed(true)}
            aria-label="Recolher controles 3D"
          >
            <Icon name="right" />
          </button>
          <h2>Visualização 3D</h2>
          <p className={styles.hint}>
            Consulta do projeto confirmado. Paredes e esquadrias são
            representações genéricas.
          </p>
          <h3>Câmera</h3>
          <div className={styles.controls}>
            {actions.map(([a, label]) => (
              <button
                key={a}
                disabled={!ready || failed || !parts.length}
                onClick={() => commands.current?.(a)}
              >
                {label}
              </button>
            ))}
          </div>
          <h3>Visibilidade</h3>
          {(
            [
              ["roofs", "Telhados"],
              ["slabs", "Lajes"],
              ["terrain", "Terreno"],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={visibility[key]}
                disabled={key === "terrain" && !doc.model.terrain}
                onChange={(e) => update(key, e.target.checked)}
              />
              {label}
            </label>
          ))}
          <h3>Pavimentos</h3>
          {doc.model.floors.map((f) => (
            <label key={f.id}>
              <input
                type="checkbox"
                checked={!visibility.hiddenFloors.includes(f.id)}
                onChange={(e) =>
                  setVisibility((v) => ({
                    ...v,
                    hiddenFloors: e.target.checked
                      ? v.hiddenFloors.filter((id) => id !== f.id)
                      : [...v.hiddenFloors, f.id],
                  }))
                }
              />
              {f.name}
            </label>
          ))}
          <p className={styles.hint}>
            Terreno na cota 0. Oculte-o para consultar pavimentos abaixo desse
            nível.
          </p>
          {!!scene.issues.length && (
            <div className={styles.warnings} role="alert">
              <strong>Consulta parcial</strong>
              {scene.issues.map((issue, i) => (
                <p key={i}>{issue}</p>
              ))}
            </div>
          )}
        </aside>
      )}
    </>
  );
}
