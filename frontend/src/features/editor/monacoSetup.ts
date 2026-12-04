// Monaco yerel paketten yüklenir, CDN kullanılmaz (ADR-016).
import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import { conf, language } from "monaco-editor/languages/definitions/cpp/cpp";
import { PALETTES } from "../theme/palettes";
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

// Bütün temalar palettes.ts'ten: editör zemini, satır, seçim, imleç, sözdizimi ve açılır pencereler (öneri, ipucu).
for (const [id, p] of Object.entries(PALETTES)) {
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
    },
  });
}

loader.config({ monaco });

export { monaco };
