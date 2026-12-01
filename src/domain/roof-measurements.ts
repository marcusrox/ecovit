import {
  display,
  type Measurement,
  type Point,
  type Project,
  type EditableProject,
} from "./project";
import {
  measurementLength,
  validMeasurement,
  type MeasurementTargets,
} from "./measurements";
import { roofBounds, roofFaces, roofPlanes, type Roof } from "./roofs";

export const roofMeasurementPoint = (p: Point): Point => ({
  x: Math.round(p.x * 2) / 2,
  y: Math.round(p.y * 2) / 2,
});
export function roofContains(roof: Roof, p: Point) {
  const b = roofBounds(roof);
  return (
    p.x >= b.x && p.y >= b.y && p.x <= b.x + b.width && p.y <= b.y + b.height
  );
}
export function roofSurfaceLength(
  m: Measurement,
  roof?: Roof,
): { length?: number; reason?: string } {
  if (!roof) return { reason: "Sem telhado de referência." };
  if (!roofContains(roof, m.a) || !roofContains(roof, m.b))
    return { reason: "Segmento fora da cobertura de referência." };
  if (!validMeasurement(m)) return { reason: "Medida inválida." };
  const dx = m.b.x - m.a.x,
    dy = m.b.y - m.a.y,
    slope = roof.pitch / 10000;
  const functions = roofPlanes(roof).map((p) => ({
    start:
      p.a * (m.a.x - roof.x) +
      p.b * (m.a.y - roof.y) +
      (p.side === "right"
        ? slope * roof.width
        : p.side === "bottom"
          ? slope * roof.depth
          : 0),
    delta: p.a * dx + p.b * dy,
  }));
  const cuts = [0, 1];
  for (let i = 0; i < functions.length; i++)
    for (let j = i + 1; j < functions.length; j++) {
      const difference = functions[i].delta - functions[j].delta;
      if (!difference) continue;
      const t = (functions[j].start - functions[i].start) / difference;
      if (t > 0 && t < 1) cuts.push(t);
    }
  cuts.sort((a, b) => a - b);
  let length = 0,
    previous = 0;
  for (const end of cuts.slice(1)) {
    if (end !== 1 && end - previous <= 64 * Number.EPSILON) continue;
    const mid = (previous + end) / 2;
    const face = functions.reduce((best, f) =>
      f.start + mid * f.delta < best.start + mid * best.delta ? f : best,
    );
    length += (end - previous) * Math.hypot(dx, dy, face.delta);
    previous = end;
  }
  return Number.isFinite(length) && length > 0
    ? { length }
    : { reason: "Percurso fora da representação segura." };
}
export function roofMeasurementText(m: Measurement, roofs: Roof[]) {
  const result = roofSurfaceLength(
    m,
    roofs.find((r) => r.id === m.roofId && r.floorId === m.floorId),
  );
  return {
    horizontal: `Horizontal: ${display(measurementLength(m))} cm`,
    coverage:
      result.length === undefined
        ? `Cobertura: indisponível · ${result.reason}`
        : `Cobertura: ${display(result.length)} cm`,
  };
}
export function roofMeasurementTargets(
  doc: Project,
  floorId: string,
  exclude?: string,
): MeasurementTargets {
  const targets: MeasurementTargets = { vertices: [], segments: [] };
  const ring = (points: Point[]) =>
    points.forEach((p, i) => {
      targets.vertices.push(p);
      targets.segments.push([p, points[(i + 1) % points.length]]);
    });
  for (const roof of doc.model.roofs ?? []) {
    if (roof.floorId !== floorId) continue;
    ring([
      { x: roof.x, y: roof.y },
      { x: roof.x + roof.width, y: roof.y },
      { x: roof.x + roof.width, y: roof.y + roof.depth },
      { x: roof.x, y: roof.y + roof.depth },
    ]);
    for (const face of roofFaces(roof)) ring(face.points);
  }
  for (const m of doc.model.measurements)
    if (m.mode === "roof" && m.floorId === floorId && m.id !== exclude)
      targets.vertices.push(m.a, m.b);
  return targets;
}
export function withRoofMeasurement<T extends EditableProject>(
  doc: T,
  m: Measurement,
): T {
  if (
    m.mode !== "roof" ||
    !validMeasurement(m) ||
    !doc.model.floors.some((f) => f.id === m.floorId) ||
    (m.roofId !== undefined &&
      !(doc.model.roofs ?? []).some(
        (r) => r.id === m.roofId && r.floorId === m.floorId,
      ))
  )
    throw new Error("Medida ou referência inválida.");
  return {
    ...doc,
    model: {
      ...doc.model,
      measurements: doc.model.measurements.some((n) => n.id === m.id)
        ? doc.model.measurements.map((n) =>
            n.id === m.id ? structuredClone(m) : n,
          )
        : [...doc.model.measurements, structuredClone(m)],
    },
  };
}
