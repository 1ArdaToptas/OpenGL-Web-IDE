// Bütün temaların tek kaynağı: arayüz değişkenleri (CSS), editör (Monaco), sözdizimi ve terminal renkleri.
// Bileşenler ham renk kullanmaz; yalnız bu değişkenleri (Tailwind: bg-bg, text-fg, bg-accent …) kullanır.
// Her paletin kontrastı palettes.test.ts ile denetlenir (metin ≥ 4.5:1, odak halkası ≥ 3:1).

export interface UiTokens {
  bg: string; // uygulama zemini
  surface: string; // paneller: araç çubuğu, kenar çubuğu, sekmeler
  surface2: string; // üzerine gelme / seçili satır
  border: string;
  borderStrong: string;
  fg: string; // birincil metin
  fgMuted: string; // ikincil metin
  accent: string; // Çalıştır / başarı / vurgu
  onAccent: string;
  danger: string; // Durdur / hata
  onDanger: string;
  warning: string;
  info: string;
  ring: string; // odak halkası
  stage: string; // OpenGL görüntü alanının çevresi
  scrim: string; // pencere (modal) arkası karartma
  scrollbar: string; // kaydırma çubuğu tutamacı
  glow: string; // vurgu düğmelerinin hafif parlaması (box-shadow) — çoğu temada yok
  success?: string; // başarı metni/işareti; verilmezse accent (accent'i yeşil olmayan yeni temalar ayırır)
  accentFg?: string; // panel üstünde vurgu renkli yazı; verilmezse accent
}

export interface Palette {
  label: string;
  dark: boolean;
  ui: UiTokens;
  editor: { bg: string; fg: string; lineHighlight: string; lineNumber: string; selection: string; cursor: string };
  /** Monaco belirteç renkleri (# olmadan) */
  syntax: Record<"function" | "keyword" | "control" | "type" | "constant" | "number" | "string" | "comment" | "identifier" | "delimiter", string>;
  terminal: Record<string, string>;
  /** Monaco'nun menü, öneri ve arama kutularındaki seçili satır; verilirse bu kutular tamamen temaya boyanır */
  widgets?: { selection: string; onSelection: string };
  /** Yalnız bu temanın biçim değişkenleri (ör. Windows 98 kabartmaları); index.css'teki kurallar kullanır */
  skin?: Record<`--${string}`, string>;
}

const ansi = (o: { red: string; green: string; yellow: string; blue: string; magenta: string; cyan: string; white: string }) => ({
  ...o,
  brightRed: o.red, brightGreen: o.green, brightYellow: o.yellow, brightBlue: o.blue, brightMagenta: o.magenta,
  brightCyan: o.cyan, brightWhite: o.white,
});

