// Monaco yerel paketten yüklenir, CDN kullanılmaz (ADR-016).
import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import { conf, language } from "monaco-editor/languages/definitions/cpp/cpp";
import { PALETTES, type Palette } from "../theme/palettes";
import { GLSL_RULES, enhanceCLanguage, syntaxRules } from "./syntax";

self.MonacoEnvironment = { getWorker: () => new EditorWorker() };

// Kendi dil kimliklerimiz: C/C++ ve GLSL, fonksiyon/sabit/tip ayrımlı VS Code tarzı renklendirme ile.
const LANGUAGES: [id: string, postfix: string, extra: typeof GLSL_RULES][] = [
  ["oglide-c", ".c", []],
  ["oglide-cpp", ".cpp", []],
  ["oglide-glsl", ".glsl", GLSL_RULES],
];
for (const [id, postfix, extra] of LANGUAGES) {
  monaco.languages.register({ id });
  monaco.languages.setLanguageConfiguration(id, conf);
  monaco.languages.setMonarchTokensProvider(id, enhanceCLanguage(language, postfix, extra));
}

/** Menü, öneri, arama kutusu, liste ve parantez renkleri: `widgets` tanımlı temalarda Monaco varsayılanı kalmaz. */
function widgetColors({ ui: u, syntax: s, editor: e, widgets: w }: Palette): Record<string, string> {
  if (!w) return {};
  const selected = { background: w.selection, foreground: w.onSelection };
  return {
    "foreground": u.fg,
    "editorWidget.foreground": u.fg,
    "editorSuggestWidget.foreground": u.fg,
    "editorSuggestWidget.highlightForeground": u.accentFg ?? u.accent,
    "editorSuggestWidget.selectedBackground": selected.background,
    "editorSuggestWidget.selectedForeground": selected.foreground,
    "editorSuggestWidget.focusHighlightForeground": selected.foreground,
    "list.hoverBackground": u.surface2,
    "list.hoverForeground": u.fg,
    "list.activeSelectionBackground": selected.background,
    "list.activeSelectionForeground": selected.foreground,
    "list.focusBackground": selected.background,
    "list.focusForeground": selected.foreground,
    "list.inactiveSelectionBackground": u.surface2,
    "list.highlightForeground": u.accentFg ?? u.accent,
    "list.focusHighlightForeground": selected.foreground,
    "menu.background": u.surface,
    "menu.foreground": u.fg,
    "menu.selectionBackground": selected.background,
    "menu.selectionForeground": selected.foreground,
    "menu.separatorBackground": u.borderStrong,
    "menu.border": u.borderStrong,
    "quickInput.background": u.surface,
    "quickInput.foreground": u.fg,
    "input.background": e.bg,
    "input.foreground": e.fg,
    "input.border": u.borderStrong,
    "input.placeholderForeground": u.fgMuted,
    "inputOption.activeBackground": selected.background,
    "inputOption.activeForeground": selected.foreground,
    "inputOption.activeBorder": u.ring,
    "icon.foreground": u.fg,
    "textLink.foreground": u.info,
    "widget.shadow": "#00000055",
    "editor.inactiveSelectionBackground": `${e.selection}aa`,
    "editor.wordHighlightBackground": `${e.selection}99`,
    "editor.wordHighlightStrongBackground": `${e.selection}cc`,
    "editor.selectionHighlightBackground": `${e.selection}80`,
    "editor.findMatchBackground": `${u.warning}66`,
    "editor.findMatchHighlightBackground": `${u.warning}33`,
    "editorBracketMatch.background": `${e.selection}80`,
    "editorBracketMatch.border": u.borderStrong,
    "editorIndentGuide.background1": u.border,
    "editorIndentGuide.activeBackground1": u.borderStrong,
    "editorBracketHighlight.foreground1": `#${s.function}`,
    "editorBracketHighlight.foreground2": `#${s.control}`,
    "editorBracketHighlight.foreground3": `#${s.type}`,
    "editorError.foreground": u.danger,
    "editorWarning.foreground": u.warning,
    "editorInfo.foreground": u.info,
    "editorOverviewRuler.border": u.border,
    "editorOverviewRuler.errorForeground": u.danger,
    "editorOverviewRuler.warningForeground": u.warning,
  };
}

// Bütün temalar palettes.ts'ten: editör zemini, satır, seçim, imleç, sözdizimi ve açılır pencereler (öneri, ipucu).
for (const [id, p] of Object.entries<Palette>(PALETTES)) {
  const u = p.ui;
  monaco.editor.defineTheme(id === "standart" ? "oglide-dark" : `oglide-${id}`, {
    base: p.dark ? "vs-dark" : "vs",
    inherit: true,
    rules: syntaxRules(p.syntax, id !== "standart"),
    colors: {
      "editor.background": p.editor.bg,
      "editor.foreground": p.editor.fg,
      "editor.lineHighlightBackground": p.editor.lineHighlight,
      "editorLineNumber.foreground": p.editor.lineNumber,
      "editorLineNumber.activeForeground": p.editor.fg,
      "editor.selectionBackground": p.editor.selection,
      "editorCursor.foreground": p.editor.cursor,
      "editorGutter.background": p.editor.bg,
      "editorWidget.background": u.surface,
      "editorWidget.border": u.borderStrong,
      "editorHoverWidget.background": u.surface,
      "editorHoverWidget.border": u.borderStrong,
      "editorHoverWidget.foreground": u.fg,
      "editorSuggestWidget.background": u.surface,
      "editorSuggestWidget.border": u.borderStrong,
      "editorSuggestWidget.selectedBackground": u.surface2,
      "scrollbarSlider.background": `${u.scrollbar}88`,
      "scrollbarSlider.hoverBackground": `${u.scrollbar}cc`,
      "focusBorder": u.ring,
      ...widgetColors(p),
    },
  });
}

loader.config({ monaco });

export { monaco };
