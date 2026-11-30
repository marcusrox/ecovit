import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  bounds,
  display,
  type LocalProject,
  type Wall,
} from "../domain/project";
import {
  useCourseDisplayComposition,
  useEditingProject,
  useStore,
} from "../state/store";
import { Icon } from "../ui/Icon";
import app from "../ui/App.module.css";
import styles from "./WallConstruction.module.css";
import {
  constructionHits,
  constructionBarExtent,
  constructionElevationLabels,
  wallConstruction,
  type ConstructionElement,
  type ConstructionLayer,
} from "./wall-construction";

type Layers = Record<ConstructionLayer | "labels", boolean>;
type Camera = { x: number; y: number; scale: number };
const colors = {
  piece: "#967457",
  channel: "#527b4c",
  horizontal: "#3f735c",
  grout: "#597f99",
  bar: "#234a78",
  clamp: "#6d4782",
  pieceFill: "#e4c5a4",
  halfFill: "#c9956d",
  channelFill: "#c5deb6",
  openingFill: "#e5f1f8",
  openingEdge: "#a5c5d6",
  pending: "#a33f36",
};

function LegendSample({
  kind,
}: {
  kind:
    | ConstructionElement["kind"]
    | "half"
    | "opening"
    | "perpendicular"
    | "pending"
    | "reference";
}) {
  return (
    <svg
      className={styles.sample}
      viewBox="0 0 30 22"
      aria-hidden="true"
      focusable="false"
    >
      {(kind === "piece" ||
        kind === "half" ||
        kind === "channel" ||
        kind === "opening" ||
        kind === "reference") && (
        <rect
          x={kind === "half" ? 8 : 3}
          y="3"
          width={kind === "half" ? 14 : 24}
          height="16"
          fill={
            kind === "opening"
              ? colors.openingFill
              : kind === "reference"
                ? "none"
                : kind === "channel"
                  ? colors.channelFill
                  : kind === "half"
                    ? colors.halfFill
                    : colors.pieceFill
          }
          stroke={
            kind === "opening"
              ? colors.openingEdge
              : kind === "reference"
                ? "#7b877e"
                : kind === "channel"
                  ? colors.channel
                  : colors.piece
          }
          strokeWidth={kind === "half" ? 1.4 : 0.8}
          strokeDasharray={kind === "reference" ? "4 3" : undefined}
        />
      )}
      {kind === "channel" && (
        <path
          d="M 5 17 V 5 H 25 V 17"
          fill="none"
          stroke={colors.channel}
          strokeWidth="0.7"
        />
      )}
      {kind === "grout" && (
        <line
          x1="15"
          x2="15"
          y1="2"
          y2="20"
          stroke={colors.grout}
          strokeWidth="8"
          opacity="0.65"
        />
      )}
      {kind === "horizontal" && (
        <line
          x1="2"
          x2="28"
          y1="11"
          y2="11"
          stroke={colors.horizontal}
          strokeWidth="4"
          opacity="0.65"
        />
      )}
      {kind === "bar" && (
        <path
          d="M 2 9 H 28 M 2 13 H 28"
          fill="none"
          stroke={colors.bar}
          strokeWidth="1.6"
          strokeDasharray="7 2"
        />
      )}
      {(kind === "clamp" || kind === "pending") && (
        <path
          d="M 5 19 V 4 H 25 V 19"
          fill="none"
          stroke={kind === "pending" ? colors.pending : colors.clamp}
          strokeWidth="1.8"
          strokeDasharray={kind === "pending" ? "5 3" : undefined}
        />
      )}
      {kind === "perpendicular" && (
        <g stroke={colors.clamp}>
          <circle cx="15" cy="11" r="5" fill="white" />
          <path d="M 12 8 l 6 6 m -6 0 l 6 -6" />
        </g>
      )}
      {kind === "pending" && (
        <text x="12" y="18" fill={colors.pending} fontSize="12">
          !
        </text>
      )}
    </svg>
  );
}

