import { useCallback, useEffect, useRef, useState } from "react";
import { type Measurement, type Point, type Project } from "../domain/project";
import {
  attractMeasurement,
  measurementGeometry,
  measurementOffset,
  nearMeasurement,
  validMeasurement,
} from "../domain/measurements";
import {
  roofContains,
  roofMeasurementPoint,
  roofMeasurementTargets,
  roofMeasurementText,
  withRoofMeasurement,
} from "../domain/roof-measurements";
import type { Roof } from "../domain/roofs";
import { useStore } from "../state/store";
import { usePreferences } from "../state/preferences";
import { Icon } from "../ui/Icon";
import { DRAWING_FONT_FAMILY, labelFontSize, labelSpacing } from "./label-font";
import ui from "../ui/App.module.css";
import styles from "./Roofs.module.css";

type Hit = { id: string; label: string; kind: "roof" | "measure" };
type Drag = {
  kind: "create" | "offset" | "move" | "a" | "b";
  original: Measurement;
  start: Point;
  moved?: boolean;
  hits?: Hit[];
};

function ReferenceSelect({
  value,
  roofs,
  disabled,
  choose,
}: {
  value?: string;
  roofs: Roof[];
  disabled: boolean;
  choose: (id: string) => void;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const keyboard = useRef(false);
  return (
    <label className={ui.field}>
      Telhado de referência
      <select
        aria-label="Telhado de referência"
        disabled={disabled || !roofs.length}
        value={pending ?? value ?? ""}
        onChange={(e) => {
          setPending(e.target.value);
          if (!keyboard.current) {
            choose(e.target.value);
            setPending(null);
          }
        }}
        onBlur={() => setPending(null)}
        onKeyUp={() => {
          keyboard.current = false;
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape") {
            e.preventDefault();
            setPending(null);
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (e.currentTarget.value) choose(e.currentTarget.value);
            setPending(null);
          } else keyboard.current = true;
        }}
      >
        <option value="" disabled>
          Sem telhado de referência
        </option>
        {roofs.map((r, i) => (
          <option key={r.id} value={r.id}>
            {r.name} · {i + 1}
          </option>
        ))}
      </select>
    </label>
  );
}

