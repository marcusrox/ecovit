import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  createContext,
  createElement,
  useContext,
  useMemo,
  type Dispatch,
  type SetStateAction,
  type ReactNode,
} from "react";

export const MIN_CAMERA_SCALE = 0.000001;

type Camera = { x: number; y: number; scale: number };
type Size = { width: number; height: number };
type View = { centerX: number; centerY: number; scale: number };
export const projectViewKey = (id: string) => `ecovit:project-view:v1:${id}`;

export function readProjectView(id: string): View | null {
  try {
    const v = JSON.parse(localStorage.getItem(projectViewKey(id)) ?? "null");
    if (
      v &&
      Number.isFinite(v.centerX) &&
      Number.isFinite(v.centerY) &&
      Number.isFinite(v.scale) &&
      v.scale >= MIN_CAMERA_SCALE &&
      v.scale <= 0.12
    )
      return { centerX: v.centerX, centerY: v.centerY, scale: v.scale };
  } catch {
    /* Missing or inaccessible preferences do not block the editor. */
  }
  return null;
}

function saveProjectView(id: string, view: View): string {
  try {
    localStorage.setItem(projectViewKey(id), JSON.stringify(view));
    return "";
  } catch {
    return "Não foi possível salvar a visualização para a próxima abertura.";
  }
}

const ProjectCameraContext = createContext<{
  view: View | null;
  setView: Dispatch<SetStateAction<View | null>>;
} | null>(null);

/** One world-space center/scale; each surface keeps its own viewport dimensions. */
export function ProjectCameraProvider({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const [view, setView] = useState<View | null>(() => readProjectView(id));
  const latest = useRef(view);
  useLayoutEffect(() => {
    latest.current = view;
  }, [view]);
  useEffect(() => {
    const save = () => {
      if (latest.current) saveProjectView(id, latest.current);
    };
    window.addEventListener("pagehide", save);
    return () => {
      save();
      window.removeEventListener("pagehide", save);
    };
  }, [id]);
  const value = useMemo(() => ({ view, setView }), [view]);
  return createElement(ProjectCameraContext.Provider, { value }, children);
}

const initialCamera = { x: 120, y: 100, scale: 0.012 };
const cameraFor = (view: View, size: Size): Camera => ({
  x: size.width / 2 - view.centerX * view.scale,
  y: size.height / 2 - view.centerY * view.scale,
  scale: view.scale,
});
const viewFor = (camera: Camera, size: Size): View => ({
  centerX: (size.width / 2 - camera.x) / camera.scale,
  centerY: (size.height / 2 - camera.y) / camera.scale,
  scale: camera.scale,
});

export function useProjectCamera(id: string, panning: boolean, active = true) {
  const shared = useContext(ProjectCameraContext);
  if (!shared) throw new Error("A câmera precisa do contexto do projeto.");
  const { view, setView } = shared;
  const [size, setSize] = useState<Size>({ width: 900, height: 700 });
  const camera = useMemo(
    () => (view ? cameraFor(view, size) : initialCamera),
    [view, size],
  );
  const [error, setError] = useState("");
  const measured = useRef(false);
  const [ready, setReady] = useState(false);
  const dimensions = useRef(size);
  const activeRef = useRef(active);
  activeRef.current = active;
  const setCamera = useCallback(
    (change: SetStateAction<Camera>) => {
      if (!activeRef.current) return;
      setView((previous) => {
        const old = previous
          ? cameraFor(previous, dimensions.current)
          : initialCamera;
        return viewFor(
          typeof change === "function" ? change(old) : change,
          dimensions.current,
        );
      });
    },
    [setView],
  );

  const resize = useCallback(
    (next: Size) => {
      if (next.width <= 0 || next.height <= 0 || !activeRef.current) return;
      setView((previous) => previous ?? viewFor(initialCamera, next));
      measured.current = true;
      setReady(true);
      dimensions.current = next;
      setSize((previous) =>
        previous.width === next.width && previous.height === next.height
          ? previous
          : next,
      );
    },
    [setView],
  );

  useEffect(() => {
    if (!measured.current || panning || !active || !view) return;
    setError(saveProjectView(id, view));
  }, [id, view, panning, active, ready]);
  return { camera, setCamera, size, resize, error, ready };
}
