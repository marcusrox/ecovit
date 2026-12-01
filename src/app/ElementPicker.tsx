import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Icon } from "../ui/Icon";
import styles from "../ui/App.module.css";

export function ElementPicker({
  value,
  disabled,
  onSelect,
  children,
}: {
  value: string;
  disabled: boolean;
  onSelect: (id: string) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(value);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLSelectElement>(null);
  const keyboard = useRef(false);
  const visible = open && !disabled;
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function choose(id: string) {
    if (!visible) return;
    onSelect(id);
    close();
  }
  useLayoutEffect(() => {
    if (!visible) return;
    list.current!.size = Math.max(
      2,
      Math.min(12, list.current!.querySelectorAll("option, optgroup").length),
    );
    function position() {
      const rect = trigger.current!.getBoundingClientRect();
      const width = Math.min(360, window.innerWidth - 24);
      Object.assign(panel.current!.style, {
        width: `${width}px`,
        left: `${Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12))}px`,
        top: `${rect.bottom + 6}px`,
        maxHeight: `${Math.max(80, window.innerHeight - rect.bottom - 18)}px`,
      });
    }
    position();
    list.current?.focus();
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [visible]);
  useEffect(() => {
    if (!visible) return;
    function outside(e: PointerEvent) {
      if (
        !panel.current?.contains(e.target as Node) &&
        !trigger.current?.contains(e.target as Node)
      )
        setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [visible]);
  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={`${styles.iconButton} ${styles.elementPickerTrigger}`}
        aria-label="Selecionar elemento"
        title="Selecionar elemento"
        data-tooltip={visible ? undefined : "Selecionar elemento"}
        aria-haspopup="dialog"
        aria-expanded={visible}
        aria-controls="element-picker-panel"
        disabled={disabled}
        onClick={() => {
          setPending(value);
          keyboard.current = false;
          setOpen(!open);
        }}
      >
        <Icon name="elementSelect" />
      </button>
      {createPortal(
        <div
          ref={panel}
          id="element-picker-panel"
          role="dialog"
          aria-label="Seleção de elementos"
          className={styles.elementPickerPanel}
          hidden={!visible}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape") {
              e.preventDefault();
              close();
            } else if (e.key === "Enter") {
              e.preventDefault();
              choose(list.current!.value);
            } else keyboard.current = true;
          }}
          onKeyUp={() => {
            keyboard.current = false;
          }}
        >
          <label htmlFor="element-picker-list">Selecionar elemento</label>
          <select
            ref={list}
            id="element-picker-list"
            aria-label="Elementos do pavimento"
            size={12}
            disabled={disabled}
            value={visible ? pending : value}
            onChange={(e) => {
              setPending(e.target.value);
              if (!keyboard.current) choose(e.target.value);
            }}
            onClick={(e) => {
              if ((e.target as HTMLElement).tagName === "OPTION")
                choose(e.currentTarget.value);
            }}
          >
            {children}
          </select>
        </div>,
        document.body,
      )}
    </>
  );
}
