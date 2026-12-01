import type { Project } from "./project";
import { roofBounds, validateRoof, type Roof } from "./roofs";
import { materialCosts } from "./budget";

export const roofPriceFields = ["coverPrice", "structurePrice"] as const;
export type RoofPriceField = (typeof roofPriceFields)[number];
export const roofPriceLabels: Record<RoofPriceField, string> = {
  coverPrice: "Preço da cobertura (R$/m²)",
  structurePrice: "Custo da estrutura por área (R$/m²)",
};
export type RoofBudgetErrors = Record<
  string,
  Partial<Record<RoofPriceField, string>>
>;
const scale = 1_000_000_000_000n;
const max = BigInt(Number.MAX_SAFE_INTEGER);

function sqrt(n: bigint) {
  if (n < 2n) return n;
  let x = n,
    y = (x + 1n) / 2n;
  while (y < x) {
    x = y;
    y = (x + n / x) / 2n;
  }
  return x;
}
/** Round the irrational monetary product directly, without rounding area. */
export function roofCost(roof: Roof, price: number) {
  if (!Number.isSafeInteger(price) || price < 0)
    throw new Error("Preço inválido.");
  const b = roofBounds(roof),
    product = BigInt(b.width) * BigInt(b.height) * BigInt(price),
    squared = product ** 2n * (100_000_000n + BigInt(roof.pitch) ** 2n),
    floor = sqrt(squared) / scale,
    rounded =
      floor + (4n * squared >= ((2n * floor + 1n) * scale) ** 2n ? 1n : 0n);
  if (rounded > max)
    throw new Error("Custo fora da representação numérica segura.");
  return Number(rounded);
}
export function withRoofPrice(
  doc: Project,
  id: string,
  key: RoofPriceField,
  value: number | undefined,
): Project {
  const roof = doc.model.roofs?.find((r) => r.id === id);
  if (!roof || roof.budget?.[key] === value) return doc;
  const budget = { ...roof.budget };
  if (value === undefined) delete budget[key];
  else budget[key] = value;
  const next = { ...roof, budget };
  validateRoof(
    next,
    doc.model.floors.find((f) => f.id === roof.floorId)!.level,
  );
  return {
    ...doc,
    model: {
      ...doc.model,
      roofs: doc.model.roofs!.map((r) => (r.id === id ? next : r)),
    },
  };
}
export type RoofBudgetRow = {
  roof: Roof;
  label: string;
  area?: number;
  costs: Partial<Record<RoofPriceField, number>>;
  errors: Partial<Record<RoofPriceField, string>>;
  error?: string;
  total?: number;
  known?: number;
};
export function roofBudget(
  doc: Project,
  busy = false,
  invalid: RoofBudgetErrors = {},
) {
  const rows: RoofBudgetRow[] = (doc.model.roofs ?? []).map((roof, index) => {
    const floor = doc.model.floors.find((f) => f.id === roof.floorId);
    const row: RoofBudgetRow = {
      roof,
      label: `${roof.name} · ${floor?.name ?? "Pavimento ausente"} · ${index + 1}`,
      costs: {},
      errors: { ...invalid[roof.id] },
    };
    if (busy) {
      row.error = "Operação em andamento. Aguarde.";
      return row;
    }
    try {
      if (!floor) throw new Error("Pavimento ausente.");
      validateRoof(roof, floor.level);
      const b = roofBounds(roof);
      row.area =
        (b.width / 10000) *
        (b.height / 10000) *
        Math.hypot(1, roof.pitch / 10000);
      if (!Number.isFinite(row.area) || row.area > Number.MAX_SAFE_INTEGER) {
        row.area = undefined;
        throw new Error("Área fora da representação numérica segura.");
      }
      for (const key of roofPriceFields) {
        if (row.errors[key]) continue;
        const price = roof.budget?.[key];
        if (price === undefined)
          row.errors[key] = `Informe ${roofPriceLabels[key].toLowerCase()}.`;
        else
          try {
            row.costs[key] = roofCost(roof, price);
          } catch (e) {
            row.errors[key] = (e as Error).message;
          }
      }
      const total = materialCosts(roofPriceFields.map((key) => row.costs[key]));
      row.total = total.total;
      row.error = total.error;
      const known = Object.values(row.costs);
      if (known.length) row.known = materialCosts(known).total;
    } catch (e) {
      row.error = (e as Error).message;
    }
    return row;
  });
  const total = materialCosts(rows.map((r) => r.total));
  return { rows, cost: total.total, error: total.error };
}
