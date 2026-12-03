import {
  bounds,
  display,
  length,
  type LocalProject,
  type Wall,
} from "../domain/project";
import { openingLabel, wallAxis, wallStart } from "../domain/openings";
import { channelSegments } from "../domain/channel-reinforcement";
import type { Composition } from "../domain/composition";
import {
  wallMaximum,
  clipProfile,
  profileArea,
  pieceRange,
  type ProfilePoint,
} from "../domain/wall-roof";

export type ConstructionLayer = "masonry" | "fill" | "steel";
export type ConstructionElement = {
  id: string;
  layer: ConstructionLayer;
  kind: "piece" | "channel" | "horizontal" | "grout" | "bar" | "clamp";
  label: string;
  course?: number;
  from: number;
  to: number;
  bottom: number;
  top: number;
  points?: number[];
  cutProfile?: ProfilePoint[];
  perpendicular?: boolean;
  continuation?: boolean;
  half?: boolean;
  endOn?: boolean;
  wallIds?: string[];
  pending?: string;
  count?: number;
  details: string[];
};
type Interval = { from: number; to: number };
export type ConstructionSection = Interval & {
  wallId: string;
  name: string;
  profile: boolean;
  height: number;
  box: ReturnType<typeof bounds>;
};

function subtractRanges(range: Interval, occupied: Interval[]) {
  let result = [range];
  for (const cut of occupied)
    result = result.flatMap((r) =>
      cut.to <= r.from || cut.from >= r.to
        ? [r]
        : [
            ...(cut.from > r.from ? [{ from: r.from, to: cut.from }] : []),
            ...(cut.to < r.to ? [{ from: cut.to, to: r.to }] : []),
          ],
    );
  return result;
}

/** Only face/area contact counts; a corner point or a gap does not connect walls. */
export function constructionSections(doc: LocalProject, wall: Wall) {
  const m = doc.project.base.width,
    axis = wallAxis(wall),
    transverse = axis === "x" ? "y" : "x";
  const extent = (b: ReturnType<typeof bounds>, a = axis) =>
    a === "x" ? b.width : b.height;
  const candidates = doc.model.walls
    .filter((w) => w.floorId === wall.floorId)
    .map((w) => ({ wall: w, box: bounds(w, m) }));
  const fronts = candidates.filter((w) => w.wall.id === wall.id);
  const included = new Set([wall.id]);
  for (let i = 0; i < fronts.length; i++) {
    const a = fronts[i];
    for (const b of candidates) {
      if (
        included.has(b.wall.id) ||
        wallAxis(b.wall) !== axis ||
        b.box[transverse] !== a.box[transverse]
      )
        continue;
      if (
        a.box[axis] + extent(a.box) !== b.box[axis] &&
        b.box[axis] + extent(b.box) !== a.box[axis]
      )
        continue;
      fronts.push(b);
      included.add(b.wall.id);
    }
  }
  const profiles = candidates
    .filter(
      (p) =>
        wallAxis(p.wall) !== axis &&
        fronts.some((f) => {
          const dx =
            Math.min(f.box.x + f.box.width, p.box.x + p.box.width) -
            Math.max(f.box.x, p.box.x);
          const dy =
            Math.min(f.box.y + f.box.height, p.box.y + p.box.height) -
            Math.max(f.box.y, p.box.y);
          return (dx > 0 && dy >= 0) || (dy > 0 && dx >= 0);
        }),
    )
    .map((p) => {
      const band = bounds(wall, m),
        lo = p.box[transverse],
        hi = lo + extent(p.box, transverse);
      const from =
        hi <= band[transverse]
          ? Math.max(lo, hi - m)
          : lo >= band[transverse] + m
            ? lo
            : Math.max(lo, band[transverse]);
      const to = Math.min(hi, from + m);
      return {
        ...p,
        box: {
          ...p.box,
          [transverse]: from,
          [transverse === "x" ? "width" : "height"]: to - from,
        },
      };
    });
  const all = [...fronts, ...profiles];
  const start = Math.min(...all.map((p) => p.box[axis]));
  const sections: ConstructionSection[] = all
    .map((p) => ({
      wallId: p.wall.id,
      name: `Parede ${doc.model.walls.findIndex((w) => w.id === p.wall.id) + 1}`,
      profile: wallAxis(p.wall) !== axis,
      height: wallMaximum(p.wall),
      box: p.box,
      from: p.box[axis] - start,
      to: p.box[axis] + extent(p.box) - start,
    }))
    .sort(
      (a, b) =>
        Number(a.profile) - Number(b.profile) ||
        a.from - b.from ||
        a.box[transverse] - b.box[transverse],
    );
  return {
    start,
    sections,
    span: Math.max(...sections.map((s) => s.to)),
    height: Math.max(...sections.map((s) => s.height)),
  };
}
export const pieceNames = {
  whole: "Tijolo inteiro",
  half: "Meio tijolo",
  channel: "Canaleta",
  "half-channel": "Meia canaleta",
};

