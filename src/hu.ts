import type { HuColor } from "./types";

/** Official HU sticker colors, six-year rotation (StVZO Anlage IX). Hex values are sRGB approximations of the RAL tones. */
const HU_COLORS: Record<number, HuColor> = {
  0: { name: "Braun", ral: "8004", fill: "#8F4E35", ring: "#6d3b28" },
  1: { name: "Rosa", ral: "3015", fill: "#E1A6AD", ring: "#c4848c" },
  2: { name: "Grün", ral: "6018", fill: "#48A43F", ring: "#347a2e" },
  3: { name: "Orange", ral: "2000", fill: "#DD7907", ring: "#b05f05" },
  4: { name: "Blau", ral: "5015", fill: "#2874B2", ring: "#1c5686" },
  5: { name: "Gelb", ral: "1012", fill: "#DDAF27", ring: "#b08a1c" },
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
