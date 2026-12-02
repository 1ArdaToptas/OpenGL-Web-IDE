import type { Diagnostic } from "../../lib/types";
import { translateMessage } from "./turkish";

const LABEL = { error: "hata", warning: "uyarı", note: "not" } as const;
const COLOR = { error: "text-danger", warning: "text-warning", note: "text-info" } as const;
const BADGE = { error: "bg-danger/20 text-danger", warning: "bg-warning/20 text-warning", note: "bg-info/15 text-info" } as const;

interface Props {
  items: Diagnostic[];
  onGoto: (file: string, line: number, col: number) => void;
  /** Tarayıcı modu: açıklamalar taklit kütüphanelere göre (varsayılan) */
  web?: boolean;
}

export function ProblemsList({ items, onGoto, web = true }: Props) {
  if (items.length === 0) return <p className="px-3 py-2 text-fg-muted">Sorun yok</p>;
  return (
    <ul className="py-1 text-[13px]">
      {items.map((d, i) => {
        const severity = <span className={`w-10 shrink-0 pt-0.5 font-mono text-[12px] ${COLOR[d.severity]}`}>{LABEL[d.severity]}</span>;
        const tr = translateMessage(d.message, { web });
        // Türkçe açıklama; derleyicinin özgün iletisi fareyle üzerine gelince (title) görünür
        const message = tr ? <span title={d.message}>{tr}</span> : <span className="font-mono">{d.message}</span>;
        return (
          <li key={i} className="border-b border-border/40 last:border-b-0">
            {d.file && d.line > 0 ? (
              <button
                type="button"
                onClick={() => onGoto(d.file, d.line, Math.max(d.col, 1))}
                className="flex w-full cursor-pointer items-start gap-2 px-3 py-1 text-left hover:bg-surface-2"
              >
                {severity}
                {/* Satır numarası belirgin: hatanın yeri ilk bakışta görünsün */}
                <span className={`oglide-line-badge shrink-0 rounded px-1.5 py-0.5 font-mono text-[12px] font-bold ${BADGE[d.severity]}`}>
                  Satır {d.line}
                </span>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {message}
                  <span className="ml-2 font-mono text-[11px] text-fg-muted">
                    {d.file}, sütun {Math.max(d.col, 1)}
                  </span>
                </span>
              </button>
            ) : (
              <div className="flex items-start gap-2 px-3 py-1">
                {severity}
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{message}</span>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
