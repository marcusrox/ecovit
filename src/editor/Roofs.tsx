import { createPortal } from "react-dom";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { bounds, cm, display, type Point } from "../domain/project";
import {
  roofBounds,
  roofFaces,
  roofProfile,
  roofSideNames,
  roofSides,
  rotateRoof,
  resizeRoofCorner,
  setRoof,
  snapRoofPoint,
  roofCoverTypes,
  roofCoverLabels,
  validateRoof,
  type Roof,
  type RoofSide,
} from "../domain/roofs";
import { useStore } from "../state/store";
import {
  deferRoofTransition,
  registerRoofTransition,
} from "../state/roof-transition";
import { usePendingEditorEdit } from "./pending-edit";
import { Icon } from "../ui/Icon";
import ui from "../ui/App.module.css";
import styles from "./Roofs.module.css";
import {
  DRAWING_FONT_FAMILY,
  LABEL_REFERENCE_SCALE,
  labelFont,
  labelFontSize,
  labelSpacing,
} from "./label-font";
import { useProjectCamera } from "./useProjectCamera";
import { useRoofMeasurements } from "./RoofMeasurements";
import { measurementGeometry } from "../domain/measurements";
import { RoofCoverPattern } from "./RoofCoverPattern";

function roofDrawing(r: Roof) {
  const faces = roofFaces(r);
  const arrows = faces.map((f) => {
    const x = f.points.reduce((a, p) => a + p.x, 0) / f.points.length;
    const y = f.points.reduce((a, p) => a + p.y, 0) / f.points.length;
    const n = Math.hypot(f.a, f.b),
      len = Math.min(r.width, r.depth) / 8;
    const dx = (-f.a / n) * len,
      dy = (-f.b / n) * len;
    const tip = { x: x + dx, y: y + dy };
    const head = [
      { x: tip.x - dx / 3 - dy / 4, y: tip.y - dy / 3 + dx / 4 },
      tip,
      { x: tip.x - dx / 3 + dy / 4, y: tip.y - dy / 3 - dx / 4 },
    ];
    return { side: f.side, x, y, tip, head };
  });
  const titleY =
    Math.min(
      r.y + r.depth / 2,
      ...arrows.flatMap((a) => [a.y, ...a.head.map((p) => p.y)]),
    ) - labelSpacing(18, 1);
  return { roof: r, faces, arrows, titleY };
}

