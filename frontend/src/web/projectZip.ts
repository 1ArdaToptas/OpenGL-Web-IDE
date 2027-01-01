// Projeyi ZIP olarak dışa/içe aktarma ve projeye dosya ekleme kuralları (tarayıcı modu). Saf işlevler: depo yok.
// Yabancı ZIP'ler de açılır: ortak üst klasör atılır, kökteki kaynaklar src/ altına, shader'lar shaders/ altına konur.
import { strToU8, unzipSync, zipSync } from "fflate";
import type { Profile } from "../lib/types";
import type { ProjectFiles } from "./browserIde";
import { PathRejected, isImage, validateFilePath, validateProjectName } from "./paths";

/** Bir projenin (ve ZIP'in) toplam boyut sınırı; açılmadan önce başlıktaki gerçek boyuta bakılır. */
export const MAX_PROJECT_BYTES = 20_000_000;
export const MAX_TEXT_BYTES = 1_000_000;
const MAX_FILES = 500;
const MANIFEST = "oglide.json";

export class ImportRejected extends Error {}

export interface ImportedProject {
  name: string;
  profile: Profile;
  files: ProjectFiles;
  /** ZIP'te olup alınmayanlar (desteklenmeyen tür, çok büyük metin …) */
  skipped: string[];
  /** Adı kurallara uymadığı için değiştirilenler */
  renamed: { from: string; to: string }[];
}

const bytesOf = (content: string | Uint8Array) => (typeof content === "string" ? strToU8(content) : content);

export const projectSize = (files: ProjectFiles) => Object.values(files).reduce((n, c) => n + bytesOf(c).length, 0);

export function exportZip(name: string, profile: Profile, files: ProjectFiles): Uint8Array {
  const entries = Object.entries(files).map(([path, content]) => [path, bytesOf(content)]);
  return zipSync({ [MANIFEST]: strToU8(JSON.stringify({ name, profile }, null, 2)), ...Object.fromEntries(entries) });
}

const TURKISH: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", Ç: "C", Ğ: "G", İ: "I", Ö: "O", Ş: "S", Ü: "U" };

/** "ödev 1.c" → "odev_1.c". Kurala uyan ad değişmez. */
export function safeSegment(segment: string): string {
  const ascii = [...segment.normalize("NFC")].map((c) => TURKISH[c] ?? c).join("");
  return ascii.replace(/[^A-Za-z0-9_.-]+/g, "_").replace(/^[.-]+/, "");
}

/** Metin UTF-8 değilse eski Türkçe Windows editörlerinin kodlaması (1254) sayılır. */
function decodeText(data: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return new TextDecoder("windows-1254").decode(data);
  }
}

/** Dosyayı projedeki yerine hazırlar; kurallara uymuyorsa PathRejected / ImportRejected. */
export function prepareFile(rawPath: string, data: Uint8Array): { path: string; content: string | Uint8Array } {
  const parts = rawPath.split("/").map(safeSegment);
  // "MAIN.C": derleyici yalnız küçük harfli uzantıyı kaynak sayar. Resim adı koda yazıldığı gibi kalır.
  if (!isImage(rawPath)) parts[parts.length - 1] = parts.at(-1)!.replace(/\.[^.]+$/, (ext) => ext.toLowerCase());
  const inPlace = parts.length > 1 && (parts[0] === "src" || parts[0] === "shaders");
  const path = inPlace ? parts.join("/") : `${/\.(vert|frag|geom|glsl)$/i.test(rawPath) ? "shaders" : "src"}/${parts.join("/")}`;
  validateFilePath(path, { images: true });
  if (isImage(path)) return { path, content: data.slice() };
  if (data.length > MAX_TEXT_BYTES) throw new ImportRejected(`Dosya çok büyük (en çok 1 MB): ${rawPath}`);
  return { path, content: decodeText(data) };
}

