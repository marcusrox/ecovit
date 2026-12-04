import type { Opening, OpeningAppearance } from "./project";
import { COBOGO_PATTERNS, COBOGO_SIZES } from "./cobogo";

export const appearanceOptions = (kind: Opening["kind"]) =>
  kind === "opening"
    ? []
    : ([
        { type: "swing", label: "Giro · uma folha" },
        { type: "double-swing", label: "Giro · duas folhas" },
        {
          type: "sliding",
          label:
            kind === "door" ? "Correr · uma folha" : "Correr · duas folhas",
        },
        ...(kind === "door"
          ? [
              {
                type: "double-sliding",
                label: "Correr · duas folhas",
              } as const,
              {
                type: "center-sliding",
                label: "Correr · abertura central",
              } as const,
              {
                type: "quad-sliding",
                label: "Correr · quatro folhas",
              } as const,
            ]
          : []),
        {
          type: "tilt",
          label: kind === "door" ? "Basculante · garagem" : "Basculante",
        },
      ] satisfies { type: OpeningAppearance["type"]; label: string }[]);

export function orientationCount(type: OpeningAppearance["type"]) {
  return type === "swing" || type === "sliding" || type === "double-sliding"
    ? 4
    : 2;
}

export function defaultAppearance(
  kind: Opening["kind"],
): OpeningAppearance | undefined {
  return kind === "opening"
    ? undefined
    : { type: kind === "door" ? "swing" : "sliding", orientation: 0 };
}

export function validAppearance(
  o: Pick<
    Opening,
    "kind" | "appearance" | "cobogo" | "cobogoSize" | "cobogoColor"
  >,
) {
  const a = o.appearance;
  return (
    (o.cobogoSize === undefined ||
      (o.kind === "opening" && COBOGO_SIZES.includes(o.cobogoSize))) &&
    (o.cobogoColor === undefined ||
      (o.kind === "opening" && /^#[0-9a-f]{6}$/i.test(o.cobogoColor))) &&
    (o.cobogo === undefined ||
      (o.kind === "opening" && COBOGO_PATTERNS.includes(o.cobogo))) &&
    (!a ||
      (appearanceOptions(o.kind).some((option) => option.type === a.type) &&
        Number.isInteger(a.orientation) &&
        a.orientation >= 0 &&
        a.orientation < orientationCount(a.type)))
  );
}

export function nextOrientation(a: OpeningAppearance): OpeningAppearance {
  return {
    ...a,
    orientation: ((a.orientation + 1) %
      orientationCount(a.type)) as OpeningAppearance["orientation"],
  };
}

export function orientationDescription(
  a: OpeningAppearance,
  horizontal: boolean,
) {
  const four = orientationCount(a.type) === 4;
  const opposite = four ? a.orientation >= 2 : a.orientation === 1;
  const face = horizontal
    ? opposite
      ? "abaixo"
      : "acima"
    : opposite
      ? "à esquerda"
      : "à direita";
  const start = a.orientation % 2 === 0;
  const end = horizontal
    ? start
      ? "esquerda"
      : "direita"
    : start
      ? "cima"
      : "baixo";
  if (a.type === "swing")
    return `Dobradiça ${horizontal ? (start ? "à esquerda" : "à direita") : start ? "em cima" : "embaixo"} · abre ${face}`;
  if (a.type === "sliding") return `Desliza para ${end} · folha ${face}`;
  if (a.type === "double-sliding")
    return `Uma fixa e uma móvel · desliza para ${end} · folhas ${face}`;
  if (a.type === "tilt") return `Projeção ${face} · movimento vertical`;
  if (a.type === "quad-sliding")
    return `Abertura central · duas fixas e duas móveis · folhas ${face}`;
  return a.type === "double-swing"
    ? `Folhas abrem ${face}`
    : `Abertura central · folhas ${face}`;
}

// Presentation is excluded from construction inputs, never the opening's geometry.
export function constructionOpenings(openings: Opening[]) {
  return openings.map((opening) => {
    const result = { ...opening };
    delete result.appearance;
    delete result.cobogo;
    delete result.cobogoSize;
    delete result.cobogoColor;
    delete result.material;
    return result;
  });
}
