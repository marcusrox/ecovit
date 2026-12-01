import { renderToStaticMarkup } from "react-dom/server";
import { PDFDocument } from "pdf-lib";
import { display } from "../../domain/project";
import { wallConstruction } from "../../editor/wall-construction";
import {
  ConstructionGeometry,
  Miniature,
  LegendSample,
  constructionLegend,
  type ConstructionPrintLabels,
} from "../../editor/construction-drawing";
import { wrapText } from "../../domain/text";
import type { PreparedPages } from "./pages";
import type { ExportSnapshot, GeneratedDrawing } from "./pdf";

const PX = 96 / 25.4,
  PT = 72 / 25.4;
const layers = { masonry: true, fill: true, steel: true, labels: true };

/** Physical paper layout; no camera, selection or visibility state from the editor. */
export function constructionPageLayout(
  prepared: PreparedPages,
  wallId: string,
  scale: number,
  measure: (text: string) => number,
  projectName: string,
) {
  const { local, width, height } = prepared;
  const wall = local.model.walls.find((w) => w.id === wallId)!;
  const projection = wallConstruction(local, wall);
  const fronts = projection.sections
    .filter((s) => !s.profile)
    .map((s) => s.name);
  const profiles = projection.sections
    .filter((s) => s.profile)
    .map((s) => s.name);
  const title = fronts.join(", ");
  const pageWidth = width * PX,
    pageHeight = height * PX;
  const wrap = (text: string, max = pageWidth - 20 * PX) =>
    wrapText(text, max, measure);
  const heading = [
    ...wrap(projectName),
    ...wrap(
      `${local.model.floors[0].name} · Cota ${display(local.model.floors[0].level)} cm · Escala 1:${scale}`,
    ),
    ...wrap(`Paredes frontais: ${title}`),
    ...wrap(`Perfis: ${profiles.join(", ") || "nenhum"}`),
  ];
  const top = 24 * PX + heading.length * 15;
  const s = (0.1 * PX) / scale;
  const elevationTexts = [
    "Base 0 cm",
    ...projection.sections.map((v) => `Topo ${display(v.height)} cm`),
    ...projection.openings.flatMap((o) => [
      `${o.label} base ${display(o.bottom)} cm`,
      `${o.label} topo ${display(o.top)} cm`,
    ]),
  ];
  const right = Math.max(...elevationTexts.map(measure)) + 24;
  const left = Math.max(35, measure(`F${projection.courses}`) + 12);
  const geometryWidth = projection.span * s,
    geometryHeight = projection.height * s;
  // Labels can share an elevation; reserve a separate full-height layout for leaders.
  const labelHeight =
    (1 +
      new Set(projection.sections.map((v) => v.height)).size +
      projection.openings.length * 2) *
      14 +
    20;
  const drawHeight = Math.max(geometryHeight + 45, labelHeight);
  const availableWidth = pageWidth - 20 * PX;
  const cameraX =
    10 * PX + left + (availableWidth - left - right - geometryWidth) / 2;
  const rows: { from: number; to: number }[][] = [];
  const printLabels: ConstructionPrintLabels = {
    sections: {},
    openings: {},
    top,
    bottom: pageHeight - 74 * PX,
  };
  if (projection.sections.length > 1)
    for (const section of [...projection.sections].sort(
      (a, b) => a.from + a.to - (b.from + b.to),
    )) {
      const labelWidth =
        measure(`${section.name}${section.profile ? " · perfil" : ""}`) *
          (section.profile ? 1 : 1.1) +
        10;
      const x = Math.max(
        10 * PX + labelWidth / 2,
        Math.min(
          pageWidth - 10 * PX - right - labelWidth / 2,
          cameraX + ((section.from + section.to) / 2) * s,
        ),
      );
      let row = 0;
      while (
        rows[row]?.some(
          (box) => x - labelWidth / 2 < box.to && x + labelWidth / 2 > box.from,
        )
      )
        row++;
      (rows[row] ??= []).push({
        from: x - labelWidth / 2,
        to: x + labelWidth / 2,
      });
      printLabels.sections[section.wallId] = { x, y: top + row * 16 };
    }
  const annotationHeight = rows.length ? rows.length * 16 + 8 : 0;
  const availableHeight = pageHeight - 74 * PX - top - annotationHeight;
  printLabels.top = top + annotationHeight;
  for (const opening of projection.openings) {
    const textWidth = (opening.to - opening.from) * s - 8;
    const textLines = wrap(opening.label, Math.max(1, textWidth));
    if (
      textWidth < measure("M") ||
      textLines.length * 13 + 8 > (opening.top - opening.bottom) * s
    )
      throw new Error(
        `${title}: a identificação de ${opening.label} não cabe na abertura na escala 1:${scale}. Escolha uma escala com maior detalhe e papel que comporte a vista.`,
      );
    printLabels.openings[opening.id] = textLines;
  }
  if (
    geometryWidth + left + right > availableWidth ||
    drawHeight > availableHeight
  )
    throw new Error(
      `${title}: a vista construtiva não cabe inteira em ${width > height ? "paisagem" : "retrato"}, ${width} × ${height} mm, na escala 1:${scale}. Escolha outro papel, orientação ou escala. Nenhuma vista será omitida.`,
    );
  const camera = {
    scale: s,
    x: cameraX,
    y: top + annotationHeight + (availableHeight + geometryHeight) / 2,
  };
  // Anchor each caption to its visible wall top, rather than the page header.
  // Move upward only to avoid a taller neighbour or another caption.
  const placed: { from: number; to: number; y: number }[] = [];
  for (const section of projection.sections) {
    const position = printLabels.sections[section.wallId];
    if (!position) continue;
    const labelWidth =
      measure(`${section.name}${section.profile ? " · perfil" : ""}`) *
        (section.profile ? 1 : 1.1) +
      10;
    const from = position.x - labelWidth / 2,
      to = position.x + labelWidth / 2;
    const visibleTop = Math.max(
      section.height,
      ...projection.sections
        .filter((v) => camera.x + v.from * s < to && camera.x + v.to * s > from)
        .map((v) => v.height),
    );
    let y = camera.y - visibleTop * s - 10;
    while (
      placed.some((v) => from < v.to && to > v.from && Math.abs(y - v.y) < 16)
    )
      y -= 16;
    position.y = y;
    placed.push({ from, to, y });
  }
  const notes = [
    ...new Set(
      projection.elements.flatMap((e) =>
        e.pending ? [`${e.label}: ${e.pending}`] : [],
      ),
    ),
  ];
  const hasPieces = projection.elements.some((e) => e.layer === "masonry");
  if (!hasPieces)
    notes.unshift(
      "Sem peças geradas nesta vista. Contornos e vãos representam somente a intenção confirmada.",
    );
  const ids = new Set(projection.sections.map((v) => v.wallId));
  for (const d of local.generationState.diagnostics)
    if (
      (!d.floorId || d.floorId === local.viewFloorId) &&
      d.wallIds.some((id) => ids.has(id))
    )
      notes.push(`${d.course ? `Fiada ${d.course} · ` : ""}${d.message}`);
  return {
    wall,
    projection: hasPieces ? projection : { ...projection, generated: false },
    title,
    heading,
    camera,
    printLabels,
    size: { width: pageWidth, height: pageHeight - 74 * PX },
    notes: [...new Set(notes)],
    wrap,
  };
}

