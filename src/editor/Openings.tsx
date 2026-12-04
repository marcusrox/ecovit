import { usePendingEditorEdit } from "./pending-edit";
import { useEffect, useState } from "react";
import { displayDiagnostics } from "./diagnostics";
import {
  cm,
  display,
  length,
  defaultChannelLevels,
  defaultGroutSettings,
  type Opening,
  type OpeningAppearance,
  type LocalProject as Project,
} from "../domain/project";
import {
  modularOptions,
  openingLabel,
  putOpening,
  removeElement,
} from "../domain/openings";
import { useStore } from "../state/store";
import styles from "../ui/App.module.css";
import { Icon } from "../ui/Icon";
import { validateChannelLevels, MAX_CHANNEL_LEVELS } from "../domain/channels";
import {
  appearanceOptions,
  nextOrientation,
  orientationCount,
  orientationDescription,
} from "../domain/opening-appearance";
import { openingSymbolStrokes } from "../domain/opening-symbol";
import { OpeningMaterialProperties } from "./OpeningMaterial";
import {
  cobogoCellHoles,
  cobogoOptions,
  cobogoSizeOptions,
  DEFAULT_COBOGO_COLOR,
  type CobogoSize,
  type CobogoPattern,
} from "../domain/cobogo";

function CobogoPreview({ pattern }: { pattern: CobogoPattern }) {
  const motif = cobogoCellHoles(pattern);
  const cutouts = Array.from({ length: 6 }, (_, i) =>
    motif
      .map(
        (hole) =>
          `M ${hole.map((p) => `${((i % 3) + p.x) * 50},${(Math.floor(i / 3) + p.y) * 50}`).join(" L ")} Z`,
      )
      .join(" "),
  ).join(" ");
  return (
    <svg
      className={styles.openingPreview}
      viewBox="-2 -2 154 104"
      role="img"
      aria-label={`Prévia frontal do cobogó: ${cobogoOptions.find((p) => p.value === pattern)?.label}`}
    >
      <path
        d={`M 0,0 H 150 V 100 H 0 Z ${cutouts}`}
        fill="#d8c9b1"
        fillRule="evenodd"
        stroke="currentColor"
        strokeWidth="0.6"
      />
    </svg>
  );
}

function OpeningPreview({
  opening,
  horizontal,
}: {
  opening: Opening;
  horizontal: boolean;
}) {
  const strokes = openingSymbolStrokes(
    opening,
    horizontal,
    -50,
    -6,
    horizontal ? 100 : 12,
    horizontal ? 12 : 100,
  );
  const points = strokes.flatMap((s) => s.points);
  const wall = horizontal
    ? [
        { x: -90, y: -6, width: 40, height: 12 },
        { x: 50, y: -6, width: 40, height: 12 },
      ]
    : [
        { x: -50, y: -46, width: 12, height: 40 },
        { x: -50, y: 94, width: 12, height: 40 },
      ];
  const xs = [
    ...points.map((p) => p.x),
    ...wall.flatMap((b) => [b.x, b.x + b.width]),
  ];
  const ys = [
    ...points.map((p) => p.y),
    ...wall.flatMap((b) => [b.y, b.y + b.height]),
  ];
  const left = Math.min(...xs) - 8,
    top = Math.min(...ys) - 8;
  return (
    <svg
      className={styles.openingPreview}
      viewBox={`${left} ${top} ${Math.max(...xs) - left + 8} ${Math.max(...ys) - top + 8}`}
      role="img"
      aria-label="Prévia da esquadria"
    >
      <title>
        {appearanceOptions(opening.kind).find(
          (a) => a.type === opening.appearance?.type,
        )?.label ?? "Símbolo genérico legado"}
      </title>
      {wall.map((b, i) => (
        <rect
          key={i}
          {...b}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
        />
      ))}
      {strokes.map((stroke, i) => (
        <polyline
          key={i}
          points={stroke.points.map((p) => `${p.x},${p.y}`).join(" ")}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray={stroke.dashed ? "4 3" : undefined}
        />
      ))}
    </svg>
  );
}