/** Screen-space placement preserves the elevation anchor while separating labels. */
export function constructionElevationLabels(
  labels: { anchor: number; text: string }[],
  height: number,
) {
  const placed = labels
    .filter((label) => label.anchor >= 0 && label.anchor <= height)
    .sort((a, b) => a.anchor - b.anchor)
    .map((label) => ({ ...label, y: label.anchor - 3 }));
  for (let i = 0; i < placed.length; i++)
    placed[i].y = Math.max(12, placed[i].y, i ? placed[i - 1].y + 14 : 12);
  for (let i = placed.length - 1; i >= 0; i--)
    placed[i].y = Math.min(
      placed[i].y,
      i === placed.length - 1 ? height - 8 : placed[i + 1].y - 14,
    );
  return placed;
}

function originLabels(
  doc: LocalProject,
  origins: string[],
  openingNames: Map<string, string>,
) {
  return origins.map((o) => {
    if (o.startsWith("level:")) {
      const level = doc.project.channelLevels.find(
        (l) => o === `level:${l.id}`,
      );
      return level
        ? `Nível configurado: ${display(level.top)} cm`
        : "Nível configurado";
    }
    if (
      o.startsWith("opening:") ||
      o.startsWith("opening-top:") ||
      o.startsWith("opening-bottom:")
    ) {
      const opening = doc.model.openings.find((v) => o.includes(v.id));
      const name = opening
        ? (openingNames.get(opening.id) ??
          `${openingLabel[opening.kind]} da parede ${doc.model.walls.findIndex((w) => w.id === opening.wallId) + 1}`)
        : "Abertura";
      return `${name}${o.startsWith("opening-top:") ? " · faixa superior" : o.startsWith("opening-bottom:") ? " · faixa inferior" : " · lateral automática"}`;
    }
    if (o.startsWith("manual:")) return "Inclusão manual";
    if (o.startsWith("junction:")) return "Encontro automático";
    if (o.startsWith("end:")) return "Ponta livre automática";
    if (o.startsWith("interval:"))
      return "Distribuição automática por intervalo";
    return o;
  });
}

