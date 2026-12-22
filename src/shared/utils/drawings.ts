// Dibujos de productos y envases para las tarjetas táctiles.
// Son SVG fijos (no vienen del usuario ni del servidor).

export type KeyDrawing =
  | "soda"
  | "bidon12"
  | "bidon20"
  | "natural"
  | "frio"
  | "agua"
  | "gas";

type Bubble = [number, number, number];

function bubbles(list: Bubble[]): string {
  return list
    .map(
      ([x, y, r]) =>
        `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" fill-opacity=".8" stroke="#e3b521"/>`,
    )
    .join("");
}

function label(x: number, y: number, w: number, h: number): string {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#073047"/><path d="M${x} ${y + h - 10}q${w / 4} -8 ${w / 2} 0t${w / 2} -2v8q0 4 -4 4h-${w - 8}q-4 0 -4 -4z" fill="#5fa82a"/><circle cx="${x + w / 2}" cy="${y + h / 2 - 5}" r="${Math.min(w, h) / 4.2}" fill="none" stroke="#f0c931" stroke-width="3.5" stroke-dasharray="${w} 9"/>`;
}

function jug(x: number, y: number, w: number, h: number): string {
  return (
    `<rect x="${x + w / 2 - 13}" y="${y}" width="26" height="14" rx="4" fill="#f0c931"/>` +
    `<path d="M${x + w / 2 - 11} ${y + 14}h22v8q${w / 2 - 11} 8 ${w / 2 - 11} 26v${h - 58}q0 10 -10 10h-${w - 20}q-10 0 -10 -10v-${h - 58}q0 -18 ${w / 2 - 11} -26z" fill="#6cc3e6"/>` +
    `<path d="M${x + 4} ${y + 58}h${w - 8}M${x + 4} ${y + h - 18}h${w - 8}" stroke="#0b7fb5" stroke-width="3" opacity=".45"/>` +
    `<path d="M${x + 12} ${y + 48}v${h - 80}" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>` +
    label(x + 22, y + 70, w - 36, h - 100)
  );
}

export const DRAWINGS: Record<KeyDrawing, string> = {
  soda:
    `<rect x="86" y="14" width="28" height="18" rx="4" fill="#f0c931"/><path d="M88 32h24v26q18 14 18 42v86q0 10 -10 10h-40q-10 0 -10 -10v-86q0 -28 18 -42z" fill="#59b98f"/><path d="M79 94v86" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>` +
    label(70, 112, 60, 50) +
    bubbles([
      [96, 74, 4],
      [108, 92, 5],
      [112, 70, 3],
      [98, 178, 4],
      [112, 184, 3],
    ]),
  bidon12: jug(56, 48, 88, 148),
  bidon20: jug(44, 14, 112, 182),
  natural: `<path d="M74 10h52q8 0 8 8v66h-68v-66q0-8 8-8z" fill="#6cc3e6"/><path d="M78 22v52" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/><path d="M58 84h84l-6 60h-72z" fill="#fff" stroke="#073047" stroke-width="4"/><rect x="92" y="116" width="16" height="24" rx="3" fill="#0b7fb5"/><path d="M62 144h76v8h-76zM70 152h10v44h-10zM120 152h10v44h-10z" fill="#073047"/>`,
  frio: `<path d="M78 6h44q8 0 8 8v46h-60v-46q0-8 8-8z" fill="#6cc3e6"/><rect x="56" y="60" width="88" height="136" rx="8" fill="#fff" stroke="#073047" stroke-width="4"/><rect x="68" y="72" width="64" height="50" rx="5" fill="#073047"/><rect x="80" y="82" width="12" height="18" rx="2" fill="#2fa8e0"/><rect x="108" y="82" width="12" height="18" rx="2" fill="#e0483e"/><path d="M72 122h56" stroke="#f0c931" stroke-width="5"/><path d="M70 178q20-14 34-6t26-8v18q0 4-4 4h-52q-4 0-4-4z" fill="#5fa82a"/>`,
  agua: `<path d="M100 20q52 72 52 112a52 52 0 0 1-104 0q0-40 52-112z" fill="#2fa8e0"/><path d="M70 132a32 32 0 0 0 26 34" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".8"/>`,
  gas: `<rect x="90" y="10" width="20" height="24" rx="3" fill="#073047"/><path d="M76 22h48" stroke="#073047" stroke-width="7" stroke-linecap="round"/><path d="M66 74q0-36 34-40q34 4 34 40v112q0 10-10 10h-48q-10 0-10-10z" fill="#8c9aa3"/><path d="M66 92h68v26h-68z" fill="#f0c931"/><path d="M78 80v104" stroke="#fff" stroke-width="5" opacity=".4"/>`,
};

// Todas las claves de dibujo disponibles (para el selector de asset del
// formulario de productos).
export const KEY_DRAWINGS = Object.keys(DRAWINGS) as KeyDrawing[];

// Elige el dibujo según el nombre del producto o envase. Si no reconoce
// el nombre, usa la gota de agua.
export function chooseDrawing(name: string): KeyDrawing {
  const text = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

  if (/dispenser|frio|calor/.test(text)) return "frio";
  if (/soda|sifon/.test(text)) return "soda";
  if (/\bgas\b/.test(text)) return "gas";
  if (/\b12\b/.test(text)) return "bidon12";
  if (/\b20\b|bidon/.test(text)) return "bidon20";
  if (/natural/.test(text)) return "natural";

  return "agua";
}
