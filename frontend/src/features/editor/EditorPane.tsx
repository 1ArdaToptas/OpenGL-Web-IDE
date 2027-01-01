import Editor, { type OnMount } from "@monaco-editor/react";
import { useEffect, useRef, useState } from "react";
import type { Marker } from "./editorLogic";
import { includeDecorations, languageFor, lineDecorations } from "./editorLogic";
import { monaco } from "./monacoSetup";

export interface Reveal {
  path: string;
  line: number;
  col: number;
  seq: number;
}

interface Props {
  path: string;
  value: string;
  /** İçeriğin depodan yükleniş numarası (Tab.load) */
  load: number;
  markers: Marker[];
  reveal: Reveal | null;
  onChange: (value: string) => void;
  onSave: () => void;
  /** Tarayıcı modu: #include satırlarında kütüphane IDE'de var mı yazılır */
  web?: boolean;
  /** Projedeki dosya yolları ("src/x.h"): #include "x.h" bulunuyor mu */
  projectFiles?: string[];
  /** Monaco tema adı (oglide-dark | oglide-sakura …) */
  theme?: string;
  /** Kaydırma çubuğundaki hata/uyarı işaretlerinin renkleri (tema paletinden) */
  ruler?: { error: string; warning: string };
  /** Proje başka sekmede düzenleniyor */
  readOnly?: boolean;
}

type IEditor = Parameters<OnMount>[0];

export function EditorPane({ path, value, load, markers, reveal, onChange, onSave, web = true, projectFiles = [], theme = "oglide-dark", ruler, readOnly = false }: Props) {
  const editorRef = useRef<IEditor | null>(null);
  const saveRef = useRef(onSave);
  const decorationsRef = useRef<ReturnType<IEditor["createDecorationsCollection"]> | null>(null);
  const [mounted, setMounted] = useState(false); // süslemeler editör hazır olunca da uygulansın
  saveRef.current = onSave;

  const onMount: OnMount = (editor) => {
    editorRef.current = editor;
    decorationsRef.current = editor.createDecorationsCollection();
    setMounted(true);
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => saveRef.current());
  };

  useEffect(() => {
    const model = editorRef.current?.getModel();
    if (model) monaco.editor.setModelMarkers(model, "gcc", markers);
  }, [markers, path]);

  // Metin editöre yalnız depodan yüklenince verilir. `value` her tuşta geri verilseydi, arayüz yazmanın gerisinde
  // kaldığında (yavaş makine, hızlı yazma) eski metin yeninin üstüne basılır, imleç sona sıçrar ve kod karışırdı.
  const applied = useRef(new Map<string, number>());
  useEffect(() => {
    const model = editorRef.current?.getModel();
    if (!model || applied.current.get(path) === load) return;
    applied.current.set(path, load);
    if (model.getValue() !== value) model.setValue(value);
  }, [path, load, value, mounted]);

  // Hatalı satır vurgusu + #include durumları (yazdıkça güncellenir)
  const filesKey = projectFiles.join("|");
  useEffect(() => {
    const isC = /\.(c|cpp|h|hpp)$/i.test(path);
    decorationsRef.current?.set([
      ...lineDecorations(markers, (line) => {
        const model = editorRef.current?.getModel();
        return model && line <= model.getLineCount() ? model.getLineMaxColumn(line) : 1;
      }, ruler),
      ...(isC ? includeDecorations(value, filesKey ? filesKey.split("|") : [], web) : []),
    ]);
  }, [markers, value, path, web, filesKey, mounted, ruler]);

  useEffect(() => {
    const ed = editorRef.current;
    if (!ed || !reveal || reveal.path !== path) return;
    ed.revealLineInCenter(reveal.line);
    ed.setPosition({ lineNumber: reveal.line, column: reveal.col });
    ed.focus();
  }, [reveal, path]);

  return (
    <Editor
      path={path}
      defaultValue={value}
      language={languageFor(path)}
      theme={theme}
      onMount={onMount}
      onChange={(v) => onChange(v ?? "")}
      options={{
        fontFamily: "Cascadia Code, Cascadia Mono, Consolas, monospace",
        fontSize: 14,
        minimap: { enabled: false },
        automaticLayout: true,
        scrollBeyondLastLine: false,
        tabSize: 4,
        readOnly,
        readOnlyMessage: { value: "Bu proje başka bir sekmede düzenleniyor. Yazmak için üstteki “Burada düzenle” düğmesine bas." },
        glyphMargin: true, // hatalı satırın yanında işaret
      }}
    />
  );
}
