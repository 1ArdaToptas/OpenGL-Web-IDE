// Az sayıda satır içi SVG (ADR-015): tek çizgi stili, 16 px, metnin yanında dekoratif.
const PATHS = {
  file: "M4 1.5h5.5L13 5v9.5H4z M9.5 1.5V5H13",
  folder: "M1.5 3.5h4.5l1.5 1.5h7v8.5h-13z",
  build: "M2 13.5 8.5 7 M9 3l4 4-2 2-4-4z M11 1.5l3.5 3.5",
  play: "M4.5 2.5v11l9-5.5z",
  stop: "M3.5 3.5h9v9h-9z",
  close: "M4 4l8 8 M12 4l-8 8",
  plus: "M8 3v10 M3 8h10",
  more: "M3.5 7.3a.7.7 0 1 0 0 1.4a.7.7 0 1 0 0-1.4z M8 7.3a.7.7 0 1 0 0 1.4a.7.7 0 1 0 0-1.4z M12.5 7.3a.7.7 0 1 0 0 1.4a.7.7 0 1 0 0-1.4z",
  download: "M8 2v8 M4.5 6.5 8 10l3.5-3.5 M2.5 13.5h11",
  upload: "M8 10.5v-8 M4.5 6 8 2.5 11.5 6 M2.5 13.5h11",
  rename: "M10.5 2.5l3 3-8 8h-3v-3z M9 4l3 3",
  // Bildirimler
  check: "M3 8.5l3 3 7-7",
  info: "M8 1.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13z M8 7v4.5 M8 4.5v.5",
  warning: "M8 1.8l6.5 12H1.5z M8 6v4 M8 12v.3",
  error: "M8 1.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13z M5.5 5.5l5 5 M10.5 5.5l-5 5",
  // Görüntü penceresi
  popout: "M9 2.5h4.5V7 M13.5 2.5 8 8 M11.5 9.5v4h-9v-9h4",
  dock: "M2.5 2.5h11v11h-11z M2.5 9.5h11",
  fullscreen: "M2.5 6V2.5H6 M10 2.5h3.5V6 M13.5 10v3.5H10 M6 13.5H2.5V10",
  maximize: "M2.5 2.5h11v11h-11z M2.5 5h11",
  minimize: "M3.5 12h9",
  dockBack: "M13.5 2.5H7 M13.5 2.5V9 M13.5 2.5 7 9 M4.5 6.5h-2v7h7v-2",
  restore: "M4.5 4.5h9v9h-9z M2.5 11.5v-9h9",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
      strokeLinecap="round"
      className={`shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