/** Presentation only: x is wall-local distance, z is height relative to its floor. */
export function wallConstruction(
  doc: LocalProject,
  wall: Wall,
  reference: Composition | null = null,
) {
  const m = doc.project.base.width,
    h = doc.project.base.height;
  const floor = doc.model.floors[0],
    axis = wallAxis(wall);
  const { start, sections, span, height } = constructionSections(doc, wall);
  const fronts = sections.filter((s) => !s.profile);
  const openings = fronts.flatMap((s) => {
    const owner = doc.model.walls.find((w) => w.id === s.wallId)!;
    const counts = { door: 0, window: 0, opening: 0 };
    return doc.model.openings
      .filter((o) => o.wallId === owner.id)
      .sort(
        (a, b) =>
          a.offset - b.offset || a.base - b.base || a.id.localeCompare(b.id),
      )
      .map((o) => ({
        id: o.id,
        wallId: owner.id,
        label: `${openingLabel[o.kind]} ${++counts[o.kind]}${fronts.length > 1 ? ` · ${s.name}` : ""}`,
        from: wallStart(owner) - start + o.offset,
        to: wallStart(owner) - start + o.offset + o.width,
        bottom: o.base,
        top: o.base + o.height,
      }));
  });
  const openingNames = new Map(openings.map((o) => [o.id, o.label]));
  const local = (p: { x: number; y: number }) => p[axis] - start;
  const sliceCache = new Map<
    number,
    (ConstructionSection & { ranges: Interval[] })[]
  >();
  const slices = (course: number) => {
    if (!sliceCache.has(course)) {
      const occupied: Interval[] = [];
      sliceCache.set(
        course,
        sections
          .filter((s) => s.height > (course - 1) * h)
          .map((s) => {
            const ranges = subtractRanges(s, occupied);
            occupied.push(...ranges);
            return { ...s, ranges };
          })
          .filter((s) => s.ranges.length),
      );
    }
    return sliceCache.get(course)!;
  };
  const cellSections = (p: { x: number; y: number }, course: number) =>
    slices(course).filter(
      (s) =>
        p.x >= s.box.x &&
        p.x < s.box.x + s.box.width &&
        p.y >= s.box.y &&
        p.y < s.box.y + s.box.height &&
        s.ranges.some(
          (r) => local(p) + m / 2 >= r.from && local(p) + m / 2 < r.to,
        ),
    );
  const sourceDetails = (sources: ConstructionSection[]) => [
    ...new Set(
      sources.map(
        (s) =>
          `${s.name}${s.profile ? " · perfil no encontro" : s.wallId === wall.id ? " · parede selecionada" : " · continuidade colinear"}`,
      ),
    ),
  ];
  const generated =
    doc.generationState.status === "current" ? doc.generated : reference;
  const elements: ConstructionElement[] = [];
  for (const row of generated?.courses ?? []) {
    for (const p of row.pieces) {
      const parts = slices(row.number)
        .flatMap((s) => {
          const x0 = Math.max(p.x, s.box.x),
            x1 = Math.min(p.x + p.width, s.box.x + s.box.width);
          const y0 = Math.max(p.y, s.box.y),
            y1 = Math.min(p.y + p.height, s.box.y + s.box.height);
          if (x0 >= x1 || y0 >= y1) return [];
          const from = (axis === "x" ? x0 : y0) - start,
            to = (axis === "x" ? x1 : y1) - start;
          return s.ranges
            .map((r) => ({
              from: Math.max(from, r.from),
              to: Math.min(to, r.to),
              sources: [s],
              clipped:
                axis === "x"
                  ? y0 !== p.y || y1 !== p.y + p.height
                  : x0 !== p.x || x1 !== p.x + p.width,
            }))
            .filter((r) => r.from < r.to);
        })
        .sort((a, b) => a.from - b.from);
      const merged: typeof parts = [];
      for (const part of parts) {
        const previous = merged.at(-1);
        if (previous && part.from <= previous.to) {
          previous.to = Math.max(previous.to, part.to);
          previous.sources.push(...part.sources);
          previous.clipped ||= part.clipped;
        } else merged.push({ ...part });
      }
      const channel = p.kind === "channel" || p.kind === "half-channel";
      const cut = p.cut;
      const upperProfile = cut
        ? [...new Set(cut.polygon.map((point) => point.s))]
            .sort((a, b) => a - b)
            .map((s) => ({
              s,
              z: Math.max(
                ...cut.polygon.filter((p) => p.s === s).map((p) => p.z),
              ),
            }))
        : undefined;
      for (const [index, part] of merged.entries()) {
        const continuation =
          part.clipped ||
          part.from !== local(p) ||
          part.to !== local(p) + (axis === "x" ? p.width : p.height);
        let clippedProfile: ProfilePoint[] | undefined;
        if (cut && upperProfile) {
          if (cut.axis === axis)
            clippedProfile = clipProfile(
              upperProfile.map((point) => ({ s: point.s - start, z: point.z })),
              part.from,
              part.to,
              row.bottom,
              row.top,
            );
          else {
            // Project only the strip represented by each adjacent section,
            // including the cut when its longitudinal axis is seen end-on.
            const heights = part.sources.flatMap((source) => {
              const from = Math.max(p[cut.axis], source.box[cut.axis]);
              const to = Math.min(
                p[cut.axis] + (cut.axis === "x" ? p.width : p.height),
                source.box[cut.axis] +
                  (cut.axis === "x" ? source.box.width : source.box.height),
              );
              return from < to
                ? clipProfile(upperProfile, from, to, row.bottom, row.top).map(
                    (point) => point.z,
                  )
                : [];
            });
            clippedProfile = heights.length
              ? clipProfile(
                  [
                    { s: part.from, z: Math.max(...heights) },
                    { s: part.to, z: Math.max(...heights) },
                  ],
                  part.from,
                  part.to,
                  row.bottom,
                  row.top,
                )
              : [];
          }
        }
        if (
          clippedProfile &&
          (clippedProfile.length < 3 || profileArea(clippedProfile) <= 0)
        )
          continue;
        elements.push({
          id: `piece:${row.number}:${p.id}${merged.length > 1 ? `:part${index}` : ""}`,
          layer: "masonry",
          kind: channel ? "channel" : "piece",
          label: `${pieceNames[p.kind]}${p.cut ? " recortado" : ""} · fiada ${row.number} · ${display(part.from)}–${display(part.to)} cm`,
          course: row.number,
          from: part.from,
          to: part.to,
          bottom: row.bottom,
          top: row.top,
          ...(clippedProfile ? { cutProfile: clippedProfile } : {}),
          wallIds: [...new Set(part.sources.map((s) => s.wallId))],
          continuation,
          half: p.kind === "half" || p.kind === "half-channel",
          details: [
            ...sourceDetails(part.sources),
            `Peça completa: ${display(Math.max(p.width, p.height))} × ${display(Math.min(p.width, p.height))} × ${display(h)} cm`,
            ...(p.cut
              ? [
                  "Peça recortada pelo limite longitudinal do telhado; compra contabilizada pela peça nominal de origem.",
                ]
              : []),
            ...(continuation
              ? [
                  "Recorte de apresentação: a peça continua fora da faixa consultada; não representa corte físico.",
                ]
              : []),
            ...originLabels(doc, p.origins ?? [], openingNames),
          ],
        });
      }
    }
  }
  if (generated) {
    const addRun = (
      r: ReturnType<typeof channelSegments>[number],
      steel: boolean,
    ) => {
      const top = r.top - floor.level;
      if (top <= 0) return;
      const bar = steel
        ? generated.reinforcement?.find(
            (b) => b.id === `${doc.viewFloorId}:${r.id}` || b.id === r.id,
          )
        : undefined;
      if (steel && !bar) return;
      const runAxis = r.a.y === r.b.y ? "x" : "y",
        transverse = runAxis === "x" ? "y" : "x";
      const full = Math.abs(r.b[runAxis] - r.a[runAxis]);
      // Reveal the actual perpendicular steel marker even at a shared cell;
      // masonry clipping must not remove the target of the graphic bridge.
      const runSections = steel
        ? sections
            .filter((s) => s.height >= r.course * h)
            .map((s) => ({
              ...s,
              ranges: s.profile
                ? [{ from: s.from, to: s.to }]
                : (slices(r.course).find((v) => v.wallId === s.wallId)
                    ?.ranges ?? []),
            }))
        : slices(r.course);
      for (const s of runSections) {
        const owner = doc.model.walls.find((w) => w.id === s.wallId)!;
        if (
          wallAxis(owner) !== runAxis ||
          r.a[transverse] < s.box[transverse] ||
          r.a[transverse] >=
            s.box[transverse] +
              (transverse === "x" ? s.box.width : s.box.height)
        )
          continue;
        const lo = Math.max(
          Math.min(r.a[runAxis], r.b[runAxis]),
          s.box[runAxis],
        );
        const hi = Math.min(
          Math.max(r.a[runAxis], r.b[runAxis]),
          s.box[runAxis] + (runAxis === "x" ? s.box.width : s.box.height),
        );
        if (lo >= hi) continue;
        const endOn = runAxis !== axis;
        for (const range of s.ranges) {
          const from = Math.max(range.from, endOn ? local(r.a) : lo - start);
          const to = Math.min(range.to, endOn ? local(r.a) + m : hi - start);
          if (from >= to) continue;
          elements.push({
            id: `${steel ? "bar" : "fill"}:${bar?.id ?? r.id}:${s.wallId}:${from}`,
            layer: steel ? "steel" : "fill",
            kind: steel ? "bar" : "horizontal",
            label: `${steel ? "Armadura horizontal" : "Preenchimento horizontal"}${endOn ? " · vista de perfil" : ""} · fiada ${r.course} · ${s.name}`,
            course: r.course,
            from: steel && endOn ? (from + to) / 2 : from,
            to: steel && endOn ? (from + to) / 2 : to,
            endOn: steel && endOn,
            wallIds: [s.wallId],
            bottom: top - h,
            top,
            count: bar?.count,
            details: [
              ...sourceDetails([s]),
              ...(endOn && steel
                ? [
                    "Aço visto de ponta; o símbolo não representa o comprimento da barra.",
                  ]
                : [`Extensão exibida: ${display(to - from)} cm`]),
              ...(full !== to - from
                ? [`Trecho completo: ${display(full)} cm`]
                : []),
              ...(bar
                ? [`${bar.count} barra(s) · Ø ${display(bar.diameter * 10)} mm`]
                : []),
              ...originLabels(doc, r.origins, openingNames),
            ],
          });
        }
      }
    };
    for (const r of channelSegments(doc, generated)) {
      addRun(r, false);
      addRun(r, true);
    }
    for (const g of generated.grouts ?? []) {
      const owners = [
        ...new Map(
          generated.courses
            .flatMap((row) => cellSections(g, row.number))
            .map((s) => [s.wallId, s]),
        ).values(),
      ];
      const pieces = generated.courses.flatMap((row) =>
        cellSections(g, row.number).length
          ? g.intervals
              .map((i) => ({
                bottom: Math.max(row.bottom, i.bottom - floor.level),
                top: Math.min(row.top, i.top - floor.level),
              }))
              .filter((i) => i.bottom < i.top)
          : [],
      );
      const intervals: { bottom: number; top: number }[] = [];
      for (const piece of pieces.sort((a, b) => a.bottom - b.bottom)) {
        const last = intervals.at(-1);
        if (last && piece.bottom <= last.top)
          last.top = Math.max(last.top, piece.top);
        else intervals.push({ ...piece });
      }
      for (const [index, i] of intervals.entries())
        elements.push({
          id: `grout:${g.id}:${index}`,
          layer: "fill",
          kind: "grout",
          label: `Graute vertical · eixo ${display(local(g) + m / 2)} cm · trecho ${index + 1}`,
          from: local(g) + m / 2,
          to: local(g) + m / 2,
          ...i,
          details: [
            ...sourceDetails(owners),
            `Intervalos exibidos, relativos ao piso: ${intervals.map((v) => `${display(v.bottom)}–${display(v.top)} cm`).join("; ")}`,
            `Intervalos completos, cotas globais: ${g.intervals.map((v) => `${display(v.bottom)}–${display(v.top)} cm`).join("; ")}`,
            ...originLabels(doc, g.origins, openingNames),
          ],
        });
    }
    for (const c of generated.clamps ?? []) {
      const sources = [
        ...cellSections(c.a, c.course),
        ...cellSections(c.b, c.course),
      ];
      if (!sources.length) continue;
      const perpendicular = (c.a.y === c.b.y) !== (axis === "x");
      const a = local(c.a) + m / 2,
        b = local(c.b) + m / 2,
        top = c.top - floor.level,
        bottom = top - c.leg;
      elements.push({
        id: `clamp:${c.id}`,
        layer: "steel",
        kind: "clamp",
        course: c.course,
        label: `Grampo${perpendicular ? " fora do plano" : ""} · fiada ${c.course} · posição ${display(a)} cm${c.pending ? " · pendente" : ""}`,
        from: Math.min(a, b),
        to: Math.max(a, b),
        bottom,
        top,
        perpendicular,
        pending: c.pending,
        points: [a, bottom, a, top, b, top, b, bottom],
        details: [
          ...sourceDetails(sources),
          `Ø ${display(c.diameter * 10)} mm · comprimento nominal ${display(c.length)} cm · pontas ${display(c.leg)} cm`,
          `Cota relativa ao piso: ${display(top)} cm; descida até ${display(bottom)} cm`,
          `Eixos em planta: (${display(c.a.x + m / 2)}; ${display(c.a.y + m / 2)}) e (${display(c.b.x + m / 2)}; ${display(c.b.y + m / 2)}) cm`,
          ...(perpendicular
            ? [
                "Ligação perpendicular à vista. Consulte os dois eixos em Fiada.",
              ]
            : []),
          ...(c.pending
            ? [`Pendente: ${c.pending}`]
            : ["Ligação nominal gerada"]),
        ],
      });
    }
  }
  return {
    elements,
    span,
    height,
    sections,
    selectedFrom: wallStart(wall) - start,
    selectedTo: wallStart(wall) - start + length(wall),
    courses: sections.some(
      (s) => doc.model.walls.find((w) => w.id === s.wallId)?.roofCompletion,
    )
      ? generated
        ? elements.reduce(
            (last, e) =>
              e.layer === "masonry" ? Math.max(last, e.course ?? 0) : last,
            0,
          )
        : Math.ceil(height / h)
      : Math.floor(height / h),
    generated: !!generated,
    previous: !!generated && doc.generationState.status !== "current",
    openings,
  };
}

