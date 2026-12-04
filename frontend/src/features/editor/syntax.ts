// VS Code tarzı renklendirme: Monaco'nun C/C++ tanımı tüm adları tek "identifier" sayar; burada fonksiyon
// çağrıları, OpenGL sabitleri ve OpenGL tipleri ayrı tokenlara ayrılır ve Dark+ renkleriyle boyanır.
import type { languages } from "monaco-editor";

/** `ad(` — ileri bakışla; ad fonksiyon çağrısı ya da tanımıdır. */
export const FUNCTION_CALL = /[a-zA-Z_]\w*(?=\s*\()/;
/** GL_*, GLU_*, GLUT_*, GLFW_* sabitleri. */
export const GL_CONSTANT = /\bGL(?:U|UT|FW)?_[A-Z0-9_]+\b/;
/** OpenGL/GLFW tipleri. */
export const GL_TYPE =
  /\b(?:GL(?:enum|boolean|bitfield|byte|short|int|sizei|ubyte|ushort|uint|float|clampf|double|clampd|void|char|sizeiptr|intptr)|GLFWwindow|GLFWmonitor)\b/;

type Rule = languages.IMonarchLanguageRule;

/** GLSL'e özgü tipler, nitelikler ve gl_* yerleşikleri (yalnızca shader dili). */
export const GLSL_RULES: [RegExp, string][] = [
  [/\b(?:[biu]?vec[234]|mat[234](?:x[234])?|sampler(?:[123]D|Cube)(?:Shadow)?)\b/, "type"],
  [/\b(?:in|out|inout|uniform|layout|location|precision|highp|mediump|lowp|flat|smooth|attribute|varying)\b/, "keyword"],
  [/\bgl_\w+/, "constant"],
];

export function enhanceCLanguage(
  base: languages.IMonarchLanguage,
  tokenPostfix: string,
  extraRules: [RegExp, string][] = [],
): languages.IMonarchLanguage {
  const extra: Rule[] = [
    ...extraRules,
    [GL_CONSTANT, "constant"],
    [GL_TYPE, "type"],
    // if/while/sizeof/return da parantezle gelir: anahtar sözcükse anahtar sözcük kalır.
    [FUNCTION_CALL, { cases: { "@keywords": { token: "keyword.$0" }, "@default": "function" } }],
  ];
  const root = [...(base.tokenizer.root as Rule[])];
  const identifier = root.findIndex((r) => Array.isArray(r) && String(r[0]) === String(/[a-zA-Z_]\w*/));
  root.splice(identifier < 0 ? 0 : identifier, 0, ...extra);
  return { ...base, tokenPostfix, tokenizer: { ...base.tokenizer, root } };
}

const CONTROL = ["if", "else", "for", "while", "do", "switch", "case", "default", "break", "continue", "return", "goto"];

export type SyntaxColors = Record<
  "function" | "keyword" | "control" | "type" | "constant" | "number" | "string" | "comment" | "identifier" | "delimiter",
  string
>;

/** Monaco kuralları bir temanın sözdizimi renklerinden (token öneki eşleşir: "keyword" → "keyword.int.c"). */
export function syntaxRules(c: SyntaxColors, italicComments = true): { token: string; foreground: string; fontStyle?: string }[] {
  return [
    { token: "function", foreground: c.function },
    { token: "keyword", foreground: c.keyword },
    ...CONTROL.map((k) => ({ token: `keyword.${k}`, foreground: c.control })),
    { token: "keyword.directive", foreground: c.control },
    { token: "type", foreground: c.type },
    { token: "constant", foreground: c.constant },
    { token: "number", foreground: c.number },
    { token: "string", foreground: c.string },
    { token: "comment", foreground: c.comment, ...(italicComments ? { fontStyle: "italic" } : {}) },
    { token: "identifier", foreground: c.identifier },
    { token: "delimiter", foreground: c.delimiter },
  ];
}

/** VS Code "Dark+" renkleri (Standart koyu tema; testler buna göre). */
export const VSCODE_DARK_RULES = syntaxRules({
  function: "DCDCAA", keyword: "569CD6", control: "C586C0", type: "4EC9B0", constant: "4FC1FF", number: "B5CEA8",
  string: "CE9178", comment: "6A9955", identifier: "9CDCFE", delimiter: "D4D4D4",
}, false);
