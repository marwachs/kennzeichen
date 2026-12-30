export type PlateKind = "normal" | "e" | "h";
export type PlateLayout = "one-line" | "two-line";
export type PlateStyle = "classic" | "3d-matt" | "3d-glanz" | "carbon" | "carbon-glanz";
export type DistrictStatus = "current" | "alt";

export interface District {
  code: string;
  name: string;
  state: string;
  status: DistrictStatus;
}

export interface PlateInput {
  district: string;
  letters: string;
  digits: string;
  kind: PlateKind;
  layout: PlateLayout;
  seasonal: boolean;
  seasonStart: number;
  seasonEnd: number;
  huYear: number;
  huMonth: number;
  state: string;
  showHu: boolean;
  showSeal: boolean;
  style: PlateStyle;
}

export interface ValidationIssue {
  level: "error" | "warning";
  field: "district" | "letters" | "digits" | "season" | "length" | "form";
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  issues: ValidationIssue[];
  district: District | null;
  normalized: {
    district: string;
    letters: string;
    digits: string;
  };
  charCount: number;
  maxChars: number;
  display: string;
}

export interface HuColor {
  name: string;
  ral: string;
  fill: string;
  ring: string;
}
