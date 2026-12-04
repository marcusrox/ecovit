// Original procedural adaptations, not manufacturer product reproductions.
// Research and reference correspondence: docs/catalogos/Pisos.md.
export type FinishFamily =
  "cement" | "marble" | "stone" | "wood" | "terrazzo" | "geometric";
export type FinishPattern = {
  id: string;
  name: string;
  family: FinishFamily;
  base: string;
  ink: string;
  variant: number;
  source: string;
  reference: string;
};
const catalog =
  "https://www.eliane.com/upload/catalogo-geral-eliane-2026-v6-web.pdf";
const wood =
  "https://www.eliane.com/blog/lancamentos-em-porcelanato-com-efeito-de-madeira";
const geo =
  "https://www.eliane.com/blog/revestimento-geometrico-contemporaneidade-no-decor";
const entries: [FinishFamily, string, string, string, string, string][] = [
  [
    "cement",
    "Concreto Névoa",
    "#c5c3bd",
    "#777c7b",
    "Munari Cimento",
    catalog + "#page=79",
  ],
  [
    "cement",
    "Cimento Escovado",
    "#b3b4ae",
    "#6c716e",
    "Brera Cimento",
    catalog + "#page=81",
  ],
  [
    "cement",
    "Concreto Industrial",
    "#92938b",
    "#54564e",
    "Campus Portland",
    catalog + "#page=76",
  ],
  [
    "cement",
    "Cimento Nublado",
    "#d8d2c4",
    "#aaa18d",
    "Aura Corda",
    catalog + "#page=73",
  ],
  [
    "cement",
    "Concreto Microporoso",
    "#c6c6c1",
    "#8d8f88",
    "Ecocement Off White",
    catalog + "#page=84",
  ],
  [
    "marble",
    "Mármore Veios Finos",
    "#eeeae2",
    "#a3a5a6",
    "Marmo Branco",
    catalog + "#page=94",
  ],
  [
    "marble",
    "Mármore Veios Dourados",
    "#f3eee1",
    "#b39b62",
    "Bianco Oro",
    catalog + "#page=92",
  ],
  [
    "marble",
    "Mármore Brechado",
    "#d0c6b7",
    "#8b7f70",
    "Arizona Beige",
    catalog + "#page=106",
  ],
  [
    "marble",
    "Ônix Ondulado",
    "#dfd3ac",
    "#b09463",
    "Ônix Cristal",
    catalog + "#page=99",
  ],
  [
    "marble",
    "Mármore Noturno",
    "#343638",
    "#d2d0bd",
    "Marquina",
    catalog + "#page=33",
  ],
  [
    "stone",
    "Travertino Linear",
    "#d1bf9e",
    "#a08c6c",
    "Palatino Vein Marfim",
    catalog + "#page=53",
  ],
  [
    "stone",
    "Travertino Nuvens",
    "#d6c7ac",
    "#9c8e78",
    "Palatino Cross Marfim",
    catalog + "#page=55",
  ],
  [
    "stone",
    "Basalto Pontilhado",
    "#626663",
    "#a1a59f",
    "Basalto Grafite",
    catalog + "#page=32",
  ],
  [
    "stone",
    "Ardósia Laminada",
    "#707a76",
    "#b1b7a7",
    "Itá Ardósia",
    catalog + "#page=12",
  ],
  [
    "stone",
    "Calcário Fossilizado",
    "#dcd1b7",
    "#9b8f70",
    "Caliza",
    catalog + "#page=69",
  ],
  ["wood", "Madeira Mel", "#b0804e", "#624025", "Bosco Mel", wood],
  ["wood", "Madeira Amêndoa", "#916344", "#4f3628", "Bosco Amêndoa", wood],
  ["wood", "Madeira Pátina", "#bcb8a6", "#706d5d", "Alpine Patina", wood],
  ["wood", "Madeira Fumê", "#7b7467", "#433e37", "Safari Fumê", wood],
  ["wood", "Madeira Oliva", "#91856a", "#514c38", "Amazônia Oliva", wood],
  [
    "terrazzo",
    "Granilite Miúdo",
    "#e5dfd0",
    "#6b6b62",
    "Palladio Branco",
    catalog + "#page=88",
  ],
  [
    "terrazzo",
    "Granilite Lascas",
    "#c7c8c4",
    "#606962",
    "Palladio Cinza",
    catalog + "#page=88",
  ],
  [
    "terrazzo",
    "Granito Salpicado",
    "#6b706b",
    "#d5d6ca",
    "Granitina Grafite",
    catalog + "#page=89",
  ],
  [
    "terrazzo",
    "Granilite Multicor",
    "#e5d9c7",
    "#a67660",
    "Cargo Plus White",
    catalog + "#page=89",
  ],
  [
    "terrazzo",
    "Mosaico Mineral",
    "#d4c9b3",
    "#747e76",
    "Granulato",
    catalog + "#page=30",
  ],
  ["geometric", "Triângulos Modernos", "#ddd8c8", "#617b80", "Bauhaus", geo],
  ["geometric", "Arcos Retrô", "#e7dfc9", "#a4644c", "Patchwork Bauhaus", geo],
  ["geometric", "Losangos Azuis", "#dde3dc", "#526d84", "Look Blue Decor", geo],
  [
    "geometric",
    "Xadrez Gráfico",
    "#eee7d4",
    "#454c51",
    "Munari Shadow Mix Blue",
    geo,
  ],
  ["geometric", "Hexágonos Urbanos", "#d7d7c7", "#7e8d7e", "Bauhaus", geo],
];
export const FLOOR_FINISH_PATTERNS: FinishPattern[] = entries.map(
  ([family, name, base, ink, reference, source], i) => ({
    id: `finish-${String(i + 1).padStart(2, "0")}`,
    name,
    family,
    base,
    ink,
    variant: i % 5,
    source,
    reference,
  }),
);
export const finishPattern = (id: string) =>
  FLOOR_FINISH_PATTERNS.find((p) => p.id === id);
