import { useEffect, useRef, useState } from "react";
import { Circle, Layer, Line, Rect, Shape, Text } from "react-konva";
import {
  cm,
  display,
  hitWalls,
  snapPoint,
  type LocalProject,
  type Point,
  type Tool,
} from "../domain/project";
import {
  putFloorFinish,
  removeFloorFinish,
  type FloorFinish,
} from "../domain/floor-finishes";
import {
  ringEdges,
  ringLocation,
  shiftSlabEdge,
  validateRing,
} from "../domain/slabs";
import {
  FLOOR_FINISH_PATTERNS,
  finishPattern,
} from "../domain/floor-finish-catalog";
import { useStore } from "../state/store";
import { usePendingEditorEdit } from "./pending-edit";
import { drawFloorFinish, floorFinishTexture } from "./floor-finish-textures";
import { Icon } from "../ui/Icon";
import styles from "../ui/App.module.css";

type Camera = { x: number; y: number; scale: number };
const defaults = {
  screedThickness: "3",
  finishThickness: "2",
  pieceLength: "40",
  pieceWidth: "40",
  offset: "0",
  patternId: FLOOR_FINISH_PATTERNS[0].id,
};
function fromFields(
  doc: LocalProject,
  values: typeof defaults,
  contour: Point[],
  id: string,
): FloorFinish {
  return {
    id,
    floorId: doc.viewFloorId,
    contour,
    screedThickness: cm(values.screedThickness),
    finishThickness: cm(values.finishThickness),
    pieceLength: cm(values.pieceLength),
    pieceWidth: cm(values.pieceWidth),
    offset: cm(values.offset),
    patternId: values.patternId,
  };
}
function fields(f?: FloorFinish) {
  return f
    ? {
        screedThickness: display(f.screedThickness),
        finishThickness: display(f.finishThickness),
        pieceLength: display(f.pieceLength),
        pieceWidth: display(f.pieceWidth),
        offset: display(f.offset),
        patternId: f.patternId,
      }
    : defaults;
}
export function deleteFloorFinishSelection() {
  const s = useStore.getState();
  if (!s.doc?.model.floorFinishes?.some((f) => f.id === s.select)) return false;
  if (!s.busy && !s.readonly) {
    void s
      .commit(removeFloorFinish(s.doc, s.select!))
      .then(() => s.choose(null));
  }
  return true;
}
export function FloorFinishProperties({
  doc,
  setTool,
}: {
  doc: LocalProject;
  setTool: (tool: Tool) => void;
}) {
  const s = useStore(),
    draft = s.floorFinishDraft;
  const finish = doc.model.floorFinishes?.find(
    (f) => f.id === (draft?.id ?? s.select),
  );
  const [values, setValues] = useState(() => draft?.values ?? fields(finish));
  const [error, setError] = useState("");
  useEffect(() => {
    setValues(draft?.values ?? fields(finish));
    setError("");
  }, [finish, draft?.values]);
  const updateValues = (patch: Partial<typeof defaults>) => {
    const next = { ...values, ...patch };
    setValues(next);
    if (draft) s.inspect({ floorFinishDraft: { ...draft, values: next } });
  };
  usePendingEditorEdit(
    !!draft || JSON.stringify(values) !== JSON.stringify(fields(finish)),
  );
  if (!draft && !finish) return null;
  const disabled = s.busy || s.readonly;
  const image = floorFinishTexture(values.patternId).toDataURL();
  const labels = {
    screedThickness: "Espessura do contrapiso",
    finishThickness: "Espessura do piso",
    pieceLength: "Comprimento da peça",
    pieceWidth: "Largura da peça",
    offset: "Deslocamento de nível",
  } as const;
  if (s.propertiesCollapsed)
    return (
      <button
        className={`${styles.reopen} ${styles.iconText}`}
        onClick={() => s.setPropertiesCollapsed(false)}
      >
        Propriedades do piso <Icon name="left" />
      </button>
    );
  return (
    <aside className={styles.properties} aria-label="Propriedades do piso">
      <div className={styles.panelTitle}>
        <span>{finish ? "PROPRIEDADES DO PISO" : "NOVO PISO"}</span>
        <button
          className={styles.iconButton}
          aria-label="Recolher propriedades"
          title="Recolher propriedades"
          data-tooltip="Recolher propriedades"
          onClick={() => s.setPropertiesCollapsed(true)}
        >
          <Icon name="right" />
        </button>
      </div>
      <h2>Piso · {doc.model.floors[0].name}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError("");
          try {
            const contour = draft ? draft.contour : finish!.contour;
            if (draft && !draft.closed)
              throw Error("Feche o contorno antes de aplicar o piso.");
            const next = fromFields(
              doc,
              values,
              contour,
              finish?.id ?? crypto.randomUUID(),
            );
            const candidate = putFloorFinish(doc, next);
            void s.commit(candidate).then(() => {
              if (
                useStore
                  .getState()
                  .doc?.model.floorFinishes?.some((f) => f.id === next.id)
              ) {
                setTool("select");
                useStore.getState().inspect({ floorFinishDraft: null });
                useStore.getState().choose(next.id);
              }
            });
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        <section className={styles.propertyGroup}>
          <h3>Camadas e nível</h3>
          {Object.entries(labels).map(([key, label]) => (
            <label className={styles.field} key={key}>
              {label}
              <div className={styles.unitInput}>
                <input
                  aria-label={label}
                  value={values[key as keyof typeof labels]}
                  disabled={disabled}
                  onChange={(e) => updateValues({ [key]: e.target.value })}
                />
                <span>cm</span>
              </div>
            </label>
          ))}
          <p className={styles.note}>
            A espessura do piso inclui o rejunte. Contrapiso sempre em concreto.
            Deslocamento positivo sobe; negativo desce.
          </p>
        </section>
        <section className={styles.propertyGroup}>
          <h3>Acabamento</h3>
          <label className={styles.field}>
            Padrão do piso
            <select
              aria-label="Padrão do piso"
              value={values.patternId}
              disabled={disabled}
              onChange={(e) => updateValues({ patternId: e.target.value })}
            >
              {FLOOR_FINISH_PATTERNS.map((p) => (
                <option value={p.id} key={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <img
            src={image}
            alt={`Prévia do piso: ${finishPattern(values.patternId)?.name}`}
            style={{
              width: "100%",
              height: 130,
              objectFit: "contain",
              borderRadius: 4,
            }}
          />
          <p className={styles.note}>
            Adaptação visual de referência. Peças repetidas conforme as
            dimensões informadas; a amostra não é um plano de assentamento.
          </p>
        </section>
        {draft && (
          <p className={styles.note} role="status">
            {draft.closed
              ? "Contorno redesenhado. Aplique para confirmar a alteração."
              : draft.id
                ? "Clique para redesenhar; feche no início e aplique a alteração. Esc cancela."
                : "Clique para desenhar; clique no início para fechar e criar o piso. Esc cancela."}
          </p>
        )}
        {error && (
          <p className={styles.errorText} role="alert">
            {error}
          </p>
        )}
        <div className={styles.propertyActions}>
          {finish && (
            <button
              className={styles.propertyApply}
              disabled={disabled || (!!draft && !draft.closed)}
              type="submit"
            >
              Aplicar piso
            </button>
          )}
          <button
            type="button"
            disabled={s.busy}
            onClick={() => {
              setValues(fields(finish));
              setError("");
              s.inspect({ floorFinishDraft: null });
              setTool("select");
            }}
          >
            Cancelar edição
          </button>
        </div>
      </form>
      {finish && (
        <>
          <button
            disabled={disabled}
            onClick={() => {
              setTool("select");
              s.inspect({
                floorFinishDraft: { id: finish.id, contour: [], closed: false },
              });
            }}
          >
            Redesenhar contorno do piso
          </button>
          <button
            className={styles.danger}
            disabled={disabled}
            onClick={() => {
              void s
                .commit(removeFloorFinish(doc, finish.id))
                .then(() => s.choose(null));
            }}
          >
            Excluir piso
          </button>
        </>
      )}
    </aside>
  );
}

export function useFloorFinishCanvas(
  doc: LocalProject,
  tool: Tool,
  setTool: (tool: Tool) => void,
  camera: Camera,
) {
  const s = useStore(),
    draft = s.floorFinishDraft;
  const selected = doc.model.floorFinishes?.find((f) => f.id === s.select);
  const [rawCursor, setRawCursor] = useState<Point | null>(null),
    [preview, setPreview] = useState<FloorFinish | null>(null),
    [error, setError] = useState("");
  const drag = useRef<{
    original: FloorFinish;
    start: Point;
    edge?: number;
  } | null>(null);
  usePendingEditorEdit(!!draft || !!preview);
  const cancel = () => {
    drag.current = null;
    setPreview(null);
    setRawCursor(null);
    setError("");
    useStore.getState().inspect({ floorFinishDraft: null });
  };
  useEffect(() => {
    cancel();
    if (tool === "floor-finish" && s.mode === "plan" && !s.readonly)
      useStore
        .getState()
        .inspect({ floorFinishDraft: { contour: [], closed: false } });
    // Context changes discard transient floor geometry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, s.mode, doc.viewFloorId]);
  useEffect(() => {
    const blur = () => cancel();
    const outside = (e: MouseEvent) => {
      if (
        drag.current &&
        !(e.target as HTMLElement).closest('[data-testid="drawing"]')
      )
        cancel();
    };
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,select,textarea")) return;
      if (
        (e.key === "Escape" && (draft || drag.current)) ||
        ((e.ctrlKey || e.metaKey) &&
          e.key.toLowerCase() === "z" &&
          drag.current)
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        cancel();
        setTool("select");
      }
    };
    window.addEventListener("blur", blur);
    window.addEventListener("pointercancel", blur);
    window.addEventListener("mouseup", outside);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("blur", blur);
      window.removeEventListener("pointercancel", blur);
      window.removeEventListener("mouseup", outside);
      window.removeEventListener("keydown", key, true);
    };
  });
  const constrained = (p: Point) => {
    const q = snapPoint(p, doc.project.base.width),
      last = draft?.contour.at(-1);
    if (!last) return q;
    return Math.abs(q.x - last.x) >= Math.abs(q.y - last.y)
      ? { x: q.x, y: last.y }
      : { x: last.x, y: q.y };
  };
  const drawingTarget = (p: Point) => {
    const first = draft?.contour[0];
    return first &&
      draft.contour.length >= 4 &&
      Math.hypot(p.x - first.x, p.y - first.y) * camera.scale <= 10
      ? first
      : constrained(p);
  };
  const cursor =
    draft && !draft.closed && rawCursor ? drawingTarget(rawCursor) : null;
  const candidate = (p: Point) => {
    const d = drag.current!;
    const delta = snapPoint(
      { x: p.x - d.start.x, y: p.y - d.start.y },
      doc.project.base.width,
    );
    const contour =
      d.edge === undefined
        ? d.original.contour.map((q) => ({
            x: q.x + delta.x,
            y: q.y + delta.y,
          }))
        : shiftSlabEdge(
            {
              id: d.original.id,
              floorId: d.original.floorId,
              contour: d.original.contour,
              openings: [],
              thickness: 1,
            },
            d.edge,
            delta,
          ).contour;
    const f = { ...d.original, contour };
    putFloorFinish(doc, f);
    return f;
  };
  const down = (p: Point) => {
    if (s.mode !== "plan" || s.busy) return false;
    if (draft || tool === "floor-finish") {
      if (s.readonly) return true;
      const d = draft ?? { contour: [], closed: false };
      if (d.closed) return true;
      try {
        if (d.contour.length >= 4 && drawingTarget(p) === d.contour[0]) {
          validateRing(d.contour, doc.project.base.width);
          if (d.id) s.inspect({ floorFinishDraft: { ...d, closed: true } });
          else {
            const finish = fromFields(
              doc,
              { ...defaults, ...d.values },
              d.contour,
              "floor-preview",
            );
            putFloorFinish(doc, finish);
            finish.id = crypto.randomUUID();
            void s.commit(putFloorFinish(doc, finish)).then(() => {
              if (
                useStore
                  .getState()
                  .doc?.model.floorFinishes?.some((f) => f.id === finish.id)
              ) {
                setTool("select");
                useStore.getState().inspect({ floorFinishDraft: null });
                useStore.getState().choose(finish.id);
              }
            });
          }
        } else {
          const points = [...d.contour, drawingTarget(p)];
          validateRing(points, doc.project.base.width, false);
          s.inspect({ floorFinishDraft: { ...d, contour: points } });
        }
        setError("");
      } catch (e) {
        setError((e as Error).message);
      }
      return true;
    }
    if (tool !== "select") return false;
    if (selected && !s.readonly) {
      const edge = ringEdges(selected.contour).findIndex(
        ([a, b]) =>
          Math.hypot(p.x - (a.x + b.x) / 2, p.y - (a.y + b.y) / 2) *
            camera.scale <=
          8,
      );
      if (edge >= 0) {
        drag.current = { original: selected, start: p, edge };
        setPreview(selected);
        return true;
      }
    }
    if (
      hitWalls(doc.model.walls, p, doc.project.base.width, 0).length &&
      !selected
    )
      return false;
    const hit = (doc.model.floorFinishes ?? []).find(
      (f) => ringLocation(p, f.contour) >= 0,
    );
    if (!hit) return false;
    s.choose(hit.id);
    if (selected?.id === hit.id && !s.readonly) {
      drag.current = { original: hit, start: p };
      setPreview(hit);
    }
    return true;
  };
  const move = (p: Point) => {
    if (s.mode !== "plan") return false;
    if (draft && !draft.closed) {
      setRawCursor(p);
      setError("");
      return true;
    }
    if (!drag.current) return false;
    try {
      setPreview(candidate(p));
      setError("");
    } catch (e) {
      setPreview(null);
      setError((e as Error).message);
    }
    return true;
  };
  const up = (p: Point) => {
    if (!drag.current) return false;
    const original = drag.current.original;
    try {
      const finish = candidate(p);
      if (
        JSON.stringify(finish) !== JSON.stringify(original) &&
        !s.busy &&
        !s.readonly
      )
        void s.commit(putFloorFinish(doc, finish));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
    drag.current = null;
    setPreview(null);
    return true;
  };
  const points = (ring: Point[]) =>
    ring.flatMap((p) => [
      p.x * camera.scale + camera.x,
      p.y * camera.scale + camera.y,
    ]);
  const contour = draft?.contour ?? selected?.contour;
  const closing = !!cursor && cursor === draft?.contour[0];
  const drawingPoints =
    draft && cursor && !closing ? [...draft.contour, cursor] : contour;
  let drawingIssue = "",
    fillable = false;
  if (draft && !draft.closed && cursor && draft.contour.length) {
    const last = draft.contour.at(-1)!;
    if (closing || cursor.x !== last.x || cursor.y !== last.y) {
      try {
        validateRing(drawingPoints!, doc.project.base.width, closing);
        // Only validate the potential area when it already closes orthogonally.
        const ring = drawingPoints!;
        const a = ring.at(-1)!,
          b = ring[0];
        if (ring.length >= 4 && (a.x === b.x || a.y === b.y)) {
          validateRing(ring, doc.project.base.width);
          fillable = true;
          const existing = doc.model.floorFinishes?.find(
            (f) => f.id === draft.id,
          );
          putFloorFinish(
            doc,
            fromFields(
              doc,
              { ...fields(existing), ...draft.values },
              ring,
              draft.id ?? "floor-preview",
            ),
          );
        }
      } catch (e) {
        drawingIssue = (e as Error).message;
      }
    }
  }
  const drawingColor = drawingIssue ? "#a0392c" : "#245d49";
  const last = draft?.contour.at(-1);
  const measurement =
    cursor && last && (cursor.x !== last.x || cursor.y !== last.y)
      ? `${display(Math.hypot(cursor.x - last.x, cursor.y - last.y))} cm · ${(Math.round((Math.atan2(cursor.y - last.y, cursor.x - last.x) * 180) / Math.PI) + 360) % 360}°`
      : null;
  return {
    down,
    move,
    up,
    cancel,
    isDragging: () => !!drag.current,
    drawingPreview: draft
      ? {
          points: drawingPoints,
          closing,
          fillable,
          issue: drawingIssue || error,
          measurement,
        }
      : null,
    layer:
      s.mode === "plan" ? (
        <Layer listening={false}>
          {(doc.model.floorFinishes ?? [])
            .filter((f) => !(draft?.closed && draft.id === f.id))
            .map((f) => (
              <Shape
                key={f.id}
                sceneFunc={(ctx) =>
                  drawFloorFinish(
                    ctx._context,
                    preview?.id === f.id ? preview : f,
                    camera,
                  )
                }
              />
            ))}
          {contour && (
            <Line
              points={points(
                draft ? drawingPoints! : (preview?.contour ?? contour),
              )}
              closed={draft ? draft.closed : true}
              fill={
                draft?.closed || fillable
                  ? drawingIssue
                    ? "#c8746433"
                    : "#b5c7b755"
                  : undefined
              }
              stroke={draft ? drawingColor : "#245d49"}
              strokeWidth={1}
              dash={draft ? [5, 3] : undefined}
            />
          )}
          {draft?.contour[0] && (
            <Circle
              x={draft.contour[0].x * camera.scale + camera.x}
              y={draft.contour[0].y * camera.scale + camera.y}
              radius={closing ? 9 : 6}
              fill={
                closing ? (drawingIssue ? "#f7ded8" : "#dcebdd") : "#ffffff"
              }
              stroke={drawingColor}
              strokeWidth={closing ? 2 : 1}
            />
          )}
          {measurement && cursor && last && (
            <Text
              x={((cursor.x + last.x) / 2) * camera.scale + camera.x + 10}
              y={((cursor.y + last.y) / 2) * camera.scale + camera.y - 20}
              text={measurement}
              fontSize={12}
              fill={drawingColor}
            />
          )}
          {selected &&
            !draft &&
            ringEdges(preview?.contour ?? selected.contour).map(([a, b], i) => (
              <Rect
                key={i}
                x={((a.x + b.x) / 2) * camera.scale + camera.x - 3}
                y={((a.y + b.y) / 2) * camera.scale + camera.y - 3}
                width={6}
                height={6}
                fill="#ffffff"
                stroke="#245d49"
                strokeWidth={1}
              />
            ))}
        </Layer>
      ) : null,
    controls:
      drawingIssue || error ? (
        <p role="alert" className={styles.errorText}>
          {drawingIssue || error}
        </p>
      ) : null,
  };
}
