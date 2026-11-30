import {
  ConstructionGeometry,
  LegendSample,
  Miniature,
  constructionLegend,
  type Camera,
  type Layers,
} from "./construction-drawing";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { display, type LocalProject, type Wall } from "../domain/project";
import {
  useCourseDisplayComposition,
  useEditingProject,
  useStore,
} from "../state/store";
import { Icon } from "../ui/Icon";
import app from "../ui/App.module.css";
import styles from "./WallConstruction.module.css";
import {
  constructionHits,
  wallConstruction,
  type ConstructionElement,
} from "./wall-construction";

function WallDrawing({
  doc,
  wall,
  layers,
  active,
  course,
  setCourse,
  selected,
  select,
  flipped,
  setFlipped,
  projection,
}: {
  doc: LocalProject;
  wall: Wall;
  layers: Layers;
  active: boolean;
  course: number;
  setCourse: (n: number) => void;
  selected: string | null;
  select: (id: string | null) => void;
  flipped: boolean;
  setFlipped: (value: boolean) => void;
  projection: ReturnType<typeof wallConstruction>;
}) {
  const busy = useStore((s) => s.busy);
  const mode = useStore((s) => s.mode);
  const host = useRef<HTMLDivElement>(null),
    svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [camera, setCamera] = useState<Camera | null>(null);
  const [choices, setChoices] = useState<ConstructionElement[]>([]);
  const drag = useRef<{ x: number; y: number; camera: Camera } | null>(null);
  const space = useRef(false);
  useEffect(() => {
    setCamera(null);
  }, [projection.span, projection.height, projection.selectedFrom]);
  const labelMargin = Math.max(
    180,
    ...projection.openings.map(
      (o) => `${o.label} topo ${display(o.top)} cm`.length * 5.8 + 32,
    ),
  );
  const fit = () => {
    const scale = Math.max(
      0.000001,
      Math.min(
        (size.width - 60 - labelMargin) / projection.span,
        (size.height - 95) / projection.height,
        0.12,
      ),
    );
    return {
      scale,
      x: 60 + (size.width - 60 - labelMargin - projection.span * scale) / 2,
      y: (size.height + projection.height * scale) / 2,
    };
  };
  const c = camera ?? fit();
  const zoom = (factor: number) => {
    setCamera((previous) => {
      const old = previous ?? c;
      const scale = Math.max(0.000001, Math.min(0.12, old.scale * factor));
      return {
        scale,
        x: size.width / 2 - ((size.width / 2 - old.x) * scale) / old.scale,
        y: size.height / 2 - ((size.height / 2 - old.y) * scale) / old.scale,
      };
    });
    setChoices([]);
  };
  const visible = projection.elements.filter((e) => layers[e.layer]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ width, height });
    });
    if (host.current) observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (active) {
      setChoices([]);
      svg.current?.focus();
    } else {
      drag.current = null;
      space.current = false;
    }
  }, [active]);
  useEffect(() => {
    setChoices([]);
  }, [layers, doc]);
  useEffect(() => {
    const node = svg.current;
    if (!node || !active) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = node.getBoundingClientRect(),
        px = e.clientX - r.left,
        py = e.clientY - r.top;
      setCamera((previous) => {
        const old = previous ?? c,
          scale = Math.max(
            0.000001,
            Math.min(0.12, old.scale * (e.deltaY < 0 ? 1.12 : 1 / 1.12)),
          );
        return {
          scale,
          x: px - ((px - old.x) * scale) / old.scale,
          y: py - ((py - old.y) * scale) / old.scale,
        };
      });
    };
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, [active, c]);
  return (
    <div className={styles.main}>
      <div className={styles.toolbar}>
        <button
          className={app.iconText}
          disabled={busy}
          onClick={() => {
            const s = useStore.getState();
            s.choose(wall.id);
            s.inspect({
              wallViewOpen: false,
              groutMode: false,
              groutCell: null,
              channelBand: null,
              component: null,
              preview: null,
            });
          }}
        >
          <Icon name="back" />
          {mode === "plan" ? "Voltar à Planta" : "Voltar à Fiada"}
        </button>
        <button
          aria-pressed={flipped}
          onClick={() => {
            setFlipped(!flipped);
            setChoices([]);
          }}
        >
          Inverter vista
        </button>
      </div>
      <p className={styles.state} role="status">
        {busy
          ? projection.previous
            ? "Recalculando grautes… · desenho anterior"
            : "Processando… · referência da intenção confirmada"
          : doc.generationState.status !== "current"
            ? projection.previous
              ? "Desenho anterior · resultado desatualizado"
              : "Resultado desatualizado · exibindo somente referência da intenção confirmada"
            : !projection.elements.some((e) => e.layer === "masonry")
              ? "Composição indisponível · contorno de referência"
              : "Composição nominal atualizada"}
      </p>
      <div ref={host} className={styles.drawing}>
        <svg
          ref={svg}
          data-testid="wall-construction-drawing"
          data-camera={JSON.stringify(c)}
          tabIndex={0}
          role="img"
          aria-label="Vista construtiva da parede: roda para zoom; botão do meio ou Espaço e arraste para navegar"
          viewBox={`0 0 ${size.width} ${size.height}`}
          onKeyDown={(e) => {
            if (e.code === "Space") {
              e.preventDefault();
              space.current = true;
            }
            if (e.key === "Escape") {
              setChoices([]);
              select(null);
              drag.current = null;
            }
          }}
          onKeyUp={(e) => {
            if (e.code === "Space") space.current = false;
          }}
          onBlur={() => {
            space.current = false;
            drag.current = null;
          }}
          onPointerDown={(e) => {
            if (e.button === 1 || (e.button === 0 && space.current)) {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, camera: c };
            }
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d)
              setCamera({
                ...d.camera,
                x: d.camera.x + e.clientX - d.x,
                y: d.camera.y + e.clientY - d.y,
              });
          }}
          onPointerUp={(e) => {
            if (drag.current) {
              drag.current = null;
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                e.currentTarget.releasePointerCapture(e.pointerId);
              return;
            }
            if (
              e.button !== 0 ||
              space.current ||
              useStore.getState().busy ||
              e.target instanceof SVGTextElement
            )
              return;
            const r = e.currentTarget.getBoundingClientRect();
            const q = (e.clientX - r.left - c.x) / c.scale;
            const hits = constructionHits(
              visible,
              flipped ? projection.span - q : q,
              (c.y - e.clientY + r.top) / c.scale,
              6 / c.scale,
              doc.project.base.width,
            );
            if (hits.length > 1) setChoices(hits);
            else {
              setChoices([]);
              select(hits[0]?.id ?? null);
            }
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <ConstructionGeometry
            doc={doc}
            wall={wall}
            layers={layers}
            course={course}
            selected={selected}
            flipped={flipped}
            projection={projection}
            camera={c}
            size={size}
            onCourse={(n) => {
              if (!busy) {
                setCourse(n);
                select(null);
              }
            }}
          />
        </svg>
        <div
          className={`${app.zoom} ${styles.zoom}`}
          role="group"
          aria-label="Zoom da vista construtiva"
        >
          <button
            disabled={busy}
            title="Reduzir zoom"
            aria-label="Reduzir zoom"
            data-tooltip="Reduzir zoom"
            className={app.iconButton}
            onClick={() => zoom(1 / 1.2)}
          >
            <Icon name="minus" />
          </button>
          <span aria-label="Zoom atual">
            {Math.round((c.scale / 0.012) * 100)}%
          </span>
          <button
            disabled={busy}
            title="Ampliar zoom"
            aria-label="Ampliar zoom"
            data-tooltip="Ampliar zoom"
            className={app.iconButton}
            onClick={() => zoom(1.2)}
          >
            <Icon name="plus" />
          </button>
          <button
            disabled={busy}
            aria-label="Enquadrar parede"
            className={app.iconText}
            onClick={() => {
              setCamera(fit());
              setChoices([]);
            }}
          >
            <Icon name="fit" /> Enquadrar
          </button>
        </div>
        {!!choices.length && (
          <div
            className={styles.choices}
            role="group"
            aria-label="Elementos sobrepostos"
          >
            <strong>Escolha o elemento</strong>
            {choices.map((e, i) => (
              <button
                autoFocus={i === 0}
                disabled={busy}
                key={e.id}
                onClick={() => {
                  select(e.id);
                  setChoices([]);
                }}
              >
                {e.label}
              </button>
            ))}
            <button onClick={() => setChoices([])}>Cancelar seleção</button>
          </div>
        )}
      </div>
      <p className={styles.hint}>
        Roda: zoom · Botão do meio ou Espaço + arraste: navegar · Alturas em
        relação ao piso
      </p>
    </div>
  );
}

