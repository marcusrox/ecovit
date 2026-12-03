import {
  bounds,
  display,
  type LocalProject,
  type Wall,
} from "../domain/project";
import {
  constructionBarExtent,
  constructionElevationLabels,
  wallConstruction,
  type ConstructionElement,
  type ConstructionLayer,
} from "./wall-construction";
import styles from "./WallConstruction.module.css";
export type Layers = Record<ConstructionLayer | "labels", boolean>;
export type Camera = { x: number; y: number; scale: number };
export type ConstructionPrintLabels = {
  sections: Record<string, { x: number; y: number }>;
  openings: Record<string, string[]>;
  top: number;
  bottom: number;
};
export function constructionDimensions(
  projection: ReturnType<typeof wallConstruction>,
) {
  return [
    { z: 0, text: "Base 0 cm" },
    ...[...new Set(projection.sections.map((s) => s.height))].map((z) => ({
      z,
      text: `Topo ${display(z)} cm`,
    })),
    ...projection.openings.flatMap((o) => [
      { z: o.bottom, text: `${o.label} base ${display(o.bottom)} cm` },
      { z: o.top, text: `${o.label} topo ${display(o.top)} cm` },
    ]),
  ];
}
export const constructionLegend = [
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
] as const;
export const colors = {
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

export function LegendSample({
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
      width="30"
      height="22"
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

export function Miniature({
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
      width="220"
      height="105"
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

export function ConstructionGeometry({
  doc,
  wall,
  layers,
  course,
  selected,
  flipped,
  projection,
  camera: c,
  size,
  onCourse,
  printLabels,
}: {
  doc: LocalProject;
  wall: Wall;
  layers: Layers;
  course: number;
  selected: string | null;
  flipped: boolean;
  projection: ReturnType<typeof wallConstruction>;
  camera: Camera;
  size: { width: number; height: number };
  onCourse?: (n: number) => void;
  printLabels?: ConstructionPrintLabels;
}) {
  const h = doc.project.base.height;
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
  const points = (values: number[]) =>
    values
      .reduce<string[]>((p, v, i) => {
        if (i % 2 === 0) p.push(`${sx(v)},${sy(values[i + 1])}`);
        return p;
      }, [])
      .join(" ");
  return (
    <>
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
              (Math.min(projection.span, o.to) - Math.max(0, o.from)) * c.scale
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
              <path
                d={
                  e.cutProfile
                    ? `M ${e.cutProfile.map((p) => `${sx(p.s)} ${sy(p.z)}`).join(" L ")} Z`
                    : `M ${x} ${sy(e.top)} h ${width} v ${(e.top - e.bottom) * c.scale} h ${-width} Z`
                }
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
                  Grampo perpendicular à vista. Liga esta parede a uma parede
                  transversal. Consulte a fiada para ver os dois eixos.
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
            : e.bottom + (e.top - e.bottom) * (e.kind === "bar" ? 0.65 : 0.5);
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
                          Math.min(12, doc.project.base.width * c.scale * 0.4),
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
        <g fontFamily="IBM Plex Sans, sans-serif" fontSize="11" fill="#43574b">
          {projection.sections.length > 1 &&
            projection.sections.map((s) => {
              const position = printLabels?.sections[s.wallId];
              const x = position?.x ?? sx((s.from + s.to) / 2),
                y =
                  position?.y ??
                  (s.profile ? sy(s.height / 2) : sy(s.height) - 15);
              return (
                <g key={s.wallId} pointerEvents="none">
                  {position && (
                    <path
                      d={`M ${x} ${y + 3} L ${sx((s.from + s.to) / 2)} ${sy(Math.max(...projection.sections.filter((v) => v.from <= (s.from + s.to) / 2 && v.to >= (s.from + s.to) / 2).map((v) => v.height))) - 4}`}
                      fill="none"
                      stroke="#82917a"
                      strokeWidth="0.7"
                    />
                  )}
                  <text
                    x={x}
                    y={y}
                    textAnchor="middle"
                    fontSize={position && !s.profile ? 11 : 10}
                    fontWeight={position && !s.profile ? 600 : undefined}
                    transform={
                      s.profile && !position
                        ? `rotate(-90 ${x} ${y})`
                        : undefined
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
                  onCourse?.(n);
                }}
                style={{ cursor: onCourse ? "pointer" : undefined }}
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
                {printLabels?.openings[o.id]
                  ? printLabels.openings[o.id].map((line, i) => (
                      <tspan
                        key={i}
                        x={sx((o.from + o.to) / 2)}
                        dy={i === 0 ? 0 : 13}
                      >
                        {line}
                      </tspan>
                    ))
                  : o.label}
              </text>
            ))}
          {constructionElevationLabels(
            constructionDimensions(projection).map((v) => ({
              anchor: sy(v.z) - (printLabels?.top ?? 0),
              text: v.text,
            })),
            printLabels ? printLabels.bottom - printLabels.top : size.height,
          ).map((relative, i) => {
            const v = {
              ...relative,
              y: relative.y + (printLabels?.top ?? 0),
              anchor: relative.anchor + (printLabels?.top ?? 0),
            };
            return (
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
            );
          })}
        </g>
      )}
    </>
  );
}
