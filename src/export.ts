import { renderPlateCanvas } from "./render";
import { exportFilename } from "./validation";
import type { PlateInput } from "./types";

export type ExportKind =
  | "decal-256"
  | "decal-128"
  | "plate-420x100"
  | "plate-420x200"
  | "hires";

export interface ExportSpec {
  kind: ExportKind;
  width: number;
  height: number;
  maxBytes: number;
  transparent: boolean;
  variant: string;
  label: string;
}

export const EXPORT_SPECS: Record<ExportKind, ExportSpec> = {
  "decal-256": {
    kind: "decal-256",
    width: 256,
    height: 256,
    maxBytes: 320 * 1024,
    transparent: true,
    variant: "",
    label: "Tesla Decal 256",
  },
  "decal-128": {
    kind: "decal-128",
    width: 128,
    height: 128,
    maxBytes: 320 * 1024,
    transparent: true,
    variant: "128",
    label: "Tesla Decal 128",
  },
  "plate-420x100": {
    kind: "plate-420x100",
    width: 420,
    height: 100,
    maxBytes: 500 * 1024,
    transparent: false,
    variant: "",
    label: "LicensePlate 420×100",
  },
  "plate-420x200": {
    kind: "plate-420x200",
    width: 420,
    height: 200,
    maxBytes: 500 * 1024,
    transparent: true,
    variant: "420x200",
    label: "LicensePlate 420×200",
  },
  hires: {
    kind: "hires",
    width: 1560,
    height: 330,
    maxBytes: 2 * 1024 * 1024,
    transparent: false,
    variant: "HD",
    label: "Hochauflösend",
  },
};

function fitRect(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  mode: "width" | "contain",
): { x: number; y: number; w: number; h: number } {
  if (mode === "width") {
    const w = dstW;
    const h = (srcH / srcW) * w;
    return { x: 0, y: (dstH - h) / 2, w, h };
  }
  const scale = Math.min(dstW / srcW, dstH / srcH);
  const w = srcW * scale;
  const h = srcH * scale;
  return { x: (dstW - w) / 2, y: (dstH - h) / 2, w, h };
}

export function composeExport(input: PlateInput, kind: ExportKind): HTMLCanvasElement {
  const spec = EXPORT_SPECS[kind];
  const plate = renderPlateCanvas(input, kind === "hires" ? 3 : 4);
  const canvas = document.createElement("canvas");

  if (kind === "hires") {
    canvas.width = plate.width;
    canvas.height = plate.height;
  } else {
    canvas.width = spec.width;
    canvas.height = spec.height;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas wird nicht unterstützt.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (!spec.transparent) {
    ctx.fillStyle = "#f3f3ee";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  } else {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  // Decals and the wide plate slot use the full width so the characters stay as large as the frame allows.
  const widthFit = fitRect(plate.width, plate.height, canvas.width, canvas.height, "width");
  const box =
    kind.startsWith("decal") || (kind === "plate-420x200" && widthFit.h <= canvas.height)
      ? widthFit
      : fitRect(plate.width, plate.height, canvas.width, canvas.height, "contain");

  if (kind === "plate-420x100" && input.layout === "one-line") {
    ctx.drawImage(plate, 0, 0, canvas.width, canvas.height);
  } else if (kind === "hires") {
    ctx.drawImage(plate, 0, 0);
  } else {
    ctx.drawImage(plate, box.x, box.y, box.w, box.h);
  }
  return canvas;
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error("PNG konnte nicht erzeugt werden."));
      else resolve(blob);
    }, "image/png");
  });
}

export async function buildExport(
  input: PlateInput,
  kind: ExportKind,
): Promise<{ blob: Blob; filename: string; width: number; height: number }> {
  const canvas = composeExport(input, kind);
  const blob = await canvasToPngBlob(canvas);
  const spec = EXPORT_SPECS[kind];
  if (blob.size > spec.maxBytes) {
    throw new Error(`${spec.label} ist ${Math.round(blob.size / 1024)} KB und überschreitet das Limit.`);
  }
  return {
    blob,
    filename: exportFilename(input, spec.variant),
    width: canvas.width,
    height: canvas.height,
  };
}

export async function downloadExport(input: PlateInput, kind: ExportKind): Promise<void> {
  const { blob, filename } = await buildExport(input, kind);
  const file = new File([blob], filename, { type: "image/png" });
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title: filename });
      return;
    } catch (err) {
      if ((err as DOMException).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
