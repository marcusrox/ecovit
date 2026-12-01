import type { LocalProject, Project } from "../../domain/project";
import { floorView } from "../../domain/composition";
import { relevantCourses } from "../../domain/relevant-courses";
import { constructionSections } from "../../editor/wall-construction";

export const scales = ["maximum", 10, 20, 25, 50, 75, 100, 200] as const;
export type ExportScale = number | "maximum";
export const HIGH_DETAIL_SCALE = 0.012 * 1.67;
const PX = 96 / 25.4;

export function scaleDescription(denominator: number, maximum = false) {
  return maximum
    ? `Escala aprox. 1:${denominator.toLocaleString("pt-BR", { maximumSignificantDigits: 6 })} · Máxima`
    : `Escala 1:${denominator}`;
}

/** Fit independently, including nominal reference-space stroke padding. */
export function fitDrawing(
  bounds: { x: number; y: number; width: number; height: number },
  area: { x: number; y: number; width: number; height: number },
  selected: ExportScale,
) {
  const padding = selected === "maximum" ? 8 / HIGH_DETAIL_SCALE : 0;
  const box = {
    x: bounds.x - padding,
    y: bounds.y - padding,
    width: bounds.width + 2 * padding,
    height: bounds.height + 2 * padding,
  };
  const scale =
    selected === "maximum"
      ? Math.min(area.width / box.width, area.height / box.height)
      : (0.1 * PX) / selected;
  return {
    bounds: box,
    scale,
    denominator: (0.1 * PX) / scale,
    x: area.x + (area.width - box.width * scale) / 2 - box.x * scale,
    y: area.y + (area.height - box.height * scale) / 2 - box.y * scale,
  };
}
export type ExportOptions = {
  floorId: string;
  content: "plan" | "course" | "both" | "construction";
  selection: "current" | "range" | "all" | "relevant";
  first: string;
  last: string;
  paper: "A4" | "A3";
  landscape: boolean;
  planScale: ExportScale;
  courseScale: ExportScale;
  constructionScale: ExportScale;
  furniture: boolean;
  terrain: boolean;
  image: boolean;
};
export type DrawingPage = {
  mode: "plan" | "course";
  course: number;
  scale: ExportScale;
};
export type PreparedPages = {
  local: LocalProject;
  drawings: DrawingPage[];
  width: number;
  height: number;
  constructions: string[];
};

/** Profiles are context only: each frontal chain keeps its own page. */
export function constructionChains(local: LocalProject): string[] {
  const seen = new Set<string>();
  return local.model.walls.flatMap((wall) => {
    if (seen.has(wall.id)) return [];
    constructionSections(local, wall)
      .sections.filter((s) => !s.profile)
      .forEach((s) => seen.add(s.wallId));
    return [wall.id];
  });
}

export function preparePages(
  doc: Project,
  options: ExportOptions,
): PreparedPages {
  const local = floorView(doc, options.floorId);
  if (!doc.model.floors.some((f) => f.id === options.floorId))
    throw new Error("Escolha um pavimento existente.");
  const construction = options.content === "construction";
  if (
    !(
      construction
        ? [options.constructionScale]
        : [options.planScale, options.courseScale]
    ).every((s) => scales.some((v) => v === s))
  )
    throw new Error("Escolha uma das escalas disponíveis.");
  const drawings: DrawingPage[] = [];
  const constructions = construction ? constructionChains(local) : [];
  if (construction && !constructions.length)
    throw new Error(
      "Este pavimento não tem paredes: não há vistas construtivas disponíveis.",
    );
  if (!construction && options.content !== "course")
    drawings.push({ mode: "plan", course: 1, scale: options.planScale });
  if (options.content !== "plan") {
    if (
      doc.generationState.status !== "current" ||
      doc.generated?.convention !== "nominal-v14" ||
      !local.generated
    )
      throw new Error(
        `${construction ? "Vistas construtivas indisponíveis" : "Fiadas indisponíveis"}: aguarde a composição vigente ou escolha somente Planta.`,
      );
    if (!construction) {
      const rows = local.generated.courses;
      const integer = (value: string) =>
        /^\d+$/.test(value) &&
        Number.isSafeInteger(Number(value)) &&
        Number(value) > 0;
      let numbers: number[];
      if (options.selection === "all") numbers = rows.map((r) => r.number);
      else if (options.selection === "relevant")
        numbers = relevantCourses(local);
      else {
        const first = Number(options.first),
          last = options.selection === "current" ? first : Number(options.last);
        if (
          !integer(options.first) ||
          (options.selection === "range" && !integer(options.last)) ||
          first > last ||
          !rows.some((r) => r.number === first) ||
          !rows.some((r) => r.number === last)
        )
          throw new Error(
            "Selecione fiadas existentes e um intervalo válido, em ordem crescente.",
          );
        numbers = rows
          .filter((r) => r.number >= first && r.number <= last)
          .map((r) => r.number);
      }
      if (!numbers.length)
        throw new Error(
          "Este pavimento não tem fiadas selecionáveis. Escolha somente Planta, se desejar.",
        );
      drawings.push(
        ...numbers.map((course) => ({
          mode: "course" as const,
          course,
          scale: options.courseScale,
        })),
      );
    }
  }
  const [small, large] = options.paper === "A4" ? [210, 297] : [297, 420];
  return {
    local,
    drawings,
    width: options.landscape ? large : small,
    height: options.landscape ? small : large,
    constructions,
  };
}