type Suggestion = { field: string; requested: number; values: number[] };
function Suggestions({
  items,
  choose,
}: {
  items: Suggestion[];
  choose: (field: string, value: number) => void;
}) {
  return (
    <div className={styles.alternatives} role="status">
      {items.map((s) => (
        <div key={s.field}>
          <p>
            {s.field.startsWith("Nível ") ? "Topo de canaleta" : s.field}:
            escolha uma medida modular.
          </p>
          {s.values.map((n) => (
            <button type="button" key={n} onClick={() => choose(s.field, n)}>
              {display(n)} cm (diferença {display(n - s.requested)} cm)
            </button>
          ))}
          {!s.values.length && (
            <p>Nenhuma alternativa dentro dos limites da parede.</p>
          )}
        </div>
      ))}
    </div>
  );
}
function Field({
  label,
  value,
  set,
  disabled,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  disabled: boolean;
}) {
  return (
    <label className={styles.field}>
      {label}
      <div className={styles.unitInput}>
        <input
          aria-label={label}
          value={value}
          onChange={(e) => set(e.target.value)}
          disabled={disabled}
        />
        <span>cm</span>
      </div>
    </label>
  );
}
export function OpeningProperties({ doc }: { doc: Project }) {
  const s = useStore(),
    o = s.pendingOpening ?? doc.model.openings.find((o) => o.id === s.select);
  if (!o) return null;
  return (
    <OpeningForm
      key={o.id}
      doc={doc}
      opening={o}
      pending={!!s.pendingOpening}
    />
  );
}
function OpeningForm({
  doc,
  opening: o,
  pending,
}: {
  doc: Project;
  opening: Opening;
  pending: boolean;
}) {
  const s = useStore(),
    disabled = s.busy || s.readonly;
  const w = doc.model.walls.find((w) => w.id === o.wallId)!;
  const changePresentation = async (
    presentation: Partial<
      Pick<Opening, "appearance" | "cobogo" | "cobogoSize" | "cobogoColor">
    >,
    control: HTMLButtonElement | HTMLSelectElement | HTMLInputElement,
  ) => {
    if (disabled) return;
    if (pending) s.inspect({ pendingOpening: { ...o, ...presentation } });
    else {
      await s.commit({
        ...doc,
        model: {
          ...doc.model,
          openings: doc.model.openings.map((opening) =>
            opening.id === o.id ? { ...opening, ...presentation } : opening,
          ),
        },
      });
      // Saving temporarily disables controls; preserve keyboard navigation unless
      // the user has deliberately focused a different element in the meantime.
      if (
        control.isConnected &&
        useStore.getState().select === o.id &&
        (document.activeElement === document.body ||
          document.activeElement === control)
      )
        control.focus({ preventScroll: true });
    }
  };
  const [values, setValues] = useState<Record<string, string>>({
    "Posição do vão": display(o.offset),
    "Largura do vão": display(o.width),
    "Base do vão": display(o.base),
    "Altura do vão": display(o.height),
  });
  const [error, setError] = useState(""),
    [options, setOptions] = useState<Suggestion[]>([]);
  usePendingEditorEdit(
    Object.entries({
      "Posição do vão": o.offset,
      "Largura do vão": o.width,
      "Base do vão": o.base,
      "Altura do vão": o.height,
    }).some(([name, value]) => {
      try {
        return cm(values[name]) !== value;
      } catch {
        return true;
      }
    }),
  );
  useEffect(() => {
    setValues({
      "Posição do vão": display(o.offset),
      "Largura do vão": display(o.width),
      "Base do vão": display(o.base),
      "Altura do vão": display(o.height),
    });
  }, [o.offset, o.width, o.base, o.height]);
  const field = (name: string, value: string) =>
    setValues((v) => ({ ...v, [name]: value }));
  const f = doc.model.floors[0],
    h = doc.project.base.height,
    m = doc.project.base.width;
  const diagnostics = doc.generationState.diagnostics.filter((d) =>
    d.openingIds?.includes(o.id),
  );
  const collapsed = useStore((s) => s.propertiesCollapsed);
  const setCollapsed = useStore((s) => s.setPropertiesCollapsed);
  if (collapsed)
    return (
      <button
        className={`${styles.reopen} ${styles.iconText}`}
        onClick={() => setCollapsed(false)}
      >
        Propriedades do vão <Icon name="left" />
      </button>
    );
  return (
    <aside className={styles.properties} aria-label="Propriedades do vão">
      <div className={styles.panelTitle}>
        <span>{pending ? "CONFIRMAR NOVO VÃO" : "PROPRIEDADES DO VÃO"}</span>
        <button
          aria-label="Recolher propriedades"
          className={styles.iconButton}
          title="Recolher propriedades"
          data-tooltip="Recolher propriedades"
          onClick={() => setCollapsed(true)}
        >
          <Icon name="right" />
        </button>
      </div>
      <h2>{openingLabel[o.kind]}</h2>

      {o.kind === "opening" && (
        <section
          className={styles.propertyGroup}
          aria-label="Preenchimento do vão"
        >
          <h3>Preenchimento</h3>
          <label className={styles.field}>
            Padrão de cobogó
            <select
              aria-label="Padrão de cobogó"
              value={o.cobogo ?? ""}
              disabled={disabled}
              onChange={(e) =>
                void changePresentation(
                  {
                    cobogo: (e.target.value || undefined) as
                      CobogoPattern | undefined,
                  },
                  e.currentTarget,
                )
              }
            >
              <option value="">Sem cobogó</option>
              {cobogoOptions.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          {o.cobogo && <CobogoPreview pattern={o.cobogo} />}
          {o.cobogo && (
            <>
              <label className={styles.field}>
                Tamanho do cobogó (3D)
                <select
                  aria-label="Tamanho do cobogó (3D)"
                  disabled={disabled}
                  value={o.cobogoSize ?? "medium"}
                  onChange={(e) =>
                    void changePresentation(
                      { cobogoSize: e.target.value as CobogoSize },
                      e.currentTarget,
                    )
                  }
                >
                  {cobogoSizeOptions.map((size) => (
                    <option key={size.value} value={size.value}>
                      {size.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.field}>
                Cor do cobogó (3D)
                <input
                  type="color"
                  aria-label="Cor do cobogó (3D)"
                  disabled={disabled}
                  value={o.cobogoColor ?? DEFAULT_COBOGO_COLOR}
                  onChange={(e) =>
                    void changePresentation(
                      { cobogoColor: e.target.value },
                      e.currentTarget,
                    )
                  }
                />
              </label>
            </>
          )}
          <p className={styles.note}>
            Representação na Planta e no 3D. O padrão não define dimensões de
            fabricação ou quantidade de peças.
          </p>
        </section>
      )}

      {o.kind !== "opening" && (
        <section
          className={styles.propertyGroup}
          aria-label="Representação da esquadria"
        >
          <h3>Representação</h3>
          <label className={styles.field}>
            Tipo da esquadria
            <select
              aria-label="Tipo da esquadria"
              disabled={disabled}
              value={o.appearance?.type ?? ""}
              onChange={(e) =>
                void changePresentation(
                  {
                    appearance: {
                      type: e.target.value as OpeningAppearance["type"],
                      orientation: 0,
                    },
                  },
                  e.currentTarget,
                )
              }
            >
              {!o.appearance && (
                <option value="" disabled>
                  Genérico (legado)
                </option>
              )}
              {appearanceOptions(o.kind).map((a) => (
                <option key={a.type} value={a.type}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
          <OpeningPreview opening={o} horizontal={w.a.y === w.b.y} />
          <button
            type="button"
            disabled={disabled || !o.appearance}
            onClick={(e) =>
              o.appearance &&
              void changePresentation(
                { appearance: nextOrientation(o.appearance) },
                e.currentTarget,
              )
            }
          >
            Alternar orientação
          </button>
          <p
            className={styles.note}
            aria-live="polite"
            aria-label="Orientação da esquadria"
          >
            {o.appearance
              ? `${o.appearance.orientation + 1}/${orientationCount(o.appearance.type)} · ${orientationDescription(o.appearance, w.a.y === w.b.y)}`
              : "Escolha um tipo para definir a orientação."}
          </p>
        </section>
      )}
      {o.kind !== "opening" && (
        <OpeningMaterialProperties
          key={`${o.id}:${JSON.stringify(o.material)}`}
          opening={o}
          pending={pending}
        />
      )}
      <form
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            if (pending) {
              s.inspect({ pendingOpening: null });
              s.choose(null);
            } else
              setValues({
                "Posição do vão": display(o.offset),
                "Largura do vão": display(o.width),
                "Base do vão": display(o.base),
                "Altura do vão": display(o.height),
              });
            setOptions([]);
            setError("");
          }
        }}
        onSubmit={(e) => {
          e.preventDefault();
          setError("");
          setOptions([]);
          try {
            const offset = cm(values["Posição do vão"]),
              width = cm(values["Largura do vão"]),
              base = cm(values["Base do vão"]),
              height = cm(values["Altura do vão"]);
            const constraints = [
              {
                field: "Posição do vão",
                n: offset,
                step: m,
                origin: 0,
                min: 0,
                max: length(w) - width,
              },
              {
                field: "Largura do vão",
                n: width,
                step: m,
                origin: 0,
                min: m,
                max: length(w) - offset,
              },
              {
                field: "Base do vão",
                n: base,
                step: h,
                origin: f.level - f.level,
                min: f.level - f.level,
                max: f.level + w.height - f.level - height,
              },
              {
                field: "Altura do vão",
                n: height,
                step: h,
                origin: 0,
                min: h,
                max: f.level + w.height - f.level - base,
              },
            ];
            const suggestions = constraints
              .filter(
                (c) => (c.n - c.origin) % c.step || c.n < c.min || c.n > c.max,
              )
              .map((c) => ({
                field: c.field,
                requested: c.n,
                values: modularOptions(c.n, c.step, c.origin, c.min, c.max),
              }));
            if (suggestions.length) {
              setOptions(suggestions);
              return;
            }
            const next = putOpening(doc, { ...o, offset, width, base, height });
            void s.commit(next);
            s.choose(o.id);
            s.inspect({ pendingOpening: null });
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      >
        <section
          className={styles.propertyGroup}
          aria-label="Dimensões e posição do vão"
        >
          <h3>Dimensões e posição</h3>
          {Object.entries(values).map(([label, value]) => (
            <Field
              key={label}
              label={label}
              value={value}
              set={(v) => field(label, v)}
              disabled={disabled}
            />
          ))}
        </section>
        <div className={styles.propertyInfo}>
          <dl className={styles.propertyFacts}>
            <dt>Topo em edição</dt>
            <dd>
              {(() => {
                try {
                  return display(
                    cm(values["Base do vão"]) + cm(values["Altura do vão"]),
                  );
                } catch {
                  return "—";
                }
              })()}{" "}
              cm
            </dd>
            <dt>Início da alvenaria</dt>
            <dd>{display(f.level - f.level)} cm</dd>
            <dt>Altura de fiada</dt>
            <dd>{display(h)} cm</dd>
            <dt>Fiadas atingidas</dt>
            <dd>
              {Math.floor((f.level + o.base - f.level) / h) + 1}–
              {Math.ceil((f.level + o.base + o.height - f.level) / h)}
            </dd>
            <dt>Topo salvo</dt>
            <dd>{display(o.base + o.height)} cm</dd>
          </dl>
        </div>
        {!!options.length && (
          <Suggestions
            items={options}
            choose={(key, n) => {
              field(key, display(n));
              setOptions((v) => v.filter((s) => s.field !== key));
            }}
          />
        )}
        {error && (
          <p role="alert" className={styles.errorText}>
            {error}
          </p>
        )}
        <div className={styles.propertyActions}>
          <button
            className={styles.propertyApply}
            type="submit"
            disabled={disabled}
          >
            Aplicar vão
          </button>
          <button
            type="button"
            disabled={disabled}
            data-cancel-opening="true"
            onClick={() => {
              if (pending) {
                s.inspect({ pendingOpening: null });
                s.choose(null);
              } else {
                setValues({
                  "Posição do vão": display(o.offset),
                  "Largura do vão": display(o.width),
                  "Base do vão": display(o.base),
                  "Altura do vão": display(o.height),
                });
              }
              setOptions([]);
              setError("");
            }}
          >
            Cancelar edição
          </button>
        </div>
      </form>
      {!pending && (
        <button
          className={styles.danger}
          disabled={disabled}
          onClick={() => {
            void s.commit(removeElement(doc, o.id));
            s.choose(null);
          }}
        >
          Excluir vão
        </button>
      )}
      {diagnostics.map((d) => (
        <p key={d.code} className={styles.note}>
          {d.message}
        </p>
      ))}
      {!pending && (
        <button disabled={s.busy} onClick={() => s.choose(w.id)}>
          Selecionar parede do vão
        </button>
      )}
    </aside>
  );
}
export function OpeningSettingsDialog({
  doc,
  close,
}: {
  doc: Project;
  close: () => void;
}) {
  const s = useStore(),
    disabled = s.busy || s.readonly,
    f = doc.model.floors[0],
    h = doc.project.base.height;
  const [values, setValues] = useState<Record<string, string>>({
    "Base padrão de janela/vão": display(doc.project.openingSettings.base),
    "Topo padrão de aberturas": display(doc.project.openingSettings.top),
  });
  const [options, setOptions] = useState<Suggestion[]>([]),
    [error, setError] = useState("");
  const [levels, setLevels] = useState(
    doc.project.channelLevels.map((l) => ({ id: l.id, value: display(l.top) })),
  );
  const [grout, setGrout] = useState(doc.project.groutSettings);
  const [distance, setDistance] = useState(display(grout.distance));
  const field = (key: string, value: string) =>
    setValues((v) => ({ ...v, [key]: value }));
  useEffect(() => {
    (
      document.querySelector('[role="dialog"] input') as HTMLInputElement | null
    )?.focus();
  }, []);
  return (
    <div className={styles.modalBackdrop}>
      <section
        className={`${styles.modal} ${styles.settingsModal}`}
        role="dialog"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape") close();
        }}
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <header className={styles.settingsHeader}>
          <div>
            <span className={styles.eyebrow}>PROJETO</span>
            <h2 id="settings-title">Configurações do projeto</h2>
            <p>Padrões de aberturas e elementos da alvenaria</p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Fechar configurações"
            className={`${styles.settingsClose} ${styles.iconButton}`}
            title="Fechar configurações"
            data-tooltip="Fechar configurações"
          >
            <Icon name="close" />
          </button>
        </header>
        <form
          className={styles.settingsForm}
          onSubmit={(e) => {
            e.preventDefault();
            setError("");
            setOptions([]);
            try {
              const base = cm(values["Base padrão de janela/vão"]),
                top = cm(values["Topo padrão de aberturas"]),
                origin = f.level - f.level;
              const openingChanged =
                base !== doc.project.openingSettings.base ||
                top !== doc.project.openingSettings.top;
              const channelLevels = levels.map((l) => ({
                id: l.id,
                top: cm(l.value),
              }));
              const channelsChanged =
                JSON.stringify(channelLevels) !==
                JSON.stringify(doc.project.channelLevels);
              const groutSettings = { ...grout, distance: cm(distance) };
              const groutChanged =
                JSON.stringify(groutSettings) !==
                JSON.stringify(doc.project.groutSettings);
              if (groutSettings.distance <= 0)
                throw new Error("A distância de graute deve ser positiva.");
              if (
                groutChanged &&
                groutSettings.intervals &&
                groutSettings.distance < doc.project.base.width
              ) {
                setOptions([
                  {
                    field: "Distância máxima de graute",
                    requested: groutSettings.distance,
                    values: [doc.project.base.width],
                  },
                ]);
                return;
              }
              const opts = (
                openingChanged
                  ? [
                      {
                        field: "Base padrão de janela/vão",
                        n: base,
                        min: origin,
                      },
                      {
                        field: "Topo padrão de aberturas",
                        n: top,
                        min: origin + h,
                      },
                    ]
                  : []
              )
                .filter((c) => (c.n - origin) % h || c.n < c.min)
                .map((c) => ({
                  field: c.field,
                  requested: c.n,
                  values: modularOptions(c.n, h, origin, c.min, 100000000),
                }));
              const channelOpts = (channelsChanged ? channelLevels : [])
                .filter(
                  (l) =>
                    (f.level + l.top - f.level) % h ||
                    f.level + l.top <= f.level,
                )
                .map((l) => ({
                  field: `Nível ${l.id}`,
                  requested: l.top,
                  values: modularOptions(
                    l.top,
                    h,
                    origin,
                    origin + h,
                    100000000 - f.level,
                  ),
                }));
              if (opts.length || channelOpts.length) {
                setOptions([...opts, ...channelOpts]);
                return;
              }
              if (top <= base)
                throw new Error(
                  "O topo padrão deve ser maior que a base padrão.",
                );
              const next = {
                ...doc,
                project: {
                  ...doc.project,
                  openingSettings: { base, top },
                  channelLevels,
                  groutSettings,
                },
              };
              if (channelsChanged) validateChannelLevels(next);
              if (openingChanged || channelsChanged || groutChanged)
                void s.commit(next);
              close();
            } catch (err) {
              setError((err as Error).message);
            }
          }}
        >
          <div className={styles.settingsBody}>
            <div className={styles.settingsGrid}>
              <section
                className={styles.settingsCard}
                aria-labelledby="opening-settings-title"
              >
                <div className={styles.settingsCardHeading}>
                  <h3 id="opening-settings-title">Vãos</h3>
                  <SettingsHelp label="Ajuda sobre vãos">
                    <p>
                      Valores em relação ao piso. Porta parte de zero;
                      janela/vão elevado tem altura igual ao topo menos a base.
                      Os padrões só inicializam novas aberturas.
                    </p>
                    <p>
                      Altura de fiada: {display(h)} cm · origem vertical:{" "}
                      {display(f.level - f.level)} cm.
                    </p>
                  </SettingsHelp>
                </div>
                <p className={styles.settingsCaption}>
                  Padrões para novas aberturas
                </p>
                {Object.entries(values).map(([label, value]) => (
                  <Field
                    key={label}
                    label={label}
                    value={value}
                    set={(v) => field(label, v)}
                    disabled={disabled}
                  />
                ))}
                <p className={styles.settingsSummary}>
                  {(() => {
                    try {
                      const b = cm(values["Base padrão de janela/vão"]),
                        t = cm(values["Topo padrão de aberturas"]);
                      const limit = (n: number) =>
                        Number.isInteger(n) ? String(n) : "fora da malha";
                      return `Altura de janela/vão: ${display(t - b)} cm · limites de fiadas: ${limit((f.level + b - f.level) / h)} / ${limit((f.level + t - f.level) / h)}.`;
                    } catch {
                      return "Informe base e topo para consultar a altura resultante.";
                    }
                  })()}
                </p>
                <button
                  className={styles.settingsRestore}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setValues({
                      "Base padrão de janela/vão": "112",
                      "Topo padrão de aberturas": "217",
                    });
                    setOptions([]);
                    setError("");
                  }}
                >
                  Restaurar padrões de vãos
                </button>
              </section>
              <section
                className={styles.settingsCard}
                aria-labelledby="channel-settings-title"
              >
                <div className={styles.settingsCardHeading}>
                  <h3 id="channel-settings-title">Canaletas</h3>
                  <SettingsHelp label="Ajuda sobre canaletas">
                    <p>
                      Cotas de topo em relação ao piso. As faixas locais dos
                      vãos são automáticas; níveis globais vazios preservam a
                      configuração dos projetos anteriores.
                    </p>
                  </SettingsHelp>
                </div>
                <p className={styles.settingsCaption}>
                  Níveis globais · cotas em cm
                </p>
                <div className={styles.settingsLevels}>
                  {!levels.length && (
                    <div className={styles.settingsEmpty}>
                      <span>Sem níveis globais</span>
                      <small>As faixas dos vãos continuam automáticas.</small>
                    </div>
                  )}
                  {levels.map((l, i) => {
                    let course = "—";
                    try {
                      const n = (f.level + cm(l.value) - f.level) / h;
                      course =
                        Number.isInteger(n) && n > 0
                          ? String(n)
                          : "fora da malha";
                    } catch {
                      /* Campo em edição. */
                    }
                    return (
                      <div key={l.id} className={styles.settingsLevel}>
                        <Field
                          label={`Topo de canaleta ${i + 1}`}
                          value={l.value}
                          disabled={disabled}
                          set={(value) =>
                            setLevels((ls) =>
                              ls.map((row) =>
                                row.id === l.id ? { ...row, value } : row,
                              ),
                            )
                          }
                        />
                        <small>Fiada {course}</small>
                        <button
                          type="button"
                          disabled={disabled}
                          aria-label={`Remover nível de canaleta ${i + 1}`}
                          className={styles.iconButton}
                          title={`Remover nível de canaleta ${i + 1}`}
                          data-tooltip={`Remover nível de canaleta ${i + 1}`}
                          onClick={() =>
                            setLevels((ls) =>
                              ls.filter((row) => row.id !== l.id),
                            )
                          }
                        >
                          <Icon name="close" size="compact" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={disabled || levels.length >= MAX_CHANNEL_LEVELS}
                  onClick={() =>
                    setLevels((ls) => [
                      ...ls,
                      { id: crypto.randomUUID(), value: "" },
                    ])
                  }
                >
                  Adicionar nível de canaleta
                </button>
                <button
                  className={styles.settingsRestore}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setLevels(
                      defaultChannelLevels().map((l) => ({
                        id:
                          levels.find((row) => {
                            try {
                              return cm(row.value) === l.top;
                            } catch {
                              return false;
                            }
                          })?.id ?? l.id,
                        value: display(l.top),
                      })),
                    );
                    setOptions([]);
                    setError("");
                  }}
                >
                  Restaurar padrões de canaletas
                </button>
              </section>
              <section
                className={styles.settingsCard}
                aria-labelledby="grout-settings-title"
              >
                <div className={styles.settingsCardHeading}>
                  <h3 id="grout-settings-title">Graute vertical</h3>
                  <SettingsHelp label="Ajuda sobre graute">
                    <p>
                      As categorias geram uma proposta automática. Desabilitar
                      preserva inclusões manuais; remover graute não cria
                      substitutos. Restaurar padrões preserva os ajustes. A
                      modalidade Simples/Reforçado é escolhida nas propriedades
                      de cada pavimento. Restaurar estes padrões altera somente
                      as categorias e a distância máxima.
                    </p>
                  </SettingsHelp>
                </div>
                <p className={styles.settingsCaption}>Categorias automáticas</p>
                <div className={styles.groutOptions}>
                  {(
                    [
                      ["junctions", "Encontros"],
                      ["openings", "Laterais dos vãos"],
                      ["ends", "Pontas livres"],
                      ["intervals", "Intervalos em paredes longas"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key}>
                      <input
                        type="checkbox"
                        checked={grout[key]}
                        disabled={disabled}
                        onChange={(e) =>
                          setGrout((g) => ({ ...g, [key]: e.target.checked }))
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>

                <Field
                  label="Distância máxima de graute"
                  value={distance}
                  set={setDistance}
                  disabled={disabled}
                />
                <button
                  className={styles.settingsRestore}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    const g = defaultGroutSettings();
                    setGrout(g);
                    setDistance(display(g.distance));
                    setOptions([]);
                    setError("");
                  }}
                >
                  Restaurar padrões de graute
                </button>
              </section>
            </div>
            {!!options.length && (
              <Suggestions
                items={options}
                choose={(key, n) => {
                  if (key.startsWith("Nível "))
                    setLevels((ls) =>
                      ls.map((l) =>
                        l.id === key.slice(6) ? { ...l, value: display(n) } : l,
                      ),
                    );
                  else if (key === "Distância máxima de graute")
                    setDistance(display(n));
                  else field(key, display(n));
                  setOptions((v) => v.filter((s) => s.field !== key));
                }}
              />
            )}
            {error && (
              <p role="alert" className={styles.errorText}>
                {error}
              </p>
            )}
          </div>
          <footer className={styles.settingsFooter}>
            <span>As alterações são salvas ao aplicar.</span>
            <button type="button" onClick={close}>
              Cancelar
            </button>
            <button
              className={styles.primary}
              type="submit"
              disabled={disabled}
            >
              Aplicar configurações
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
function SettingsHelp({
  label,
  children,
}: {
  label: string;
  children: import("react").ReactNode;
}) {
  return (
    <details className={styles.settingsHelp}>
      <summary
        aria-label={label}
        className={styles.iconButton}
        title={label}
        data-tooltip={label}
      >
        <Icon name="info" />
      </summary>
      <div role="note">{children}</div>
    </details>
  );
}
export function Diagnostics({
  close,
  settings,
}: {
  close: () => void;
  settings: () => void;
}) {
  const s = useStore(),
    doc = s.doc!;
  const locate = (id: string | undefined) => {
    if (id) s.switchFloor(id);
  };
  return (
    <aside className={styles.properties} aria-label="Diagnósticos do projeto">
      <div className={styles.panelTitle}>
        <span>DIAGNÓSTICOS</span>
        <button
          className={styles.iconButton}
          aria-label="Fechar diagnósticos"
          title="Fechar diagnósticos"
          data-tooltip="Fechar diagnósticos"
          onClick={close}
        >
          <Icon name="close" />
        </button>
      </div>
      <p>
        {doc.generationState.status === "current"
          ? "Resultado atualizado"
          : "Resultado desatualizado"}
      </p>
      {!doc.generationState.diagnostics.length && (
        <p>Nenhuma pendência nominal.</p>
      )}
      {displayDiagnostics(doc).map((d, i) => (
        <section key={i} className={`${styles.note} ${styles.propertyGroup}`}>
          <strong>
            {d.severity !== "error"
              ? "Informação"
              : d.category === "input"
                ? "Entrada incompatível"
                : d.category === "limit"
                  ? "Limite de processamento"
                  : "Pendência geométrica"}{" "}
            · {doc.model.floors.find((f) => f.id === d.floorId)?.name} · fiada{" "}
            {d.course}
            {d.lastCourse && d.lastCourse !== d.course
              ? `–${d.lastCourse}`
              : ""}
          </strong>
          <p>{d.message}</p>
          {d.levelIds?.map((id) => {
            const level = doc.project.channelLevels.find((l) => l.id === id);
            return (
              level && (
                <p key={id}>
                  Topo configurado: {display(level.top)} cm em relação ao piso.
                </p>
              )
            );
          })}
          {d.adjustmentIds?.map((id) => {
            const adjustment = doc.adjustments.channels.find(
              (a) => a.id === id,
            );
            return (
              adjustment && (
                <p key={id}>
                  Supressão na cota absoluta {display(adjustment.top)} cm. Use
                  Restaurar faixa suprimida na Fiada para descartá-la.
                </p>
              )
            );
          })}
          {d.adjustmentIds?.map((id) => {
            const a = doc.adjustments.grout.find((a) => a.id === id);
            return (
              a && (
                <p key={`grout-${id}`}>
                  Eixo em x={display(a.x + doc.project.base.width / 2)}, y=
                  {display(a.y + doc.project.base.width / 2)} cm. Use Descartar
                  ajuste de graute na Fiada.
                </p>
              )
            );
          })}
          <small>
            {d.code} ·{" "}
            {d.wallIds
              .map(
                (id) =>
                  `Parede ${doc.model.walls.findIndex((w) => w.id === id) + 1}`,
              )
              .join(", ")}
          </small>
          <div className={styles.propertyActions}>
            {(!!d.levelIds?.length || d.code === "grout-distance-off-grid") && (
              <button
                disabled={s.busy}
                onClick={() => {
                  close();
                  settings();
                }}
              >
                {d.code === "grout-distance-off-grid"
                  ? "Editar configurações de graute"
                  : "Editar níveis de canaleta"}
              </button>
            )}
            <button
              disabled={s.busy}
              onClick={() => {
                locate(d.floorId);
                s.inspect({
                  focus: d.focus,
                  preview: null,
                  diagnosticWalls: d.wallIds,
                });
              }}
            >
              Localizar
            </button>
            <button
              disabled={s.busy}
              onClick={() => {
                locate(d.floorId);
                s.inspect({
                  mode: "course",
                  course: Math.min(
                    Math.max(
                      1,
                      doc.generated?.floors.find((f) => f.floorId === d.floorId)
                        ?.courses.length ?? 1,
                    ),
                    d.course,
                  ),
                  focus: d.focus,
                  diagnosticWalls: d.wallIds,
                  preview: null,
                });
              }}
            >
              Ver fiada
            </button>
            <button
              disabled={s.busy}
              onClick={() => {
                locate(d.floorId);
                s.choose(d.openingIds?.[0] ?? d.wallIds[0] ?? null);
                s.inspect({
                  mode: "plan",
                  focus: d.focus,
                  diagnosticWalls: d.wallIds,
                  preview: null,
                });
                close();
              }}
            >
              Editar na Planta
            </button>
          </div>
        </section>
      ))}
    </aside>
  );
}
