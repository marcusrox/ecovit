import { useEffect, useRef } from "react";
import type { DisplayDiagnostic } from "./diagnostics";
import { useStore } from "../state/store";
import styles from "../ui/App.module.css";

export function DiagnosticDetails({
  diagnostics,
  close,
}: {
  diagnostics: DisplayDiagnostic[];
  close: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const s = useStore();
  const doc = s.doc!;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  function locate(d: DisplayDiagnostic, wallId?: string) {
    if (s.busy) return;
    if (wallId) s.choose(wallId);
    s.setPropertiesCollapsed(false);
    s.inspect({
      mode: wallId ? "plan" : "course",
      course: Math.min(
        Math.max(
          1,
          doc.generated?.floors.find((f) => f.floorId === d.floorId)?.courses
            .length ?? 1,
        ),
        d.course,
      ),
      diagnosticWalls: d.wallIds,
      focus: d.focus,
      preview: null,
      groutMode: false,
      groutCell: null,
    });
    close();
  }
  return (
    <div
      ref={panel}
      role="dialog"
      aria-label="Detalhes da pendência"
      tabIndex={-1}
      className={styles.diagnosticDetails}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      }}
    >
      <div className={styles.propertyActions}>
        <h3>Pendências neste local</h3>
        <button onClick={close}>Fechar detalhes</button>
      </div>
      {diagnostics.map((d, i) => (
        <section key={i} className={styles.propertyGroup}>
          <strong>
            {doc.model.floors.find((f) => f.id === d.floorId)?.name} · fiada{" "}
            {d.course}
            {d.lastCourse && d.lastCourse !== d.course
              ? ` a ${d.lastCourse}`
              : ""}
          </strong>
          {s.course !== d.course && (
            <p>
              A fiada indicada nesta pendência é diferente da fiada atual (
              {s.course}).
            </p>
          )}
          <p>{d.message}</p>
          <p>
            Paredes envolvidas:{" "}
            {d.wallIds
              .map(
                (id) =>
                  `Parede ${doc.model.walls.findIndex((w) => w.id === id) + 1}`,
              )
              .join(", ") || "Nenhuma parede associada"}
            .
          </p>
          <small>Código: {d.code}</small>
          <div className={styles.propertyActions}>
            <button disabled={s.busy} onClick={() => locate(d)}>
              Ver fiada {d.course}
            </button>
            {d.wallIds
              .filter((id) => doc.model.walls.some((w) => w.id === id))
              .map((id) => (
                <button
                  key={id}
                  disabled={s.busy}
                  onClick={() => locate(d, id)}
                >
                  Revisar parede{" "}
                  {doc.model.walls.findIndex((w) => w.id === id) + 1} na Planta
                </button>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