export function WallConstructionView() {
  const doc = useEditingProject()!;
  const {
    wallViewId,
    wallViewOpen,
    busy,
    retainedGroutResult,
    course: currentCourse,
  } = useStore();
  const displayComposition = useCourseDisplayComposition();
  const wall = doc.model.walls.find((w) => w.id === wallViewId);
  const [layers, setLayers] = useState<Layers>({
    masonry: true,
    fill: true,
    steel: true,
    labels: true,
  });
  const [selected, select] = useState<string | null>(null);
  const [course, setCourse] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const previousHeight = useRef<number | null>(null);
  const projection = useMemo(
    () =>
      wall
        ? wallConstruction(
            doc,
            wall,
            retainedGroutResult ? displayComposition : null,
          )
        : null,
    [doc, wall, retainedGroutResult, displayComposition],
  );
  useEffect(() => {
    if (wallViewId && !wall) {
      useStore.getState().inspect({ wallViewOpen: false, wallViewId: null });
      useStore
        .getState()
        .notify("A parede consultada não está mais disponível.");
    }
  }, [wallViewId, wall]);
  useEffect(() => {
    setFlipped(false);
    select(null);
    previousHeight.current = null;
  }, [wallViewId]);
  useEffect(() => {
    if (!wallViewOpen || !wall || !projection) return;
    const max = projection.courses;
    if (
      previousHeight.current !== null &&
      projection.height < previousHeight.current &&
      currentCourse > max
    ) {
      setCourse(max);
      useStore
        .getState()
        .notify(`A vista ficou mais baixa. Selecionada a fiada ${max}.`);
    } else setCourse(currentCourse <= max ? currentCourse : 0);
    previousHeight.current = projection.height;
    select(null);
  }, [wallViewOpen, wall, currentCourse, projection]);
  const element = projection?.elements.find(
    (e) => e.id === selected && layers[e.layer],
  );
  const h = doc.project.base.height;
  const choices =
    projection?.elements.filter(
      (e) =>
        layers[e.layer] &&
        course > 0 &&
        (e.course === course ||
          (e.kind === "grout" &&
            e.bottom < course * h &&
            e.top > (course - 1) * h)),
    ) ?? [];
  if (!wall || !projection) return null;
  const number = doc.model.walls.indexOf(wall) + 1;
  return (
    <section
      className={styles.view}
      style={{ display: wallViewOpen ? undefined : "none" }}
      aria-label="Vista construtiva"
      inert={!wallViewOpen}
    >
      <WallDrawing
        key={wall.id}
        doc={doc}
        wall={wall}
        layers={layers}
        active={wallViewOpen}
        course={course}
        setCourse={setCourse}
        selected={element?.id ?? null}
        select={select}
        flipped={flipped}
        setFlipped={setFlipped}
        projection={projection}
      />
      <aside
        className={`${app.properties} ${styles.panel}`}
        aria-label="Inspeção da vista construtiva"
      >
        <h2>Vista construtiva</h2>
        <p>
          <strong>
            {doc.model.floors[0].name} · Parede {number}
          </strong>
          <br />
          Cota do pavimento: {display(doc.model.floors[0].level)} cm
          <br />
          Observação: {flipped ? "sentido invertido" : "coordenadas crescentes"}
        </p>
        <label>
          Parede consultada
          <select
            disabled={busy}
            value={wall.id}
            onChange={(e) => {
              useStore.getState().choose(e.target.value);
              useStore.getState().inspect({ wallViewId: e.target.value });
            }}
          >
            {doc.model.walls.map((w, i) => (
              <option key={w.id} value={w.id}>
                Parede {i + 1} · {display(w.a.x)};{display(w.a.y)} →{" "}
                {display(w.b.x)};{display(w.b.y)} cm
              </option>
            ))}
          </select>
        </label>
        <Miniature
          doc={doc}
          wall={wall}
          flipped={flipped}
          sections={projection.sections}
        />
        {projection.sections.length > 1 && (
          <section aria-label="Paredes na vista">
            <h3>Paredes na vista</h3>
            <ul>
              {projection.sections.map((s) => (
                <li key={s.wallId}>
                  {s.name} ·{" "}
                  {s.profile
                    ? "perfil no encontro"
                    : s.wallId === wall.id
                      ? "selecionada"
                      : "continuidade colinear"}
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className={app.muted}>
          Modelo nominal com elementos internos revelados. Furos e
          preenchimentos são esquemáticos; sem detalhamento de fabricação ou
          comprovação estrutural.
        </p>
        <fieldset>
          <legend>Mostrar</legend>
          {(
            [
              ["masonry", "Alvenaria"],
              ["fill", "Preenchimentos"],
              ["steel", "Ferragens"],
              ["labels", "Identificações"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className={styles.check}>
              <input
                type="checkbox"
                checked={layers[key]}
                onChange={(e) => {
                  setLayers({ ...layers, [key]: e.target.checked });
                  select(null);
                }}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <label>
          Fiada consultada
          <select
            disabled={busy}
            value={course}
            onChange={(e) => {
              setCourse(Number(e.target.value));
              select(null);
            }}
          >
            <option value={0}>Selecione uma fiada…</option>
            {Array.from({ length: projection.courses }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                Fiada {i + 1} · {display(i * h)}–{display((i + 1) * h)} cm
              </option>
            ))}
          </select>
        </label>
        {course > 0 && (
          <p>
            Fiada {course}: {display((course - 1) * h)}–{display(course * h)} cm
            em relação ao piso.
          </p>
        )}
        <button
          disabled={
            busy ||
            !course ||
            !projection.generated ||
            course > (doc.generated?.courses.length ?? 0)
          }
          onClick={() => {
            const s = useStore.getState();
            s.choose(wall.id);
            s.inspect({
              course,
              mode: "course",
              wallViewOpen: false,
              groutMode: false,
              groutCell: null,
              channelBand: null,
              component: null,
              preview: null,
            });
          }}
        >
          Abrir na Fiada
        </button>
        <label>
          Elemento da fiada
          <select
            disabled={busy || !choices.length}
            value={choices.some((e) => e.id === element?.id) ? element!.id : ""}
            onChange={(e) => select(e.target.value || null)}
          >
            <option value="">Selecione um elemento…</option>
            {choices.map((e, i) => (
              <option key={e.id} value={e.id}>
                {i + 1}. {e.label}
              </option>
            ))}
          </select>
        </label>
        {element && (
          <section aria-label="Informações do elemento">
            <h3>{element.label}</h3>
            {element.details.map((text, i) => (
              <p key={i}>{text}</p>
            ))}
          </section>
        )}
        <details className={styles.legend}>
          <summary>Legenda</summary>
          {constructionLegend.map(([kind, label]) => (
            <p key={kind}>
              <LegendSample kind={kind} />
              {label}
            </p>
          ))}
          <p>
            Paredes vizinhas de perfil são identificadas pelo nome na vertical,
            com as mesmas cores das peças frontais. Ponto azul: aço visto de
            ponta. ↔ Continuidade de peça. As faixas de graute têm largura
            gráfica esquemática, sem indicar dimensões físicas de furos. O fundo
            azul identifica a abertura, sem representar vidro ou preenchimento.
          </p>
        </details>
        <section aria-label="Diagnósticos da vista">
          <h3>Diagnósticos</h3>
          {doc.generationState.diagnostics
            .filter(
              (d) =>
                (!d.floorId || d.floorId === doc.viewFloorId) &&
                (d.wallIds.some((id) =>
                  projection.sections.some((s) => s.wallId === id),
                ) ||
                  d.wallIds.length === 0),
            )
            .map((d, i) => (
              <p key={i}>{d.message}</p>
            ))}
        </section>
      </aside>
    </section>
  );
}
