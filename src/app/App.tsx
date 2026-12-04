import { isPlanMeasurement } from "../domain/measurements";
import { WallRoofProperties } from "../editor/WallRoofProperties";
import { ElementPicker } from "./ElementPicker";
import { DrawingExport } from "./drawing-export/DrawingExport";
import { RoomProperties } from "../editor/Rooms";
import { TextProperties, deleteTextSelection } from "../editor/Text";
import { AccountButton, AccountShell } from "./Account";
import {
  ReleaseHistory,
  releaseHistoryHash,
  VersionFooter,
  VersionLink,
} from "./ReleaseHistory";
import { TerrainProperties } from "../editor/Terrain";
import { compassSelectionId } from "../domain/terrain-compass";
import { ReferenceImageProperties } from "../editor/ReferenceImage";
import { FloorControls } from "./Floors";
import { FloorReinforcement } from "./FloorReinforcement";
import { PreferencesDialog } from "./Preferences";
import { MeasurementProperties } from "../editor/Measurements";
import { ObjectCatalog, ImageElementProperties } from "../editor/ImageElements";
import { setImageElement } from "../domain/image-elements";
import { measurementText } from "../domain/measurements";
import {
  resolveFloorReference,
  type FloorReference,
} from "../domain/floor-reference";
import { Quantities } from "./Quantities";
import { Areas } from "./Areas";
import { DuplicateProjectDialog } from "./DuplicateProject";
import { DeleteProjectDialog } from "./DeleteProject";
import { editFloor } from "../domain/floors";
import { FiadaPanel, FiadaToolbar } from "../editor/Fiada";
import { WallConstructionView } from "../editor/WallConstruction";
import { RoofEditor } from "../editor/Roofs";
import { ThreeView } from "../editor/ThreeView";
import { ProjectCameraProvider } from "../editor/useProjectCamera";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Canvas } from "../editor/Canvas";
import { SlabProperties, deleteSlabSelection } from "../editor/Slabs";
import {
  FloorFinishProperties,
  deleteFloorFinishSelection,
} from "../editor/FloorFinishes";
import {
  OpeningProperties,
  OpeningSettingsDialog,
  Diagnostics,
} from "../editor/Openings";
import { removeElement, openingLabel } from "../domain/openings";
import {
  cm,
  createProject,
  display,
  length,
  resizeLength,
  type LocalProject as Project,
  type Tool,
} from "../domain/project";
import { download, importedCopy, readFile } from "../persistence/files";
import { listProjects } from "../persistence/remote";
import { useStore, useEditingProject } from "../state/store";
import styles from "../ui/App.module.css";
import { Icon } from "../ui/Icon";
import { Brand } from "../ui/Brand";

const listingFailure =
  "Não foi possível consultar os projetos. A lista pode estar desatualizada; use Atualizar lista para tentar novamente.";
