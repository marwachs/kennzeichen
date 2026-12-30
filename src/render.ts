import { huColorForYear } from "./hu";
import { suffixFor } from "./validation";
import { wappenImage } from "./wappen";
import type { PlateInput } from "./types";

export interface RenderOptions {
  width: number;
  height: number;
  input: PlateInput;
}

const FONT_MTL = "PlateMtl";
const FONT_ENG = "PlateEng";

/** One-line plate, FZV Anlage 4 / DIN 74069. */
const ONE = {
  w: 520,
  h: 110,
  border: 4.5,
  radius: 10,
  euW: 45,
  charH: 75,
  letterW: { mittel: 47.5, eng: 40.5 },
  digitW: { mittel: 44.5, eng: 38.5 },
  charGap: 8.5,
  charGapMin: 8,
  groupGap: 27,
  groupGapMin: 24,
  sealGap: 65.5,
  sealGapMin: 63.5,
  padMin: 8,
  huD: 35,
  sealD: 45,
  seasonW: 46,
  starOrbit: 15,
  starR: 2.5,
  dH: 20,
};

/** Two-line plate, same character height, narrower blank. */
const TWO = {
  w: 340,
  h: 200,
  border: 4.5,
  radius: 10,
  euW: 40,
  charH: 75,
  letterW: { mittel: 47.5, eng: 40.5 },
  digitW: { mittel: 44.5, eng: 38.5 },
  charGap: 8.5,
  charGapMin: 8,
  groupGap: 27,
  groupGapMin: 24,
  sealGap: 65.5,
  sealGapMin: 63.5,
  padMin: 8,
  huD: 35,
  sealD: 45,
  seasonW: 42,
  starOrbit: 13,
  starR: 2.2,
  dH: 18,
};

type Spec = typeof ONE;
type Script = "mittel" | "eng";

let fontsReady: Promise<void> | null = null;

export function loadPlateFonts(): Promise<void> {
  if (!fontsReady) {
    fontsReady = (async () => {
      const base = import.meta.env.BASE_URL;
      const faces = [
        new FontFace(FONT_MTL, `url(${base}fonts/GL-Nummernschild-Mtl.ttf)`),
        new FontFace(FONT_ENG, `url(${base}fonts/GL-Nummernschild-Eng.ttf)`),
      ];
      await Promise.all(faces.map((f) => f.load()));
      for (const face of faces) document.fonts.add(face);
    })();
  }
  return fontsReady;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    const a2 = a + Math.PI / 5;
    ctx.lineTo(cx + Math.cos(a2) * r * 0.382, cy + Math.sin(a2) * r * 0.382);
  }
  ctx.closePath();
  ctx.fill();
}

interface GlyphMetrics {
  capRatio: number;
  ascentRatio: number;
}

const metricCache = new Map<string, GlyphMetrics>();

function fontMetrics(ctx: CanvasRenderingContext2D, font: string): GlyphMetrics {
  const cached = metricCache.get(font);
  if (cached) return cached;
  const probe = 200;
  ctx.save();
  ctx.font = `${probe}px "${font}"`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const m = ctx.measureText("H");
  ctx.restore();
  const cap = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const metrics = {
    capRatio: cap > 0 ? cap / probe : 0.7,
    ascentRatio: m.actualBoundingBoxAscent / probe,
  };
  metricCache.set(font, metrics);
  return metrics;
}

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function slotMm(ch: string, script: Script, spec: Spec): number {
  return isDigit(ch) ? spec.digitW[script] : spec.letterW[script];
}

function groupWidthMm(text: string, script: Script, spec: Spec, gap: number): number {
  if (!text) return 0;
  let width = 0;
  for (let i = 0; i < text.length; i += 1) {
    width += slotMm(text[i]!, script, spec);
    if (i < text.length - 1) width += gap;
  }
  return width;
}

function drawEuBand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  spec: Spec,
  sy: number,
): void {
  ctx.fillStyle = "#003399";
  ctx.fillRect(x, y, w, h);

  const cx = x + w / 2;
  const starCy = y + h * 0.34;
  const orbit = spec.starOrbit * sy;
  const starR = spec.starR * sy;
  ctx.fillStyle = "#ffcc00";
  for (let i = 0; i < 12; i += 1) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 12;
    drawStar(ctx, cx + Math.cos(a) * orbit, starCy + Math.sin(a) * orbit, starR);
  }

  const dSize = spec.dH * sy;
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 ${dSize}px "Arial", "Helvetica", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("D", cx, y + h * 0.78);
}