export function useRoofMeasurements(
  doc: Project,
  floorId: string,
  active: boolean,
  measuring: boolean,
  scale: number,
  selectRoof: (id: string) => void,
) {
  const busy = useStore((s) => s.busy),
    readonly = useStore((s) => s.readonly),
    collapsed = useStore((s) => s.propertiesCollapsed);
  const visibleLabel = usePreferences((s) => s.labels.measure);
  const roofs = (doc.model.roofs ?? []).filter((r) => r.floorId === floorId);
  const measures = doc.model.measurements.filter(
    (m) => m.mode === "roof" && m.floorId === floorId,
  );
  const [selected, setSelected] = useState<string | null>(null),
    [reference, setReference] = useState<string | undefined>();
  const [preview, setPreview] = useState<Measurement | null>(null),
    [target, setTarget] = useState<Point | null>(null);
  const [choices, setChoices] = useState<Hit[]>([]);
  const [message, setMessage] = useState("");
  const drag = useRef<Drag | null>(null),
    cursor = useRef<{ p: Point; alt: boolean } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const original = measures.find((m) => m.id === selected);
  const blocked = busy || readonly;
  const cancel = useCallback(() => {
    drag.current = null;
    cursor.current = null;
    setPreview(null);
    setTarget(null);
  }, []);
  const reset = useCallback(() => {
    cancel();
    setSelected(null);
    setChoices([]);
    setMessage("");
  }, [cancel]);
  function enter(id?: string) {
    reset();
    setReference(id);
  }
  function remove() {
    const state = useStore.getState();
    if (
      !original ||
      !state.doc ||
      state.doc.project.id !== doc.project.id ||
      state.busy ||
      state.readonly ||
      state.activeFloorId !== floorId
    )
      return;
    void state.commit(
      {
        ...state.doc,
        model: {
          ...state.doc.model,
          measurements: state.doc.model.measurements.filter(
            (m) => m.id !== original.id,
          ),
        },
      },
      "measure",
    );
    reset();
  }
  useEffect(() => {
    reset();
    setReference(undefined);
  }, [active, floorId, reset]);
  useEffect(() => {
    if (blocked) cancel();
  }, [blocked, cancel]);
  useEffect(() => {
    if (selected && !original) {
      cancel();
      setSelected(null);
    }
  }, [selected, original, cancel]);
  useEffect(() => {
    if (choices.length) dialog.current?.showModal();
    else dialog.current?.close();
  }, [choices.length]);
  function snap(p: Point, alt: boolean, exclude?: string) {
    const result = attractMeasurement(
      p,
      roofMeasurementTargets(doc, floorId, exclude),
      scale,
      alt,
      0.5,
    );
    setTarget(result.snapped ? result.point : null);
    return result.point;
  }
  function candidate(p: Point, alt: boolean) {
    const g = drag.current!;
    if (g.kind === "offset") {
      setTarget(null);
      return { ...g.original, offset: measurementOffset(g.original, p) };
    }
    if (g.kind === "move") {
      const delta = roofMeasurementPoint({
        x: p.x - g.start.x,
        y: p.y - g.start.y,
      });
      return {
        ...g.original,
        a: { x: g.original.a.x + delta.x, y: g.original.a.y + delta.y },
        b: { x: g.original.b.x + delta.x, y: g.original.b.y + delta.y },
      };
    }
    return {
      ...g.original,
      [g.kind === "a" ? "a" : "b"]: snap(p, alt, g.original.id),
    };
  }
  function move(p: Point, alt: boolean) {
    cursor.current = { p, alt };
    if (!active || blocked) return;
    const g = drag.current;
    if (g) {
      if (
        (g.kind === "move" || g.kind === "a" || g.kind === "b") &&
        !g.moved &&
        Math.hypot(p.x - g.start.x, p.y - g.start.y) * scale < 3
      )
        return;
      g.moved = true;
      setPreview(candidate(p, alt));
    } else if (measuring) snap(p, alt);
  }
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (
        active &&
        e.button === 0 &&
        e.target instanceof Element &&
        !e.target.closest("[data-roof-canvas-area]")
      )
        cancel();
    }
    function key(e: KeyboardEvent) {
      if (
        !active ||
        document.querySelector("dialog[open]") ||
        (e.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable]",
        )
      )
        return;
      if (e.key === "Escape" && (drag.current || measuring || selected)) {
        e.preventDefault();
        cancel();
      }
      if (e.type === "keydown" && e.key === "Delete" && original && !blocked) {
        e.preventDefault();
        remove();
      }
      if (
        e.type === "keydown" &&
        (e.ctrlKey || e.metaKey) &&
        ["z", "y"].includes(e.key.toLowerCase())
      )
        cancel();
      if (e.key === "Alt" && cursor.current && (drag.current || measuring)) {
        e.preventDefault();
        move(cursor.current.p, e.type === "keydown");
      }
    }
    // Cancel before mounted Plan handlers can update the store and replace listeners.
    window.addEventListener("keydown", key, true);
    window.addEventListener("keyup", key, true);
    window.addEventListener("blur", cancel);
    window.addEventListener("pointerup", outside);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("keyup", key, true);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("pointerup", outside);
    };
  });
  async function save(m: Measurement) {
    const state = useStore.getState();
    if (
      !state.doc ||
      state.doc.project.id !== doc.project.id ||
      state.activeFloorId !== floorId ||
      state.busy ||
      state.readonly
    )
      return;
    try {
      await state.commit(withRoofMeasurement(state.doc, m), "measure");
      cancel();
      setMessage("");
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  function hitsAt(p: Point): Hit[] {
    return [
      ...measures
        .filter((m) => nearMeasurement(p, m, 6 / scale))
        .map((m) => ({
          id: m.id,
          label: `Medida ${measures.indexOf(m) + 1} · ${roofMeasurementText(m, roofs).horizontal}`,
          kind: "measure" as const,
        })),
      ...roofs
        .filter((r) => roofContains(r, p))
        .map((r) => ({
          id: r.id,
          label: `${r.name} · ${roofs.indexOf(r) + 1}`,
          kind: "roof" as const,
        })),
    ];
  }
  function chooseAt(p: Point) {
    const hits = hitsAt(p);
    if (!hits.some((h) => h.kind === "measure")) return false;
    if (hits.length > 1) setChoices(hits);
    else setSelected(hits[0].id);
    return true;
  }
  function down(p: Point, alt: boolean) {
    setMessage("");
    if (blocked) return chooseAt(p);
    const g = drag.current;
    if (g?.kind === "create") {
      const m = candidate(p, alt);
      if (!validMeasurement(m)) {
        setMessage(
          "Escolha um ponto final distinto dentro dos limites do editor.",
        );
        return true;
      }
      drag.current = { ...g, original: m, kind: "offset" };
      setPreview({ ...m, offset: 0 });
      setTarget(null);
      return true;
    }
    if (g?.kind === "offset") {
      const m = candidate(p, alt);
      if (validMeasurement(m)) void save(m);
      else
        setMessage(
          "A linha da cota deve permanecer dentro dos limites do editor.",
        );
      return true;
    }
    if (original) {
      for (const end of ["a", "b"] as const)
        if (
          Math.hypot(p.x - original[end].x, p.y - original[end].y) * scale <=
          9
        ) {
          drag.current = { kind: end, original, start: p };
          setPreview(original);
          return true;
        }
      if (nearMeasurement(p, original, 6 / scale)) {
        drag.current = { kind: "move", original, start: p, hits: hitsAt(p) };
        setPreview(original);
        return true;
      }
    }
    if (measuring) {
      const a = snap(p, alt);
      const roof = roofs.find((r) => r.id === reference);
      const candidates = roof
        ? [roof]
        : roofs.filter((r) => roofContains(r, a));
      if (!candidates.length && !roofs.length) {
        setMessage("Crie um telhado para iniciar uma medida.");
        return true;
      }
      if (candidates.length !== 1) {
        setChoices(
          (candidates.length ? candidates : roofs).map((r) => ({
            kind: "roof",
            id: r.id,
            label: `${r.name} · ${roofs.indexOf(r) + 1}`,
          })),
        );
        return true;
      }
      const r = candidates[0];
      setReference(r.id);
      setSelected(null);
      const m: Measurement = {
        id: crypto.randomUUID(),
        mode: "roof",
        floorId,
        roofId: r.id,
        a,
        b: a,
      };
      drag.current = { kind: "create", original: m, start: p };
      setPreview(m);
      return true;
    }
    const hits = hitsAt(p),
      hit = hits.find((h) => h.id === selected && h.kind === "measure");
    if (!hits.some((h) => h.kind === "measure")) {
      setSelected(null);
      return false;
    }
    if (!hit && hits.length > 1) {
      setChoices(hits);
      return true;
    }
    const m = measures.find((m) => m.id === (hit ?? hits[0]).id)!;
    setSelected(m.id);
    drag.current = { kind: "move", original: m, start: p, hits };
    setPreview(m);
    return true;
  }
  function up(p: Point, alt: boolean, inside: boolean) {
    const g = drag.current;
    if (!g || g.kind === "create" || g.kind === "offset") return false;
    if (!inside || blocked) {
      cancel();
      return true;
    }
    if (!g.moved) {
      if (g.kind === "move" && (g.hits?.length ?? 0) > 1) setChoices(g.hits!);
      cancel();
      return true;
    }
    const m = candidate(p, alt);
    if (validMeasurement(m)) void save(m);
    else {
      cancel();
      setMessage("Medida fora dos limites do editor.");
    }
    return true;
  }
  const shown = measures.map((m) => (m.id === preview?.id ? preview : m));
  if (preview && !shown.some((m) => m.id === preview.id)) shown.push(preview);
  const hint =
    message ||
    (drag.current?.kind === "create"
      ? "Clique no ponto final · Alt suspende atração · Esc cancela"
      : drag.current?.kind === "offset"
        ? "Clique para posicionar a linha da cota · Esc cancela"
        : measuring
          ? roofs.length
            ? "Clique no ponto inicial · Alt suspende atração · Esc cancela"
            : "Crie um telhado para iniciar uma medida."
          : "");
  const layer = (
    <g data-testid="roof-measurements" pointerEvents="none">
      {shown.map((m) => {
        const line = measurementGeometry(m),
          text = roofMeasurementText(m, roofs),
          isSelected = m.id === selected;
        const mark = 4 / scale,
          tx = (line.normal.y + line.normal.x) * mark,
          ty = (-line.normal.x + line.normal.y) * mark;
        const points = [`M${line.a.x},${line.a.y}L${line.b.x},${line.b.y}`];
        if (m.offset)
          for (const end of ["a", "b"] as const)
            points.push(
              `M${m[end].x},${m[end].y}L${line[end].x + line.normal.x * Math.sign(m.offset) * mark},${line[end].y + line.normal.y * Math.sign(m.offset) * mark}`,
            );
        for (const end of [line.a, line.b])
          points.push(
            `M${end.x - tx},${end.y - ty}L${end.x + tx},${end.y + ty}`,
          );
        let angle = (Math.atan2(m.b.y - m.a.y, m.b.x - m.a.x) * 180) / Math.PI;
        if (angle > 90) angle -= 180;
        if (angle <= -90) angle += 180;
        const font = labelFontSize(11, scale) / scale,
          spacing = labelSpacing(6, scale) / scale;
        const showPreview =
          m.id === preview?.id &&
          (drag.current?.kind === "create" ||
            drag.current?.kind === "offset" ||
            drag.current?.moved);
        return (
          <g key={m.id} data-roof-measurement={m.id}>
            <path
              d={points.join("")}
              fill="none"
              stroke={
                isSelected || m.id === preview?.id ? "#205d48" : "#52627b"
              }
              strokeWidth={(isSelected ? 2 : 1) / scale}
            />
            {(visibleLabel || showPreview) && (
              <g
                transform={`translate(${(line.a.x + line.b.x) / 2} ${(line.a.y + line.b.y) / 2}) rotate(${angle})`}
                fontFamily={DRAWING_FONT_FAMILY}
                fontSize={font}
                fill="#234b40"
                textAnchor="middle"
              >
                <text y={-spacing - font * 1.3}>{text.horizontal}</text>
                <text y={-spacing}>{text.coverage}</text>
              </g>
            )}
            {(isSelected || showPreview) &&
              !blocked &&
              (["a", "b"] as const).map((end) => (
                <circle
                  key={end}
                  data-measure-end={end}
                  cx={m[end].x}
                  cy={m[end].y}
                  r={5 / scale}
                  fill="white"
                  stroke="#205d48"
                  strokeWidth={2 / scale}
                />
              ))}
          </g>
        );
      })}
      {target && !blocked && (
        <circle
          cx={target.x}
          cy={target.y}
          r={5 / scale}
          fill="none"
          stroke="#9a6a20"
          strokeWidth={2 / scale}
        />
      )}
    </g>
  );
  const current = preview && original ? preview : original;
  const values = current ? roofMeasurementText(current, roofs) : null;
  const panel = (
    <aside
      className={`${ui.properties} ${styles.panel}`}
      aria-label="Propriedades da medida de telhado"
    >
      <div className={ui.panelTitle}>
        <span>MEDIDAS DO TELHADO</span>
        <button
          className={ui.iconButton}
          title="Recolher propriedades"
          aria-label="Recolher propriedades"
          onClick={() => useStore.getState().setPropertiesCollapsed(true)}
        >
          <Icon name="right" />
        </button>
      </div>
      <h2>
        {current
          ? `Medida ${measures.findIndex((m) => m.id === current.id) + 1}`
          : "Medidas"}
      </h2>
      <label className={ui.field}>
        Medida selecionada
        <select
          aria-label="Medida de telhado selecionada"
          value={selected ?? ""}
          onChange={(e) => {
            cancel();
            setSelected(e.target.value || null);
          }}
        >
          <option value="">Selecione</option>
          {measures.map((m, i) => (
            <option key={m.id} value={m.id}>
              Medida {i + 1} · {roofMeasurementText(m, roofs).horizontal}
            </option>
          ))}
        </select>
      </label>
      {values && (
        <>
          <p>{values.horizontal}</p>
          <p>{values.coverage}</p>
        </>
      )}
      <ReferenceSelect
        value={original ? original.roofId : reference}
        roofs={roofs}
        disabled={blocked}
        choose={(id) => {
          cancel();
          if (original) void save({ ...original, roofId: id });
          else setReference(id);
        }}
      />
      {original && (
        <button
          className={`${ui.iconText} ${ui.danger}`}
          disabled={blocked}
          onClick={() => {
            remove();
          }}
        >
          <Icon name="delete" /> Excluir medida
        </button>
      )}
      <p className={ui.muted}>
        Dois cliques definem os pontos; o terceiro posiciona a cota. Arraste uma
        medida selecionada para mover ou suas pontas para ajustar. Alt suspende
        a atração; Esc cancela. O comprimento sobre a cobertura usa o telhado
        confirmado.
      </p>
      {message && <p role="status">{message}</p>}
    </aside>
  );
  const menu = (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-label="Escolha o elemento"
      onCancel={(e) => {
        e.preventDefault();
        setChoices([]);
      }}
    >
      <h2>Escolha o elemento</h2>
      {choices.map((h) => (
        <button
          key={`${h.kind}:${h.id}`}
          onClick={() => {
            setChoices([]);
            cancel();
            if (h.kind === "measure") setSelected(h.id);
            else if (measuring) {
              setReference(h.id);
              setSelected(null);
            } else {
              reset();
              selectRoof(h.id);
            }
          }}
        >
          {h.label}
        </button>
      ))}
      <button onClick={() => setChoices([])}>Cancelar</button>
    </dialog>
  );
  return {
    down,
    up,
    move,
    cancel,
    reset,
    enter,
    chooseAt,
    layer,
    panel,
    menu,
    hint,
    hasSelected: !!original,
    measuring,
    collapsed,
    hasHit: (p: Point) =>
      measures.some((m) => nearMeasurement(p, m, 6 / scale)),
    dragging: () =>
      !!drag.current && !["create", "offset"].includes(drag.current.kind),
  };
}
