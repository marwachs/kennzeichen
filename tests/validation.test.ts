import { describe, expect, it } from "vitest";
import { huColorForYear } from "../src/hu";
import type { PlateInput } from "../src/types";
import {
  asciiPlateId,
  exportFilename,
  maxCharsFor,
  validatePlate,
} from "../src/validation";

function base(over: Partial<PlateInput> = {}): PlateInput {
  return {
    district: "B",
    letters: "AB",
    digits: "1234",
    kind: "normal",
    layout: "one-line",
    seasonal: false,
    seasonStart: 4,
    seasonEnd: 10,
    huYear: 2029,
    huMonth: 6,
    state: "Berlin",
    showHu: true,
    showSeal: true,
    style: "classic",
    ...over,
  };
}

describe("validatePlate", () => {
  it("accepts the sample plate B AB 1234", () => {
    const result = validatePlate(base());
    expect(result.ok).toBe(true);
    expect(result.district?.name).toContain("Berlin");
    expect(result.display).toBe("B AB 1234");
    expect(result.charCount).toBe(7);
    expect(result.maxChars).toBe(8);
  });

  it("warns on unknown district but stays usable", () => {
    const result = validatePlate(base({ district: "XYZ", letters: "A", digits: "12" }));
    expect(result.ok).toBe(true);
    expect(result.issues.some((i) => i.level === "warning" && i.field === "district")).toBe(true);
  });

  it("rejects umlauts in recognition letters", () => {
    const result = validatePlate(base({ letters: "Ä" }));
    expect(result.ok).toBe(false);
    expect(result.issues.some((i) => i.field === "letters")).toBe(true);
  });

  it("rejects leading zero and overlong numbers", () => {
    expect(validatePlate(base({ digits: "0123" })).ok).toBe(false);
    expect(validatePlate(base({ digits: "12345" })).ok).toBe(false);
  });

  it("enforces the 8-character rule for normal plates", () => {
    const ok = validatePlate(base({ district: "HH", letters: "XY", digits: "1234" }));
    expect(ok.ok).toBe(true);
    expect(ok.charCount).toBe(8);

    const tooLong = validatePlate(base({ district: "ABG", letters: "XY", digits: "1234" }));
    expect(tooLong.ok).toBe(false);
    expect(tooLong.issues.some((i) => i.field === "length")).toBe(true);
  });

  it("tightens the budget for E/H and Saisonkennzeichen", () => {
    expect(maxCharsFor({ kind: "normal", seasonal: false, layout: "one-line" })).toBe(8);
    expect(maxCharsFor({ kind: "e", seasonal: false, layout: "one-line" })).toBe(7);
    expect(maxCharsFor({ kind: "h", seasonal: true, layout: "one-line" })).toBe(6);

    const eTooLong = validatePlate(base({ district: "HH", letters: "XY", digits: "1234", kind: "e" }));
    expect(eTooLong.ok).toBe(false);
  });

  it("flags banned letter pairs without blocking export", () => {
    const result = validatePlate(base({ letters: "NS", digits: "12" }));
    expect(result.ok).toBe(true);
    expect(result.issues.some((i) => i.message.includes("NS"))).toBe(true);
  });

  it("accepts district umlauts such as FÜ", () => {
    const result = validatePlate(base({ district: "FÜ", letters: "A", digits: "12" }));
    expect(result.ok).toBe(true);
    expect(result.district?.name).toContain("Fürth");
  });

  it("rejects invalid season spans", () => {
    const result = validatePlate(base({ seasonal: true, seasonStart: 5, seasonEnd: 5 }));
    expect(result.ok).toBe(false);
  });
});

describe("filenames and HU colors", () => {
  it("builds ASCII filenames within 30 characters", () => {
    expect(asciiPlateId(base({ district: "FÜ", letters: "A", digits: "12" }))).toBe("FUEA12");
    const name = exportFilename(base(), "");
    expect(name).toBe("Plate_BAB1234.png");
    expect(name.length).toBeLessThanOrEqual(30);
    expect(exportFilename(base(), "420x200").length).toBeLessThanOrEqual(30);
  });

  it("uses the official HU color rotation", () => {
    expect(huColorForYear(2024).name).toBe("Grün");
    expect(huColorForYear(2025).name).toBe("Orange");
    expect(huColorForYear(2026).name).toBe("Blau");
    expect(huColorForYear(2027).name).toBe("Gelb");
    expect(huColorForYear(2028).name).toBe("Braun");
    expect(huColorForYear(2029).name).toBe("Rosa");
  });
});