type Form = {
  id: string;
  name: string;
  x: number;
  y: number;
  width: string;
  depth: string;
  kind: Roof["kind"] | "";
  orientation: Roof["orientation"] | "";
  height: string;
  pitch: string;
  eaves: Record<RoofSide, string>;
  coverType: NonNullable<Roof["covering"]>["type"] | "";
  description: string;
  initialBudget?: Roof["budget"];
};
function previewDimension(text: string) {
  try {
    return Math.max(0, cm(text));
  } catch {
    return 0;
  }
}
const formOf = (r: Roof): Form => ({
  id: r.id,
  name: r.name,
  x: r.x,
  y: r.y,
  kind: r.kind,
  orientation: r.orientation,
  width: display(r.width),
  depth: display(r.depth),
  height: display(r.height),
  pitch: display(r.pitch),
  coverType: r.covering?.type ?? "",
  description: r.covering?.description ?? "",
  eaves: Object.fromEntries(
    roofSides.map((s) => [s, display(r.eaves[s])]),
  ) as Form["eaves"],
});
function parseForm(f: Form, floorId: string, level: number) {
  const errors: Record<string, string> = {};
  const number = (key: string, text: string, positive = false) => {
    try {
      const n = cm(text);
      if (positive ? n <= 0 : n < 0)
        throw new Error(
          positive
            ? "Informe um valor positivo."
            : "Informe zero ou um valor positivo.",
        );
      return n;
    } catch (e) {
      errors[key] = e instanceof Error ? e.message : String(e);
      return 0;
    }
  };
  const width = number("width", f.width, true),
    depth = number("depth", f.depth, true),
    height = number("height", f.height),
    pitch = number("pitch", f.pitch, true);
  const eaves = Object.fromEntries(
    roofSides.map((s) => [s, number(s, f.eaves[s])]),
  ) as Roof["eaves"];
  if (!f.kind) errors.kind = "Escolha o tipo de telhado.";
  if (!f.orientation) errors.orientation = "Escolha a orientação.";
  if (!f.name.trim() || f.name.trim().length > 100)
    errors.name = "Informe um nome com até 100 caracteres.";
  if (f.description.trim().length > 160)
    errors.description = "Informe uma descrição com até 160 caracteres.";
  const roof = {
    id: f.id,
    floorId,
    name: f.name.trim(),
    x: f.x,
    y: f.y,
    width,
    depth,
    kind: f.kind,
    orientation: f.orientation,
    height,
    pitch,
    eaves,
    ...(f.coverType || f.description.trim()
      ? {
          covering: {
            ...(f.coverType ? { type: f.coverType } : {}),
            ...(f.description.trim()
              ? { description: f.description.trim() }
              : {}),
          },
        }
      : {}),
    ...(f.initialBudget ? { budget: f.initialBudget } : {}),
  } as Roof;
  if (!Object.keys(errors).length) {
    try {
      validateRoof(roof, level);
    } catch (e) {
      errors.geometry = e instanceof Error ? e.message : String(e);
    }
  }
  return { roof: Object.keys(errors).length ? null : roof, errors };
}
function Profile({
  roof,
  axis,
  inverted,
}: {
  roof: Roof;
  axis: "x" | "y";
  inverted: boolean;
}) {
  const faces = roofFaces(roof),
    points = faces.flatMap((f) => f.points),
    segments = roofProfile(roof, axis, inverted);
  const min = Math.min(...points.map((p) => p[axis])),
    max = Math.max(...points.map((p) => p[axis]));
  const low = Math.min(roof.height, ...points.map((p) => p.z)),
    high = Math.max(roof.height, ...points.map((p) => p.z));
  const pad = Math.max(max - min, high - low, 100) / 8;
  const px = (x: number) => (inverted ? min + max - x : x);
  return (
    <>
      <svg
        className={styles.profile}
        role="img"
        aria-label={`Perfil ${axis.toUpperCase()} ${inverted ? "invertido" : "direto"}`}
        viewBox={`${min - pad} ${-high - pad} ${max - min + 2 * pad} ${high - low + 2 * pad}`}
      >
        <line
          x1={min}
          x2={max}
          y1={-roof.height}
          y2={-roof.height}
          stroke="#718277"
          strokeDasharray="5 4"
          vectorEffect="non-scaling-stroke"
        />
        {segments.map((s, i) => (
          <line
            key={i}
            x1={px(s.a.x)}
            y1={-s.a.y}
            x2={px(s.b.x)}
            y2={-s.b.y}
            stroke="#80492e"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {[min, max].map((x) => {
          const zs = points
            .filter((p) => Math.abs(p[axis] - x) < 1e-5)
            .map((p) => p.z);
          return (
            <line
              key={x}
              x1={px(x)}
              x2={px(x)}
              y1={-Math.min(...zs)}
              y2={-Math.max(...zs)}
              stroke="#80492e"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>
      <p>
        Referência: <b>{display(roof.height)} cm</b> · Máxima:{" "}
        <b>{display(high)} cm</b>
        <br />
        Bordas: {display(Math.min(...points.map((p) => p.z)))}–
        {display(
          Math.max(
            ...points
              .filter((p) => {
                const b = roofBounds(roof);
                return (
                  Math.abs(p.x - b.x) < 1e-5 ||
                  Math.abs(p.x - b.x - b.width) < 1e-5 ||
                  Math.abs(p.y - b.y) < 1e-5 ||
                  Math.abs(p.y - b.y - b.height) < 1e-5
                );
              })
              .map((p) => p.z),
          ),
        )}{" "}
        cm em relação ao pavimento.
      </p>
    </>
  );
}
type Gesture =
  | {
      kind: "move" | "resize";
      start: Point;
      original: Roof;
      corner?: number;
      moved?: boolean;
      draftBefore: Form | null;
    }
  | { kind: "pan"; start: Point; x: number; y: number };

export function RoofEditor({ toolbar }: { toolbar: HTMLDivElement | null }) {
  const s = useStore(),
    doc = s.doc!,
    floor = doc.model.floors.find((f) => f.id === s.activeFloorId)!;
  const active = s.mode === "roof";
  const roofs = (doc.model.roofs ?? []).filter((r) => r.floorId === floor.id);
  const [selected, setSelected] = useState<string | null>(null),
    [form, setForm] = useState<Form | null>(null);
  const [creating, setCreating] = useState(false),
    [first, setFirst] = useState<Point | null>(null),
    [cursor, setCursor] = useState<Point | null>(null);
  const [measuring, setMeasuring] = useState(false);
  const [panning, setPanning] = useState(false);
  const {
    camera,
    setCamera,
    size,
    resize,
    error: viewError,
  } = useProjectCamera(doc.project.id, panning, active);
  const gridStep =
    doc.project.base.width *
    Math.max(1, Math.ceil(9 / (doc.project.base.width * camera.scale)));
  const [references, setReferences] = useState(true),
    [axis, setAxis] = useState<"x" | "y">("x"),
    [inverted, setInverted] = useState(false);
  const [highlight, setHighlight] = useState<RoofSide | null>(null),
    [snapped, setSnapped] = useState(false);
  const [choices, setChoices] = useState<Roof[]>([]),
    [continuation, setContinuation] = useState<(() => void) | null>(null);
  const [message, setMessage] = useState(""),
    [sending, setSending] = useState(false),
    [allEaves, setAllEaves] = useState("0");
  const host = useRef<HTMLDivElement>(null),
    svg = useRef<SVGSVGElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    gesture = useRef<Gesture | null>(null);
  const current = useRef({ form, selected, active, floorId: floor.id });
  current.current = { form, selected, active, floorId: floor.id };
  const original = roofs.find((r) => r.id === selected);
  const dirty =
    !!form &&
    (!original || JSON.stringify(form) !== JSON.stringify(formOf(original)));
  const parsed = form ? parseForm(form, floor.id, floor.level) : null;
  if (parsed?.roof && original?.budget) parsed.roof.budget = original.budget;
  const blocked = s.busy || s.readonly || sending;
  const measures = useRoofMeasurements(
    doc,
    floor.id,
    active,
    measuring,
    camera.scale,
    (id) => select(id),
  );
  const { reset: resetMeasures, cancel: cancelMeasures } = measures;
  const busyDraft = active && dirty;
  usePendingEditorEdit(busyDraft);

  const clear = useCallback(() => {
    resetMeasures();
    setMeasuring(false);
    setForm(null);
    setSelected(null);
    setFirst(null);
    setCursor(null);
    setCreating(false);
    setMessage("");
    gesture.current = null;
    setPanning(false);
  }, [resetMeasures]);
  function select(id: string | null) {
    measures.reset();
    setMeasuring(false);
    setSelected(id);
    const r = roofs.find((r) => r.id === id);
    setForm(r ? formOf(r) : null);
    setCreating(false);
    setFirst(null);
    setChoices([]);
    setMessage("");
  }
  function update(patch: Partial<Form>) {
    setForm((f) => (f ? { ...f, ...patch } : null));
    setMessage("");
  }
  async function apply(waitForSave = false) {
    const f = current.current.form,
      st = useStore.getState();
    if (
      !f ||
      !st.doc ||
      st.busy ||
      st.readonly ||
      st.activeFloorId !== floor.id
    )
      return false;
    const result = parseForm(f, floor.id, floor.level);
    if (!result.roof) return false;
    setSending(true);
    try {
      const latestRoof = st.doc.model.roofs?.find((r) => r.id === f.id);
      const next = setRoof(st.doc, {
        ...result.roof,
        budget: latestRoof?.budget ?? result.roof.budget,
      });
      await st.commit(next, "roof");
      if (waitForSave && useStore.getState().saving)
        await new Promise<void>((resolve) => {
          const unsubscribe = useStore.subscribe((state) => {
            if (!state.saving) {
              unsubscribe();
              resolve();
            }
          });
          if (!useStore.getState().saving) {
            unsubscribe();
            resolve();
          }
        });
      const latest = useStore.getState();
      const saved = latest.doc?.model.roofs?.find((r) => r.id === f.id);
      if (
        !saved ||
        JSON.stringify(formOf(saved)) !== JSON.stringify(formOf(result.roof)) ||
        latest.saved === "error" ||
        latest.saved === "conflict" ||
        latest.saved === "uncertain" ||
        latest.saved === "unavailable"
      ) {
        setMessage(
          "Não foi possível concluir a alteração. Confira o aviso de salvamento e tente novamente.",
        );
        return false;
      }
      setSelected(saved.id);
      setForm(formOf(saved));
      setCreating(false);
      setMessage("");
      return true;
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
      return false;
    } finally {
      setSending(false);
    }
  }
  useLayoutEffect(() => {
    if (active && host.current)
      resize({
        width: host.current.clientWidth,
        height: host.current.clientHeight,
      });
  }, [active, resize]);
  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      if (r.width > 0 && r.height > 0)
        resize({ width: r.width, height: r.height });
    });
    if (host.current) observer.observe(host.current);
    return () => observer.disconnect();
  }, [resize]);
  useEffect(
    () =>
      registerRoofTransition((action) => {
        if (!current.current.active) return false;
        cancelMeasures();
        const pendingGesture = gesture.current;
        gesture.current = null;
        setPanning(false);
        setFirst(null);
        setCursor(null);
        const f =
            pendingGesture && pendingGesture.kind !== "pan"
              ? pendingGesture.draftBefore
              : current.current.form,
          st = useStore.getState();
        if (pendingGesture && pendingGesture.kind !== "pan") setForm(f);
        const r = st.doc?.model.roofs?.find(
          (r) => r.id === current.current.selected,
        );
        if (f && (!r || JSON.stringify(f) !== JSON.stringify(formOf(r)))) {
          setContinuation(() => action);
          return true;
        }
        return false;
      }),
    [cancelMeasures],
  );
  useEffect(() => {
    if (continuation || choices.length) dialog.current?.showModal();
    else dialog.current?.close();
  }, [continuation, choices.length]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        !current.current.active ||
        document.querySelector("dialog[open]")
      )
        return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (gesture.current) {
          if (gesture.current.kind !== "pan")
            setForm(gesture.current.draftBefore);
          gesture.current = null;
          setPanning(false);
        } else if (first) {
          setFirst(null);
          setCursor(null);
        } else {
          setForm(original ? formOf(original) : null);
          setCreating(false);
        }
      }
    }
    function leave(e: BeforeUnloadEvent) {
      if (current.current.active && dirty) e.preventDefault();
    }
    function blur() {
      const g = gesture.current;
      if (g && g.kind !== "pan") setForm(g.draftBefore);
      gesture.current = null;
      setPanning(false);
    }
    window.addEventListener("keydown", key);
    window.addEventListener("beforeunload", leave);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("beforeunload", leave);
      window.removeEventListener("blur", blur);
    };
  }, [dirty, first, original]);
  // Project is keyed by the parent; floor switches and history replace confirmed forms.
  const context = useRef(floor.id),
    confirmed = useRef(original);
  useEffect(() => {
    if (context.current !== floor.id) {
      context.current = floor.id;
      clear();
    } else if (confirmed.current !== original) {
      const previous = confirmed.current;
      confirmed.current = original;
      if (
        !form ||
        (previous && JSON.stringify(form) === JSON.stringify(formOf(previous)))
      )
        setForm(original ? formOf(original) : null);
      if (!original && previous) setSelected(null);
    }
    if (!active) {
      setFirst(null);
      setCursor(null);
      gesture.current = null;
      setPanning(false);
    }
  }, [floor.id, active, original, dirty, form, clear]);

  const located = useRef<string | null>(null);
  const focused = useRef<string | null>(null);
  const coverTypeInput = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    const target = s.roofTarget;
    if (!active || !target || located.current === target.requestId) return;
    if (!roofs.some((r) => r.id === target.id)) return;
    located.current = target.requestId;
    select(target.id);
  });
  useEffect(() => {
    if (
      active &&
      form?.id === s.roofTarget?.id &&
      located.current === s.roofTarget?.requestId &&
      focused.current !== s.roofTarget?.requestId
    ) {
      focused.current = s.roofTarget!.requestId;
      const input = coverTypeInput.current;
      if (input?.disabled) input.parentElement?.focus();
      else input?.focus();
    }
  }, [active, form?.id, s.roofTarget]);

  function request(action: () => void) {
    if (!deferRoofTransition(action)) action();
  }
  function point(e: ReactPointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left - camera.x) / camera.scale,
      y: (e.clientY - rect.top - camera.y) / camera.scale,
    };
  }
  function snapAt(p: Point) {
    const n = snapRoofPoint(doc, floor.id, p, 9 / camera.scale);
    setSnapped(n.snapped);
    return n.point;
  }
  function begin(e: ReactPointerEvent<SVGSVGElement>) {
    e.preventDefault();
    if (e.button === 1 || e.button === 2) {
      e.preventDefault();
      setPanning(true);
      gesture.current = {
        kind: "pan",
        start: { x: e.clientX, y: e.clientY },
        x: camera.x,
        y: camera.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    const raw = point(e);
    if (!creating) {
      if (!measuring && dirty && measures.hasHit(raw)) {
        request(() => {
          select(null);
          measures.chooseAt(raw);
        });
        return;
      }
      if (measures.down(raw, e.altKey)) {
        if (measures.dragging()) e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }
    const p = snapAt(point(e));
    if (creating && !form) {
      if (blocked) return;
      if (!first) {
        setFirst(p);
        setCursor(p);
      } else {
        const width = Math.abs(p.x - first.x),
          depth = Math.abs(p.y - first.y);
        if (!width || !depth) return;
        setForm({
          id: crypto.randomUUID(),
          name: `Telhado ${roofs.length + 1}`,
          x: Math.min(p.x, first.x),
          y: Math.min(p.y, first.y),
          width: display(width),
          depth: display(depth),
          kind: "gable",
          orientation: "y",
          height: display(floor.defaultHeight),
          pitch: "20",
          coverType: "",
          description: "",
          eaves: { left: "0", right: "0", top: "0", bottom: "0" },
        });
        setFirst(null);
        setCursor(null);
      }
      return;
    }
    chooseAt(point(e));
  }
  function chooseAt(raw: Point) {
    if (measures.chooseAt(raw)) return;
    const hits = roofs.filter((r) => {
      const b = roofBounds(r);
      return (
        raw.x >= b.x &&
        raw.x <= b.x + b.width &&
        raw.y >= b.y &&
        raw.y <= b.y + b.height
      );
    });
    if (hits.length > 1) {
      request(() => setChoices(hits));
      return;
    }
    request(() => select(hits[0]?.id ?? null));
  }
  function move(e: ReactPointerEvent<SVGSVGElement>) {
    const g = gesture.current;
    if (g?.kind === "pan") {
      setCamera((c) => ({
        ...c,
        x: g.x + e.clientX - g.start.x,
        y: g.y + e.clientY - g.start.y,
      }));
      return;
    }
    if (measuring || measures.dragging()) {
      measures.move(point(e), e.altKey);
      return;
    }
    const raw = point(e),
      p = snapAt(raw);
    if (first) setCursor(p);
    if (!g || blocked) return;
    const r = g.original;
    if (g.kind === "move") {
      if (
        !g.moved &&
        Math.hypot(raw.x - g.start.x, raw.y - g.start.y) * camera.scale < 3
      )
        return;
      g.moved = true;
      // Snap the translated reference corner, retaining exact fractional coordinates on cancel.
      const q = snapAt({
        x: r.x + raw.x - g.start.x,
        y: r.y + raw.y - g.start.y,
      });
      setForm(formOf({ ...r, x: q.x, y: q.y }));
    } else {
      setForm(formOf(resizeRoofCorner(r, g.corner!, p)));
    }
  }
  function startGesture(
    e: ReactPointerEvent<SVGElement>,
    r: Roof,
    kind: "move" | "resize",
    corner?: number,
  ) {
    if (blocked || dirty || measuring || measures.hasSelected || e.button !== 0)
      return;
    e.preventDefault();
    e.stopPropagation();
    const rect = svg.current!.getBoundingClientRect();
    gesture.current = {
      kind,
      start: {
        x: (e.clientX - rect.left - camera.x) / camera.scale,
        y: (e.clientY - rect.top - camera.y) / camera.scale,
      },
      original: r,
      corner,
      draftBefore: form,
    };
    svg.current!.setPointerCapture(e.pointerId);
  }
  async function finish(e: ReactPointerEvent<SVGSVGElement>) {
    if (measures.dragging()) {
      const box = e.currentTarget.getBoundingClientRect();
      measures.up(
        point(e),
        e.altKey,
        e.clientX >= box.left &&
          e.clientX <= box.right &&
          e.clientY >= box.top &&
          e.clientY <= box.bottom,
      );
      return;
    }
    const g = gesture.current;
    gesture.current = null;
    setPanning(false);
    if (g?.kind === "move" && !g.moved) {
      chooseAt(g.start);
      return;
    }
    if (g && g.kind !== "pan") await apply();
  }
  function newRoof() {
    request(() => {
      clear();
      setCreating(true);
    });
  }
  function zoom(factor: number) {
    setCamera((c) => {
      const scale = Math.max(0.000001, Math.min(0.12, c.scale * factor));
      const x = size.width / 2,
        y = size.height / 2;
      return {
        scale,
        x: x - ((x - c.x) * scale) / c.scale,
        y: y - ((y - c.y) * scale) / c.scale,
      };
    });
  }
  function frame() {
    const metrics = document.createElement("canvas").getContext("2d")!;
    metrics.font = labelFont(16, LABEL_REFERENCE_SCALE);
    const list = roofs.length
      ? roofs.flatMap((r) => {
          const { titleY } = roofDrawing(r);
          const width =
            metrics.measureText(r.name).width / LABEL_REFERENCE_SCALE;
          const height = labelSpacing(18, 1);
          return [
            roofBounds(r),
            {
              x: r.x + r.width / 2 - width / 2,
              y: titleY - height / 2,
              width,
              height,
            },
          ];
        })
      : doc.model.walls
          .filter((w) => w.floorId === floor.id)
          .map((w) => bounds(w, doc.project.base.width));
    for (const m of doc.model.measurements.filter(
      (m) => m.mode === "roof" && m.floorId === floor.id,
    )) {
      const line = measurementGeometry(m),
        points = [m.a, m.b, line.a, line.b];
      const x = Math.min(...points.map((p) => p.x)),
        y = Math.min(...points.map((p) => p.y));
      list.push({
        x,
        y,
        width: Math.max(...points.map((p) => p.x)) - x,
        height: Math.max(...points.map((p) => p.y)) - y,
      });
    }
    if (!list.length) {
      setCamera({ x: 120, y: 100, scale: 0.012 });
      return;
    }
    const x = Math.min(...list.map((b) => b.x)),
      y = Math.min(...list.map((b) => b.y)),
      right = Math.max(...list.map((b) => b.x + b.width)),
      bottom = Math.max(...list.map((b) => b.y + b.height));
    const scale = Math.max(
      0.000001,
      Math.min(
        0.12,
        (size.width - 100) / Math.max(right - x, 100),
        (size.height - 100) / Math.max(bottom - y, 100),
      ),
    );
    setCamera({
      x: (size.width - (right - x) * scale) / 2 - x * scale,
      y: (size.height - (bottom - y) * scale) / 2 - y * scale,
      scale,
    });
  }
  const visible = roofs.filter((r) => r.id !== form?.id);
  if (parsed?.roof) visible.push(parsed.roof);
  const roofDrawings = visible.map(roofDrawing);
  const errors = parsed?.errors ?? {};
  function field(
    key: "name" | "width" | "depth" | "height" | "pitch" | "description",
    label: string,
  ) {
    return (
      <label className={ui.field}>
        {label}
        <input
          aria-label={label}
          value={form![key]}
          inputMode={
            key === "name" || key === "description" ? "text" : "decimal"
          }
          disabled={blocked}
          aria-invalid={!!errors[key]}
          aria-describedby={errors[key] ? `roof-${key}-error` : undefined}
          onChange={(e) => update({ [key]: e.target.value })}
        />
        {errors[key] && (
          <span id={`roof-${key}-error`} className={styles.error}>
            {errors[key]}
          </span>
        )}
      </label>
    );
  }
  return (
    <div
      className={styles.editor}
      style={{ display: active ? undefined : "none" }}
      inert={!active}
    >
      {active &&
        toolbar &&
        createPortal(
          <div
            className={styles.toolbar}
            role="group"
            aria-label="Ferramentas de telhado"
          >
            <button
              className={`${ui.iconText} ${ui.toolButton} ${!creating && !measuring ? ui.active : ""}`}
              aria-label="Selecionar"
              title="Selecionar"
              data-tooltip="Selecionar"
              onClick={() =>
                request(() => {
                  clear();
                })
              }
              aria-pressed={!creating && !measuring}
            >
              <Icon name="select" />
              <span className={ui.toolButtonLabel}>Selecionar</span>
            </button>
            <button
              className={`${ui.iconText} ${ui.toolButton} ${creating ? ui.active : ""}`}
              aria-label="Criar telhado"
              title="Criar telhado"
              data-tooltip="Criar telhado"
              disabled={blocked}
              onClick={newRoof}
              aria-pressed={creating}
            >
              <Icon name="roof" />
              <span className={ui.toolButtonLabel}>Criar telhado</span>
            </button>
            <button
              className={`${ui.iconText} ${ui.toolButton} ${measuring ? ui.active : ""}`}
              aria-label="Medida"
              title="Medida"
              data-tooltip="Medida"
              disabled={blocked}
              aria-pressed={measuring}
              onClick={() =>
                request(() => {
                  setCreating(false);
                  setMeasuring(true);
                  measures.enter(selected ?? undefined);
                })
              }
            >
              <Icon name="measure" />
              <span className={ui.toolButtonLabel}>Medida</span>
            </button>
            <label>
              <input
                type="checkbox"
                checked={references}
                onChange={(e) => setReferences(e.target.checked)}
              />
              Paredes e laje de referência
            </label>
          </div>,
          toolbar,
        )}
      <div className={styles.canvasArea} ref={host} data-roof-canvas-area>
        <svg
          ref={svg}
          className={styles.canvas}
          aria-label="Planta dos telhados"
          data-testid="roof-canvas"
          tabIndex={0}
          viewBox={`${-camera.x / camera.scale} ${-camera.y / camera.scale} ${size.width / camera.scale} ${size.height / camera.scale}`}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={begin}
          onPointerMove={move}
          onPointerUp={(e) => void finish(e)}
          onPointerCancel={() => {
            measures.cancel();
            const g = gesture.current;
            if (g && g.kind !== "pan") setForm(g.draftBefore);
            gesture.current = null;
            setPanning(false);
          }}
          onWheel={(e) => {
            const rect = e.currentTarget.getBoundingClientRect(),
              x = e.clientX - rect.left,
              y = e.clientY - rect.top;
            setCamera((c) => {
              const scale = Math.max(
                0.000001,
                Math.min(0.12, c.scale * (e.deltaY > 0 ? 0.9 : 1.1)),
              );
              return {
                scale,
                x: x - ((x - c.x) * scale) / c.scale,
                y: y - ((y - c.y) * scale) / c.scale,
              };
            });
          }}
        >
          <defs>
            <pattern
              id="roof-grid"
              width={gridStep}
              height={gridStep}
              patternUnits="userSpaceOnUse"
            >
              <path
                d={`M ${gridStep} 0 L 0 0 0 ${gridStep}`}
                fill="none"
                stroke="#e6eae3"
                strokeWidth={1 / camera.scale}
              />
            </pattern>
          </defs>
          <rect
            x={-camera.x / camera.scale}
            y={-camera.y / camera.scale}
            width={size.width / camera.scale}
            height={size.height / camera.scale}
            fill="url(#roof-grid)"
          />
          <g
            stroke="#c3cec5"
            strokeWidth={1 / camera.scale}
            pointerEvents="none"
          >
            <line
              x1={0}
              x2={0}
              y1={-camera.y / camera.scale}
              y2={(size.height - camera.y) / camera.scale}
            />
            <line
              y1={0}
              y2={0}
              x1={-camera.x / camera.scale}
              x2={(size.width - camera.x) / camera.scale}
            />
          </g>
          {references && (
            <g opacity=".3" pointerEvents="none">
              {doc.model.slabs
                .filter((r) => r.floorId === floor.id)
                .map((r) => (
                  <path
                    key={r.id}
                    d={[r.contour, ...r.openings.map((o) => o.contour)]
                      .map(
                        (r) => `M${r.map((p) => `${p.x},${p.y}`).join("L")}Z`,
                      )
                      .join("")}
                    fill="#afbdc9"
                    fillRule="evenodd"
                    stroke="#677b86"
                    strokeWidth={1 / camera.scale}
                  />
                ))}
              {doc.model.walls
                .filter((w) => w.floorId === floor.id)
                .map((w) => (
                  <rect
                    key={w.id}
                    {...bounds(w, doc.project.base.width)}
                    fill="#708474"
                  />
                ))}
            </g>
          )}
          {roofDrawings.map(({ roof: r, faces, arrows }) => {
            const selectedHere = form?.id === r.id;
            const [lightFill, darkFill, outline] =
              r.covering?.type === "fiber-cement"
                ? ["#bcbdb9", "#a6a7a3", "#7b7c77"]
                : r.covering?.type === "metal"
                  ? ["#c6cfd4", "#a8b5bd", "#74838c"]
                  : ["#d9b39a", "#c78e70", "#825b43"];
            return (
              <g
                key={r.id}
                data-roof-id={r.id}
                pointerEvents={
                  measuring || measures.hasSelected ? "none" : undefined
                }
              >
                {faces.map((f) => (
                  <Fragment key={f.side}>
                    <polygon
                      points={f.points.map((p) => `${p.x},${p.y}`).join(" ")}
                      fill={
                        f.side === "left" || f.side === "top"
                          ? lightFill
                          : darkFill
                      }
                      fillOpacity=".8"
                      stroke={selectedHere ? "#305b42" : outline}
                      strokeWidth={(selectedHere ? 2 : 1) / camera.scale}
                      onPointerDown={(e) => {
                        if (selectedHere) startGesture(e, r, "move");
                      }}
                    />
                    <RoofCoverPattern roof={r} face={f} scale={camera.scale} />
                  </Fragment>
                ))}
                <rect
                  x={r.x}
                  y={r.y}
                  width={r.width}
                  height={r.depth}
                  fill="none"
                  stroke="#486954"
                  strokeDasharray={`${5 / camera.scale} ${4 / camera.scale}`}
                  strokeWidth={1 / camera.scale}
                  pointerEvents="none"
                />

                {arrows.map((a) => (
                  <g
                    key={a.side}
                    data-roof-arrow={a.side}
                    pointerEvents="none"
                    stroke="#4a3227"
                    strokeWidth={1.5 / camera.scale}
                  >
                    <line x1={a.x} y1={a.y} x2={a.tip.x} y2={a.tip.y} />
                    <path
                      d={`M${a.head.map((p) => `${p.x},${p.y}`).join("L")}`}
                      fill="none"
                    />
                  </g>
                ))}
                {selectedHere &&
                  !blocked &&
                  !dirty &&
                  [
                    [r.x, r.y],
                    [r.x + r.width, r.y],
                    [r.x + r.width, r.y + r.depth],
                    [r.x, r.y + r.depth],
                  ].map(([x, y], i) => (
                    <rect
                      key={i}
                      x={x - 5 / camera.scale}
                      y={y - 5 / camera.scale}
                      width={10 / camera.scale}
                      height={10 / camera.scale}
                      fill="#fff"
                      stroke="#305b42"
                      strokeWidth={1.5 / camera.scale}
                      onPointerDown={(e) => startGesture(e, r, "resize", i)}
                    />
                  ))}
                {selectedHere && (
                  <circle
                    cx={r.x}
                    cy={r.y}
                    r={3 / camera.scale}
                    fill="#305b42"
                    pointerEvents="none"
                  />
                )}
              </g>
            );
          })}
          <g pointerEvents="none">
            {roofDrawings.map(({ roof: r, titleY }) => (
              <text
                key={r.id}
                data-roof-label={r.id}
                x={r.x + r.width / 2}
                y={titleY}
                textAnchor="middle"
                dominantBaseline="middle"
                fontFamily={DRAWING_FONT_FAMILY}
                fontSize={labelFontSize(16, 1)}
                fontWeight="400"
                fill="#203b2b"
                pointerEvents="none"
              >
                {r.name}
              </text>
            ))}
          </g>
          {form && !parsed?.roof && (
            <rect
              x={form.x}
              y={form.y}
              width={previewDimension(form.width)}
              height={previewDimension(form.depth)}
              fill="none"
              stroke="#b56333"
              strokeWidth={2 / camera.scale}
              strokeDasharray={`${6 / camera.scale} ${4 / camera.scale}`}
            />
          )}
          {form &&
            form.kind === "shed" &&
            (!original || dirty) &&
            roofSides.map((side) => {
              const w = previewDimension(form.width),
                d = previewDimension(form.depth);
              if (!Number.isFinite(w) || !Number.isFinite(d)) return null;
              const a =
                side === "left"
                  ? [form.x, form.y, form.x, form.y + d]
                  : side === "right"
                    ? [form.x + w, form.y, form.x + w, form.y + d]
                    : side === "top"
                      ? [form.x, form.y, form.x + w, form.y]
                      : [form.x, form.y + d, form.x + w, form.y + d];
              return (
                <line
                  key={side}
                  x1={a[0]}
                  y1={a[1]}
                  x2={a[2]}
                  y2={a[3]}
                  stroke={form.orientation === side ? "#1c6d42" : "#b37d24"}
                  strokeWidth={6 / camera.scale}
                  opacity=".6"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    if (!blocked) update({ orientation: side });
                  }}
                />
              );
            })}
          {form &&
            highlight &&
            (() => {
              const w = previewDimension(form.width),
                d = previewDimension(form.depth);
              const a =
                highlight === "left"
                  ? [form.x, form.y, form.x, form.y + d]
                  : highlight === "right"
                    ? [form.x + w, form.y, form.x + w, form.y + d]
                    : highlight === "top"
                      ? [form.x, form.y, form.x + w, form.y]
                      : [form.x, form.y + d, form.x + w, form.y + d];
              return a.every(Number.isFinite) ? (
                <line
                  x1={a[0]}
                  y1={a[1]}
                  x2={a[2]}
                  y2={a[3]}
                  stroke="#315fbb"
                  strokeWidth={5 / camera.scale}
                  pointerEvents="none"
                />
              ) : null;
            })()}
          {first && cursor && (
            <g pointerEvents="none">
              <rect
                x={Math.min(first.x, cursor.x)}
                y={Math.min(first.y, cursor.y)}
                width={Math.abs(first.x - cursor.x)}
                height={Math.abs(first.y - cursor.y)}
                fill="#c78e7044"
                stroke="#80533c"
                strokeWidth={2 / camera.scale}
              />
              <text
                x={cursor.x}
                y={cursor.y - 12 / camera.scale}
                fontSize={13 / camera.scale}
              >
                {display(Math.abs(first.x - cursor.x))} ×{" "}
                {display(Math.abs(first.y - cursor.y))} cm
              </text>
            </g>
          )}
          {measures.layer}
        </svg>
        <div className={`${ui.canvasBottom} ${styles.bottom}`}>
          <p className={styles.hint} role="status">
            {[
              viewError,
              measures.hint,
              creating && !form
                ? first
                  ? "Marque o canto oposto da base."
                  : "Marque o primeiro canto da base."
                : snapped && !measuring
                  ? "Encaixe na parede"
                  : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className={ui.zoom} role="group" aria-label="Zoom dos telhados">
            <button
              disabled={s.busy}
              className={ui.iconButton}
              title="Reduzir zoom"
              aria-label="Reduzir zoom"
              data-tooltip="Reduzir zoom"
              onClick={() => zoom(1 / 1.2)}
            >
              <Icon name="minus" />
            </button>
            <span>{Math.round((camera.scale / 0.012) * 100)}%</span>
            <button
              disabled={s.busy}
              className={ui.iconButton}
              title="Ampliar zoom"
              aria-label="Ampliar zoom"
              data-tooltip="Ampliar zoom"
              onClick={() => zoom(1.2)}
            >
              <Icon name="plus" />
            </button>
            <button disabled={s.busy} className={ui.iconText} onClick={frame}>
              <Icon name="fit" /> Enquadrar
            </button>
          </div>
        </div>
      </div>
      {s.propertiesCollapsed ? (
        <button
          className={`${ui.reopen} ${ui.iconText}`}
          onClick={() => s.setPropertiesCollapsed(false)}
        >
          Propriedades <Icon name="left" />
        </button>
      ) : measuring || measures.hasSelected ? (
        measures.panel
      ) : (
        <aside
          className={`${ui.properties} ${styles.panel}`}
          aria-label="Propriedades do telhado"
        >
          <div className={ui.panelTitle}>
            <span>PROPRIEDADES DO TELHADO</span>
            <button
              className={ui.iconButton}
              aria-label="Recolher propriedades"
              title="Recolher propriedades"
              data-tooltip="Recolher propriedades"
              onClick={() => s.setPropertiesCollapsed(true)}
            >
              <Icon name="right" />
            </button>
          </div>
          <h2>
            {form ? (original ? original.name : "Novo telhado") : "Telhados"}
          </h2>
          <p className={ui.muted}>{floor.name}</p>
          <label className={ui.field}>
            Telhado selecionado
            <select
              aria-label="Telhado selecionado"
              value={selected ?? ""}
              onChange={(e) => {
                const id = e.target.value || null;
                request(() => select(id));
              }}
            >
              <option value="">Selecione</option>
              {roofs.map((r, i) => (
                <option key={r.id} value={r.id}>
                  {r.name} · {i + 1}
                </option>
              ))}
            </select>
          </label>
          {!form && (
            <p>
              {creating
                ? "Delimite uma base retangular no desenho."
                : "Selecione um telhado ou crie uma base retangular. Telhados sobrepostos permanecem independentes."}
            </p>
          )}
          {form && (
            <>
              <section
                className={ui.propertyGroup}
                aria-label="Identificação e base"
              >
                <h3>Identificação e base</h3>
                {field("name", "Nome do telhado")}
                <div className={styles.fields}>
                  {field("width", "Comprimento da base (cm)")}
                  {field("depth", "Largura da base (cm)")}
                </div>
                <small>
                  Canto de referência marcado no desenho: {display(form.x)},{" "}
                  {display(form.y)} cm.
                </small>
              </section>
              <section className={ui.propertyGroup} aria-label="Cobertura">
                <h3>Cobertura</h3>
                <label className={ui.field} tabIndex={-1}>
                  Tipo de cobertura
                  <select
                    ref={coverTypeInput}
                    aria-label="Tipo de cobertura"
                    value={form.coverType}
                    disabled={blocked}
                    onChange={(e) =>
                      update({ coverType: e.target.value as Form["coverType"] })
                    }
                  >
                    <option value="">Não informado</option>
                    {roofCoverTypes.map((type) => (
                      <option key={type} value={type}>
                        {roofCoverLabels[type]}
                      </option>
                    ))}
                  </select>
                </label>
                {field("description", "Modelo/descrição da cobertura")}
              </section>
              <section
                className={ui.propertyGroup}
                aria-label="Geometria do telhado"
              >
                <h3>Geometria</h3>
                <label className={ui.field}>
                  Tipo de telhado
                  <select
                    aria-label="Tipo de telhado"
                    value={form.kind}
                    disabled={blocked}
                    aria-invalid={!!errors.kind}
                    aria-describedby={
                      errors.kind ? "roof-kind-error" : undefined
                    }
                    onChange={(e) => {
                      const kind = e.target.value as Form["kind"];
                      update({
                        kind,
                        orientation: kind === "hip" ? "auto" : "",
                      });
                    }}
                  >
                    <option value="">Escolha o tipo</option>
                    <option value="shed">1 água</option>
                    <option value="gable">2 águas</option>
                    <option value="hip">4 águas</option>
                  </select>
                  {errors.kind && (
                    <span id="roof-kind-error" className={styles.error}>
                      {errors.kind}
                    </span>
                  )}
                </label>
                {form.kind === "shed" && (
                  <fieldset
                    className={styles.directionField}
                    disabled={blocked}
                  >
                    <legend>Lado baixo</legend>
                    <div className={styles.directionOptions}>
                      {roofSides.map((side) => (
                        <button
                          key={side}
                          aria-pressed={form.orientation === side}
                          onClick={() => update({ orientation: side })}
                        >
                          {roofSideNames[side]}
                        </button>
                      ))}
                    </div>
                    <small>Escolha aqui ou na planta.</small>
                  </fieldset>
                )}
                {form.kind === "gable" && (
                  <label>
                    Direção da cumeeira
                    <select
                      aria-label="Direção da cumeeira"
                      value={form.orientation}
                      disabled={blocked}
                      aria-invalid={!!errors.orientation}
                      onChange={(e) =>
                        update({
                          orientation: e.target.value as Form["orientation"],
                        })
                      }
                    >
                      <option value="">Escolha a direção</option>
                      <option value="x">Horizontal (X)</option>
                      <option value="y">Vertical (Y)</option>
                    </select>
                  </label>
                )}
                {form.kind !== "hip" && errors.orientation && (
                  <p className={styles.error} role="status">
                    {errors.orientation}
                  </p>
                )}
                <div className={styles.fields}>
                  {field("height", "Altura de referência (cm)")}
                  {field("pitch", "Inclinação (%)")}
                </div>
                <small>
                  Altura relativa ao pavimento na linha baixa da base, antes dos
                  beirais.
                </small>
              </section>
              <fieldset className={ui.propertyGroup} disabled={blocked}>
                <legend>Beirais por lado (cm)</legend>
                <div className={styles.pairedFields}>
                  {roofSides.map((side) => (
                    <label className={ui.field} key={side}>
                      {roofSideNames[side]}
                      <input
                        aria-label={`Beiral ${roofSideNames[side].toLowerCase()} (cm)`}
                        inputMode="decimal"
                        value={form.eaves[side]}
                        onFocus={() => setHighlight(side)}
                        onBlur={() => setHighlight(null)}
                        onChange={(e) =>
                          update({
                            eaves: { ...form.eaves, [side]: e.target.value },
                          })
                        }
                        aria-invalid={!!errors[side]}
                        aria-describedby={
                          errors[side] ? `roof-${side}-error` : undefined
                        }
                      />
                      {errors[side] && (
                        <span
                          id={`roof-${side}-error`}
                          className={styles.error}
                        >
                          {errors[side]}
                        </span>
                      )}
                    </label>
                  ))}
                </div>
                <label>
                  Valor para os quatro lados (cm)
                  <input
                    aria-label="Valor para os quatro beirais (cm)"
                    inputMode="decimal"
                    value={allEaves}
                    onChange={(e) => setAllEaves(e.target.value)}
                  />
                </label>
                <button
                  onClick={() => {
                    try {
                      if (cm(allEaves) < 0)
                        throw new Error("Informe um beiral não negativo.");
                      update({
                        eaves: {
                          left: allEaves,
                          right: allEaves,
                          top: allEaves,
                          bottom: allEaves,
                        },
                      });
                    } catch (e) {
                      setMessage(e instanceof Error ? e.message : String(e));
                    }
                  }}
                >
                  Aplicar aos quatro lados
                </button>
              </fieldset>
              <p>
                Beirais são extensões horizontais. Bordas podem ficar em alturas
                diferentes.
              </p>
              {errors.geometry && (
                <p className={styles.error} role="alert">
                  {errors.geometry}
                </p>
              )}
              <div className={styles.commitActions}>
                <button
                  className={ui.propertyApply}
                  disabled={blocked || !parsed?.roof || !dirty}
                  onClick={() => void apply()}
                >
                  {original ? "Aplicar alterações" : "Criar telhado"}
                </button>
                <div className={styles.secondaryActions}>
                  <button
                    disabled={sending}
                    onClick={() => {
                      setForm(original ? formOf(original) : null);
                      setCreating(false);
                      setMessage("");
                    }}
                  >
                    Cancelar
                  </button>
                  {original && (
                    <>
                      <button
                        className={ui.iconButton}
                        aria-label="Girar 90°"
                        title="Girar 90°"
                        data-tooltip="Girar 90°"
                        disabled={blocked || !parsed?.roof}
                        onClick={() => {
                          if (parsed?.roof)
                            setForm({
                              ...formOf(rotateRoof(parsed.roof)),
                              ...(form.initialBudget
                                ? { initialBudget: form.initialBudget }
                                : {}),
                            });
                        }}
                      >
                        <Icon name="rotate" />
                      </button>
                      <button
                        className={ui.iconButton}
                        aria-label="Duplicar"
                        title="Duplicar"
                        data-tooltip="Duplicar"
                        disabled={blocked}
                        onClick={() =>
                          request(() => {
                            setSelected(null);
                            setForm({
                              ...formOf({
                                ...structuredClone(original),
                                id: crypto.randomUUID(),
                                name: `${original.name.slice(0, 90)} (cópia)`,
                              }),
                              ...(original.budget
                                ? {
                                    initialBudget: structuredClone(
                                      original.budget,
                                    ),
                                  }
                                : {}),
                            });
                            setCreating(true);
                          })
                        }
                      >
                        <Icon name="copy" />
                      </button>
                      <button
                        className={`${ui.iconButton} ${ui.danger} ${styles.deleteAction}`}
                        aria-label="Excluir"
                        title="Excluir"
                        data-tooltip="Excluir"
                        disabled={blocked}
                        onClick={() =>
                          request(() => {
                            const st = useStore.getState();
                            if (st.doc) {
                              void st.commit(
                                setRoof(st.doc, null, original.id),
                                "roof",
                              );
                              clear();
                            }
                          })
                        }
                      >
                        <Icon name="delete" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              <section
                className={ui.propertyGroup}
                aria-label="Prévia de perfil"
              >
                <h3>Prévia de perfil</h3>
                <div className={styles.profileControls}>
                  <label>
                    Direção do perfil
                    <select
                      aria-label="Direção do perfil"
                      value={axis}
                      onChange={(e) => setAxis(e.target.value as "x" | "y")}
                    >
                      <option value="x">X</option>
                      <option value="y">Y</option>
                    </select>
                  </label>
                  <button
                    aria-pressed={inverted}
                    onClick={() => setInverted((v) => !v)}
                  >
                    Inverter observação
                  </button>
                </div>
                <p>
                  Observando de{" "}
                  {axis === "x"
                    ? inverted
                      ? "Y positivo"
                      : "Y negativo"
                    : inverted
                      ? "X positivo"
                      : "X negativo"}
                  . Projeção lateral sem corte.
                </p>
                {parsed?.roof ? (
                  <Profile roof={parsed.roof} axis={axis} inverted={inverted} />
                ) : (
                  <p>
                    Preencha os parâmetros válidos para visualizar o perfil.
                  </p>
                )}
              </section>
            </>
          )}
          {message && (
            <p className={styles.error} role="alert">
              {message}
            </p>
          )}
          <details>
            <summary>Como usar o editor</summary>
            <p>
              A base do telhado aparece tracejada; a cobertura, preenchida. As
              setas indicam o sentido da queda. Paredes e laje de referência
              podem ser ocultadas na barra de ferramentas.
            </p>
            <p>
              Para criar um telhado, marque os dois cantos opostos da base e
              preencha suas propriedades. Confirme em Criar telhado. Ao editar,
              use Aplicar alterações para confirmar ou Cancelar para descartar
              os ajustes.
            </p>
            <p>
              Clique para selecionar; arraste o telhado para mover e as alças
              para redimensionar. O encaixe na parede é indicado durante a
              interação. Telhados sobrepostos permanecem independentes.
            </p>
            <p>
              Roda do mouse: zoom. Botão do meio ou direito + arraste: navegar.
              Os controles no canto inferior direito também permitem ampliar,
              reduzir e enquadrar os telhados.
            </p>
          </details>
        </aside>
      )}
      {measures.menu}
      <dialog
        ref={dialog}
        className={styles.dialog}
        onCancel={(e) => {
          e.preventDefault();
          setContinuation(null);
          setChoices([]);
        }}
      >
        {continuation ? (
          <>
            <h2>Alterações do telhado</h2>
            <p>Há parâmetros ainda não confirmados.</p>
            {!parsed?.roof && <p>Corrija os campos inválidos para aplicar.</p>}
            <div className={styles.actions}>
              <button
                disabled={blocked || !parsed?.roof}
                onClick={() => {
                  void (async () => {
                    if (await apply(true)) {
                      const action = continuation;
                      setContinuation(null);
                      action();
                    }
                  })();
                }}
              >
                Aplicar e continuar
              </button>
              <button
                disabled={sending}
                onClick={() => {
                  const action = continuation;
                  clear();
                  setContinuation(null);
                  action();
                }}
              >
                Descartar e continuar
              </button>
              <button disabled={sending} onClick={() => setContinuation(null)}>
                Continuar editando
              </button>
            </div>
          </>
        ) : (
          <>
            <h2>Escolha o telhado</h2>
            {choices.map((r) => (
              <button key={r.id} onClick={() => select(r.id)}>
                {r.name} · {roofs.findIndex((n) => n.id === r.id) + 1}
              </button>
            ))}
            <button onClick={() => setChoices([])}>Cancelar</button>
          </>
        )}
      </dialog>
    </div>
  );
}
