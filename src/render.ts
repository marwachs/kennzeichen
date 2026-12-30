import { huColorForYear } from "./hu";
import { suffixFor } from "./validation";
import { wappenImage } from "./wappen";
import type { PlateInput, PlateStyle } from "./types";

export interface RenderOptions {
  width: number;
  height: number;
  input: PlateInput;
}

const FONT_MTL = "PlateMtl";
const FONT_ENG = "PlateEng";
const FONT_HU = "HuDin";
const FONT_HU_ENG = "HuDinCondensed";
const HU_INK = "#0A0A0D";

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
        new FontFace(FONT_HU, `url(${base}fonts/D-DIN.ttf)`),
        new FontFace(FONT_HU_ENG, `url(${base}fonts/D-DINCondensed.ttf)`),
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

function monthAngle(printedMonth: number, dueMonth: number): number {
  // Printed sticker has 12 at the top and 1 to the right. The due month is rotated to the top.
  const steps = (printedMonth - dueMonth + 12) % 12;
  return -Math.PI / 2 + (steps * Math.PI) / 6;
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
  const R = radius;
  // StVZO Anlage IX, scaled from the 35 mm sticker: 0.7 mm lines, 3 mm ticks,
  // 4 mm month digits, 5 mm year digits.
  const line = Math.max(1, R * (0.7 / 17.5));
  const tick = R * (3 / 17.5);
  const innerR = R * (6.15 / 17.5);
  // Black rim stays outside the month digits so 11, 12 and 1 remain readable.
  const outerBand = R * 0.86;
  const numberR = R * 0.655;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = color.fill;
  ctx.fill();

  // Black fields sit on the printed 11-12-1 sector and move with the sticker.
  const mark = monthAngle(12, month);
  const sector = Math.PI / 3;
  ctx.fillStyle = HU_INK;
  ctx.beginPath();
  ctx.arc(cx, cy, R - line * 0.2, mark - sector / 2, mark + sector / 2);
  ctx.arc(cx, cy, outerBand, mark + sector / 2, mark - sector / 2, true);
  ctx.closePath();
  ctx.fill();

  for (const printed of [11, 12, 1]) {
    const a = monthAngle(printed, month);
    const half = printed === 12 ? 0.34 : 0.26;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR + tick * 1.15, a - half, a + half);
    ctx.arc(cx, cy, innerR + line, a + half, a - half, true);
    ctx.closePath();
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.lineWidth = line * 1.35;
  ctx.strokeStyle = HU_INK;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.fillStyle = color.fill;
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = HU_INK;
  ctx.stroke();

  ctx.strokeStyle = HU_INK;
  ctx.lineWidth = line;
  ctx.lineCap = "butt";
  for (let m = 1; m <= 12; m += 1) {
    const boundary = monthAngle(m, month) + Math.PI / 12;
    const c = Math.cos(boundary);
    const s = Math.sin(boundary);
    ctx.beginPath();
    ctx.moveTo(cx + c * (R - line * 0.4), cy + s * (R - line * 0.4));
    ctx.lineTo(cx + c * (R - tick), cy + s * (R - tick));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + c * (innerR + line * 0.2), cy + s * (innerR + line * 0.2));
    ctx.lineTo(cx + c * (innerR + tick), cy + s * (innerR + tick));
    ctx.stroke();
  }

  ctx.fillStyle = HU_INK;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const monthSize = Math.max(6, R * (4 / 17.5) * 1.22);
  for (let m = 1; m <= 12; m += 1) {
    const a = monthAngle(m, month);
    const label = String(m);
    const font = label.length > 1 ? FONT_HU_ENG : FONT_HU;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * numberR, cy + Math.sin(a) * numberR);
    ctx.rotate(a + Math.PI / 2);
    ctx.font = `700 ${monthSize}px "${font}", "Arial Narrow", Arial, sans-serif`;
    ctx.fillText(label, 0, monthSize * 0.04);
    ctx.restore();
  }

  // Applied stickers keep the year upright while the month ring turns.
  const yearSize = Math.max(8, R * (5 / 17.5) * 1.55);
  ctx.font = `700 ${yearSize}px "${FONT_HU_ENG}", "Arial Narrow", Arial, sans-serif`;
  ctx.fillText(String(year).slice(-2), cx, cy + yearSize * 0.04);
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