function readManifest(data: Uint8Array | undefined): { name?: string; profile?: Profile } {
  try {
    const m = JSON.parse(new TextDecoder().decode(data));
    return {
      name: typeof m?.name === "string" ? m.name : undefined,
      profile: m?.profile === "legacy" || m?.profile === "modern" ? m.profile : undefined,
    };
  } catch {
    return {};
  }
}

const guessProfile = (files: ProjectFiles): Profile =>
  Object.values(files).some((c) => typeof c === "string" && /#\s*include\s*[<"](GLFW\/|glad\/|GL\/glew)/.test(c)) ? "modern" : "legacy";

function projectName(candidates: (string | undefined)[]): string {
  for (const c of candidates) {
    try {
      if (c) return validateProjectName(safeSegment(c).replace(/\./g, "_").replace(/^_+/, "").slice(0, 60));
    } catch {
      /* sıradaki aday */
    }
  }
  return "proje";
}

/** Sistem çöpü: sessizce atlanır, "alınmadı" listesinde gösterilmez. */
const isJunk = (path: string) => /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini)(\/|$)/i.test(path);

export function importZip(zip: Uint8Array, zipName: string): ImportedProject {
  if (zip.length > MAX_PROJECT_BYTES) throw new ImportRejected("ZIP çok büyük (en çok 20 MB).");
  let total = 0;
  let count = 0;
  let raw: Record<string, Uint8Array>;
  try {
    raw = unzipSync(zip, {
      filter: (f) => {
        if (f.name.endsWith("/") || isJunk(f.name)) return false;
        total += f.originalSize;
        count++;
        // Sıkıştırma bombası: içerik açılmadan reddedilir
        if (total > MAX_PROJECT_BYTES) throw new ImportRejected("ZIP'in içindeki dosyalar çok büyük (toplam en çok 20 MB).");
        if (count > MAX_FILES) throw new ImportRejected(`ZIP'te çok fazla dosya var (en çok ${MAX_FILES}).`);
        return true;
      },
    });
  } catch (e) {
    if (e instanceof ImportRejected) throw e;
    throw new ImportRejected("Bu dosya açılamadı. Geçerli, parolasız bir ZIP dosyası seç.");
  }

  // Windows'un bazı araçları "\" yazar
  const entries = Object.entries(raw).map(([p, d]) => [p.replaceAll("\\", "/"), d] as const);
  const top = entries[0]?.[0].split("/")[0];
  const wrapped = entries.length > 0 && !["src", "shaders"].includes(top!) && entries.every(([p]) => p.startsWith(`${top}/`));
  const inner = entries.map(([p, d]) => [wrapped ? p.slice(top!.length + 1) : p, d] as const);

  const manifest = readManifest(inner.find(([p]) => p === MANIFEST)?.[1]);
  const files: ProjectFiles = {};
  const skipped: string[] = [];
  const renamed: ImportedProject["renamed"] = [];
  for (const [p, d] of inner) {
    if (p === MANIFEST) continue;
    try {
      const { path, content } = prepareFile(p, d);
      if (Object.hasOwn(files, path)) skipped.push(p); // iki ad aynı yere düştü: ilki kalır
      else {
        files[path] = content;
        if (path.split("/").at(-1) !== p.split("/").at(-1)) renamed.push({ from: p, to: path });
      }
    } catch (e) {
      if (!(e instanceof PathRejected || e instanceof ImportRejected)) throw e;
      skipped.push(p);
    }
  }
  if (!Object.keys(files).some((p) => /\.(c|cpp)$/i.test(p))) throw new ImportRejected("ZIP'te C veya C++ kaynak dosyası (.c, .cpp) bulunamadı.");
  return {
    name: projectName([manifest.name, zipName.replace(/\.zip$/i, ""), wrapped ? top : undefined]),
    profile: manifest.profile ?? guessProfile(files),
    files,
    skipped,
    renamed,
  };
}
