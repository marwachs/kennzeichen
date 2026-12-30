import type { HuColor } from "./types";

/** Official HU sticker colors since 1974, six-year rotation (StVZO). */
const HU_COLORS: Record<number, HuColor> = {
  0: { name: "Braun", ral: "8004", fill: "#8d5a3c", ring: "#6e432c" },
  1: { name: "Rosa", ral: "3015", fill: "#e3a0b5", ring: "#c47d96" },
  2: { name: "Grün", ral: "6018", fill: "#4caf3a", ring: "#2f8a24" },
  3: { name: "Orange", ral: "2000", fill: "#e36a12", ring: "#b84e08" },
  4: { name: "Blau", ral: "5015", fill: "#1f7ec8", ring: "#155e99" },
  5: { name: "Gelb", ral: "1012", fill: "#e0b000", ring: "#b38c00" },
};

export function huColorForYear(year: number): HuColor {
  const mod = ((year % 6) + 6) % 6;
  // 2022 -> braun (mod 0), 2023 rosa, 2024 grün, 2025 orange, 2026 blau, 2027 gelb
  const key = ((year - 2022) % 6 + 6) % 6;
  return HU_COLORS[key] ?? HU_COLORS[mod];
}

export function huYearOptions(now = new Date()): number[] {
  const current = now.getFullYear();
  const years: number[] = [];
  for (let y = current - 2; y <= current + 4; y += 1) years.push(y);
  return years;
}