function Miniature({
  doc,
  wall,
  flipped,
  sections,
}: {
  doc: LocalProject;
  wall: Wall;
  flipped: boolean;
  sections: ReturnType<typeof wallConstruction>["sections"];
}) {
  const m = doc.project.base.width;
  const boxes = doc.model.walls.map((w) => ({ ...bounds(w, m), id: w.id }));
  const x = Math.min(...boxes.map((b) => b.x)),
    y = Math.min(...boxes.map((b) => b.y));
  const width = Math.max(...boxes.map((b) => b.x + b.width)) - x;
  const height = Math.max(...boxes.map((b) => b.y + b.height)) - y;
  const scale = Math.min(190 / Math.max(m, width), 75 / Math.max(m, height));
  const sx = (v: number) => 15 + (v - x) * scale,
    sy = (v: number) => 15 + (v - y) * scale;
  const b = bounds(wall, m),
    horizontal = wall.a.y === wall.b.y;
  const cx = sx(b.x + b.width / 2),
    cy = sy(b.y + b.height / 2),
    sign = flipped ? -1 : 1;
  // Increasing x is seen from +y; increasing y is seen from -x.
  const dx = horizontal ? 0 : sign * 17,
    dy = horizontal ? -sign * 17 : 0;
  return (
    <svg
      className={styles.miniature}
      viewBox="0 0 220 105"
      role="img"
      aria-label={`Localização da parede e sentido de observação ${flipped ? "invertido" : "inicial"}`}
    >
      {boxes.map((v) => (
        <rect
          key={v.id}
          x={sx(v.x)}
          y={sy(v.y)}
          width={Math.max(1, v.width * scale)}
          height={Math.max(1, v.height * scale)}
          fill={
            v.id === wall.id
              ? "#245d49"
              : sections.some((s) => s.wallId === v.id && s.profile)
                ? "#597f99"
                : sections.some((s) => s.wallId === v.id)
                  ? "#83a38e"
                  : "#cbd5cb"
          }
        />
      ))}
      <path
        d={`M ${cx - dx} ${cy - dy} L ${cx} ${cy}`}
        stroke="#234a78"
        strokeWidth="2"
      />
      <path
        d={
          horizontal
            ? `M ${cx - 4} ${cy - dy / 3} L ${cx} ${cy} L ${cx + 4} ${cy - dy / 3}`
            : `M ${cx - dx / 3} ${cy - 4} L ${cx} ${cy} L ${cx - dx / 3} ${cy + 4}`
        }
        fill="none"
        stroke="#234a78"
        strokeWidth="2"
      />
    </svg>
  );
}

