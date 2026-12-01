import { useState } from "react";
import type { Project } from "../domain/project";
import { money, parseUnitPrice, priceText } from "../domain/budget";
import { roofCoverLabels } from "../domain/roofs";
import {
  roofBudget,
  roofPriceFields,
  roofPriceLabels,
  withRoofPrice,
  type RoofBudgetErrors,
  type RoofPriceField,
} from "../domain/roof-budget";
import { useStore } from "../state/store";
import { useBudgetConfirmation } from "./BudgetConfirmation";
import styles from "../ui/App.module.css";

export function useRoofBudget(
  doc: Project,
  busy: boolean,
  readonly: boolean,
  priceSaving: boolean,
  setPriceSaving: (v: boolean) => void,
) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const targets = new Set(
    (doc.model.roofs ?? []).flatMap((r) =>
      roofPriceFields.map((key) => `${r.id}:${key}`),
    ),
  );
  const currentDrafts = Object.fromEntries(
    Object.entries(drafts).filter(([key]) => targets.has(key)),
  );
  // Undo restores confirmed prices, never drafts belonging to a removed roof.
  if (Object.keys(currentDrafts).length !== Object.keys(drafts).length)
    setDrafts(currentDrafts);
  const errors: RoofBudgetErrors = {};
  const preview = {
    ...doc,
    model: {
      ...doc.model,
      roofs: (doc.model.roofs ?? []).map((roof) => {
        const budget = { ...roof.budget };
        for (const key of roofPriceFields) {
          const draft = drafts[`${roof.id}:${key}`];
          if (draft === undefined) continue;
          try {
            const value = parseUnitPrice(draft);
            if (value === undefined) delete budget[key];
            else budget[key] = value;
          } catch (e) {
            (errors[roof.id] ??= {})[key] = (e as Error).message;
          }
        }
        return { ...roof, budget };
      }),
    },
  };
  async function confirm(id: string, key: RoofPriceField) {
    const state = useStore.getState(),
      latest = state.doc,
      draft = drafts[`${id}:${key}`];
    if (
      !latest ||
      latest.project.id !== doc.project.id ||
      state.busy ||
      state.readonly ||
      draft === undefined
    )
      return;
    let value: number | undefined;
    try {
      value = parseUnitPrice(draft);
    } catch {
      return;
    }
    const next = withRoofPrice(latest, id, key, value);
    if (next !== latest) {
      setPriceSaving(true);
      try {
        await state.commit(next, "budget");
      } finally {
        setPriceSaving(false);
      }
    }
    setDrafts((previous) => {
      const target = `${id}:${key}`;
      if (previous[target] !== draft) return previous;
      const remaining = { ...previous };
      delete remaining[target];
      return remaining;
    });
  }
  return {
    report: roofBudget(preview, busy && !priceSaving, errors),
    drafts: currentDrafts,
    setDrafts,
    confirm,
    blocked: busy || readonly,
  };
}

export function RoofBudget({
  model: m,
}: {
  model: ReturnType<typeof useRoofBudget>;
}) {
  const track = useBudgetConfirmation();
  return (
    <section
      className={styles.quantityGroup}
      data-budget-section="roofs"
      aria-label="Telhados"
    >
      <h3 id="budget-group-roofs" tabIndex={-1}>
        Telhados
      </h3>
      <p className={styles.note}>
        Cobertura e estrutura estimadas pela área inclinada com beirais. Os
        preços por m² são próprios de cada telhado. Telhados sobrepostos são
        contabilizados integralmente, sem perdas adicionais.
      </p>
      {m.report.rows.length === 0 && <p>Não há telhados no projeto.</p>}
      {m.report.rows.map((r) => (
        <section key={r.roof.id} aria-label={r.label}>
          <h4>{r.label}</h4>
          <p>
            Cobertura:{" "}
            {r.roof.covering?.type
              ? roofCoverLabels[r.roof.covering.type]
              : "Tipo não informado"}
            {r.roof.covering?.description
              ? ` · ${r.roof.covering.description}`
              : ""}
            .
          </p>
          <div
            className={styles.quantityTable}
            role="region"
            aria-label={`Custos · ${r.label}`}
            tabIndex={0}
          >
            <table>
              <caption>{r.label}</caption>
              <thead>
                <tr>
                  <th>Parcela</th>
                  <th>Área inclinada com beirais (m²)</th>
                  <th>Preço (R$/m²)</th>
                  <th>Custo (R$)</th>
                </tr>
              </thead>
              <tbody>
                {roofPriceFields.map((key) => {
                  const target = `${r.roof.id}:${key}`,
                    id = `roof-budget-${target}`,
                    error = r.errors[key];
                  return (
                    <tr key={key}>
                      <th scope="row">
                        {key === "coverPrice" ? "Cobertura" : "Estrutura"}
                      </th>
                      <td>
                        {r.area === undefined
                          ? "Indisponível"
                          : r.area.toLocaleString("pt-BR", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                      </td>
                      <td>
                        <input
                          id={id}
                          aria-label={`${roofPriceLabels[key]} · ${r.label}`}
                          data-budget-target={`roofs:${target}`}
                          inputMode="decimal"
                          placeholder="Não informado"
                          disabled={m.blocked}
                          value={
                            m.drafts[target] ?? priceText(r.roof.budget?.[key])
                          }
                          aria-invalid={!!error}
                          aria-describedby={error ? `${id}-error` : undefined}
                          onChange={(e) =>
                            m.setDrafts((previous) => ({
                              ...previous,
                              [target]: e.target.value,
                            }))
                          }
                          onBlur={() => track(m.confirm(r.roof.id, key))}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              e.currentTarget.blur();
                            }
                          }}
                        />
                        {error && (
                          <span id={`${id}-error`} className={styles.errorText}>
                            {error}
                          </span>
                        )}
                      </td>
                      <td>
                        {r.costs[key] === undefined
                          ? "Incompleto"
                          : money(r.costs[key]!)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p>
            Subtotal do telhado:{" "}
            <strong>
              {r.total !== undefined
                ? money(r.total)
                : r.known !== undefined
                  ? `${money(r.known)} · parcial`
                  : "Incompleto"}
            </strong>
            .
          </p>
          {r.error && <p className={styles.errorText}>{r.error}</p>}
        </section>
      ))}
      <p>
        Subtotal de telhados:{" "}
        <strong>
          {m.report.cost === undefined ? "Incompleto" : money(m.report.cost)}
        </strong>
        .
      </p>
      {m.report.error && <p className={styles.errorText}>{m.report.error}</p>}
    </section>
  );
}