export const PALETTES = {
  standart: {
    label: "Standart (koyu)",
    dark: true,
    ui: {
      bg: "#0f172a", surface: "#1b2336", surface2: "#272f42", border: "#334155", borderStrong: "#475569",
      fg: "#f8fafc", fgMuted: "#94a3b8", accent: "#22c55e", onAccent: "#0f172a", danger: "#f87171", onDanger: "#0f172a",
      warning: "#f59e0b", info: "#38bdf8", ring: "#38bdf8", stage: "#000000", scrim: "rgb(0 0 0 / 0.6)",
      scrollbar: "#475569", glow: "none",
    },
    editor: { bg: "#0f172a", fg: "#d4d4d4", lineHighlight: "#1b2336", lineNumber: "#64748b", selection: "#264f78", cursor: "#aeafad" },
    syntax: {
      function: "DCDCAA", keyword: "569CD6", control: "C586C0", type: "4EC9B0", constant: "4FC1FF", number: "B5CEA8",
      string: "CE9178", comment: "6A9955", identifier: "9CDCFE", delimiter: "D4D4D4",
    },
    terminal: { background: "#0f172a", foreground: "#f8fafc" },
  },
  sakura: {
    label: "Sakura (toz pembe)",
    dark: false,
    ui: {
      bg: "#fff4f8", surface: "#fce4ee", surface2: "#f8cfe0", border: "#efb3cb", borderStrong: "#e08ab0",
      fg: "#3d0f27", fgMuted: "#7a3558", accent: "#b4136b", onAccent: "#ffffff", danger: "#a8102a", onDanger: "#ffffff",
      warning: "#8c4a00", info: "#08588c", ring: "#c2185b", stage: "#f3d6e3", scrim: "rgb(61 15 39 / 0.45)",
      scrollbar: "#e08ab0", glow: "none",
    },
    editor: { bg: "#fff7fa", fg: "#3d0f27", lineHighlight: "#fce4ee", lineNumber: "#9a6680", selection: "#f6c1d8", cursor: "#c2185b" },
    syntax: {
      function: "8A4B00", keyword: "B4136B", control: "7B2FA8", type: "00695C", constant: "0B6BA8", number: "2E7D32",
      string: "A3301C", comment: "765868", identifier: "3D0F27", delimiter: "5C3A4C",
    },
    terminal: {
      background: "#fff4f8", foreground: "#3d0f27", cursor: "#c2185b", selectionBackground: "#f6c1d8", black: "#3d0f27",
      ...ansi({ red: "#a8102a", green: "#0f6a2c", yellow: "#8c4a00", blue: "#08588c", magenta: "#b4136b", cyan: "#00695c", white: "#7a3558" }),
    },
  },
  acik: {
    label: "Standart açık",
    dark: false,
    ui: {
      bg: "#e9ebef", surface: "#f2f3f5", surface2: "#dde1e7", border: "#c9cfd8", borderStrong: "#a7b0bd",
      fg: "#1a1f2b", fgMuted: "#525c6b", accent: "#15803d", onAccent: "#ffffff", danger: "#b91c1c", onDanger: "#ffffff",
      warning: "#8a4600", info: "#1d4ed8", ring: "#2563eb", stage: "#d5dae1", scrim: "rgb(15 23 42 / 0.4)",
      scrollbar: "#b4bcc8", glow: "none",
    },
    editor: { bg: "#f5f6f8", fg: "#1f2328", lineHighlight: "#e9ecf0", lineNumber: "#6e7781", selection: "#cfe3ff", cursor: "#1f2328" },
    syntax: {
      function: "795E26", keyword: "0000FF", control: "AF00DB", type: "1F6E85", constant: "0070C1", number: "077A4F",
      string: "A31515", comment: "1E7A1E", identifier: "001080", delimiter: "333333",
    },
    terminal: {
      background: "#f5f6f8", foreground: "#1f2328", cursor: "#1f2328", selectionBackground: "#cfe3ff", black: "#1f2328",
      ...ansi({ red: "#b91c1c", green: "#15803d", yellow: "#8a4600", blue: "#1d4ed8", magenta: "#a21caf", cyan: "#0e7490", white: "#525c6b" }),
    },
  },
  orman: {
    label: "Orman",
    dark: false,
    ui: {
      bg: "#dfecdb", surface: "#cce0c6", surface2: "#b8d4b0", border: "#9cc192", borderStrong: "#6f9f64",
      fg: "#132a16", fgMuted: "#3b5a3e", accent: "#1d5c28", onAccent: "#ffffff", danger: "#a1261c", onDanger: "#ffffff",
      warning: "#7a4800", info: "#1a5876", ring: "#2e7d32", stage: "#c4dbbd", scrim: "rgb(19 42 22 / 0.42)",
      scrollbar: "#6f9f64", glow: "none",
    },
    editor: { bg: "#ebf4e8", fg: "#132a16", lineHighlight: "#dbead6", lineNumber: "#5f7a5c", selection: "#cde5c6", cursor: "#1d5c28" },
    syntax: {
      function: "7A4F00", keyword: "1D6B2C", control: "6A3D8A", type: "0F6B5C", constant: "1A5876", number: "8A4B00",
      string: "9B3A1A", comment: "56705A", identifier: "132A16", delimiter: "3B5A3E",
    },
    terminal: {
      background: "#dfecdb", foreground: "#132a16", cursor: "#1d5c28", selectionBackground: "#cde5c6", black: "#132a16",
      ...ansi({ red: "#a1261c", green: "#1d5c28", yellow: "#7a4800", blue: "#1a5876", magenta: "#6a3d8a", cyan: "#0f6b5c", white: "#3b5a3e" }),
    },
  },
  gokyuzu: {
    label: "Gökyüzü",
    dark: false,
    ui: {
      bg: "#dcebf8", surface: "#c8dff3", surface2: "#b3d2ee", border: "#95bfe4", borderStrong: "#5f9ad0",
      fg: "#0e2438", fgMuted: "#38546e", accent: "#0b57a8", onAccent: "#ffffff", danger: "#9c1f18", onDanger: "#ffffff",
      warning: "#7a4300", info: "#0b57a8", ring: "#1d6fc4", stage: "#c3dbf1", scrim: "rgb(14 36 56 / 0.42)",
      scrollbar: "#5f9ad0", glow: "none",
    },
    editor: { bg: "#e9f2fb", fg: "#0e2438", lineHighlight: "#d7e8f7", lineNumber: "#56708a", selection: "#c7def5", cursor: "#0b57a8" },
    syntax: {
      function: "7A5200", keyword: "0B4FA8", control: "7A2FA8", type: "0B6B78", constant: "0B57A8", number: "2A6F2A",
      string: "A3301C", comment: "52687F", identifier: "0E2438", delimiter: "38546E",
    },
    terminal: {
      background: "#dcebf8", foreground: "#0e2438", cursor: "#0b57a8", selectionBackground: "#c7def5", black: "#0e2438",
      ...ansi({ red: "#b0251d", green: "#1f6b2c", yellow: "#854a00", blue: "#0b57a8", magenta: "#7a2fa8", cyan: "#0b6b78", white: "#38546e" }),
    },
  },
  matrix: {
    label: "Koyu yeşil",
    dark: true,
    ui: {
      bg: "#020a04", surface: "#04140a", surface2: "#0a2414", border: "#0f3a1f", borderStrong: "#1d6b37",
      fg: "#c2f7cf", fgMuted: "#6fcf89", accent: "#00e63b", onAccent: "#001a08", danger: "#ff5c5c", onDanger: "#1a0000",
      warning: "#e6d400", info: "#4dffb0", ring: "#00ff41", stage: "#000000", scrim: "rgb(0 0 0 / 0.7)",
      scrollbar: "#1d6b37", glow: "0 0 6px rgb(0 255 65 / 0.45)",
    },
    editor: { bg: "#020a04", fg: "#c2f7cf", lineHighlight: "#06180c", lineNumber: "#3f9a5a", selection: "#0f3a1f", cursor: "#00ff41" },
    syntax: {
      function: "C6FF4D", keyword: "00FF41", control: "7DFFA0", type: "4DFFCF", constant: "39FF88", number: "A8FF60",
      string: "E6FF8A", comment: "3FA35C", identifier: "C2F7CF", delimiter: "6FD98C",
    },
    terminal: {
      background: "#020a04", foreground: "#c2f7cf", cursor: "#00ff41", selectionBackground: "#0f3a1f", black: "#020a04",
      ...ansi({ red: "#ff5c5c", green: "#00ff41", yellow: "#e6d400", blue: "#4dc4ff", magenta: "#d98cff", cyan: "#4dffcf", white: "#c2f7cf" }),
    },
  },
  valve: {
    label: "Endüstri",
    dark: true,
    ui: {
      bg: "#1a1c1e", surface: "#23262a", surface2: "#2e3237", border: "#3b4046", borderStrong: "#5b636c",
      fg: "#ece6da", fgMuted: "#a8a091", accent: "#f28c28", onAccent: "#1a1c1e", danger: "#ff7b72", onDanger: "#1a1c1e",
      warning: "#f2c14e", info: "#7ab8d6", ring: "#e0802b", stage: "#0d0e0f", scrim: "rgb(0 0 0 / 0.65)",
      scrollbar: "#5b636c", glow: "none",
    },
    editor: { bg: "#1a1c1e", fg: "#ece6da", lineHighlight: "#23262a", lineNumber: "#7c7468", selection: "#3d342a", cursor: "#f28c28" },
    syntax: {
      function: "F2C14E", keyword: "F28C28", control: "E0A458", type: "7EC0B0", constant: "D98B5F", number: "B5CEA8",
      string: "C9A27E", comment: "8C8478", identifier: "ECE6DA", delimiter: "B8B0A2",
    },
    terminal: {
      background: "#1a1c1e", foreground: "#ece6da", cursor: "#f28c28", selectionBackground: "#3d342a", black: "#1a1c1e",
      ...ansi({ red: "#ef5d55", green: "#8fc96a", yellow: "#f2c14e", blue: "#7ab8d6", magenta: "#d99ac5", cyan: "#7ec0b0", white: "#ece6da" }),
    },
  },
  lila: {
    label: "Lila",
    dark: false,
    ui: {
      bg: "#efe7f9", surface: "#e2d4f3", surface2: "#d3bfec", border: "#bfa3e2", borderStrong: "#9a76cc",
      fg: "#2a1840", fgMuted: "#563f74", accent: "#6b3fa0", onAccent: "#ffffff", danger: "#9c1530", onDanger: "#ffffff",
      warning: "#733f00", info: "#1f4a94", ring: "#7c4dbf", stage: "#dccdef", scrim: "rgb(42 24 64 / 0.42)",
      scrollbar: "#9a76cc", glow: "none",
    },
    editor: { bg: "#f6f1fc", fg: "#2a1840", lineHighlight: "#ebe1f7", lineNumber: "#75628f", selection: "#dac8f1", cursor: "#6b3fa0" },
    syntax: {
      function: "7A4F00", keyword: "6B2FA8", control: "A3176B", type: "0F6666", constant: "1F4A94", number: "2E6B2E",
      string: "A3301C", comment: "6B5C7E", identifier: "2A1840", delimiter: "4E3D66",
    },
    terminal: {
      background: "#efe7f9", foreground: "#2a1840", cursor: "#6b3fa0", selectionBackground: "#dac8f1", black: "#2a1840",
      ...ansi({ red: "#9c1530", green: "#2e6b2e", yellow: "#733f00", blue: "#1f4a94", magenta: "#6b2fa8", cyan: "#0f6666", white: "#563f74" }),
    },
  },
  yakut: {
    label: "Yakut",
    dark: true,
    ui: {
      bg: "#1c070d", surface: "#2a0d16", surface2: "#3d1521", border: "#5a2231", borderStrong: "#8a3a4f",
      fg: "#f7eeee", fgMuted: "#cfb6bc", accent: "#d11a48", onAccent: "#ffffff", danger: "#ff8552", onDanger: "#1c070d",
      warning: "#ffd24a", info: "#ffb3c7", ring: "#ff6f8f", stage: "#120408", scrim: "rgb(12 2 5 / 0.68)",
      scrollbar: "#8a3a4f", glow: "0 1px 8px rgb(209 26 72 / 0.28)", success: "#7fdca4", accentFg: "#ff8ba5",
    },
    editor: { bg: "#1f0910", fg: "#f7eeee", lineHighlight: "#2d0f19", lineNumber: "#a3707e", selection: "#5e2236", cursor: "#ff6f8f" },
    syntax: {
      function: "FFD9A0", keyword: "FF7F9E", control: "FF9E7A", type: "F2B5D4", constant: "D9B3FF", number: "FFC48A",
      string: "B8E0A8", comment: "AE8790", identifier: "F7EEEE", delimiter: "D9BFC4",
    },
    terminal: {
      background: "#1c070d", foreground: "#f7eeee", cursor: "#ff6f8f", selectionBackground: "#5e2236", black: "#1c070d",
      scrollbarSliderBackground: "#8a3a4f88", scrollbarSliderHoverBackground: "#8a3a4fcc", scrollbarSliderActiveBackground: "#8a3a4f",
      ...ansi({ red: "#ff8552", green: "#7fdca4", yellow: "#ffd24a", blue: "#a9c4ff", magenta: "#ffb3c7", cyan: "#8fdcd8", white: "#f7eeee" }),
    },
    widgets: { selection: "#5e2236", onSelection: "#ffffff" },
    skin: { "--control-accent": "#ff6f8f" },
  },
  lagun: {
    label: "Lagün",
    dark: true,
    ui: {
      bg: "#06262f", surface: "#0b3640", surface2: "#124a55", border: "#1f5f6b", borderStrong: "#3a8591",
      fg: "#f2fbfb", fgMuted: "#b3cdd0", accent: "#2dd4bf", onAccent: "#042127", danger: "#ff9494", onDanger: "#06262f",
      warning: "#ffd479", info: "#8fd8ff", ring: "#4fe3d2", stage: "#031a21", scrim: "rgb(2 18 23 / 0.62)",
      scrollbar: "#3a8591", glow: "none", success: "#a3f0c4", accentFg: "#4fe3d2",
    },
    editor: { bg: "#052029", fg: "#f2fbfb", lineHighlight: "#0a2f3a", lineNumber: "#6f9da3", selection: "#17525f", cursor: "#4fe3d2" },
    syntax: {
      function: "F9E2A0", keyword: "4FD8E8", control: "BDADFF", type: "5EEAD4", constant: "8FC7FF", number: "A8F0C0",
      string: "FFC09A", comment: "7FA6AA", identifier: "EAF7F7", delimiter: "A9C8CC",
    },
    terminal: {
      background: "#06262f", foreground: "#f2fbfb", cursor: "#4fe3d2", selectionBackground: "#17525f", black: "#06262f",
      scrollbarSliderBackground: "#3a859188", scrollbarSliderHoverBackground: "#3a8591cc", scrollbarSliderActiveBackground: "#3a8591",
      ...ansi({ red: "#ff9494", green: "#a3f0c4", yellow: "#ffd479", blue: "#8fc7ff", magenta: "#d3b8ff", cyan: "#4fe3d2", white: "#f2fbfb" }),
    },
    widgets: { selection: "#17525f", onSelection: "#ffffff" },
    skin: { "--control-accent": "#2dd4bf" },
  },
  win98: {
    label: "Windows 98 Klasik",
    dark: false,
    ui: {
      bg: "#c0c0c0", surface: "#cccccc", surface2: "#dadada", border: "#a0a0a0", borderStrong: "#808080",
      fg: "#000000", fgMuted: "#404040", accent: "#000080", onAccent: "#ffffff", danger: "#900000", onDanger: "#ffffff",
      warning: "#663d00", info: "#000080", ring: "#000000", stage: "#008080", scrim: "rgb(0 0 0 / 0.35)",
      scrollbar: "#808080", glow: "none", success: "#005500",
    },
    editor: { bg: "#ffffff", fg: "#000000", lineHighlight: "#f0f0f0", lineNumber: "#606060", selection: "#a6c8f5", cursor: "#000000" },
    syntax: {
      function: "795E26", keyword: "0000FF", control: "800080", type: "006080", constant: "8B0057", number: "007038",
      string: "A31515", comment: "007A00", identifier: "000000", delimiter: "303030",
    },
    // MS-DOS penceresi: siyah zemin, gri yazı
    terminal: {
      background: "#000000", foreground: "#c0c0c0", cursor: "#c0c0c0", selectionBackground: "#404080", black: "#000000",
      scrollbarSliderBackground: "#c0c0c0", scrollbarSliderHoverBackground: "#c0c0c0", scrollbarSliderActiveBackground: "#c0c0c0",
      ...ansi({ red: "#ff5555", green: "#55ff55", yellow: "#ffff55", blue: "#8c9cff", magenta: "#ff55ff", cyan: "#55ffff", white: "#ffffff" }),
    },
    widgets: { selection: "#000080", onSelection: "#ffffff" },
    skin: {
      "--control-accent": "#000080",
      "--w98-face": "#c0c0c0", "--w98-light": "#ffffff", "--w98-soft": "#dfdfdf", "--w98-shadow": "#808080", "--w98-dark": "#000000",
      "--w98-field": "#ffffff", "--w98-text": "#000000", "--w98-console": "#000000",
      "--w98-title-from": "#000080", "--w98-title-to": "#1a6fc4", "--w98-title-text": "#ffffff",
      "--w98-select": "#000080", "--w98-select-text": "#ffffff", "--w98-go": "#006400", "--w98-stop": "#900000",
    },
  },
} satisfies Record<string, Palette>;

export type ThemeId = keyof typeof PALETTES;

/** WCAG 2.x kontrast oranı (yalnız #rrggbb). */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** CSS değişken adları (index.css'teki @theme ile aynı). */
export function cssVariables(u: UiTokens): Record<string, string> {
  return {
    "--color-bg": u.bg, "--color-surface": u.surface, "--color-surface-2": u.surface2, "--color-border": u.border,
    "--color-border-strong": u.borderStrong, "--color-fg": u.fg, "--color-fg-muted": u.fgMuted, "--color-accent": u.accent,
    "--color-on-accent": u.onAccent, "--color-danger": u.danger, "--color-on-danger": u.onDanger, "--color-warning": u.warning,
    "--color-info": u.info, "--color-ring": u.ring, "--color-stage": u.stage, "--color-scrim": u.scrim,
    "--color-scrollbar": u.scrollbar, "--glow": u.glow, "--color-success": u.success ?? u.accent, "--color-accent-fg": u.accentFg ?? u.accent,
  };
}
