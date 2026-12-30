import { lookupDistrict } from "./districts";
import type { PlateInput, ValidationIssue, ValidationResult } from "./types";

const UMLAUTS = /[ÄÖÜäöüßẞ]/;
const DISTRICT_RE = /^[A-ZÄÖÜ]{1,3}$/;
const LETTERS_RE = /^[A-Z]{1,2}$/;
const DIGITS_RE = /^[1-9][0-9]{0,3}$/;

/** Commonly withheld recognition-letter pairs (NS-Zeit / sittenwidrig). */
export const BANNED_LETTER_PAIRS = ["HJ", "KZ", "NS", "SA", "SS", "NZ"] as const;

export function normalizeDistrict(value: string): string {
  return value.trim().toLocaleUpperCase("de-DE").replace(/[^A-ZÄÖÜ]/g, "");
}

export function normalizeLetters(value: string): string {
  return value.trim().toLocaleUpperCase("de-DE").replace(/[^A-ZÄÖÜ]/g, "");
}

export function normalizeDigits(value: string): string {
  return value.trim().replace(/[^0-9]/g, "");
}

export function maxCharsFor(input: Pick<PlateInput, "kind" | "seasonal" | "layout">): number {
  // FZV Anlage 4: regular plates max 8 Stellen.
  // E/H suffixes are extra; reservation practice and H-rules keep the base at 7.
  // Saisonkennzeichen: max 7, with E/H additionally 6.
  let max = 8;
  if (input.kind === "e" || input.kind === "h") max = 7;
  if (input.seasonal) max = Math.min(max, input.kind === "normal" ? 7 : 6);
  if (input.layout === "two-line") {
    // Two-line plates still obey the same character budget; the limit is not raised.
    return max;
  }
  return max;
}

export function suffixFor(kind: PlateInput["kind"]): string {
  if (kind === "e") return "E";
  if (kind === "h") return "H";
  return "";
}

export function formatPlate(input: Pick<PlateInput, "district" | "letters" | "digits" | "kind">): string {
  const district = normalizeDistrict(input.district);
  const letters = normalizeLetters(input.letters);
  const digits = normalizeDigits(input.digits);
  const suffix = suffixFor(input.kind);
  return [district, letters, `${digits}${suffix}`].filter(Boolean).join(" ");
}

export function asciiPlateId(input: Pick<PlateInput, "district" | "letters" | "digits" | "kind">): string {
  const raw = `${normalizeDistrict(input.district)}${normalizeLetters(input.letters)}${normalizeDigits(input.digits)}${suffixFor(input.kind)}`;
  return raw
    .replace(/Ä/g, "AE")
    .replace(/Ö/g, "OE")
    .replace(/Ü/g, "UE")
    .replace(/[^A-Z0-9]/g, "");
}

export function exportFilename(
  input: Pick<PlateInput, "district" | "letters" | "digits" | "kind">,
  variant: string,
): string {
  const id = asciiPlateId(input) || "KENNZEICHEN";
  const base = `Plate_${id}`;
  const extra = variant ? `_${variant}` : "";
  let name = `${base}${extra}.png`;
  if (name.length > 30) {
    name = `${base}.png`.slice(0, 30);
    if (!name.endsWith(".png")) name = `${name.slice(0, 26)}.png`;
  }
  return name.replace(/[^A-Za-z0-9._]/g, "");
}

function seasonLengthOk(start: number, end: number): boolean {
  if (start < 1 || start > 12 || end < 1 || end > 12) return false;
  const span = start <= end ? end - start + 1 : 12 - start + 1 + end;
  return span >= 2 && span <= 11;
}

export function validatePlate(input: PlateInput): ValidationResult {
  const issues: ValidationIssue[] = [];
  const district = normalizeDistrict(input.district);
  const letters = normalizeLetters(input.letters);
  const digits = normalizeDigits(input.digits);
  const found = district ? lookupDistrict(district) : null;
  const maxChars = maxCharsFor(input);
  const charCount = district.length + letters.length + digits.length;

  if (!district) {
    issues.push({ level: "error", field: "district", message: "Bitte ein Unterscheidungszeichen eingeben." });
  } else if (!DISTRICT_RE.test(district)) {
    issues.push({
      level: "error",
      field: "district",
      message: "Unterscheidungszeichen: 1–3 Buchstaben (Umlaute erlaubt, z. B. FÜ).",
    });
  } else if (!found) {
    issues.push({
      level: "warning",
      field: "district",
      message: `„${district}“ steht nicht in der hinterlegten Liste. Das Schild wird trotzdem erzeugt.`,
    });
  } else if (found.status === "alt") {
    issues.push({
      level: "warning",
      field: "district",
      message: `${found.code} ist ein Altkennzeichen (${found.name.replace(" (Altkennzeichen)", "")}) und wird nicht mehr neu ausgegeben.`,
    });
  }

  if (!letters) {
    issues.push({ level: "error", field: "letters", message: "Bitte 1–2 Erkennungsbuchstaben eingeben." });
  } else if (UMLAUTS.test(input.letters) || UMLAUTS.test(letters)) {
    issues.push({
      level: "error",
      field: "letters",
      message: "Umlaute sind in den Erkennungsbuchstaben nicht zulässig.",
    });
  } else if (!LETTERS_RE.test(letters)) {
    issues.push({
      level: "error",
      field: "letters",
      message: "Erkennungsbuchstaben: genau 1 oder 2 Buchstaben A–Z.",
    });
  } else if ((BANNED_LETTER_PAIRS as readonly string[]).includes(letters)) {
    issues.push({
      level: "warning",
      field: "letters",
      message: `Die Kombination „${letters}“ wird in der Regel nicht zugeteilt.`,
    });
  }

  if (!digits) {
    issues.push({ level: "error", field: "digits", message: "Bitte eine Erkennungszahl eingeben." });
  } else if (digits.startsWith("0")) {
    issues.push({
      level: "error",
      field: "digits",
      message: "Die Erkennungszahl darf nicht mit 0 beginnen.",
    });
  } else if (!DIGITS_RE.test(digits)) {
    issues.push({
      level: "error",
      field: "digits",
      message: "Erkennungszahl: 1–4 Ziffern ohne führende Null.",
    });
  }

  if (charCount > maxChars) {
    issues.push({
      level: "error",
      field: "length",
      message: `Zu viele Stellen: ${charCount} von höchstens ${maxChars} (ohne E/H-Zusatz).`,
    });
  }

  if (input.seasonal) {
    if (!seasonLengthOk(input.seasonStart, input.seasonEnd)) {
      issues.push({
        level: "error",
        field: "season",
        message: "Saisonzeitraum: volle Monate, mindestens 2 und höchstens 11 Monate.",
      });
    }
  }

  if (input.huMonth < 1 || input.huMonth > 12) {
    issues.push({ level: "error", field: "form", message: "HU-Monat muss zwischen 1 und 12 liegen." });
  }

  const ok = !issues.some((i) => i.level === "error");
  return {
    ok,
    issues,
    district: found,
    normalized: { district, letters, digits },
    charCount,
    maxChars,
    display: formatPlate({ ...input, district, letters, digits }),
  };
}