function drawHuPlakette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  year: number,
  month: number,
): void {
  const color = huColorForYear(year);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = color.fill;
  ctx.fill();
  ctx.lineWidth = Math.max(1, radius * 0.06);
  ctx.strokeStyle = color.ring;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fill();

  ctx.fillStyle = "#111";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${Math.max(7, Math.round(radius * 0.30))}px "Arial", sans-serif`;
  for (let m = 1; m <= 12; m += 1) {
    const offset = (m - month + 12) % 12;
    const angle = -Math.PI / 2 - (offset * Math.PI) / 6;
    const tx = cx + Math.cos(angle) * radius * 0.78;
    const ty = cy + Math.sin(angle) * radius * 0.78;
    ctx.fillText(String(m), tx, ty);
  }

  const decOffset = (12 - month + 12) % 12;
  const decAngle = -Math.PI / 2 - (decOffset * Math.PI) / 6;
  ctx.strokeStyle = "#111";
  ctx.lineWidth = Math.max(1.2, radius * 0.08);
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.93, decAngle - 0.28, decAngle + 0.28);
  ctx.stroke();

  ctx.fillStyle = "#111";
  ctx.font = `800 ${Math.round(radius * 0.52)}px "Arial", sans-serif`;
  ctx.fillText(String(year).slice(-2), cx, cy + radius * 0.02);
  ctx.restore();
}

function drawSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  stateName: string,
  district: string,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = "#eceae4";
  ctx.fill();
  ctx.lineWidth = Math.max(1, radius * 0.045);
  ctx.strokeStyle = "#4a4a4a";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.90, 0, Math.PI * 2);
  ctx.strokeStyle = "#8d8d8d";
  ctx.lineWidth = Math.max(0.8, radius * 0.02);
  ctx.stroke();

  const image = wappenImage(stateName, district);
  if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
    const maxW = radius * 1.38;
    const maxH = radius * 1.50;
    const scale = Math.min(maxW / image.naturalWidth, maxH / image.naturalHeight);
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    ctx.drawImage(image, cx - w / 2, cy - h / 2, w, h);
  }
  ctx.restore();
}

function drawGlyph(
  ctx: CanvasRenderingContext2D,
  ch: string,
  x: number,
  baseline: number,
  slotW: number,
  font: string,
  fontSize: number,
): void {
  ctx.font = `${fontSize}px "${font}"`;
  const natural = Math.max(1, ctx.measureText(ch).width);
  const scaleX = slotW / natural;
  ctx.save();
  ctx.translate(x, baseline);
  ctx.scale(scaleX, 1);
  ctx.font = `${fontSize}px "${font}"`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#141414";
  ctx.fillText(ch, 0, 0);
  ctx.restore();
}

function drawGroup(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  baseline: number,
  script: Script,
  spec: Spec,
  gapPx: number,
  sx: number,
  font: string,
  fontSize: number,
): number {
  let cursor = x;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    const slotW = slotMm(ch, script, spec) * sx;
    drawGlyph(ctx, ch, cursor, baseline, slotW, font, fontSize);
    cursor += slotW + (i < text.length - 1 ? gapPx : 0);
  }
  return cursor;
}

interface Fit {
  script: Script;
  charGap: number;
  groupGap: number;
  sealGap: number;
}

function fits(widthMm: number, limitMm: number): boolean {
  return widthMm <= limitMm + 0.05;
}

function lineWidthMm(
  district: string,
  letters: string,
  number: string,
  script: Script,
  spec: Spec,
  gaps: { charGap: number; groupGap: number; sealGap: number },
  twoLine: boolean,
): number {
  if (twoLine) {
    const top = groupWidthMm(district, script, spec, gaps.charGap) + gaps.sealGap;
    const bottom =
      groupWidthMm(letters, script, spec, gaps.charGap) +
      gaps.groupGap +
      groupWidthMm(number, script, spec, gaps.charGap);
    return Math.max(top, bottom);
  }
  return (
    groupWidthMm(district, script, spec, gaps.charGap) +
    gaps.sealGap +
    groupWidthMm(letters, script, spec, gaps.charGap) +
    gaps.groupGap +
    groupWidthMm(number, script, spec, gaps.charGap)
  );
}

function chooseFit(
  district: string,
  letters: string,
  number: string,
  spec: Spec,
  contentMm: number,
  reserveSeal: boolean,
  twoLine: boolean,
): Fit {
  const scripts: Script[] = ["mittel", "eng"];
  const gapSets = [
    { charGap: spec.charGap, groupGap: spec.groupGap, sealGap: reserveSeal ? spec.sealGap : spec.groupGap },
    { charGap: spec.charGapMin, groupGap: spec.groupGapMin, sealGap: reserveSeal ? spec.sealGapMin : spec.groupGapMin },
    { charGap: 6, groupGap: 16, sealGap: reserveSeal ? 58 : 16 },
  ];

  for (const script of scripts) {
    for (const gaps of gapSets) {
      if (fits(lineWidthMm(district, letters, number, script, spec, gaps, twoLine), contentMm)) {
        return { script, ...gaps };
      }
    }
  }

  return {
    script: "eng",
    charGap: 5,
    groupGap: 12,
    sealGap: reserveSeal ? 54 : 12,
  };
}

function drawSeason(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  start: number,
  end: number,
  sy: number,
): void {
  ctx.strokeStyle = "#141414";
  ctx.lineWidth = Math.max(1.5, 1.6 * sy);
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.08);
  ctx.lineTo(x, y + h * 0.92);
  ctx.stroke();

  const cx = x + w / 2;
  ctx.fillStyle = "#141414";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${Math.round(h * 0.28)}px "Arial", sans-serif`;
  ctx.fillText(String(start).padStart(2, "0"), cx, y + h * 0.30);
  ctx.fillText(String(end).padStart(2, "0"), cx, y + h * 0.70);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.18, y + h * 0.50);
  ctx.lineTo(x + w * 0.82, y + h * 0.50);
  ctx.stroke();
}

