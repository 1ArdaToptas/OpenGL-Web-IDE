// Örnek galerisi tarayıcı modunda: depo kökündeki templates/ derleme anında pakete gömülür (tek kaynak;
// yerel motor da aynı dosyaları kullanır). Şablon kökü = "baslangic", ek örnekler examples/<id>/.
import type { Profile } from "../lib/types";
import type { ProjectFiles, WebExample } from "./browserIde";

const PROFILE_DIRS: Record<string, Profile> = { "legacy-freeglut": "legacy", "modern-glfw": "modern" };

const metas = import.meta.glob("../../../templates/*/{example.json,examples/*/example.json}", {
  eager: true,
  import: "default",
}) as Record<string, { title: string; description: string; kind: "statik" | "animasyon" }>;

const sources = import.meta.glob(
  [
    "../../../templates/*/{src,shaders}/**/*.*", "../../../templates/*/examples/*/{src,shaders}/**/*.*",
    "!**/*.ppm", "!**/*.bmp", // ikili: aşağıda
  ],
  { eager: true, query: "?raw", import: "default" },
) as Record<string, string>;
// İkili dosyalar (doku resimleri) ?raw ile UTF-8 diye okunup bozulmasın: base64 veri URL'si olarak gömülür
const binaries = import.meta.glob("../../../templates/*/examples/*/src/**/*.{ppm,bmp}", {
  eager: true, query: "?inline", import: "default",
}) as Record<string, string>;

/** "data:...;base64,XXXX" → baytlar */
export function decodeDataUrl(url: string): Uint8Array {
  const bin = atob(url.slice(url.indexOf(",") + 1));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function build(): WebExample[] {
  const result: WebExample[] = [];
  for (const [metaPath, meta] of Object.entries(metas)) {
    const m = /templates\/([^/]+)\/(?:examples\/([^/]+)\/)?example\.json$/.exec(metaPath);
    const profile = m && PROFILE_DIRS[m[1]];
    if (!profile) continue;
    const base = metaPath.slice(0, -"example.json".length);
    const files: ProjectFiles = {};
    for (const [path, content] of [...Object.entries(sources), ...Object.entries(binaries)]) {
      if (!path.startsWith(base)) continue;
      const rel = path.slice(base.length);
      if (!rel.startsWith("src/") && !rel.startsWith("shaders/")) continue; // examples/ alt klasörleri hariç
      files[rel] = content.startsWith("data:") && /\.(ppm|bmp)$/.test(rel) ? decodeDataUrl(content) : content;
    }
    result.push({ id: m[2] ?? "baslangic", profile, ...meta, files });
  }
  // Varsayılan örnek her profilde ilk sırada
  return result.sort((a, b) => a.profile.localeCompare(b.profile) || (a.id === "baslangic" ? -1 : b.id === "baslangic" ? 1 : a.id.localeCompare(b.id)));
}

export const WEB_EXAMPLES = build();