export async function generateConstructionPdf(
  snapshot: ExportSnapshot,
  prepared: PreparedPages,
  signal: AbortSignal,
  progress: (text: string) => void,
): Promise<GeneratedDrawing> {
  const { local, width, height, constructions } = prepared;
  const scale = snapshot.options.constructionScale;
  const check = () => {
    if (signal.aborted)
      throw new DOMException("Geração cancelada.", "AbortError");
  };
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = '400 11px "IBM Plex Sans"';
  const measure = (s: string) => probe.measureText(s).width;
  const layout = (id: string) =>
    constructionPageLayout(
      prepared,
      id,
      scale,
      measure,
      snapshot.doc.project.name,
    );
  const notes: string[] = [];
  // Preflight every view before producing a deliverable. Do not retain all SVG scenes.
  for (let i = 0; i < constructions.length; i++) {
    check();
    progress(`Conferindo vista ${i + 1} de ${constructions.length}…`);
    const view = layout(constructions[i]);
    notes.push(
      ...view.notes.map(
        (n) => `Vista construtiva ${i + 1} · ${view.title} · ${n}`,
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  for (const d of local.generationState.diagnostics)
    if (
      (!d.floorId || d.floorId === local.viewFloorId) &&
      !d.wallIds.some((id) => local.model.walls.some((w) => w.id === id))
    )
      notes.push(
        `Pavimento ${local.model.floors[0].name} · ${d.course ? `Fiada ${d.course} · ` : ""}${d.message}`,
      );
  const noteLines = notes.flatMap((n, i) =>
    wrapText(`${i + 1}. ${n}`, (width - 20) * PX, measure),
  );
  const noteHeading = wrapText(
    `${snapshot.doc.project.name} · ${local.model.floors[0].name} · Cota ${display(local.model.floors[0].level)} cm`,
    (width - 20) * PX,
    measure,
  );
  const noteTop = 29 * PX + noteHeading.length * 15;
  const perPage = Math.floor(((height - 22) * PX - noteTop) / 16);
  if (perPage < 1)
    throw new Error(
      "A identificação não cabe nas folhas de observações. Revise os nomes ou escolha outro papel.",
    );
  const total = constructions.length + Math.ceil(noteLines.length / perPage);
  // SVG images are self-contained: fonts must not depend on external image loading.
  const response = await fetch("/fonts/ibm-plex/sans-latin.woff2", {
    signal,
  }).catch(() => {
    check();
    throw new Error(
      "Não foi possível carregar a fonte das vistas. Tente novamente.",
    );
  });
  if (!response.ok)
    throw new Error(
      "Não foi possível carregar a fonte das vistas. Tente novamente.",
    );
  const fontBytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (const b of fontBytes) binary += String.fromCharCode(b);
  const fontCss = `@font-face{font-family:'IBM Plex Sans';font-weight:400 600;src:url(data:font/woff2;base64,${btoa(binary)}) format('woff2');}`;
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${snapshot.doc.project.name} · Vistas construtivas`);
  pdf.setCreator("Ecovit");
  pdf.setCreationDate(snapshot.emitted);
  for (let i = 0; i < total; i++) {
    check();
    progress(`Gerando folha ${i + 1} de ${total}…`);
    const view =
      i < constructions.length ? layout(constructions[i]) : undefined;
    const legend = view
      ? constructionLegend.filter(([kind]) => {
          const elements = view.projection.elements;
          if (kind === "half")
            return elements.some((e) => e.half && e.kind === "piece");
          if (kind === "opening") return view.projection.openings.length > 0;
          if (kind === "pending") return elements.some((e) => e.pending);
          if (kind === "reference") return !view.projection.generated;
          if (kind === "perpendicular")
            return elements.some((e) => e.kind === "clamp" && e.perpendicular);
          if (kind === "clamp")
            return elements.some((e) => e.kind === "clamp" && !e.perpendicular);
          return elements.some((e) => e.kind === kind);
        })
      : [];
    const markup = renderToStaticMarkup(
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={width * PX}
        height={height * PX}
        viewBox={`0 0 ${width * PX} ${height * PX}`}
        fontFamily="IBM Plex Sans, sans-serif"
        fontSize="11"
        fill="#203b2b"
      >
        <style>{fontCss}</style>
        <rect width="100%" height="100%" fill="white" />
        <text x={10 * PX} y={15 * PX} fontSize="13" fontWeight="600">
          ECOVIT ·{" "}
          {view
            ? `Vista construtiva ${i + 1}`
            : "Observações das vistas construtivas"}
        </text>
        {view ? (
          <>
            {view.heading.map((line, j) => (
              <text key={j} x={10 * PX} y={22 * PX + j * 15}>
                {line}
              </text>
            ))}
            <ConstructionGeometry
              doc={local}
              wall={view.wall}
              layers={layers}
              course={0}
              selected={null}
              flipped={false}
              projection={view.projection}
              camera={view.camera}
              size={view.size}
              printLabels={view.printLabels}
            />
            <g
              transform={`translate(${10 * PX} ${(height - 69) * PX}) scale(0.7)`}
            >
              <Miniature
                doc={local}
                wall={view.wall}
                flipped={false}
                sections={view.projection.sections}
              />
            </g>
            {legend.map(([kind, label], j) => {
              const x = 55 * PX + ((j % 2) * (width - 65) * PX) / 2,
                y = (height - 68) * PX + Math.floor(j / 2) * 20;
              return (
                <g key={kind} transform={`translate(${x} ${y})`}>
                  <g transform="scale(0.65)">
                    <LegendSample kind={kind} />
                  </g>
                  <text x="23" y="10" fontSize="8.5">
                    {label}
                  </text>
                </g>
              );
            })}
            {view
              .wrap(
                "Ponto azul: aço de ponta. ↔ Continuidade da peça. Grautes e elementos internos são esquemáticos.",
              )
              .map((line, j) => (
                <text
                  key={j}
                  x={10 * PX}
                  y={(height - 35) * PX + j * 13}
                  fontSize="10"
                >
                  {line}
                </text>
              ))}
            <text
              x={10 * PX}
              y={(height - 26) * PX}
              fill="#934b19"
              fontSize="10"
            >
              {view.notes.length
                ? `Pendências/referências: consulte Vista construtiva ${i + 1} nas observações finais.`
                : notes.length
                  ? "Consulte também as observações do pavimento ao final."
                  : ""}
            </text>
          </>
        ) : (
          <>
            {noteHeading.map((line, j) => (
              <text key={j} x={10 * PX} y={23 * PX + j * 15}>
                {line}
              </text>
            ))}
            {noteLines
              .slice(
                (i - constructions.length) * perPage,
                (i - constructions.length + 1) * perPage,
              )
              .map((line, j) => (
                <text key={j} x={10 * PX} y={noteTop + j * 16}>
                  {line}
                </text>
              ))}
          </>
        )}
        <text x={10 * PX} y={(height - 20) * PX} fontSize="9">
          Representação nominal e esquemática · Sem comprovação estrutural ou
          detalhamento de fabricação
        </text>
        {snapshot.unsaved && (
          <text x={10 * PX} y={(height - 15) * PX} fontSize="9">
            Inclui alterações confirmadas ainda não salvas
          </text>
        )}
        <text x={10 * PX} y={(height - 11) * PX} fontSize="10">
          {snapshot.emitted.toLocaleString("pt-BR")}
        </text>
        <text
          x={(width - 10) * PX}
          y={(height - 11) * PX}
          fontSize="10"
          textAnchor="end"
        >
          Página {i + 1} de {total}
        </text>
      </svg>,
    );
    const url = URL.createObjectURL(
      new Blob([markup], { type: "image/svg+xml;charset=utf-8" }),
    );
    const image = new Image();
    try {
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () =>
          reject(
            new Error("Não foi possível desenhar a vista. Tente novamente."),
          );
        image.src = url;
      });
      check();
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil((width * 300) / 25.4);
      canvas.height = Math.ceil((height * 300) / 25.4);
      canvas
        .getContext("2d")!
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      const bitmap = await pdf.embedPng(canvas.toDataURL("image/png"));
      pdf.addPage([width * PT, height * PT]).drawImage(bitmap, {
        x: 0,
        y: 0,
        width: width * PT,
        height: height * PT,
      });
      await bitmap.embed();
      canvas.width = 1;
      canvas.height = 1;
    } finally {
      URL.revokeObjectURL(url);
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  check();
  progress("Concluindo PDF…");
  const bytes = new Uint8Array(await pdf.save());
  check();
  return {
    bytes,
    pages: total,
    filename: `Vistas-construtivas-${snapshot.doc.project.name.replace(/[^\p{L}\p{N} _-]/gu, "_") || "projeto"}-${snapshot.emitted.toISOString().slice(0, 10)}.pdf`,
  };
}