function Numeric({
  label,
  value,
  commit,
  positive = false,
  disabled = false,
  module,
}: {
  label: string;
  value: number;
  commit: (n: number) => void;
  positive?: boolean;
  disabled?: boolean;
  module?: number;
}) {
  const [text, setText] = useState(display(value));
  const cancelled = useRef(false);
  const [heightOptions, setHeightOptions] = useState<number[]>([]);
  useEffect(() => setText(display(value)), [value]);
  return (
    <label className={styles.field}>
      {label}
      <div className={styles.unitInput}>
        <input
          aria-label={label}
          value={text}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              cancelled.current = true;
              setText(display(value));
              e.currentTarget.blur();
            }
          }}
          onBlur={() => {
            if (cancelled.current) {
              cancelled.current = false;
              return;
            }
            try {
              const n = cm(text);
              if (positive && n <= 0)
                throw new Error("Informe uma medida positiva.");
              if (module && n % module) {
                setHeightOptions(
                  [
                    Math.floor(n / module) * module,
                    Math.ceil(n / module) * module,
                  ].filter((n) => !positive || n > 0),
                );
                setText(display(value));
                return;
              }
              setHeightOptions([]);
              if (n !== value) commit(n);
              setText(display(value));
            } catch (e) {
              useStore.getState().notify((e as Error).message);
              setText(display(value));
            }
          }}
        />
        <span>cm</span>
      </div>
      {!!heightOptions.length && (
        <span>
          Escolha uma altura de fiada:{" "}
          {heightOptions.map((n) => (
            <button
              type="button"
              disabled={disabled}
              key={n}
              onClick={() => {
                commit(n);
                setHeightOptions([]);
              }}
            >
              {display(n)} cm
            </button>
          ))}
        </span>
      )}
    </label>
  );
}
function Properties({
  doc,
  openWallConstruction,
}: {
  doc: Project;
  openWallConstruction: (wallId: string) => void;
}) {
  const wallViewOpen = useStore((s) => s.wallViewOpen);
  const viewTrigger = useRef<HTMLButtonElement>(null);
  const wasViewing = useRef(false);
  const imageDraft = useStore((s) => s.imageDraft);
  const root = useStore((s) => s.doc)!;
  const floorReference = useStore((s) => s.floorReference);
  const selected = useStore((s) => s.select),
    busy = useStore((s) => s.busy),
    readonly = useStore((s) => s.readonly);
  const wall = doc.model.walls.find((w) => w.id === selected),
    floor = doc.model.floors[0],
    disabled = busy || readonly || !!imageDraft;
  const [end, setEnd] = useState<"a" | "b">("b"),
    [alternatives, setAlternatives] = useState<number[]>([]);
  const collapsed = useStore((s) => s.propertiesCollapsed);
  const setCollapsed = useStore((s) => s.setPropertiesCollapsed);
  useEffect(() => setAlternatives([]), [selected]);
  useEffect(() => {
    if (wasViewing.current && !wallViewOpen) viewTrigger.current?.focus();
    wasViewing.current = wallViewOpen;
  }, [wallViewOpen]);
  const updateFloor = (key: "level" | "defaultHeight", n: number) => {
    const root = useStore.getState().doc!;
    try {
      void useStore
        .getState()
        .commit(editFloor(root, floor.id, { [key]: n }), "floor");
    } catch (e) {
      useStore.getState().notify((e as Error).message);
    }
  };
  const setLength = (n: number) => {
    if (!wall) return;
    const module = doc.project.base.width;
    if (n < module) {
      useStore
        .getState()
        .notify(`O comprimento mínimo é ${display(module)} cm.`);
      return;
    }
    if (n % module) {
      setAlternatives([
        Math.floor(n / module) * module,
        Math.ceil(n / module) * module,
      ]);
      return;
    }
    setAlternatives([]);
    void useStore.getState().commit({
      ...doc,
      model: {
        ...doc.model,
        walls: doc.model.walls.map((w) =>
          w.id === wall.id ? resizeLength(w, end, n, module) : w,
        ),
      },
    });
  };
  if (collapsed)
    return (
      <button
        className={`${styles.reopen} ${styles.iconText}`}
        onClick={() => setCollapsed(false)}
      >
        Propriedades <Icon name="left" />
      </button>
    );
  return (
    <aside className={styles.properties} aria-label="Propriedades">
      <div className={styles.panelTitle}>
        <span>
          {wall ? "PROPRIEDADES DA PAREDE" : "PROPRIEDADES DO PAVIMENTO"}
        </span>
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
      {wall ? (
        <>
          <div className={styles.wallHeading}>
            <h2>Parede {doc.model.walls.indexOf(wall) + 1}</h2>
            <button
              ref={viewTrigger}
              className={styles.iconButton}
              aria-label="Ver vista construtiva"
              title="Ver vista construtiva"
              data-tooltip="Ver vista construtiva"
              disabled={busy || !!imageDraft}
              onClick={() => openWallConstruction(wall.id)}
            >
              <Icon name="wallConstruction" />
            </button>
          </div>
          <p className={styles.muted}>Referência pela face externa</p>
          <section
            className={styles.propertyGroup}
            aria-label="Dimensões da parede"
          >
            <h3>Dimensões</h3>
            <label className={styles.field}>
              Extremidade a alterar
              <select
                disabled={disabled}
                aria-label="Extremidade a alterar"
                value={end}
                onChange={(e) => setEnd(e.target.value as "a" | "b")}
              >
                <option value="a">A — início do desenho</option>
                <option value="b">B — final do desenho</option>
              </select>
            </label>
            <Numeric
              key={`${wall.id}-${length(wall)}-${end}`}
              label="Comprimento"
              value={length(wall)}
              commit={setLength}
              positive
              disabled={disabled}
            />
            {!!alternatives.length && (
              <div className={styles.alternatives}>
                <p>Escolha uma medida na malha:</p>
                {alternatives.map((n) => (
                  <button
                    disabled={disabled}
                    key={n}
                    onClick={() => setLength(n)}
                  >
                    {display(n)} cm
                  </button>
                ))}
              </div>
            )}
            <Numeric
              module={doc.project.base.height}
              label="Altura da parede"
              value={wall.height}
              positive
              disabled={disabled}
              commit={(height) =>
                void useStore.getState().commit({
                  ...doc,
                  model: {
                    ...doc.model,
                    walls: doc.model.walls.map((w) =>
                      w.id === wall.id ? { ...w, height } : w,
                    ),
                  },
                })
              }
            />
          </section>
          <WallRoofProperties
            key={`${wall.id}:${JSON.stringify(wall.roofCompletion)}`}
            doc={doc}
            wall={wall}
            disabled={disabled}
          />
          <section className={styles.propertyInfo} aria-label="Dados da parede">
            <div className={styles.measure}>
              <span>Espessura</span>
              <b>{display(doc.project.base.width)} cm</b>
            </div>
            <div className={styles.measure}>
              <span>Orientação</span>
              <b>{wall.a.y === wall.b.y ? "Horizontal" : "Vertical"}</b>
            </div>
          </section>
          <button
            className={styles.danger}
            disabled={disabled}
            onClick={() => {
              void useStore.getState().commit({
                ...doc,
                model: {
                  ...doc.model,
                  walls: doc.model.walls.filter((w) => w.id !== wall.id),
                },
              });
              useStore.getState().choose(null);
            }}
          >
            Excluir parede
          </button>
          {doc.model.openings.some((o) => o.wallId === wall.id) && (
            <p className={styles.note}>
              Excluir esta parede também remove seus{" "}
              {doc.model.openings.filter((o) => o.wallId === wall.id).length}{" "}
              vãos. Desfazer restaura os dependentes.
            </p>
          )}
        </>
      ) : (
        <>
          <h2>{floor.name}</h2>
          <section
            className={styles.propertyGroup}
            aria-label="Identificação do pavimento"
          >
            <label className={styles.field}>
              Nome do pavimento
              <input
                aria-label="Nome do pavimento"
                key={floor.id + floor.name}
                defaultValue={floor.name}
                maxLength={100}
                disabled={disabled}
                onBlur={(e) => {
                  try {
                    void useStore.getState().commit(
                      editFloor(useStore.getState().doc!, floor.id, {
                        name: e.target.value,
                      }),
                      "floor",
                    );
                  } catch (err) {
                    useStore.getState().notify((err as Error).message);
                    e.target.value = floor.name;
                  }
                }}
              />
            </label>
            {root.model.floors.length > 1 && (
              <label className={styles.field}>
                Referência de pavimento
                <select
                  aria-label="Comparar pavimento"
                  title="Comparar pavimento"
                  disabled={busy}
                  value={floorReference}
                  onChange={(e) =>
                    useStore.getState().inspect({
                      floorReference: e.target.value as FloorReference,
                    })
                  }
                >
                  <option value="none">Sem referência</option>
                  {(["below", "above"] as const).map((direction) => {
                    const neighbor = resolveFloorReference(
                      root,
                      doc.viewFloorId,
                      direction,
                    );
                    return (
                      neighbor && (
                        <option key={direction} value={direction}>
                          {direction === "below" ? "Inferior" : "Superior"} —{" "}
                          {neighbor.name} · {display(neighbor.level)} cm
                        </option>
                      )
                    );
                  })}
                </select>
              </label>
            )}
          </section>
          <FloorControls properties />
          <FloorReinforcement key={root.project.id + floor.id} />
          <ReferenceImageProperties key={floor.id} />
          <section
            className={styles.propertyGroup}
            aria-label="Referências verticais do desenho"
          >
            <h3>Referências verticais</h3>
            <Numeric
              label="Cota do pavimento"
              module={doc.project.base.height}
              value={floor.level}
              disabled={disabled}
              commit={(n) => updateFloor("level", n)}
            />
            <Numeric
              module={doc.project.base.height}
              label="Altura de novas paredes"
              value={floor.defaultHeight}
              positive
              disabled={disabled}
              commit={(n) => updateFloor("defaultHeight", n)}
            />
            <p className={styles.note}>
              Valores iniciais de desenho. A altura padrão vale apenas para
              novas paredes.
            </p>
          </section>
        </>
      )}
      <div className={styles.panelFoot}>
        <span>TIJOLO-BASE</span>
        <strong>
          {display(doc.project.base.length)} × {display(doc.project.base.width)}{" "}
          × {display(doc.project.base.height)} cm
        </strong>
        <small>Base única deste projeto</small>
      </div>
      <details>
        <summary>Como usar o editor</summary>
        <p>
          Objetos: escolha no catálogo e clique na Planta. Arraste para mover;
          os quatro cantos preservam a proporção atual. As duas alças quadradas
          ajustam largura ou profundidade separadamente; o controle circular
          externo gira. Ajuste dimensões em cm nas propriedades. Escape cancela.
          Uploads são incorporados ao .ecovit; imagens padrão usam o catálogo do
          aplicativo.
        </p>
        <p>
          Terreno: clique nos pontos livres e no primeiro para fechar. O trecho
          mostra sua medida e atrai direções a cada 45° quando próximo (até 5°),
          indicando o ângulo alinhado. Alt suspende a atração. O terreno mostra
          a área em m². Nas propriedades, escolha a aparência; Ajustar permite
          mover o conjunto ou seus pontos. É o mesmo terreno em todos os
          pavimentos. Ative a rosa dos ventos nas propriedades do terreno. Em
          Selecionar, arraste seu corpo para posicionar, os cantos para mudar o
          tamanho e a alça externa para girar.
        </p>
        <p>
          Imagem: marque um trecho longo de distância conhecida e informe seu
          tamanho em cm. Ajustar libera posição e ângulo; Concluir salva. A
          escala não corrige perspectiva.
        </p>
        <p>
          Clique: selecionar. Arraste o corpo: mover. Arraste uma alça:
          redimensionar.
          <br />
          Roda do mouse: zoom.
          <br />
          Botão do meio + arraste ou Espaço + arraste: navegar.
          <br />
          Esc: cancelar e selecionar.
          <br />
          Delete: excluir seleção.
          <br />
          Ctrl+Z: desfazer.
          <br />
          Ctrl+Y: refazer.
          <br />
          Medida: clique no ponto inicial, no ponto final e depois posicione a
          linha da cota com um terceiro clique. Alt suspende a atração. Arraste
          o corpo para mover ou uma ponta para ajustar.
        </p>
        <p>
          Ambiente: clique dentro de uma região fechada para identificar o
          ambiente e calcular sua área. Renomeie nas propriedades e arraste o
          texto livremente. Marque Desconsiderar das áreas útil e construída
          para jardins e outros espaços que devem exibir 0,00 m². Se entrar em
          revisão, clique no texto para reavaliar o fechamento na referência
          original.
        </p>
        <p>
          Fechamento: dois cliques desenham uma linha, com atração suspensa por
          Alt. Use paredes e linhas ou somente linhas para fechar a área. As
          linhas não acompanham paredes movidas. Esc cancela o segmento; sem
          segmento, sai da ferramenta.
        </p>
        <p>
          Portas e janelas: escolha o tipo nas propriedades. Alternar orientação
          percorre as posições e salva imediatamente. No basculante, o tracejado
          indica a projeção do painel; o movimento é vertical.
        </p>
        <p>
          A e B são o início e o final do desenho. A face externa tracejada
          permanece fixa ao editar o comprimento.
        </p>
      </details>
    </aside>
  );
}
function EditorApp() {
  const wallViewOpen = useStore((s) => s.wallViewOpen);
  const textDraft = useStore((s) => s.textDraft);
  const floorFinishDraft = useStore((s) => s.floorFinishDraft);
  const mode = useStore((s) => s.mode);
  const groutMode = useStore((s) => s.groutMode);
  const selected = useStore((s) => s.select),
    pendingOpening = useStore((s) => s.pendingOpening);
  const editingDoc = useEditingProject();
  const doc = useStore((s) => s.doc),
    storeBusy = useStore((s) => s.busy),
    saving = useStore((s) => s.saving),
    storeOpeningProjectId = useStore((s) => s.openingProjectId),
    readonly = useStore((s) => s.readonly),
    saved = useStore((s) => s.saved),
    message = useStore((s) => s.message);
  const [roofToolbar, setRoofToolbar] = useState<HTMLDivElement | null>(null);
  const [readyProjectId, setReadyProjectId] = useState<string | null>(null);
  const preparingCanvas = !!doc && readyProjectId !== doc.project.id;
  const openingProjectId =
    storeOpeningProjectId ?? (preparingCanvas ? doc.project.id : null);
  const busy = storeBusy || preparingCanvas;
  const homeScroll = useRef(0);
  useLayoutEffect(() => {
    if (doc) return;
    const remember = () => {
      homeScroll.current = window.scrollY;
    };
    remember();
    window.addEventListener("scroll", remember);
    return () => window.removeEventListener("scroll", remember);
  }, [doc]);
  useLayoutEffect(() => {
    if (!openingProjectId) return;
    document.documentElement.dataset.openingProject = "true";
    return () => {
      delete document.documentElement.dataset.openingProject;
    };
  }, [openingProjectId]);
  const [tool, setTool] = useState<Tool>("select"),
    [objectCatalog, setObjectCatalog] = useState(false),
    [settings, setSettings] = useState(false),
    [preferences, setPreferences] = useState(false),
    [diagnostics, setDiagnostics] = useState(false),
    [side, setSide] = useState<1 | -1>(1),
    [creating, setCreating] = useState(false),
    [projects, setProjects] = useState<
      Awaited<ReturnType<typeof listProjects>>
    >([]),
    [name, setName] = useState("Meu projeto"),
    [preset, setPreset] = useState("25"),
    [dimensions, setDimensions] = useState(["25", "12,5", "7"]),
    [formError, setFormError] = useState(""),
    [initialHeight, setInitialHeight] = useState("280"),
    [importing, setImporting] = useState(false),
    [editorName, setEditorName] = useState("");
  const [duplicating, setDuplicating] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const preferencesTrigger = useRef<HTMLButtonElement>(null);
  const [returnPreferencesFocus, setReturnPreferencesFocus] = useState(false);
  useEffect(() => {
    if (returnPreferencesFocus && !busy) {
      preferencesTrigger.current?.focus();
      setReturnPreferencesFocus(false);
    }
  }, [returnPreferencesFocus, busy]);
  const deleteTrigger = useRef<HTMLButtonElement>(null);
  const [fadingProjects, setFadingProjects] = useState<string[]>([]);
  const [incompatibleProject, setIncompatibleProject] = useState<string | null>(
    null,
  );
  useEffect(() => {
    if (incompatibleProject)
      document
        .getElementById(`project-compatibility-${incompatibleProject}`)
        ?.scrollIntoView({ block: "nearest" });
  }, [incompatibleProject]);
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(
    null,
  );
  const changeTool = useCallback((t: Tool) => {
    useStore.getState().inspect({
      floorFinishDraft: null,
      textDraft: null,
      imageDraft: null,
      imageOpacity: null,
      imageRequest: null,
      objectDraft: null,
      terrainDraft: null,
      terrainEditing: false,
    });
    setTool(t);
  }, []);
  const openWallConstruction = (wallId: string) => {
    const s = useStore.getState();
    if (
      s.busy ||
      !s.doc?.model.walls.some(
        (w) => w.id === wallId && w.floorId === s.activeFloorId,
      )
    )
      return;
    changeTool("select");
    s.choose(wallId);
    s.inspect({
      wallViewId: wallId,
      wallViewOpen: true,
      preview: null,
      component: null,
      groutMode: false,
      groutCell: null,
      channelBand: null,
      pendingOpening: null,
      floorFinishDraft: null,
      slabDraft: null,
      slabEditing: false,
    });
  };
  const [listingState, setListingState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const listingRequest = useRef(0);
  const cancelListing = useCallback(() => {
    listingRequest.current++;
  }, []);
  const refreshProjects = useCallback(async () => {
    const request = ++listingRequest.current;
    setListingState("loading");
    try {
      const result = await listProjects();
      if (request !== listingRequest.current) return;
      setProjects(result);
      setListingState("ready");
      if (
        !useStore.getState().doc &&
        useStore.getState().message === listingFailure
      )
        useStore.getState().notify("");
    } catch {
      if (request !== listingRequest.current) return;
      setListingState("error");
      if (!useStore.getState().doc) useStore.getState().notify(listingFailure);
    }
  }, []);
  useEffect(() => {
    if (!doc) {
      setReadyProjectId(null);
      void refreshProjects();
    } else setEditorName(doc.project.name);
    return cancelListing;
  }, [doc, refreshProjects, cancelListing]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) {
        if (
          !(e.target as HTMLElement).closest(
            "input,textarea,select,[contenteditable]",
          ) &&
          (e.key === "Delete" ||
            ((e.ctrlKey || e.metaKey) &&
              ["z", "y"].includes(e.key.toLowerCase())))
        )
          e.preventDefault();
        return;
      }
      if (
        (e.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable]",
        )
      )
        return;
      const s = useStore.getState();
      if (s.wallViewOpen || s.mode === "3d") return;
      if (!s.doc || s.busy || s.readonly) return;
      if (
        (e.ctrlKey || e.metaKey) &&
        ["z", "y"].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
        void s.undo(e.key.toLowerCase() === "y" || e.shiftKey);
      }
      if (
        e.key === "Delete" &&
        useStore.getState().mode === "plan" &&
        s.select
      ) {
        e.preventDefault();
        if (
          s.imageDraft ||
          s.floorFinishDraft ||
          s.slabDraft ||
          s.slabEditing ||
          s.objectDraft ||
          s.terrainDraft ||
          s.terrainEditing
        )
          return;
        if (deleteTextSelection()) return;
        if (s.pendingOpening) s.inspect({ pendingOpening: null });
        else if (s.doc.model.imageElements.some((i) => i.id === s.select)) {
          void s.commit(setImageElement(s.doc, null, s.select), "object");
        } else if (
          s.doc.model.terrain?.compass &&
          compassSelectionId(s.doc.model.terrain) === s.select
        ) {
          const terrain = s.doc.model.terrain;
          void s.commit(
            {
              ...s.doc,
              model: {
                ...s.doc.model,
                terrain: {
                  ...terrain,
                  compass: { ...terrain.compass!, visible: false },
                },
              },
            },
            "terrain",
          );
        } else if (s.doc.model.terrain?.id === s.select) {
          void s.commit(
            { ...s.doc, model: { ...s.doc.model, terrain: null } },
            "terrain",
          );
        } else if (deleteFloorFinishSelection()) return;
        else if (deleteSlabSelection()) return;
        else void s.commit(removeElement(s.doc, s.select));
        s.choose(null);
      }
    };
    const leave = (e: BeforeUnloadEvent) => {
      const s = useStore.getState();
      if (s.doc && (s.saved !== "saved" || s.busy)) {
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", key);
    window.addEventListener("beforeunload", leave);
    const offline = () => {
      useStore.getState().suspend();
    };
    window.addEventListener("offline", offline);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("beforeunload", leave);
      window.removeEventListener("offline", offline);
    };
  }, []);
  const importFile = async (file?: File) => {
    if (!file) return;
    if (!doc) useStore.getState().notify("");
    setImporting(true);
    try {
      const copy = importedCopy(await readFile(file));
      if (
        doc &&
        ["error", "uncertain", "conflict", "unavailable"].includes(saved) &&
        !window.confirm(
          "O projeto atual não foi salvo. Baixe uma cópia antes de sair. Um pedido pendente pode já ter sido confirmado no servidor. Continuar mesmo assim?",
        )
      )
        return;
      await useStore.getState().open(copy, true);
      setTool("select");
    } catch (e) {
      useStore.getState().notify((e as Error).message);
    } finally {
      setImporting(false);
      if (input.current) input.current.value = "";
    }
  };
  useEffect(() => {
    const update = () => {
      void refreshProjects();
    };
    window.addEventListener("ecovit:projects-changed", update);
    return () => window.removeEventListener("ecovit:projects-changed", update);
  }, [refreshProjects]);
  const homeImporting =
    importing ||
    (!!openingProjectId &&
      !projects.some((project) => project.id === openingProjectId));
  const homeProgress = homeImporting
    ? "Importando arquivo…"
    : openingProjectId
      ? "Abrindo projeto…"
      : listingState === "loading"
        ? "Atualizando lista…"
        : "";
  const homeHeader = (
    <div className={styles.headerActions}>
      <span className={styles.localBadge}>Projetos privados na conta</span>
      <button
        disabled={busy || importing || listingState !== "ready"}
        onClick={() => input.current?.click()}
        className={styles.iconText}
        aria-label="Carregar .ecovit"
        aria-busy={homeImporting}
      >
        <span
          className={homeImporting ? styles.inlineSpinner : undefined}
          aria-hidden="true"
        >
          <Icon name={homeImporting ? "saving" : "upload"} />
        </span>
        <span className={styles.buttonProgressText}>
          <span
            className={homeImporting ? styles.buttonProgressHidden : undefined}
          >
            Carregar .ecovit
          </span>
          <span
            className={!homeImporting ? styles.buttonProgressHidden : undefined}
          >
            Importando…
          </span>
        </span>
      </button>
      <AccountButton />
    </div>
  );
  const homeNotice =
    message || (listingState === "error" ? listingFailure : "");
  const homeWarning = !homeProgress ? homeNotice : "";
  const home = (
    <main className={styles.home}>
      <div
        className={`${styles.homeIntro} ${!projects.length ? styles.homeIntroEmpty : ""}`}
      >
        <div>
          <span className={styles.eyebrow}>DO PRIMEIRO TRAÇO AO PROJETO</span>
          <h1>
            Ideias que se <em>encaixam.</em>
          </h1>
        </div>
        <button
          className={`${styles.iconText} ${styles.refreshProjects}`}
          disabled={busy || importing || listingState === "loading"}
          onClick={() => void refreshProjects()}
          aria-label="Atualizar lista"
          aria-busy={listingState === "loading"}
        >
          <span
            className={
              listingState === "loading" ? styles.inlineSpinner : undefined
            }
            aria-hidden="true"
          >
            <Icon name={listingState === "loading" ? "saving" : "refresh"} />
          </span>
          <span className={styles.buttonProgressText}>
            <span
              className={
                listingState === "loading"
                  ? styles.buttonProgressHidden
                  : undefined
              }
            >
              Atualizar lista
            </span>
            <span
              className={
                listingState !== "loading"
                  ? styles.buttonProgressHidden
                  : undefined
              }
            >
              Atualizando lista…
            </span>
          </span>
        </button>
      </div>
      <div
        className={`${styles.homeStatus} ${homeWarning ? styles.homeStatusActive : ""}`}
        role="region"
        aria-label="Status dos projetos"
      >
        <div role="status" aria-atomic="true" className={styles.visuallyHidden}>
          {homeProgress}
        </div>
        {homeWarning ? (
          <div
            className={`${styles.homeStatusMessage} ${styles.homeStatusWarning}`}
            role="alert"
            aria-atomic="true"
          >
            <Icon name="warning" />
            <span>{homeNotice}</span>
            {homeNotice !== listingFailure && (
              <button
                aria-label="Fechar aviso"
                className={styles.iconButton}
                title="Fechar aviso"
                data-tooltip="Fechar aviso"
                onClick={() => useStore.getState().notify("")}
              >
                <Icon name="close" />
              </button>
            )}
          </div>
        ) : null}
      </div>
      <div className={styles.homeGrid}>
        <button
          className={styles.newCard}
          disabled={busy || importing || listingState !== "ready"}
          onClick={() => {
            setFormError("");
            setCreating(true);
          }}
        >
          <span className={styles.bigPlus} aria-hidden="true">
            <Icon name="plus" size="feature" />
          </span>
          <strong>Novo projeto</strong>
          <span>Escolha o tijolo-base e dê forma à sua próxima ideia.</span>
          <b className={styles.iconText}>
            Criar planta <Icon name="next" />
          </b>
        </button>
        <section className={styles.projectList} aria-label="Projetos salvos">
          {!projects.length ? (
            <div className={styles.empty}>
              <span aria-hidden="true">
                <Icon name="home" size="feature" />
              </span>
              <h3>
                {listingState === "ready"
                  ? "Um espaço para suas ideias"
                  : listingState === "loading"
                    ? "Consultando seus projetos…"
                    : "Lista indisponível"}
              </h3>
              <p>
                {listingState === "ready"
                  ? "Os projetos salvos na sua conta aparecerão aqui."
                  : "A lista ainda não foi confirmada pelo servidor. Use Atualizar lista para tentar novamente."}
              </p>
            </div>
          ) : (
            projects.map((p) => (
              <div
                className={`${styles.projectSlot} ${fadingProjects.includes(p.id) ? styles.projectRowExiting : ""}`}
                key={p.id}
                inert={fadingProjects.includes(p.id)}
                onAnimationEnd={(event) => {
                  if (
                    event.target !== event.currentTarget ||
                    !fadingProjects.includes(p.id)
                  )
                    return;
                  setProjects((current) =>
                    current.filter((project) => project.id !== p.id),
                  );
                  setFadingProjects((current) =>
                    current.filter((id) => id !== p.id),
                  );
                }}
              >
                <div className={styles.projectRow}>
                  <button
                    disabled={busy || importing || listingState !== "ready"}
                    key={p.id}
                    className={`${styles.projectCard} ${openingProjectId === p.id ? styles.projectOpeningCard : ""}`}
                    aria-busy={openingProjectId === p.id}
                    aria-expanded={
                      !p.compatible ? incompatibleProject === p.id : undefined
                    }
                    aria-describedby={
                      !p.compatible && incompatibleProject === p.id
                        ? `project-compatibility-${p.id}`
                        : undefined
                    }
                    onClick={() => {
                      if (!p.compatible) {
                        setIncompatibleProject(p.id);
                        return;
                      }
                      void useStore.getState().open(p.id);
                    }}
                  >
                    <span className={styles.projectIcon} aria-hidden="true">
                      {openingProjectId === p.id ? (
                        <span className={styles.openingSpinner}>
                          <Icon name="saving" size="card" />
                        </span>
                      ) : (
                        <Icon name="plan" size="card" />
                      )}
                    </span>
                    <span className={styles.projectInfo}>
                      <strong title={p.name}>{p.name}</strong>
                      {openingProjectId === p.id ? (
                        <small>Abrindo projeto…</small>
                      ) : (
                        <small>
                          {!p.compatible && (
                            <span>Formato incompatível · </span>
                          )}
                          {p.walls} {p.walls === 1 ? "parede" : "paredes"} ·
                          Atualizado em{" "}
                          <time dateTime={p.updatedAt}>
                            {new Date(p.updatedAt).toLocaleDateString("pt-BR")}{" "}
                            às{" "}
                            {new Date(p.updatedAt).toLocaleTimeString("pt-BR", {
                              hour: "2-digit",
                              minute: "2-digit",
                              hourCycle: "h23",
                            })}
                          </time>
                        </small>
                      )}
                      {!p.compatible && incompatibleProject === p.id && (
                        <small
                          id={`project-compatibility-${p.id}`}
                          role="status"
                          className={styles.projectCompatibilityMessage}
                        >
                          Este projeto usa um formato antigo e não pode ser
                          aberto nesta versão. Arquivos de marcos anteriores não
                          são convertidos. Crie um novo projeto.
                        </small>
                      )}
                    </span>
                  </button>
                  <div className={styles.projectActions}>
                    <button
                      className={styles.iconButton}
                      aria-label="Duplicar"
                      data-tooltip="Duplicar"
                      disabled={
                        busy ||
                        importing ||
                        listingState !== "ready" ||
                        !!duplicating ||
                        !p.compatible
                      }
                      title="Duplicar o último estado salvo"
                      onClick={() => setDuplicating({ id: p.id, name: p.name })}
                    >
                      <Icon name="copy" />
                    </button>
                    <button
                      className={`${styles.iconButton} ${styles.deleteProject}`}
                      aria-label="Excluir"
                      title="Excluir projeto"
                      data-tooltip="Excluir"
                      disabled={busy || importing || listingState !== "ready"}
                      onClick={(event) => {
                        deleteTrigger.current = event.currentTarget;
                        setDeleting({ id: p.id, name: p.name });
                      }}
                    >
                      <Icon name="delete" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </section>
      </div>
      <div className={styles.localNoteRow}>
        <p className={styles.localNote}>
          <span aria-hidden="true">
            <Icon name="download" />
          </span>
          <span>
            Seus desenhos ficam privados na sua conta. Baixe o arquivo .ecovit
            para manter uma cópia sob seu controle.
          </span>
        </p>
        <span className={styles.projectCount}>
          {listingState === "loading"
            ? ""
            : listingState === "error"
              ? "Lista indisponível"
              : `${projects.length} ${projects.length === 1 ? "projeto salvo" : "projetos salvos"}`}
        </span>
      </div>
    </main>
  );
  const editor = (
    <div
      inert={preparingCanvas}
      style={preparingCanvas ? { visibility: "hidden" } : undefined}
      className={`${styles.app} ${doc ? styles.editorApp : styles.homeApp}`}
    >
      <input
        type="file"
        ref={input}
        hidden
        data-testid="import-file"
        accept=".ecovit,application/json"
        onChange={(e) => void importFile(e.target.files?.[0])}
      />
      <header className={styles.header}>
        <Brand />
        {doc ? (
          <>
            <button
              className={`${styles.projectsReturn} ${styles.iconText}`}
              title="Voltar à lista de projetos"
              disabled={busy || saving || importing}
              onClick={() => {
                if (
                  ["error", "uncertain", "conflict", "unavailable"].includes(
                    saved,
                  ) &&
                  !window.confirm(
                    "O trabalho não foi salvo. Baixe uma cópia antes de sair. Um pedido pendente pode já ter sido confirmado no servidor. Continuar?",
                  )
                )
                  return;
                useStore.getState().close();
              }}
            >
              <Icon name="back" /> Projetos
            </button>
            <div className={styles.divider} />
            <div className={styles.projectIdentity}>
              <input
                className={styles.projectName}
                aria-label="Nome do projeto"
                disabled={busy || readonly}
                value={editorName}
                maxLength={100}
                onChange={(e) => setEditorName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                onBlur={() => {
                  if (
                    editorName.trim() &&
                    editorName.trim() !== doc.project.name
                  )
                    void useStore.getState().commit({
                      ...doc,
                      project: { ...doc.project, name: editorName.trim() },
                    });
                  else setEditorName(doc.project.name);
                }}
              />
              <button
                disabled={busy || readonly}
                // Let the dialog focus commit the name after this click opens it.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setSettings(true)}
                className={styles.iconButton}
                aria-label="Configurações"
                title="Configurações do projeto"
                data-tooltip="Configurações do projeto"
              >
                <Icon name="settings" />
              </button>
              <button
                ref={preferencesTrigger}
                disabled={busy}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setPreferences(true)}
                className={styles.iconButton}
                aria-label="Preferências do Ecovit"
                title="Preferências do Ecovit"
                data-tooltip="Preferências do Ecovit"
              >
                <Icon name="preferences" />
              </button>
            </div>
            <span
              className={`${styles.saveStatus} ${["error", "uncertain", "conflict", "unavailable"].includes(saved) ? styles.errorText : ""}`}
              role="status"
            >
              <Icon
                name={
                  saved === "saving"
                    ? "saving"
                    : saved === "saved"
                      ? "saved"
                      : "warning"
                }
                size="compact"
              />
              {saved === "saving"
                ? "Salvando…"
                : saved === "uncertain"
                  ? "Confirmação pendente"
                  : saved === "conflict"
                    ? "Conflito"
                    : saved === "unavailable"
                      ? "Sem conexão"
                      : saved === "error"
                        ? "Não salvo"
                        : "Salvo"}
            </span>
            <FloorControls />
            <div className={styles.headerActions}>
              <Areas
                key={`areas-${doc.project.id}`}
                doc={doc}
                selectTool={() => changeTool("select")}
              />
              <Quantities
                key={doc.project.id}
                doc={doc}
                diagnostics={() => setDiagnostics(true)}
                selectTool={() => changeTool("select")}
              />
              <DrawingExport />
              <button
                className={`${styles.iconButton} ${styles.fileAction}`}
                aria-label="Baixar projeto"
                title="Baixar projeto .ecovit"
                data-tooltip="Baixar projeto .ecovit"
                disabled={busy || importing}
                onClick={() => {
                  try {
                    if (download(doc))
                      useStore
                        .getState()
                        .notify(
                          "Projeto baixado com todos os desenhos, configurações e ajustes. Para caber no arquivo, o resultado calculado será reconstruído ao abrir; o projeto nesta aba permanece atualizado.",
                        );
                  } catch (e) {
                    useStore.getState().notify((e as Error).message);
                  }
                }}
              >
                <Icon name="download" />
              </button>
              <AccountButton />
            </div>
          </>
        ) : (
          homeHeader
        )}
      </header>
      {doc &&
        (message ||
          ["error", "uncertain", "conflict", "unavailable"].includes(
            saved,
          )) && (
          <div className={styles.message} role="alert">
            <span>
              {message ||
                "Há uma pendência de conexão ou salvamento. Confira antes de continuar editando."}
            </span>
            {["error", "uncertain", "conflict", "unavailable"].includes(
              saved,
            ) &&
              doc && (
                <>
                  <button
                    disabled={busy}
                    onClick={() => void useStore.getState().retry()}
                  >
                    Tentar novamente
                  </button>
                  <button
                    disabled={
                      busy || saved === "uncertain" || saved === "unavailable"
                    }
                    onClick={() => {
                      if (
                        window.confirm(
                          saved === "conflict"
                            ? "Abrir a versão remota e descartar esta versão em memória? Baixe uma cópia antes, se quiser preservá-la."
                            : "Descartar a alteração não salva e voltar ao último estado confirmado?",
                        )
                      )
                        void useStore.getState().discard();
                    }}
                  >
                    {saved === "conflict"
                      ? "Abrir versão remota"
                      : "Descartar alteração"}
                  </button>
                </>
              )}
            <button
              aria-label="Fechar aviso"
              className={styles.iconButton}
              title="Fechar aviso"
              data-tooltip="Fechar aviso"
              onClick={() => useStore.getState().notify("")}
            >
              <Icon name="close" />
            </button>
          </div>
        )}
      {doc ? (
        <>
          <div
            className={styles.editorControls}
            role="group"
            aria-label="Ferramentas do editor"
            style={{ display: wallViewOpen ? "none" : undefined }}
            inert={wallViewOpen}
          >
            <div className={styles.toolbar}>
              <div
                className={styles.tools}
                style={{ display: mode === "3d" ? "none" : undefined }}
                inert={mode === "3d"}
              >
                <div
                  ref={setRoofToolbar}
                  style={{ display: mode === "roof" ? "contents" : "none" }}
                />
                {mode === "plan" && (
                  <>
                    <button
                      className={`${styles.iconText} ${styles.toolButton} ${tool === "select" && !groutMode ? styles.active : ""}`}
                      aria-label="Selecionar"
                      title="Selecionar"
                      data-tooltip="Selecionar"
                      aria-pressed={tool === "select" && !groutMode}
                      disabled={busy || readonly}
                      onClick={() => {
                        changeTool("select");
                        useStore
                          .getState()
                          .inspect({ groutMode: false, groutCell: null });
                      }}
                    >
                      <Icon name="select" />
                      <span className={styles.toolButtonLabel}>Selecionar</span>
                    </button>
                    <button
                      className={`${styles.iconText} ${styles.toolButton} ${tool === "wall" ? styles.active : ""}`}
                      aria-label="Parede"
                      title="Parede"
                      data-tooltip="Parede"
                      aria-pressed={tool === "wall"}
                      disabled={busy || readonly}
                      onClick={() => {
                        useStore
                          .getState()
                          .inspect({ mode: "plan", preview: null });
                        changeTool("wall");
                      }}
                    >
                      <Icon name="wall" />
                      <span className={styles.toolButtonLabel}>Parede</span>
                    </button>
                  </>
                )}
                {mode === "plan" && (
                  <button
                    className={`${styles.iconText} ${styles.toolButton} ${tool === "terrain" ? styles.active : ""}`}
                    aria-label="Terreno"
                    title="Terreno"
                    data-tooltip="Terreno"
                    aria-pressed={
                      tool === "terrain" ||
                      (!!doc.model.terrain && selected === doc.model.terrain.id)
                    }
                    disabled={busy || (readonly && !doc.model.terrain)}
                    onClick={() => {
                      changeTool(doc.model.terrain ? "select" : "terrain");
                      useStore.getState().choose(doc.model.terrain?.id ?? null);
                    }}
                  >
                    <Icon name="terrain" />
                    <span className={styles.toolButtonLabel}>Terreno</span>
                  </button>
                )}
                {mode === "plan" && <span className={styles.divider} />}
                {mode === "plan" && (
                  <button
                    aria-pressed={tool === "slab"}
                    className={`${styles.iconText} ${styles.toolButton} ${tool === "slab" ? styles.active : ""}`}
                    aria-label="Laje"
                    disabled={
                      busy || readonly || !!editingDoc?.model.slabs.length
                    }
                    title={
                      editingDoc?.model.slabs.length
                        ? "Este pavimento já tem uma laje"
                        : "Desenhar laje"
                    }
                    data-tooltip={
                      editingDoc?.model.slabs.length
                        ? "Este pavimento já tem uma laje"
                        : "Desenhar laje"
                    }
                    onClick={() => changeTool("slab")}
                  >
                    <Icon name="slab" />
                    <span className={styles.toolButtonLabel}>Laje</span>
                  </button>
                )}
                {mode === "plan" && (
                  <button
                    className={`${styles.iconText} ${styles.toolButton} ${tool === "floor-finish" ? styles.active : ""}`}
                    aria-label="Piso"
                    title="Desenhar piso"
                    data-tooltip="Desenhar piso"
                    aria-pressed={tool === "floor-finish"}
                    disabled={busy || readonly}
                    onClick={() => {
                      changeTool("floor-finish");
                      useStore.getState().choose(null);
                    }}
                  >
                    <Icon name="floorFinish" />
                    <span className={styles.toolButtonLabel}>Piso</span>
                  </button>
                )}
                {mode === "plan" &&
                  (["door", "window", "opening"] as const).map((kind) => (
                    <button
                      key={kind}
                      aria-pressed={tool === kind}
                      className={`${styles.iconText} ${styles.toolButton} ${tool === kind ? styles.active : ""}`}
                      aria-label={openingLabel[kind]}
                      title={openingLabel[kind]}
                      data-tooltip={openingLabel[kind]}
                      disabled={busy || readonly}
                      onClick={() => {
                        useStore.getState().inspect({ pendingOpening: null });
                        changeTool(kind);
                      }}
                    >
                      <Icon name={kind} />
                      <span className={styles.toolButtonLabel}>
                        {openingLabel[kind]}
                      </span>
                    </button>
                  ))}
                {mode === "plan" && (
                  <button
                    className={`${styles.iconText} ${styles.toolButton} ${tool === "measure" ? styles.active : ""}`}
                    aria-label="Medida"
                    title="Medida"
                    data-tooltip="Medida"
                    aria-pressed={tool === "measure"}
                    disabled={busy || readonly}
                    onClick={() => changeTool("measure")}
                  >
                    <Icon name="measure" />
                    <span className={styles.toolButtonLabel}>Medida</span>
                  </button>
                )}
                {mode === "plan" &&
                  (
                    [
                      {
                        tool: "room",
                        text: "Ambiente",
                        tip: "Nomear ambiente e calcular área",
                      },
                      {
                        tool: "room-boundary",
                        text: "Fechamento",
                        tip: "Fechamento de ambiente",
                      },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.tool}
                      className={`${styles.iconText} ${styles.toolButton} ${tool === item.tool ? styles.active : ""}`}
                      aria-label={item.text}
                      aria-pressed={tool === item.tool}
                      title={item.tip}
                      data-tooltip={item.tip}
                      disabled={busy || readonly}
                      onClick={() => changeTool(item.tool)}
                    >
                      <Icon name={item.tool} />
                      <span className={styles.toolButtonLabel}>
                        {item.text}
                      </span>
                    </button>
                  ))}
                {mode === "plan" && (
                  <button
                    className={`${styles.iconText} ${styles.toolButton}`}
                    aria-label="Objetos"
                    title="Adicionar móveis, equipamentos, vegetação e outros objetos à planta"
                    data-tooltip="Adicionar móveis, equipamentos, vegetação e outros objetos à planta"
                    disabled={busy || readonly}
                    onClick={() => {
                      changeTool("select");
                      useStore.getState().inspect({
                        floorFinishDraft: null,
                        slabDraft: null,
                        slabEditing: false,
                        pendingOpening: null,
                      });
                      setObjectCatalog(true);
                    }}
                  >
                    <Icon name="object" />
                    <span className={styles.toolButtonLabel}>Objetos</span>
                  </button>
                )}
                {mode === "plan" && (
                  <button
                    className={`${styles.iconText} ${styles.toolButton} ${tool === "text" ? styles.active : ""}`}
                    aria-pressed={tool === "text"}
                    disabled={
                      busy || readonly || !!useStore.getState().imageDraft
                    }
                    title="Texto"
                    onClick={() => changeTool("text")}
                  >
                    <Icon name="text" />
                    <span className={styles.toolButtonLabel}>Texto</span>
                  </button>
                )}
                {mode === "plan" &&
                  (!!editingDoc!.model.texts.length ||
                    !!editingDoc!.model.terrain ||
                    !!editingDoc!.model.slabs.length ||
                    !!editingDoc!.model.floorFinishes?.length ||
                    !!editingDoc!.model.imageElements.length ||
                    !!editingDoc!.model.roomLabels.length ||
                    !!editingDoc!.model.roomBoundaries.length ||
                    !!editingDoc!.model.measurements.filter(isPlanMeasurement)
                      .length ||
                    !!editingDoc!.model.openings.length) && (
                    <ElementPicker
                      key={`${doc.project.id}-${editingDoc!.viewFloorId}`}
                      disabled={busy}
                      value={
                        (editingDoc!.model.texts.length > 0 &&
                          editingDoc!.model.walls.some(
                            (w) => w.id === selected,
                          )) ||
                        editingDoc!.model.texts.some(
                          (t) => t.id === selected,
                        ) ||
                        editingDoc!.model.terrain?.id === selected ||
                        (!!editingDoc!.model.terrain?.compass?.visible &&
                          compassSelectionId(editingDoc!.model.terrain) ===
                            selected) ||
                        editingDoc!.model.openings.some(
                          (o) => o.id === selected,
                        ) ||
                        editingDoc!.model.imageElements.some(
                          (i) => i.id === selected,
                        ) ||
                        editingDoc!.model.roomLabels.some(
                          (l) => l.id === selected,
                        ) ||
                        editingDoc!.model.roomBoundaries.some(
                          (l) => l.id === selected,
                        ) ||
                        editingDoc!.model.measurements
                          .filter(isPlanMeasurement)
                          .some((m) => m.id === selected) ||
                        editingDoc!.model.floorFinishes?.some(
                          (f) => f.id === selected,
                        ) ||
                        editingDoc!.model.slabs.some(
                          (s) =>
                            s.id === selected ||
                            s.openings.some((o) => o.id === selected),
                        )
                          ? selected!
                          : ""
                      }
                      onSelect={(id) => {
                        useStore.getState().inspect({
                          floorFinishDraft: null,
                          slabDraft: null,
                          slabEditing: false,
                          pendingOpening: null,
                        });
                        changeTool("select");
                        useStore.getState().choose(id || null);
                      }}
                    >
                      <option value="">Selecionar elemento…</option>
                      {editingDoc!.model.texts.length > 0 && (
                        <optgroup label="Paredes">
                          {editingDoc!.model.walls.map((w, i) => (
                            <option key={w.id} value={w.id}>
                              Parede {i + 1}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {!!editingDoc!.model.texts.length && (
                        <optgroup label="Textos">
                          {editingDoc!.model.texts.map((t, i) => (
                            <option key={t.id} value={t.id}>
                              Texto {i + 1} ·{" "}
                              {t.content.split("\n")[0].slice(0, 60)}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {editingDoc!.model.terrain && (
                        <option value={editingDoc!.model.terrain.id}>
                          Terreno do projeto
                        </option>
                      )}
                      {editingDoc!.model.terrain?.compass?.visible && (
                        <option
                          value={compassSelectionId(editingDoc!.model.terrain)!}
                        >
                          Rosa dos ventos
                        </option>
                      )}
                      {!!editingDoc!.model.imageElements.length && (
                        <optgroup label="Objetos">
                          {editingDoc!.model.imageElements.map((e) => (
                            <option key={e.id} value={e.id}>
                              {e.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {!!editingDoc!.model.roomLabels.length && (
                        <optgroup label="Ambientes">
                          {editingDoc!.model.roomLabels.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}
                              {l.review ? " · Revisar ambiente" : ""}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {!!editingDoc!.model.roomBoundaries.length && (
                        <optgroup label="Fechamentos">
                          {editingDoc!.model.roomBoundaries.map((l, i) => (
                            <option key={l.id} value={l.id}>
                              Linha de fechamento {i + 1}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {!!editingDoc!.model.measurements.filter(
                        isPlanMeasurement,
                      ).length && (
                        <optgroup label="Medidas">
                          {editingDoc!.model.measurements
                            .filter(isPlanMeasurement)
                            .map((m, i) => (
                              <option key={m.id} value={m.id}>
                                Medida {i + 1} · {measurementText(m)}
                              </option>
                            ))}
                        </optgroup>
                      )}
                      {!!editingDoc!.model.floorFinishes?.length && (
                        <optgroup label="Pisos">
                          {editingDoc!.model.floorFinishes.map((f, i) => (
                            <option key={f.id} value={f.id}>
                              Piso {i + 1}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {!!editingDoc!.model.slabs.length && (
                        <optgroup label="Laje">
                          {editingDoc!.model.slabs.flatMap((s) => [
                            <option key={s.id} value={s.id}>
                              Laje · {editingDoc!.model.floors[0].name}
                            </option>,
                            ...s.openings.map((o, i) => (
                              <option key={o.id} value={o.id}>
                                Abertura {i + 1} · Laje
                              </option>
                            )),
                          ])}
                        </optgroup>
                      )}
                      {!!editingDoc!.model.openings.length && (
                        <optgroup label="Vãos de parede">
                          {editingDoc!.model.openings.map((o, i) => (
                            <option key={o.id} value={o.id}>
                              {openingLabel[o.kind]} {i + 1} · Parede{" "}
                              {editingDoc!.model.walls.findIndex(
                                (w) => w.id === o.wallId,
                              ) + 1}{" "}
                              · base {display(o.base)} / topo{" "}
                              {display(o.base + o.height)} cm
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </ElementPicker>
                  )}
              </div>
            </div>
            {!wallViewOpen && (
              <FiadaToolbar
                busy={busy}
                onEnterCourse={() => changeTool("select")}
              />
            )}
          </div>
          <ProjectCameraProvider key={doc.project.id} id={doc.project.id}>
            <main className={styles.workspace}>
              <div
                style={{
                  display:
                    wallViewOpen || mode === "roof" || mode === "3d"
                      ? "none"
                      : "contents",
                }}
                inert={wallViewOpen || mode === "roof" || mode === "3d"}
              >
                <Canvas
                  key={doc.project.id}
                  onReady={setReadyProjectId}
                  tool={tool}
                  setTool={changeTool}
                  side={side}
                  setSide={setSide}
                />
                {diagnostics ? (
                  <Diagnostics
                    close={() => setDiagnostics(false)}
                    settings={() => setSettings(true)}
                  />
                ) : mode === "plan" ? (
                  textDraft ||
                  editingDoc!.model.texts.some((t) => t.id === selected) ? (
                    <TextProperties setTool={changeTool} />
                  ) : editingDoc!.model.terrain?.id === selected ||
                    (!!editingDoc!.model.terrain?.compass &&
                      compassSelectionId(editingDoc!.model.terrain) ===
                        selected) ? (
                    <TerrainProperties doc={editingDoc!} />
                  ) : editingDoc!.model.roomLabels.some(
                      (l) => l.id === selected,
                    ) ||
                    editingDoc!.model.roomBoundaries.some(
                      (l) => l.id === selected,
                    ) ? (
                    <RoomProperties key={selected} doc={editingDoc!} />
                  ) : editingDoc!.model.measurements
                      .filter(isPlanMeasurement)
                      .some((m) => m.id === selected) ? (
                    <MeasurementProperties doc={editingDoc!} />
                  ) : editingDoc!.model.imageElements.some(
                      (e) => e.id === selected,
                    ) ? (
                    <ImageElementProperties key={selected} doc={editingDoc!} />
                  ) : floorFinishDraft ||
                    editingDoc!.model.floorFinishes?.some(
                      (f) => f.id === selected,
                    ) ? (
                    <FloorFinishProperties
                      key={`${editingDoc!.viewFloorId}-${selected ?? "new"}-${floorFinishDraft?.id ?? ""}`}
                      doc={editingDoc!}
                      setTool={changeTool}
                    />
                  ) : editingDoc!.model.slabs.some(
                      (s) =>
                        s.id === selected ||
                        s.openings.some((o) => o.id === selected),
                    ) ? (
                    <SlabProperties
                      key={`${editingDoc!.viewFloorId}-${tool}-${selected}`}
                      doc={editingDoc!}
                      setTool={changeTool}
                    />
                  ) : pendingOpening ||
                    doc.model.openings.some((o) => o.id === selected) ? (
                    <OpeningProperties doc={editingDoc!} />
                  ) : (
                    <Properties
                      key={editingDoc!.viewFloorId}
                      doc={editingDoc!}
                      openWallConstruction={openWallConstruction}
                    />
                  )
                ) : (
                  <FiadaPanel />
                )}
              </div>
              <WallConstructionView key={doc.project.id} />
              <RoofEditor
                key={`roof-${doc.project.id}`}
                toolbar={roofToolbar}
              />
              <ThreeView
                key={`3d-${doc.project.id}`}
                doc={doc}
                active={mode === "3d"}
              />
            </main>
          </ProjectCameraProvider>
          <footer className={styles.footer}>
            <button
              disabled={busy}
              onClick={() => {
                if (mode === "3d") {
                  useStore.getState().inspect({ mode: "plan" });
                  setDiagnostics(true);
                  return;
                }
                if (wallViewOpen)
                  useStore.getState().inspect({ wallViewOpen: false });
                setDiagnostics((v) => (wallViewOpen ? true : !v));
              }}
            >
              Diagnósticos ({doc.generationState.diagnostics.length})
            </button>
            <span className={styles.moduleLabel}>
              <span
                className={styles.footerFloorName}
                title={editingDoc!.model.floors[0].name}
              >
                {editingDoc!.model.floors[0].name}
              </span>
              {" · Módulo "}
              <b>{display(doc.project.base.width)} cm</b> · Face externa
            </span>
            <span>
              {doc.model.walls.length}{" "}
              {doc.model.walls.length === 1 ? "parede" : "paredes"} ·{" "}
              {mode === "3d" ? "Consulta 3D" : "Planta em centímetros"}
            </span>
            <VersionLink />
          </footer>
        </>
      ) : (
        <>
          {home}
          <VersionFooter />
        </>
      )}
      {creating && (
        <div className={styles.modalBackdrop}>
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-title"
          >
            <button
              className={`${styles.close} ${styles.iconButton}`}
              aria-label="Fechar criação"
              title="Fechar criação"
              data-tooltip="Fechar criação"
              onClick={() => setCreating(false)}
            >
              <Icon name="close" />
            </button>
            <span className={styles.eyebrow}>UM NOVO COMEÇO</span>
            <h2 id="create-title">Vamos criar sua planta.</h2>
            <p>Escolha a base. A malha se ajusta para você.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                try {
                  const [l, w, h] = dimensions.map(cm);
                  const d = createProject(
                    name,
                    {
                      length: l,
                      width: w,
                      height: h,
                    },
                    28000 % h === 0 ? 28000 : cm(initialHeight),
                  );
                  void useStore.getState().open(d, true);
                  setCreating(false);
                  setTool("wall");
                } catch (err) {
                  setFormError((err as Error).message);
                }
              }}
            >
              <label className={styles.field}>
                Nome do projeto
                <input
                  autoFocus
                  value={name}
                  maxLength={100}
                  required
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className={styles.field}>
                Tijolo-base
                <select
                  value={preset}
                  onChange={(e) => {
                    setPreset(e.target.value);
                    if (e.target.value === "25")
                      setDimensions(["25", "12,5", "7"]);
                    if (e.target.value === "30")
                      setDimensions(["30", "15", "7"]);
                  }}
                >
                  <option value="25">25 × 12,5 × 7 cm</option>
                  <option value="30">30 × 15 × 7 cm</option>
                  <option value="custom">Dimensões personalizadas</option>
                </select>
              </label>
              {preset === "custom" && (
                <div className={styles.dimensionFields}>
                  {[
                    "Comprimento do tijolo",
                    "Largura do tijolo",
                    "Altura do tijolo",
                  ].map((label, i) => (
                    <label className={styles.field} key={label}>
                      {label}
                      <input
                        value={dimensions[i]}
                        required
                        onChange={(e) =>
                          setDimensions(
                            dimensions.map((v, j) =>
                              i === j ? e.target.value : v,
                            ),
                          )
                        }
                      />
                      <small>cm</small>
                    </label>
                  ))}
                </div>
              )}
              {preset === "custom" &&
                (() => {
                  try {
                    const h = cm(dimensions[2]);
                    if (h <= 0 || 28000 % h === 0) return null;
                    return (
                      <label className={styles.field}>
                        Altura inicial das paredes (cm)
                        <input
                          aria-label="Altura inicial das paredes"
                          value={initialHeight}
                          onChange={(e) => setInitialHeight(e.target.value)}
                        />
                        <span>
                          Escolha uma altura modular:{" "}
                          {[Math.floor(28000 / h) * h, Math.ceil(28000 / h) * h]
                            .filter((v) => v > 0)
                            .map((v) => (
                              <button
                                type="button"
                                key={v}
                                onClick={() => setInitialHeight(display(v))}
                              >
                                {display(v)} cm
                              </button>
                            ))}
                        </span>
                      </label>
                    );
                  } catch {
                    return null;
                  }
                })()}
              <div className={styles.infoBox}>
                O comprimento é sempre o dobro da largura. O tamanho-base será o
                mesmo em todo o projeto.
              </div>
              {formError && (
                <p className={styles.errorText} role="alert">
                  {formError}
                </p>
              )}
              <button
                disabled={busy}
                className={`${styles.primary} ${styles.iconText}`}
                type="submit"
              >
                Criar projeto <Icon name="next" />
              </button>
            </form>
          </section>
        </div>
      )}
      {duplicating && (
        <DuplicateProjectDialog
          source={duplicating}
          close={() => setDuplicating(null)}
          saved={() => {
            setDuplicating(null);
            void refreshProjects();
          }}
        />
      )}
      {deleting && (
        <DeleteProjectDialog
          source={deleting}
          trigger={deleteTrigger.current}
          close={() => setDeleting(null)}
          deleted={() => {
            setFadingProjects((current) => [...current, deleting.id]);
            setDeleting(null);
          }}
        />
      )}
      {settings && doc && (
        <OpeningSettingsDialog
          doc={editingDoc!}
          close={() => setSettings(false)}
        />
      )}
      {objectCatalog && doc && (
        <ObjectCatalog
          close={() => setObjectCatalog(false)}
          select={(element, asset) => {
            changeTool("object");
            useStore.getState().choose(null);
            useStore.getState().inspect({ objectDraft: { element, asset } });
            setObjectCatalog(false);
          }}
        />
      )}
      {preferences && doc && (
        <PreferencesDialog
          close={() => {
            setPreferences(false);
            setReturnPreferencesFocus(true);
          }}
        />
      )}
    </div>
  );
  return (
    <>
      {editor}
      {preparingCanvas && (
        <div
          className={`${styles.app} ${styles.homeApp} ${styles.openingHome}`}
          ref={(element) => {
            if (element) element.scrollTop = homeScroll.current;
          }}
        >
          <header className={styles.header}>
            <Brand />
            {homeHeader}
          </header>
          {home}
          <VersionFooter />
        </div>
      )}
    </>
  );
}

export default function App() {
  const [{ historyOpen, hasOrigin }, setRoute] = useState(() => {
    const historyOpen = window.location.hash === releaseHistoryHash;
    return { historyOpen, hasOrigin: !historyOpen };
  });
  useEffect(() => {
    const updateHistory = () => {
      const open = window.location.hash === releaseHistoryHash;
      setRoute((route) => ({
        historyOpen: open,
        hasOrigin: route.hasOrigin || !open,
      }));
    };
    window.addEventListener("hashchange", updateHistory);
    return () => window.removeEventListener("hashchange", updateHistory);
  }, []);

  return (
    <>
      {hasOrigin && (
        <AccountShell>
          <EditorApp />
        </AccountShell>
      )}
      {historyOpen && (
        <ReleaseHistory
          back={hasOrigin ? () => window.history.back() : undefined}
        />
      )}
    </>
  );
}