/** Graphic bridge to an adjacent profile's steel marker; nominal runs stay intact. */
export function constructionBarExtent(
  element: ConstructionElement,
  elements: ConstructionElement[],
  module: number,
) {
  let { from, to } = element;
  if (module > 0 && element.kind === "bar" && !element.endOn) {
    const continuesFromLeft = elements.some(
      (other) =>
        other.id !== element.id &&
        other.kind === "bar" &&
        !other.endOn &&
        other.course === element.course &&
        other.bottom === element.bottom &&
        other.top === element.top &&
        other.from < element.from &&
        other.to >= element.from,
    );
    for (const target of elements) {
      if (
        target.kind !== "bar" ||
        !target.endOn ||
        target.course !== element.course ||
        target.bottom !== element.bottom ||
        target.top !== element.top
      )
        continue;
      if (2 * (element.from - target.from) === module) from = target.from;
      // At a shared left corner the point can lie inside the nominal run.
      // Trim that visual termination, but never cut a continuous collinear run.
      if (
        !continuesFromLeft &&
        2 * (target.from - element.from) === module &&
        target.from < to
      )
        from = target.from;
      if (2 * (target.from - element.to) === module) to = target.from;
    }
  }
  return { from, to };
}

export function constructionHits(
  elements: ConstructionElement[],
  x: number,
  z: number,
  tolerance: number,
  module = 0,
) {
  return elements.filter((e) => {
    if (e.cutProfile) {
      const range = pieceRange(
        { cut: { polygon: e.cutProfile } },
        x,
        e.bottom,
        e.top,
      );
      return !!range && z >= range.bottom && z <= range.top;
    }
    if (e.kind === "piece" || e.kind === "channel")
      return x >= e.from && x <= e.to && z >= e.bottom && z <= e.top;
    if (e.perpendicular || e.endOn)
      return (
        Math.abs(x - e.from) <= tolerance &&
        Math.abs(
          z - (e.endOn ? e.bottom + (e.top - e.bottom) * 0.65 : e.top),
        ) <= tolerance
      );
    if (e.kind === "grout")
      return (
        Math.abs(x - e.from) <= tolerance &&
        z >= e.bottom - tolerance &&
        z <= e.top + tolerance
      );
    if (e.kind === "clamp")
      return (
        (Math.abs(z - e.top) <= tolerance &&
          x >= e.from - tolerance &&
          x <= e.to + tolerance) ||
        ((Math.abs(x - e.from) <= tolerance ||
          Math.abs(x - e.to) <= tolerance) &&
          z >= e.bottom - tolerance &&
          z <= e.top + tolerance)
      );
    const at = e.bottom + (e.top - e.bottom) * (e.kind === "bar" ? 0.65 : 0.5);
    const extent = constructionBarExtent(e, elements, module);
    return (
      x >= extent.from - tolerance &&
      x <= extent.to + tolerance &&
      Math.abs(z - at) <= tolerance
    );
  });
}
