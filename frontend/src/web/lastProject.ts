// Sayfa yenilenince son açık proje ve dosya geri gelir (yalnız tarayıcı modu).
const KEY = "oglide.son-proje";

export interface LastProject {
  project: string;
  path?: string;
}

export function saveLastProject(last: LastProject | null): void {
  try {
    if (last) localStorage.setItem(KEY, JSON.stringify(last));
    else localStorage.removeItem(KEY);
  } catch {
    /* depolama kapalı: hatırlanmaz */
  }
}

export function loadLastProject(): LastProject | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return typeof v?.project === "string" ? { project: v.project, path: typeof v.path === "string" ? v.path : undefined } : null;
  } catch {
    return null;
  }
}
