import type { Diagnostic } from "../../lib/types";
import { type Context, describeTurkish } from "../problems/turkish";
import { findIncludes } from "./libraries";

// monaco.MarkerSeverity değerleri; Monaco'yu yüklemeden test edilebilsin diye burada.
export const MarkerSeverity = { Hint: 1, Info: 2, Warning: 4, Error: 8 } as const;

export interface Marker {
  severity: number;
  message: string;
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
  source: string;
}

// Kendi dil kimliklerimiz (monacoSetup.ts): Monaco'nun tembel yüklenen c/cpp tanımı renk kurallarımızı ezmesin.
const EXT_LANG: Record<string, string> = {
  c: "oglide-c",
  cpp: "oglide-cpp",
  hpp: "oglide-cpp",
  h: "oglide-cpp",
  vert: "oglide-glsl",
  frag: "oglide-glsl",
  geom: "oglide-glsl",
  glsl: "oglide-glsl",
};

export function languageFor(path: string): string {
  return EXT_LANG[path.split(".").at(-1)?.toLowerCase() ?? ""] ?? "plaintext";
}

const LINE_END = 1_000_000;
const SEVERITY = { error: MarkerSeverity.Error, warning: MarkerSeverity.Warning, note: MarkerSeverity.Info };

export function toMarkers(diagnostics: Diagnostic[], path: string, ctx: Context = { web: true }): Marker[] {
  return diagnostics
    .filter((d) => d.file === path && d.line > 0)
    // GCC yalnızca başlangıç sütununu verir: o noktadan satır sonuna işaretlenir (Monaco satır uzunluğuna kırpar).
    .map((d) => ({
      severity: SEVERITY[d.severity],
      message: describeTurkish(d.message, ctx), // üzerine gelince Türkçe + özgün ileti
      startLineNumber: d.line,
      startColumn: Math.max(1, d.col),
      endLineNumber: d.line,
      endColumn: LINE_END,
      source: "gcc",
    }));
}

/** Monaco IModelDeltaDecoration ile aynı biçim (Monaco'yu yüklemeden test edilebilsin). */
export interface Decoration {
  range: { startLineNumber: number; startColumn: number; endLineNumber: number; endColumn: number };
  options: {
    isWholeLine?: boolean;
    /** Boş aralıktaki (satır sonu) süsleme de çizilsin — yoksa Monaco eklenen metni göstermez */
    showIfCollapsed?: boolean;
    className?: string;
    glyphMarginClassName?: string;
    lineNumberClassName?: string;
    overviewRuler?: { color: string; position: number };
    after?: { content: string; inlineClassName: string };
  };
}

/** Hatalı/uyarılı satırlar: tüm satır vurgusu, kenar işareti, kırmızı satır numarası ve satır sonunda "N. satırda hata". */
export function lineDecorations(
  markers: Marker[],
  lineEnd: (line: number) => number = () => 1,
  ruler: { error: string; warning: string } = { error: "#f14c4c", warning: "#cca700" }, // temadan gelir
): Decoration[] {
  const byLine = new Map<number, { errors: number; warnings: number }>();
  for (const m of markers) {
    if (m.severity < MarkerSeverity.Warning) continue;
    const c = byLine.get(m.startLineNumber) ?? { errors: 0, warnings: 0 };
    if (m.severity === MarkerSeverity.Error) c.errors++;
    else c.warnings++;
    byLine.set(m.startLineNumber, c);
  }
  return [...byLine].map(([line, c]) => {
    const kind = c.errors ? "error" : "warning";
    const n = c.errors || c.warnings;
    const word = c.errors ? "hata" : "uyarı";
    return {
      // Boş aralık satır sonunda: "N. satırda hata" notu kodun ardından gelsin
      range: { startLineNumber: line, startColumn: lineEnd(line), endLineNumber: line, endColumn: lineEnd(line) },
      options: {
        isWholeLine: true,
        showIfCollapsed: true,
        className: `oglide-line-${kind}`,
        glyphMarginClassName: `oglide-glyph-${kind}`,
        lineNumberClassName: `oglide-linenum-${kind}`,
        overviewRuler: { color: c.errors ? ruler.error : ruler.warning, position: 7 },
        after: {
          content: `   ⟵ ${line}. satırda ${n > 1 ? `${n} ${word}` : word} (ayrıntı için üzerine gelin)`,
          inlineClassName: `oglide-after-${kind}`,
        },
      },
    };
  });
}

/** #include satırlarının sonunda kütüphanenin IDE'de olup olmadığı. Yerel modda yalnız projedeki eksik dosya. */
export function includeDecorations(code: string, projectFiles: string[], web: boolean): Decoration[] {
  return findIncludes(code, projectFiles)
    .filter((i) => web || (i.status === "yok" && i.label.startsWith("projede")))
    .map((i) => {
      const text = i.status === "var" ? `✓ IDE'de var — ${i.label}`
        : i.status === "kısmen" ? `◐ IDE'de kısmen var — ${i.label}`
          : i.status === "atlanır" ? `○ ${i.label}`
            : `✗ ${i.label.startsWith("projede") ? i.label : "IDE'de yok"} — ${i.advice}`;
      const cls = i.status === "var" ? "ok" : i.status === "yok" ? "missing" : "partial";
      return {
        range: { startLineNumber: i.line, startColumn: i.endColumn, endLineNumber: i.line, endColumn: i.endColumn },
        options: { showIfCollapsed: true, after: { content: `  ${text}`, inlineClassName: `oglide-inc-${cls}` } },
      };
    });
}

