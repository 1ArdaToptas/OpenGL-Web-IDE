// Düğmeye bağlı küçük eylem menüsü. Klavye: Enter/boşluk/aşağı ok aç, oklar gez, Enter seç, Esc kapat.
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./Icon";

export interface MenuItem {
  label: string;
  icon: IconName;
  onSelect: () => void;
}

const WIDTH = 210;

export function Menu({ label, items, children, className = "" }: { label: string; items: MenuItem[]; children: ReactNode; className?: string }) {
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const show = () => {
    // Araç çubuğu taşanı kırptığından menü sabit konumda açılır
    const r = btn.current!.getBoundingClientRect();
    setAt({ left: Math.max(8, Math.min(r.left, window.innerWidth - WIDTH - 8)), top: r.bottom + 4 });
  };
  const close = () => {
    setAt(null);
    btn.current?.focus();
  };

  useEffect(() => {
    if (!at) return;
    list.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setAt(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [at]);

  return (
    <div ref={box} className="relative shrink-0">
      <button
        ref={btn}
        type="button"
        aria-haspopup="menu"
        aria-expanded={!!at}
        aria-label={label}
        title={label}
        onClick={() => (at ? setAt(null) : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !at) {
            e.preventDefault();
            show();
          }
        }}
        className={className}
      >
        {children}
      </button>
      {at && (
        <div
          ref={list}
          role="menu"
          aria-label={label}
          style={{ ...at, width: WIDTH }}
          onKeyDown={(e) => {
            const all = [...list.current!.querySelectorAll<HTMLElement>("[role=menuitem]")];
            const i = all.indexOf(document.activeElement as HTMLElement);
            if (e.key === "ArrowDown") all[(i + 1) % all.length].focus();
            else if (e.key === "ArrowUp") all[(i - 1 + all.length) % all.length].focus();
            else if (e.key === "Home") all[0].focus();
            else if (e.key === "End") all.at(-1)!.focus();
            else if (e.key === "Escape") close();
            else if (e.key === "Tab") return setAt(null);
            else return;
            e.preventDefault();
          }}
          className="ui-menu glow fixed z-50 rounded-md border border-border-strong bg-surface p-1 shadow-lg"
        >
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onPointerEnter={(e) => e.currentTarget.focus()}
              onClick={() => {
                close();
                it.onSelect();
              }}
              className="ui-option flex w-full cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-fg outline-none focus:bg-surface-2"
            >
              <Icon name={it.icon} />
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