function WallDrawing({
  doc,
  wall,
  layers,
  active,
  course,
  setCourse,
  selected,
  select,
  flipped,
  setFlipped,
  projection,
}: {
  doc: LocalProject;
  wall: Wall;
  layers: Layers;
  active: boolean;
  course: number;
  setCourse: (n: number) => void;
  selected: string | null;
  select: (id: string | null) => void;
  flipped: boolean;
  setFlipped: (value: boolean) => void;
  projection: ReturnType<typeof wallConstruction>;
}) {
  const busy = useStore((s) => s.busy);
  const mode = useStore((s) => s.mode);
  const host = useRef<HTMLDivElement>(null),
    svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [camera, setCamera] = useState<Camera | null>(null);
  const [choices, setChoices] = useState<ConstructionElement[]>([]);
  const drag = useRef<{ x: number; y: number; camera: Camera } | null>(null);
  const space = useRef(false);
  useEffect(() => {
    setCamera(null);
  }, [projection.span, projection.height, projection.selectedFrom]);
  const h = doc.project.base.height;
  const labelMargin = Math.max(
    180,
    ...projection.openings.map(
      (o) => `${o.label} topo ${display(o.top)} cm`.length * 5.8 + 32,
    ),
  );
  const fit = () => {
    const scale = Math.max(
      0.000001,
      Math.min(
        (size.width - 60 - labelMargin) / projection.span,
        (size.height - 95) / projection.height,
        0.12,
      ),
    );
    return {
      scale,
      x: 60 + (size.width - 60 - labelMargin - projection.span * scale) / 2,
      y: (size.height + projection.height * scale) / 2,
    };
  };
  const c = camera ?? fit();
  const sx = (x: number) => c.x + (flipped ? projection.span - x : x) * c.scale;
  const sy = (z: number) => c.y - z * c.scale;
  const visible = projection.elements.filter((e) => layers[e.layer]);
  const painted = visible.filter(
    (e) =>
      Math.max(sx(e.from), sx(e.to)) >= -30 &&
      Math.min(sx(e.from), sx(e.to)) <= size.width + 30 &&
      sy(e.bottom) >= -20 &&
      sy(e.top) <= size.height + 20,
  );
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ width, height });
    });
    if (host.current) observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (active) {
      setChoices([]);
      svg.current?.focus();
    } else {
      drag.current = null;
      space.current = false;
    }
  }, [active]);
  useEffect(() => {
    setChoices([]);
  }, [layers, doc]);
  useEffect(() => {
    const node = svg.current;
    if (!node || !active) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = node.getBoundingClientRect(),
        px = e.clientX - r.left,
        py = e.clientY - r.top;
      setCamera((previous) => {
        const old = previous ?? c,
          scale = Math.max(
            0.000001,
            Math.min(0.12, old.scale * (e.deltaY < 0 ? 1.12 : 1 / 1.12)),
          );
        return {
          scale,
          x: px - ((px - old.x) * scale) / old.scale,
          y: py - ((py - old.y) * scale) / old.scale,
        };
      });
    };
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, [active, c]);
  const points = (values: number[]) =>
    values
      .reduce<string[]>((p, v, i) => {
        if (i % 2 === 0) p.push(`${sx(v)},${sy(values[i + 1])}`);
        return p;
      }, [])
      .join(" ");
  return (
    <div className={styles.main}>
      <div className={styles.toolbar}>
        <button
          className={app.iconText}
          disabled={busy}
          onClick={() => {
            const s = useStore.getState();
            s.choose(wall.id);
            s.inspect({
              wallViewOpen: false,
              groutMode: false,
              groutCell: null,
              channelBand: null,
              component: null,
              preview: null,
            });
          }}
        >
          <Icon name="back" />
          {mode === "plan" ? "Voltar à Planta" : "Voltar à Fiada"}
        </button>
        <button
          className={app.iconText}
          onClick={() => {
            setCamera(fit());
            setChoices([]);
          }}
        >
          <Icon name="fit" />
          Enquadrar parede
        </button>
        <button
          aria-pressed={flipped}
          onClick={() => {
            setFlipped(!flipped);
            setChoices([]);
          }}
        >
          Inverter vista
        </button>
      </div>
      <p className={styles.state} role="status">
        {busy
          ? projection.previous
            ? "Recalculando grautes… · desenho anterior"
            : "Processando… · referência da intenção confirmada"
          : doc.generationState.status !== "current"
            ? projection.previous
              ? "Desenho anterior · resultado desatualizado"
              : "Resultado desatualizado · exibindo somente referência da intenção confirmada"
            : !projection.elements.some((e) => e.layer === "masonry")
              ? "Composição indisponível · contorno de referência"
              : "Composição nominal atualizada"}
      </p>
      <div ref={host} className={styles.drawing}>
        <svg
          ref={svg}
          data-testid="wall-construction-drawing"
          data-camera={JSON.stringify(c)}
          tabIndex={0}
          role="img"
          aria-label="Vista construtiva da parede: roda para zoom; botão do meio ou Espaço e arraste para navegar"
          viewBox={`0 0 ${size.width} ${size.height}`}
          onKeyDown={(e) => {
            if (e.code === "Space") {
              e.preventDefault();
              space.current = true;
            }
            if (e.key === "Escape") {
              setChoices([]);
              select(null);
              drag.current = null;
            }
          }}
          onKeyUp={(e) => {
            if (e.code === "Space") space.current = false;
          }}
          onBlur={() => {
            space.current = false;
            drag.current = null;
          }}
          onPointerDown={(e) => {
            if (e.button === 1 || (e.button === 0 && space.current)) {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, camera: c };
            }
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d)
              setCamera({
                ...d.camera,
                x: d.camera.x + e.clientX - d.x,
                y: d.camera.y + e.clientY - d.y,
              });
          }}
          onPointerUp={(e) => {
            if (drag.current) {
              drag.current = null;
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                e.currentTarget.releasePointerCapture(e.pointerId);
              return;
            }
            if (
              e.button !== 0 ||
              space.current ||
              useStore.getState().busy ||
              e.target instanceof SVGTextElement
            )
              return;
            const r = e.currentTarget.getBoundingClientRect();
            const q = (e.clientX - r.left - c.x) / c.scale;
            const hits = constructionHits(
              visible,
              flipped ? projection.span - q : q,
              (c.y - e.clientY + r.top) / c.scale,
              6 / c.scale,
              doc.project.base.width,
            );
            if (hits.length > 1) setChoices(hits);
            else {
              setChoices([]);
              select(hits[0]?.id ?? null);
            }
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          {!projection.generated &&
            projection.sections.map((s) => (
              <rect
                key={s.wallId}
                x={Math.min(sx(s.from), sx(s.to))}
                y={sy(s.height)}
                width={(s.to - s.from) * c.scale}
                height={s.height * c.scale}
                fill="none"
                stroke="#7b877e"
                strokeDasharray="5 4"
                pointerEvents="none"
              />
            ))}
          {projection.openings
            .filter(
              (o) =>
                o.to > 0 &&
                o.from < projection.span &&
                o.top > 0 &&
                o.bottom < projection.height,
            )
            .map((o) => (
              <rect
                key={o.id}
                x={Math.min(
                  sx(Math.max(0, o.from)),
                  sx(Math.min(projection.span, o.to)),
                )}
                y={sy(Math.min(projection.height, o.top))}
                width={
                  (Math.min(projection.span, o.to) - Math.max(0, o.from)) *
                  c.scale
                }
                height={
                  (Math.min(projection.height, o.top) - Math.max(0, o.bottom)) *
                  c.scale
                }
                fill={colors.openingFill}
                stroke={projection.generated ? colors.openingEdge : "#7b877e"}
                strokeDasharray={projection.generated ? undefined : "3 3"}
                pointerEvents="none"
              />
            ))}
          {course > 0 &&
            projection.sections
              .filter((s) => s.height >= course * h)
              .map((s) => (
                <rect
                  key={s.wallId}
                  x={Math.min(sx(s.from), sx(s.to))}
                  y={sy(course * h)}
                  width={(s.to - s.from) * c.scale}
                  height={h * c.scale}
                  fill="#d4b95d"
                  opacity="0.16"
                  pointerEvents="none"
                />
              ))}
          {painted.map((e) => {
            const color = e.pending ? colors.pending : colors[e.kind],
              stroke = selected === e.id ? "#d17d10" : color;
            const x = Math.min(sx(e.from), sx(e.to)),
              width = Math.abs(sx(e.to) - sx(e.from));
            if (e.kind === "piece" || e.kind === "channel")
              return (
                <g key={e.id} pointerEvents="none">
                  <rect
                    x={x}
                    y={sy(e.top)}
                    width={width}
                    height={(e.top - e.bottom) * c.scale}
                    fill={
                      e.kind === "channel"
                        ? colors.channelFill
                        : e.half
                          ? colors.halfFill
                          : colors.pieceFill
                    }
                    stroke={stroke}
                    strokeWidth={selected === e.id ? 2.5 : e.half ? 1.3 : 0.8}
                  />
                  {e.kind === "channel" && width > 5 && (
                    <path
                      d={`M ${x + 2} ${sy(e.bottom) - 2} L ${x + 2} ${sy(e.top) + 2} L ${x + width - 2} ${sy(e.top) + 2} L ${x + width - 2} ${sy(e.bottom) - 2}`}
                      fill="none"
                      stroke={stroke}
                      strokeWidth="0.7"
                    />
                  )}
                  {e.continuation && width > 7 && (
                    <text
                      x={x + width / 2}
                      y={sy((e.top + e.bottom) / 2) + 3}
                      textAnchor="middle"
                      fontSize="10"
                      fill={stroke}
                    >
                      ↔
                    </text>
                  )}
                </g>
              );
            if (e.kind === "clamp")
              return (
                <g
                  key={e.id}
                  pointerEvents={e.perpendicular ? "visiblePainted" : "none"}
                >
                  {e.perpendicular && (
                    <title>
                      Grampo perpendicular à vista. Liga esta parede a uma
                      parede transversal. Consulte a fiada para ver os dois
                      eixos.
                    </title>
                  )}
                  {e.perpendicular ? (
                    <>
                      <circle
                        cx={sx(e.from)}
                        cy={sy(e.top)}
                        r="5"
                        fill="white"
                        stroke={stroke}
                        strokeDasharray={e.pending ? "3 2" : undefined}
                      />
                      <path
                        d={`M ${sx(e.from) - 3} ${sy(e.top) - 3} l 6 6 m -6 0 l 6 -6`}
                        stroke={stroke}
                      />
                    </>
                  ) : (
                    <polyline
                      points={points(e.points!)}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={selected === e.id ? 3 : 1.8}
                      strokeDasharray={e.pending ? "5 3" : undefined}
                    />
                  )}
                  {e.pending && (
                    <text
                      x={sx(e.from) + 7}
                      y={sy(e.top) - 3}
                      fill={stroke}
                      fontSize="13"
                    >
                      !
                    </text>
                  )}
                </g>
              );
            const z =
              e.kind === "grout"
                ? e.top
                : e.bottom +
                  (e.top - e.bottom) * (e.kind === "bar" ? 0.65 : 0.5);
            if (e.endOn)
              return (
                <circle
                  key={e.id}
                  cx={sx(e.from)}
                  cy={sy(z)}
                  r={selected === e.id ? 4 : 2.5}
                  fill={stroke}
                  pointerEvents="none"
                />
              );
            const repetitions =
              e.kind === "bar"
                ? Math.max(
                    1,
                    Math.min(e.count ?? 1, 5, Math.floor((h * c.scale) / 4)),
                  )
                : 1;
            const extent = constructionBarExtent(
              e,
              visible,
              doc.project.base.width,
            );
            return (
              <g key={e.id} pointerEvents="none">
                {Array.from({ length: repetitions }, (_, i) => (
                  <line
                    key={i}
                    x1={sx(extent.from)}
                    x2={sx(extent.to)}
                    y1={sy(z) + (i - (repetitions - 1) / 2) * 3}
                    y2={
                      e.kind === "grout"
                        ? sy(e.bottom)
                        : sy(z) + (i - (repetitions - 1) / 2) * 3
                    }
                    stroke={stroke}
                    strokeWidth={
                      e.kind === "bar"
                        ? 1.6
                        : e.kind === "grout"
                          ? Math.max(
                              6,
                              Math.min(
                                12,
                                doc.project.base.width * c.scale * 0.4,
                              ),
                            ) + (selected === e.id ? 2 : 0)
                          : selected === e.id
                            ? 7
                            : 4
                    }
                    strokeDasharray={e.kind === "bar" ? "7 2" : undefined}
                    opacity={e.kind === "bar" ? 1 : 0.65}
                  />
                ))}
              </g>
            );
          })}
          {layers.labels && (
            <g
              fontFamily="IBM Plex Sans, sans-serif"
              fontSize="11"
              fill="#43574b"
            >
              {projection.sections.length > 1 &&
                projection.sections.map((s) => {
                  const x = sx((s.from + s.to) / 2),
                    y = s.profile ? sy(s.height / 2) : sy(s.height) - 15;
                  return (
                    <g key={s.wallId} pointerEvents="none">
                      <text
                        x={x}
                        y={y}
                        textAnchor="middle"
                        fontSize="10"
                        transform={
                          s.profile ? `rotate(-90 ${x} ${y})` : undefined
                        }
                        stroke="#f8faf5"
                        strokeWidth="3"
                        paintOrder="stroke"
                        fill={s.wallId === wall.id ? "#245d49" : "#43574b"}
                      >
                        {s.name}
                        {s.profile ? " · perfil" : ""}
                      </text>
                    </g>
                  );
                })}
              {Array.from({ length: projection.courses }, (_, i) => i + 1)
                .filter(
                  (n) =>
                    sy(n * h) >= -15 &&
                    sy((n - 1) * h) <= size.height + 15 &&
                    (h * c.scale >= 13 ||
                      n === course ||
                      n === 1 ||
                      n === projection.courses ||
                      n % Math.ceil(15 / (h * c.scale)) === 0),
                )
                .map((n) => (
                  <text
                    key={n}
                    x={Math.min(sx(0), sx(projection.span)) - 10}
                    y={sy((n - 0.5) * h) + 4}
                    textAnchor="end"
                    fontSize="10"
                    onClick={() => {
                      if (busy) return;
                      setCourse(n);
                      select(null);
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    F{n}
                  </text>
                ))}
              {projection.openings
                .filter(
                  (o) =>
                    Math.max(sx(o.from), sx(o.to)) >= 0 &&
                    Math.min(sx(o.from), sx(o.to)) <= size.width &&
                    sy(o.bottom) >= 0 &&
                    sy(o.top) <= size.height,
                )
                .map((o) => (
                  <text
                    key={o.id}
                    x={sx((o.from + o.to) / 2)}
                    y={
                      sy(o.top) +
                      Math.min(16, ((o.top - o.bottom) * c.scale) / 2 + 4)
                    }
                    textAnchor="middle"
                    pointerEvents="none"
                    stroke={colors.openingFill}
                    strokeWidth="4"
                    strokeLinejoin="round"
                    paintOrder="stroke"
                  >
                    {o.label}
                  </text>
                ))}
              {constructionElevationLabels(
                [
                  { z: 0, text: "Base 0 cm" },
                  ...[...new Set(projection.sections.map((s) => s.height))].map(
                    (top) => ({ z: top, text: `Topo ${display(top)} cm` }),
                  ),
                  ...projection.openings.flatMap((o) => [
                    {
                      z: o.bottom,
                      text: `${o.label} base ${display(o.bottom)} cm`,
                    },
                    { z: o.top, text: `${o.label} topo ${display(o.top)} cm` },
                  ]),
                ].map((v) => ({ anchor: sy(v.z), text: v.text })),
                size.height,
              ).map((v, i) => (
                <g key={i} pointerEvents="none">
                  {Math.abs(v.y - (v.anchor - 3)) > 1 && (
                    <path
                      d={`M ${Math.max(sx(0), sx(projection.span)) + 2} ${v.anchor} L ${Math.max(sx(0), sx(projection.span)) + 12} ${v.y - 3}`}
                      fill="none"
                      stroke="#82917a"
                      strokeWidth="0.7"
                    />
                  )}
                  <text x={Math.max(sx(0), sx(projection.span)) + 16} y={v.y}>
                    {v.text}
                  </text>
                </g>
              ))}
            </g>
          )}
        </svg>
        {!!choices.length && (
          <div
            className={styles.choices}
            role="group"
            aria-label="Elementos sobrepostos"
          >
            <strong>Escolha o elemento</strong>
            {choices.map((e, i) => (
              <button
                autoFocus={i === 0}
                disabled={busy}
                key={e.id}
                onClick={() => {
                  select(e.id);
                  setChoices([]);
                }}
              >
                {e.label}
              </button>
            ))}
            <button onClick={() => setChoices([])}>Cancelar seleção</button>
          </div>
        )}
      </div>
      <p className={styles.hint}>
        Roda: zoom · Botão do meio ou Espaço + arraste: navegar · Alturas em
        relação ao piso
      </p>
    </div>
  );
}

export function WallConstructionView() {
  const doc = useEditingProject()!;
  const {
    wallViewId,
    wallViewOpen,
    busy,
    retainedGroutResult,
    course: currentCourse,
  } = useStore();
  const displayComposition = useCourseDisplayComposition();
  const wall = doc.model.walls.find((w) => w.id === wallViewId);
  const [layers, setLayers] = useState<Layers>({
    masonry: true,
    fill: true,
    steel: true,
    labels: true,
  });
  const [selected, select] = useState<string | null>(null);
  const [course, setCourse] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const previousHeight = useRef<number | null>(null);
  const projection = useMemo(
    () =>
      wall
        ? wallConstruction(
            doc,
            wall,
            retainedGroutResult ? displayComposition : null,
          )
        : null,
    [doc, wall, retainedGroutResult, displayComposition],
  );
  useEffect(() => {
    if (wallViewId && !wall) {
      useStore.getState().inspect({ wallViewOpen: false, wallViewId: null });
      useStore
        .getState()
        .notify("A parede consultada não está mais disponível.");
    }
  }, [wallViewId, wall]);
  useEffect(() => {
    setFlipped(false);
    select(null);
    previousHeight.current = null;
  }, [wallViewId]);
  useEffect(() => {
    if (!wallViewOpen || !wall || !projection) return;
    const max = projection.courses;
    if (
      previousHeight.current !== null &&
      projection.height < previousHeight.current &&
      currentCourse > max
    ) {
      setCourse(max);
      useStore
        .getState()
        .notify(`A vista ficou mais baixa. Selecionada a fiada ${max}.`);
    } else setCourse(currentCourse <= max ? currentCourse : 0);
    previousHeight.current = projection.height;
    select(null);
  }, [wallViewOpen, wall, currentCourse, projection]);
  const element = projection?.elements.find(
    (e) => e.id === selected && layers[e.layer],
  );
  const h = doc.project.base.height;
  const choices =
    projection?.elements.filter(
      (e) =>
        layers[e.layer] &&
        course > 0 &&
        (e.course === course ||
          (e.kind === "grout" &&
            e.bottom < course * h &&
            e.top > (course - 1) * h)),
    ) ?? [];
  if (!wall || !projection) return null;
  const number = doc.model.walls.indexOf(wall) + 1;
  return (
    <section
      className={styles.view}
      style={{ display: wallViewOpen ? undefined : "none" }}
      aria-label="Vista construtiva"
      inert={!wallViewOpen}
    >
      <WallDrawing
        key={wall.id}
        doc={doc}
        wall={wall}
        layers={layers}
        active={wallViewOpen}
        course={course}
        setCourse={setCourse}
        selected={element?.id ?? null}
        select={select}
        flipped={flipped}
        setFlipped={setFlipped}
        projection={projection}
      />
      <aside
        className={`${app.properties} ${styles.panel}`}
        aria-label="Inspeção da vista construtiva"
      >
        <h2>Vista construtiva</h2>
        <p>
          <strong>
            {doc.model.floors[0].name} · Parede {number}
          </strong>
          <br />
          Cota do pavimento: {display(doc.model.floors[0].level)} cm
          <br />
          Observação: {flipped ? "sentido invertido" : "coordenadas crescentes"}
        </p>
        <label>
          Parede consultada
          <select
            disabled={busy}
            value={wall.id}
            onChange={(e) => {
              useStore.getState().choose(e.target.value);
              useStore.getState().inspect({ wallViewId: e.target.value });
            }}
          >
            {doc.model.walls.map((w, i) => (
              <option key={w.id} value={w.id}>
                Parede {i + 1} · {display(w.a.x)};{display(w.a.y)} →{" "}
                {display(w.b.x)};{display(w.b.y)} cm
              </option>
            ))}
          </select>
        </label>
        <Miniature
          doc={doc}
          wall={wall}
          flipped={flipped}
          sections={projection.sections}
        />
        {projection.sections.length > 1 && (
          <section aria-label="Paredes na vista">
            <h3>Paredes na vista</h3>
            <ul>
              {projection.sections.map((s) => (
                <li key={s.wallId}>
                  {s.name} ·{" "}
                  {s.profile
                    ? "perfil no encontro"
                    : s.wallId === wall.id
                      ? "selecionada"
                      : "continuidade colinear"}
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className={app.muted}>
          Modelo nominal com elementos internos revelados. Furos e
          preenchimentos são esquemáticos; sem detalhamento de fabricação ou
          comprovação estrutural.
        </p>
        <fieldset>
          <legend>Mostrar</legend>
          {(
            [
              ["masonry", "Alvenaria"],
              ["fill", "Preenchimentos"],
              ["steel", "Ferragens"],
              ["labels", "Identificações"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className={styles.check}>
              <input
                type="checkbox"
                checked={layers[key]}
                onChange={(e) => {
                  setLayers({ ...layers, [key]: e.target.checked });
                  select(null);
                }}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <label>
          Fiada consultada
          <select
            disabled={busy}
            value={course}
            onChange={(e) => {
              setCourse(Number(e.target.value));
              select(null);
            }}
          >
            <option value={0}>Selecione uma fiada…</option>
            {Array.from({ length: projection.courses }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                Fiada {i + 1} · {display(i * h)}–{display((i + 1) * h)} cm
              </option>
            ))}
          </select>
        </label>
        {course > 0 && (
          <p>
            Fiada {course}: {display((course - 1) * h)}–{display(course * h)} cm
            em relação ao piso.
          </p>
        )}
        <button
          disabled={
            busy ||
            !course ||
            !projection.generated ||
            course > (doc.generated?.courses.length ?? 0)
          }
          onClick={() => {
            const s = useStore.getState();
            s.choose(wall.id);
            s.inspect({
              course,
              mode: "course",
              wallViewOpen: false,
              groutMode: false,
              groutCell: null,
              channelBand: null,
              component: null,
              preview: null,
            });
          }}
        >
          Abrir na Fiada
        </button>
        <label>
          Elemento da fiada
          <select
            disabled={busy || !choices.length}
            value={choices.some((e) => e.id === element?.id) ? element!.id : ""}
            onChange={(e) => select(e.target.value || null)}
          >
            <option value="">Selecione um elemento…</option>
            {choices.map((e, i) => (
              <option key={e.id} value={e.id}>
                {i + 1}. {e.label}
              </option>
            ))}
          </select>
        </label>
        {element && (
          <section aria-label="Informações do elemento">
            <h3>{element.label}</h3>
            {element.details.map((text, i) => (
              <p key={i}>{text}</p>
            ))}
          </section>
        )}
        <details className={styles.legend}>
          <summary>Legenda</summary>
          {(
            [
              ["piece", "Tijolo comum: terracota suave"],
              ["half", "Meio tijolo: terracota escura"],
              ["channel", "Canaleta: peça verde e canal aberto"],
              ["grout", "Graute vertical: faixa azul acinzentada"],
              ["horizontal", "Preenchimento horizontal: traço verde"],
              ["bar", "Traço interrompido: aço horizontal"],
              ["clamp", "U invertido: grampo no plano"],
              ["perpendicular", "Grampo perpendicular à vista"],
              ["opening", "Porta, janela ou vão: fundo azul claro"],
              ["pending", "Vermelho tracejado e !: pendência"],
              ["reference", "Tracejado cinza: referência geométrica"],
            ] as const
          ).map(([kind, label]) => (
            <p key={kind}>
              <LegendSample kind={kind} />
              {label}
            </p>
          ))}
          <p>
            Paredes vizinhas de perfil são identificadas pelo nome na vertical,
            com as mesmas cores das peças frontais. Ponto azul: aço visto de
            ponta. ↔ Continuidade de peça. As faixas de graute têm largura
            gráfica esquemática, sem indicar dimensões físicas de furos. O fundo
            azul identifica a abertura, sem representar vidro ou preenchimento.
          </p>
        </details>
        <section aria-label="Diagnósticos da vista">
          <h3>Diagnósticos</h3>
          {doc.generationState.diagnostics
            .filter(
              (d) =>
                (!d.floorId || d.floorId === doc.viewFloorId) &&
                (d.wallIds.some((id) =>
                  projection.sections.some((s) => s.wallId === id),
                ) ||
                  d.wallIds.length === 0),
            )
            .map((d, i) => (
              <p key={i}>{d.message}</p>
            ))}
        </section>
      </aside>
    </section>
  );
}