let carbonPattern: CanvasPattern | null = null;
let carbonGlossPattern: CanvasPattern | null = null;

function makeCarbonPattern(gloss: boolean): CanvasPattern {
  const tile = document.createElement("canvas");
  tile.width = 16;
  tile.height = 16;
  const t = tile.getContext("2d");
  if (!t) throw new Error("Canvas wird nicht unterstützt.");
  t.fillStyle = gloss ? "#141414" : "#1b1b1b";
  t.fillRect(0, 0, 16, 16);
  t.strokeStyle = gloss ? "#3a3a3a" : "#2c2c2c";
  t.lineWidth = 1.2;
  for (let i = -16; i < 32; i += 4) {
    t.beginPath();
    t.moveTo(i, 0);
    t.lineTo(i + 16, 16);
    t.stroke();
    t.beginPath();
    t.moveTo(i + 16, 0);
    t.lineTo(i, 16);
    t.stroke();
  }
  t.fillStyle = gloss ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.04)";
  for (let y = 0; y < 16; y += 4) {
    for (let x = (y / 4) % 2 === 0 ? 0 : 2; x < 16; x += 4) {
      t.fillRect(x, y, 2, 2);
    }
  }
  const pattern = t.createPattern(tile, "repeat");
  if (!pattern) throw new Error("Carbonmuster fehlt.");
  return pattern;
}

function glyphPattern(style: PlateStyle): string | CanvasPattern {
  if (style === "carbon" || style === "carbon-glanz") {
    if (style === "carbon") {
      carbonPattern ??= makeCarbonPattern(false);
      return carbonPattern;
    }
    carbonGlossPattern ??= makeCarbonPattern(true);
    return carbonGlossPattern;
  }
  if (style === "3d-matt") return "#1a1a1a";
  return "#141414";
}

function drawGlyph(
  ctx: CanvasRenderingContext2D,
  ch: string,
  x: number,
  baseline: number,
  slotW: number,
  font: string,
  fontSize: number,
  style: PlateStyle,
): void {
  ctx.font = `${fontSize}px "${font}"`;
  const natural = Math.max(1, ctx.measureText(ch).width);
  const scaleX = slotW / natural;
  const raised = style !== "classic";
  ctx.save();
  ctx.translate(x, baseline);
  ctx.scale(scaleX, 1);
  ctx.font = `${fontSize}px "${font}"`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (raised) {
    const depth = Math.max(1, fontSize * 0.035);
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.fillText(ch, depth * 0.7, depth);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillText(ch, -depth * 0.25, -depth * 0.35);
  }
  if (style === "3d-glanz") {
    const g = ctx.createLinearGradient(0, -fontSize, 0, fontSize * 0.2);
    g.addColorStop(0, "#5a5a5a");
    g.addColorStop(0.22, "#1a1a1a");
    g.addColorStop(0.55, "#050505");
    g.addColorStop(1, "#303030");
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = glyphPattern(style);
  }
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
  style: PlateStyle,
): number {
  let cursor = x;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    const slotW = slotMm(ch, script, spec) * sx;
    drawGlyph(ctx, ch, cursor, baseline, slotW, font, fontSize, style);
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

  // Classic plates keep the current black frame. 3D and carbon plates use a matte black rim.
  ctx.fillStyle = input.style === "classic" ? "#111111" : "#161616";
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
    x = drawGroup(ctx, district, x, baseline, fit.script, spec, charGap, sx, font, fontSize, input.style);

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
    x = drawGroup(ctx, letters, x, baseline, fit.script, spec, charGap, sx, font, fontSize, input.style);
    x += groupGap;
    drawGroup(ctx, number, x, baseline, fit.script, spec, charGap, sx, font, fontSize, input.style);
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
    x = drawGroup(ctx, district, x, topBase, fit.script, spec, charGap, sx, font, fontSize, input.style);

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
    x = drawGroup(ctx, letters, x, botBase, fit.script, spec, charGap, sx, font, fontSize, input.style);
    x += groupGap;
    drawGroup(ctx, number, x, botBase, fit.script, spec, charGap, sx, font, fontSize, input.style);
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
