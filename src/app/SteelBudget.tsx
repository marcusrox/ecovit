import { useBudgetConfirmation } from "./BudgetConfirmation";
import { useMemo, useState } from "react";
import { display, type Project } from "../domain/project";
import {
  steelCatalog,
  steelCosts,
  steelQuantities,
  steelLabel,
  steelNumber,
  steelWeight,
  steelTotalWeight,
  steelApplicationLabels,
  type SteelKey,
  type SteelReport,
  type SteelQuantity,
} from "../domain/steel-budget";
import { money, parseUnitPrice, priceText } from "../domain/budget";
import { useStore } from "../state/store";
import styles from "../ui/App.module.css";
import { withProjectPrice } from "../domain/price-references";
import { ReferencePriceButton } from "./PriceReferences";

export function useSteelBudget(
  doc: Project,
  open: boolean,
  busy: boolean,
  readonly: boolean,
  priceSaving: boolean,
  setPriceSaving: (saving: boolean) => void,
) {
  const [drafts, setDrafts] = useState<Partial<Record<SteelKey, string>>>({});
  const report: SteelReport = useMemo(() => {
    if (!open) return { available: false, reason: "" };
    try {
      return steelQuantities(doc, busy && !priceSaving);
    } catch (e) {
      return { available: false, reason: (e as Error).message };
    }
  }, [doc, open, busy, priceSaving]);
  const errors: Partial<Record<SteelKey, string>> = {},
    prices = { ...doc.project.steelPrices };
  for (const s of steelCatalog)
    if (drafts[s.key] !== undefined) {
      try {
        const value = parseUnitPrice(drafts[s.key]!);
        if (value === undefined) delete prices[s.key];
        else prices[s.key] = value;
      } catch (e) {
        errors[s.key] = (e as Error).message;
      }
    }
  const costs = steelCosts(report, prices, errors);
  const confirm = async (key: SteelKey) => {
    const state = useStore.getState(),
      latest = state.doc;
    if (
      !latest ||
      latest.project.id !== doc.project.id ||
      state.busy ||
      state.readonly ||
      drafts[key] === undefined
    )
      return;
    let value: number | undefined;
    try {
      value = parseUnitPrice(drafts[key]!);
    } catch {
      return;
    }
    const next = withProjectPrice(latest, { group: "steel", key }, value);
    if (next !== latest) {
      setPriceSaving(true);
      try {
        await state.commit(next, "budget");
      } finally {
        setPriceSaving(false);
      }
    }
    setDrafts((previous) => {
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };
  return {
    report,
    costs,
    prices,
    errors,
    drafts,
    setDrafts,
    confirm,
    blocked: busy || readonly,
  };
}
type Model = ReturnType<typeof useSteelBudget>;
function Measures({ row }: { row?: SteelQuantity }) {
  return (
    <>
      <td>{row ? steelNumber(row.base) : "—"}</td>
      <td>{row ? steelNumber(row.extra) : "—"}</td>
      <td>{row ? steelNumber(row.estimated) : "—"}</td>
      <td>{row?.weight !== undefined ? steelWeight(row.weight, 2) : "—"}</td>
    </>
  );
}

export function SteelBudgetSummary({ model: m }: { model: Model }) {
  const trackConfirmation = useBudgetConfirmation();
  const { report, costs } = m;
  const totalWeight = steelTotalWeight(report);
  const rows = report.available
    ? report.rows
    : steelCatalog.map((s) => ({ key: s.key, diameter: s.diameter }));
  return (
    <section
      className={styles.quantityGroup}
      aria-label="Ferragens do projeto"
      data-budget-section="steel"
    >
      <h3 id="budget-group-steel" tabIndex={-1}>
        Ferragens do projeto
      </h3>
      {!report.available ? (
        <p>{report.reason}</p>
      ) : (
        report.partial && (
          <p className={styles.errorText}>
            Ferragens parciais — há pendências. Itens não gerados não entram na
            estimativa.
          </p>
        )
      )}
      <p className={styles.note}>
        Massas nominais de catálogo Gerdau. Comprimentos (m) apresentados com
        até três casas decimais e pesos (kg) com duas casas decimais; custos
        calculados antes desse arredondamento. Preços em R$/kg ficam salvos no
        projeto.
      </p>
      <div
        className={styles.quantityTable}
        role="region"
        aria-label="Tabela de ferragens"
        tabIndex={0}
      >
        <table>
          <caption>Ferragens consolidadas do projeto</caption>
          <thead>
            <tr>
              <th scope="col">Aço / bitola</th>
              <th scope="col">Base (m)</th>
              <th scope="col">Adicional (m)</th>
              <th scope="col">Estimado (m)</th>
              <th scope="col">Peso (kg)</th>
              <th scope="col">Preço (R$/kg)</th>
              <th scope="col">Custo (R$)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => {
              const row = report.available
                ? (item as SteelQuantity)
                : undefined;
              const known = steelCatalog.find((s) => s.key === item.key),
                key = item.key as SteelKey;
              return (
                <tr key={key} data-steel-key={key}>
                  <th scope="row">{steelLabel(item)}</th>
                  <Measures row={row} />
                  <td>
                    {known ? (
                      <>
                        <span className={styles.priceField}>
                          <input
                            data-budget-target={`steel:${key}`}
                            className={styles.budgetPrice}
                            aria-label={`Preço por kg de ${steelLabel(item)}`}
                            aria-invalid={!!m.errors[key]}
                            aria-describedby={
                              m.errors[key] ? `steel-price-${key}` : undefined
                            }
                            inputMode="decimal"
                            placeholder="Não informado"
                            disabled={m.blocked}
                            value={m.drafts[key] ?? priceText(m.prices[key])}
                            onChange={(e) =>
                              m.setDrafts((previous) => ({
                                ...previous,
                                [key]: e.target.value,
                              }))
                            }
                            onBlur={() => trackConfirmation(m.confirm(key))}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                e.currentTarget.blur();
                              }
                            }}
                          />
                          <ReferencePriceButton
                            item={{ group: "steel", key }}
                            clearDraft={() =>
                              m.setDrafts((previous) => {
                                const next = { ...previous };
                                delete next[key];
                                return next;
                              })
                            }
                          />
                        </span>
                        {m.errors[key] && (
                          <span
                            id={`steel-price-${key}`}
                            role="alert"
                            className={styles.budgetPriceError}
                          >
                            {m.errors[key]}
                          </span>
                        )}
                      </>
                    ) : (
                      "Sem cadastro"
                    )}
                  </td>
                  <td>
                    {costs.costs[key] !== undefined
                      ? money(costs.costs[key]!)
                      : "—"}
                    {costs.errors[key] && (
                      <span className={styles.budgetPriceError}>
                        {costs.errors[key]}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={4} scope="row">
                Subtotal de ferragens
                {report.available && report.partial ? " · parcial" : ""}
              </th>
              <td>
                {totalWeight !== undefined
                  ? steelWeight(totalWeight, 2)
                  : "Indisponível"}
              </td>
              <td>—</td>
              <td>
                {!report.available
                  ? "Indisponível"
                  : costs.total !== undefined
                    ? money(costs.total)
                    : "Incompleto"}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      {costs.error && <p role="alert">{costs.error}</p>}
    </section>
  );
}

export function SteelBudgetDetail({
  model: m,
  floorId,
}: {
  model: Model;
  floorId: string;
}) {
  const floor = m.report.available
    ? m.report.floors.find((f) => f.id === floorId)
    : undefined;
  if (!floor) return null;
  return (
    <section
      className={styles.quantityFloorDetail}
      aria-label="Ferragens do pavimento consultado"
    >
      <h4>
        Ferragens · {floor.name} · {display(floor.level)} cm
        {floor.partial ? " · Parcial" : ""}
      </h4>
      <p className={styles.note}>
        Trecho útil: {display(floor.settings.usefulLength)} cm; sobreposição:{" "}
        {display(floor.settings.overlapLength)} cm; acréscimo horizontal:{" "}
        {steelNumber(BigInt(floor.settings.horizontalExtra), 100n)}%. Sem
        arranques entre pavimentos. Grampos já incluem as pontas.
      </p>
      {floor.details.length ? (
        <div
          className={styles.quantityTable}
          role="region"
          aria-label="Ferragens por aplicação"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                <th scope="col">Aplicação</th>
                <th scope="col">Aço / bitola</th>
                <th scope="col">Base (m)</th>
                <th scope="col">Adicional (m)</th>
                <th scope="col">Estimado (m)</th>
                <th scope="col">Peso (kg)</th>
                <th scope="col">Preço de referência (R$/kg)</th>
              </tr>
            </thead>
            <tbody>
              {floor.details.map((row) => (
                <tr key={`${row.application}:${row.key}`}>
                  <th scope="row">{steelApplicationLabels[row.application]}</th>
                  <td>
                    {steelLabel(row)}
                    {row.error && (
                      <span className={styles.budgetPriceError}>
                        {row.error}
                      </span>
                    )}
                  </td>
                  <Measures row={row} />
                  <td>
                    {m.errors[row.key as SteelKey]
                      ? "Inválido"
                      : m.prices[row.key as SteelKey] !== undefined
                        ? money(m.prices[row.key as SteelKey]!)
                        : "Não informado"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>Sem ferragens elegíveis neste pavimento.</p>
      )}
      {floor.pending.length > 0 && (
        <>
          <h5>Pendências de ferragens</h5>
          <ul>
            {floor.pending.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