export function drawPlate(ctx: CanvasRenderingContext2D, opts: RenderOptions): void {
  const { width, height, input } = opts;
  const twoLine = input.layout === "two-line";
  const spec = twoLine ? TWO : ONE;
  const sx = width / spec.w;
  const sy = height / spec.h;

  const district = input.district;
  const letters = input.letters;
  const suffix = suffixFor(input.kind);
  const number = `${input.digits}${suffix}`;
  const reserveSeal = input.showHu || input.showSeal;

  ctx.clearRect(0, 0, width, height);

  const radius = spec.radius * Math.min(sx, sy);
  const border = spec.border * Math.min(sx, sy);

  ctx.save();
  roundRect(ctx, 0, 0, width, height, radius);
  ctx.clip();

  // Raised black frame, then the reflective white field inside it.
  ctx.fillStyle = "#111111";
  ctx.fillRect(0, 0, width, height);

  const innerR = Math.max(0, radius - border);
  roundRect(ctx, border, border, width - border * 2, height - border * 2, innerR);
  ctx.save();
  ctx.clip();

  const body = ctx.createLinearGradient(0, border, 0, height - border);
  body.addColorStop(0, "#f7f6f1");
  body.addColorStop(0.5, "#f3f2ec");
  body.addColorStop(1, "#ebeae3");
  ctx.fillStyle = body;
  ctx.fillRect(border, border, width - border * 2, height - border * 2);

  const euW = spec.euW * sx;
  drawEuBand(ctx, border, border, euW, height - border * 2, spec, sy);

  const seasonW = input.seasonal ? spec.seasonW * sx : 0;
  const contentLeft = border + euW;
  const contentRight = width - border - seasonW;
  const contentMm = (contentRight - contentLeft) / sx - spec.padMin * 2;

  const fit = chooseFit(district, letters, number, spec, contentMm, reserveSeal, twoLine);
  const font = fit.script === "eng" ? FONT_ENG : FONT_MTL;
  const metrics = fontMetrics(ctx, font);
  const capPx = spec.charH * sy;
  const fontSize = capPx / metrics.capRatio;
  const ascentPx = metrics.ascentRatio * fontSize;

  const charGap = fit.charGap * sx;
  const groupGap = fit.groupGap * sx;
  const sealGap = fit.sealGap * sx;

  const used =
    groupWidthMm(district, fit.script, spec, fit.charGap) * sx +
    sealGap +
    groupWidthMm(letters, fit.script, spec, fit.charGap) * sx +
    groupGap +
    groupWidthMm(number, fit.script, spec, fit.charGap) * sx;
  const available = contentRight - contentLeft - spec.padMin * 2 * sx;
  const sidePad = spec.padMin * sx + Math.max(0, available - used) / 2;

  if (!twoLine) {
    const inkTop = (height - capPx) / 2;
    const baseline = inkTop + ascentPx;
    let x = contentLeft + sidePad;
    x = drawGroup(ctx, district, x, baseline, fit.script, spec, charGap, sx, font, fontSize);

    const stickerCx = x + sealGap / 2;
    const huR = (spec.huD / 2) * sy;
    const sealR = (spec.sealD / 2) * sy;
    const stack = huR * 2 + sealR * 2 + 3 * sy;
    const stackTop = (height - stack) / 2;
    if (input.showHu) {
      drawHuPlakette(ctx, stickerCx, stackTop + huR, huR, input.huYear, input.huMonth);
    }
    if (input.showSeal) {
      drawSeal(ctx, stickerCx, stackTop + huR * 2 + 3 * sy + sealR, sealR, input.state, input.district);
    }

    x += sealGap;
    x = drawGroup(ctx, letters, x, baseline, fit.script, spec, charGap, sx, font, fontSize);
    x += groupGap;
    drawGroup(ctx, number, x, baseline, fit.script, spec, charGap, sx, font, fontSize);
  } else {
    const lineMargin = ((spec.h - spec.charH * 2) / 3) * sy;
    const topInk = lineMargin;
    const botInk = lineMargin + capPx + lineMargin;
    const topBase = topInk + ascentPx;
    const botBase = botInk + ascentPx;

    const dW = groupWidthMm(district, fit.script, spec, fit.charGap) * sx;
    const topUsed = dW + sealGap;
    const topAvail = contentRight - contentLeft - spec.padMin * 2 * sx;
    let x = contentLeft + spec.padMin * sx + Math.max(0, topAvail - topUsed) / 2;
    x = drawGroup(ctx, district, x, topBase, fit.script, spec, charGap, sx, font, fontSize);

    const stickerCx = x + sealGap / 2;
    const huR = (spec.huD / 2) * sy;
    const sealR = (spec.sealD / 2) * sy;
    const stack = huR * 2 + sealR * 2 + 3 * sy;
    const stackTop = Math.max(border + 2 * sy, (height / 2 - stack) / 2);
    if (input.showHu) drawHuPlakette(ctx, stickerCx, stackTop + huR, huR, input.huYear, input.huMonth);
    if (input.showSeal) drawSeal(ctx, stickerCx, stackTop + huR * 2 + 3 * sy + sealR, sealR, input.state, input.district);

    const lW = groupWidthMm(letters, fit.script, spec, fit.charGap) * sx;
    const nW = groupWidthMm(number, fit.script, spec, fit.charGap) * sx;
    const botUsed = lW + groupGap + nW;
    x = contentLeft + spec.padMin * sx + Math.max(0, topAvail - botUsed) / 2;
    x = drawGroup(ctx, letters, x, botBase, fit.script, spec, charGap, sx, font, fontSize);
    x += groupGap;
    drawGroup(ctx, number, x, botBase, fit.script, spec, charGap, sx, font, fontSize);
  }

  if (input.seasonal) {
    drawSeason(
      ctx,
      width - border - seasonW,
      border,
      seasonW,
      height - border * 2,
      input.seasonStart,
      input.seasonEnd,
      sy,
    );
  }

  ctx.restore();
  ctx.restore();
}

export function platePixelSize(layout: PlateInput["layout"], scale = 1): { width: number; height: number } {
  if (layout === "two-line") return { width: Math.round(680 * scale), height: Math.round(400 * scale) };
  return { width: Math.round(1040 * scale), height: Math.round(220 * scale) };
}

export function renderPlateCanvas(input: PlateInput, scale = 2): HTMLCanvasElement {
  const size = platePixelSize(input.layout, scale);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas wird nicht unterstützt.");
  drawPlate(ctx, { width: size.width, height: size.height, input });
  return canvas;
}
