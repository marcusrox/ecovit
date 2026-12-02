import {
  Component,
  lazy,
  Suspense,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Project } from "../domain/project";
import { initialViewVisibility } from "../domain/construction-view";
import { useStore } from "../state/store";
import ui from "../ui/App.module.css";
import styles from "./ThreeView.module.css";

const Scene = lazy(() => import("./three/ConstructionScene"));
export type ViewCamera = {
  position: [number, number, number];
  target: [number, number, number];
  origin: [number, number, number];
  zoomReference?: number;
};
class SceneBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p role="alert">
        Não foi possível abrir a visualização 3D. Volte ao 2D para continuar;
        seu projeto foi preservado.
      </p>
    ) : (
      this.props.children
    );
  }
}
export function ThreeView({ doc, active }: { doc: Project; active: boolean }) {
  const [visibility, setVisibility] = useState(initialViewVisibility);
  const camera = useRef<ViewCamera | null>(null);
  if (!active) return null;
  return (
    <section
      className={styles.view}
      aria-label="Visualização 3D"
      data-testid="view3d"
    >
      <div className={styles.return}>
        <button
          className={ui.iconText}
          onClick={() => {
            const s = useStore.getState();
            s.inspect({ mode: s.threeReturnMode });
          }}
        >
          Voltar ao 2D
        </button>
      </div>
      <SceneBoundary>
        <Suspense fallback={<p role="status">Carregando visualização 3D…</p>}>
          <Scene
            doc={doc}
            visibility={visibility}
            setVisibility={setVisibility}
            cameraMemory={camera}
          />
        </Suspense>
      </SceneBoundary>
    </section>
  );
}
