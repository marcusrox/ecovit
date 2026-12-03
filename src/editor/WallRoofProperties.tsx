import { useId, useMemo, useState } from "react";
import type { LocalProject, Wall } from "../domain/project";
import {
  fitWallToRoof,
  RoofFitError,
  type WallRoof,
} from "../domain/wall-roof";
import { Icon } from "../ui/Icon";
import { useStore } from "../state/store";
import styles from "../ui/App.module.css";

export function WallRoofProperties({
  doc,
  wall,
  disabled,
}: {
  doc: LocalProject;
  wall: Wall;
  disabled: boolean;
}) {
  const c = wall.roofCompletion;
  const [roofId, setRoofId] = useState(c?.roofId ?? "");
  const [mode, setMode] = useState<WallRoof["mode"]>(c?.mode ?? "cut");
  const [error, setError] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);
  const helpId = useId();
  const floorRoofs = (doc.model.roofs ?? []).filter(
    (r) => r.floorId === wall.floorId,
  );
  const roofs = useMemo(
    () =>
      (doc.model.roofs ?? []).filter((r) => {
        if (r.floorId !== wall.floorId) return false;
        try {
          fitWallToRoof(wall, r, doc.project.base.width, "cut");
          return true;
        } catch (e) {
          if (e instanceof RoofFitError) return false;
          throw e;
        }
      }),
    [doc.model.roofs, wall, doc.project.base.width],
  );
  const selectedRoofId = roofs.some((r) => r.id === roofId) ? roofId : "";
  const put = (roofCompletion?: WallRoof) =>
    useStore.getState().commit({
      ...doc,
      model: {
        ...doc.model,
        walls: doc.model.walls.map((w) =>
          w.id === wall.id ? { ...w, roofCompletion } : w,
        ),
      },
    });
  return (
    <section
      className={styles.propertyGroup}
      aria-label="Completar parede até o telhado"
    >
      <h3>Completar até o telhado</h3>
      {c && (
        <p className={styles.muted}>
          {c.roofId
            ? "Acompanhando o telhado selecionado."
            : "Perfil conservado sem acompanhamento."}{" "}
          Editar a parede remove o complemento.
        </p>
      )}
      <label className={styles.field}>
        Telhado de referência
        <select
          aria-label="Telhado de referência da parede"
          disabled={disabled || !roofs.length}
          value={selectedRoofId}
          onChange={(e) => {
            setRoofId(e.target.value);
            setError("");
          }}
        >
          <option value="">
            {c && !c.roofId ? "Conservar perfil atual" : "Escolha o telhado"}
          </option>
          {roofs.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · {floorRoofs.findIndex((roof) => roof.id === r.id) + 1}
            </option>
          ))}
        </select>
      </label>
      {!roofs.length && (
        <>
          <div className={styles.wallRoofEmpty}>
            <p>Nenhum telhado compatível com esta parede.</p>
            <button
              type="button"
              className={styles.iconButton}
              aria-label="Por que não há telhados compatíveis?"
              title="Regras para completar até o telhado"
              aria-expanded={helpOpen}
              aria-controls={helpId}
              onClick={() => setHelpOpen(!helpOpen)}
            >
              <Icon name="help" size="compact" />
            </button>
          </div>
          {helpOpen && (
            <div id={helpId} className={styles.infoBox}>
              O telhado precisa:
              <ul className={styles.wallRoofRules}>
                <li>Estar no mesmo pavimento da parede.</li>
                <li>
                  Cobrir todo o comprimento e toda a espessura da parede. Os
                  beirais contam para essa cobertura.
                </li>
                <li>
                  Ter a face inferior igual ou acima da altura original da
                  parede em todos os pontos.
                </li>
              </ul>
              Estar apenas parcialmente acima da parede não é suficiente.
            </div>
          )}
        </>
      )}
      <label className={styles.field}>
        Tratamento do topo
        <select
          aria-label="Tratamento do topo da parede"
          disabled={disabled}
          value={mode}
          onChange={(e) => {
            setMode(e.target.value as WallRoof["mode"]);
            setError("");
          }}
        >
          <option value="cut">
            Peças recortadas — acompanhar a inclinação
          </option>
          <option value="steps">Peças completas — topo em degraus</option>
        </select>
      </label>
      <button
        disabled={disabled || (!selectedRoofId && !c)}
        onClick={() => {
          try {
            const roof = roofs.find((r) => r.id === selectedRoofId);
            if (!roof && c?.roofId)
              throw new Error("Escolha um telhado de referência.");
            const next = roof
              ? fitWallToRoof(wall, roof, doc.project.base.width, mode)
              : c
                ? { ...c, mode }
                : undefined;
            if (!next) throw new Error("Escolha um telhado.");
            setError("");
            void put(next);
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        Aplicar complemento
      </button>
      {c && (
        <button
          disabled={disabled}
          onClick={() => {
            setError("");
            void put();
          }}
        >
          Remover complemento
        </button>
      )}
      {error && (
        <p role="alert" className={styles.errorText}>
          {error}
        </p>
      )}
    </section>
  );
}
