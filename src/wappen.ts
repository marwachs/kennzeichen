import { bundeslandByName } from "./states";

export const WAPPEN_FILES = [
  "BW", "BY", "BE", "BB", "HB", "HH", "HE", "MV",
  "NI", "NW", "RP", "SL", "SN", "ST", "SH", "TH",
  "DE", "DE-Y",
] as const;

export type WappenId = (typeof WAPPEN_FILES)[number];

const images = new Map<string, HTMLImageElement>();
let ready: Promise<void> | null = null;

export function wappenKey(stateName: string, district: string): WappenId {
  const code = district.trim().toUpperCase();
  if (stateName === "Bund" || stateName === "bundesweit") {
    return code === "Y" ? "DE-Y" : "DE";
  }
  const land = bundeslandByName(stateName);
  if (land && land.id !== "DE") return land.id as WappenId;
  return "BE";
}

export function wappenImage(stateName: string, district: string): HTMLImageElement | null {
  return images.get(wappenKey(stateName, district)) ?? null;
}

function normalizeSvg(svg: string): string {
  const view = svg.match(/viewBox="([^"]+)"/);
  const width = svg.match(/\swidth="([^"]+)"/);
  const height = svg.match(/\sheight="([^"]+)"/);
  const usable = width && height && !width[1].includes("%") && !height[1].includes("%");
  if (usable || !view) return svg;
  const parts = view[1].trim().split(/[\s,]+/).map(Number);
  const w = parts[2];
  const h = parts[3];
  if (!w || !h) return svg;
  return svg.replace(/<svg\b([^>]*)>/, (_match, attrs: string) => {
    const cleaned = attrs.replace(/\s(width|height)="[^"]*"/g, "");
    return `<svg${cleaned} width="${w}" height="${h}">`;
  });
}

async function loadOne(id: WappenId): Promise<void> {
  const response = await fetch(`${import.meta.env.BASE_URL}wappen/${id}.svg`);
  if (!response.ok) throw new Error(`Wappen ${id} fehlt.`);
  const svg = normalizeSvg(await response.text());
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const image = new Image();
  image.src = url;
  await image.decode();
  images.set(id, image);
}

export function loadWappen(): Promise<void> {
  if (!ready) {
    ready = Promise.all(WAPPEN_FILES.map((id) => loadOne(id))).then(() => undefined);
  }
  return ready;
}

export function wappenReady(): boolean {
  return images.size === WAPPEN_FILES.length;
}
