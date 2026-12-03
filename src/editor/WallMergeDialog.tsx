import { useEffect, useRef } from "react";
import styles from "../ui/App.module.css";

export function WallMergeDialog({
  decide,
}: {
  decide: (merge: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    const previousFocus = document.activeElement as HTMLElement | null;
    node.showModal();
    return () => {
      node.close();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`${styles.modal} ${styles.copyDialog}`}
      aria-labelledby="wall-merge-title"
      aria-describedby="wall-merge-description"
      onCancel={(e) => {
        e.preventDefault();
        decide(false);
      }}
    >
      <h2 id="wall-merge-title">Unir paredes?</h2>
      <p id="wall-merge-description">
        As paredes estão encostadas e podem formar uma única parede. Você também
        pode mantê-las separadas, concluindo a operação com cada parede
        independente.
      </p>
      <div className={styles.groutDialogActions}>
        <button autoFocus onClick={() => decide(false)}>
          Manter separadas
        </button>
        <button className={styles.primary} onClick={() => decide(true)}>
          Unir paredes
        </button>
      </div>
    </dialog>
  );
}
