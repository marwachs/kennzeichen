export interface Bundesland {
  id: string;
  name: string;
  short: string;
  sealFill: string;
  sealInk: string;
}

export const BUNDESLAENDER: Bundesland[] = [
  { id: "BW", name: "Baden-Württemberg", short: "BW", sealFill: "#f2d36b", sealInk: "#1a1a1a" },
  { id: "BY", name: "Bayern", short: "BY", sealFill: "#d7e7f7", sealInk: "#1d4f91" },
  { id: "BE", name: "Berlin", short: "BE", sealFill: "#f4f4f4", sealInk: "#b42318" },
  { id: "BB", name: "Brandenburg", short: "BB", sealFill: "#f7d6d6", sealInk: "#9b1c1c" },
  { id: "HB", name: "Bremen", short: "HB", sealFill: "#f7d6d6", sealInk: "#9b1c1c" },
  { id: "HH", name: "Hamburg", short: "HH", sealFill: "#f7d6d6", sealInk: "#9b1c1c" },
  { id: "HE", name: "Hessen", short: "HE", sealFill: "#f7d6d6", sealInk: "#9b1c1c" },
  { id: "MV", name: "Mecklenburg-Vorpommern", short: "MV", sealFill: "#d9e6f7", sealInk: "#1d4f91" },
  { id: "NI", name: "Niedersachsen", short: "NI", sealFill: "#f7d6d6", sealInk: "#9b1c1c" },
  { id: "NW", name: "Nordrhein-Westfalen", short: "NW", sealFill: "#dcefdc", sealInk: "#1f6b3a" },
  { id: "RP", name: "Rheinland-Pfalz", short: "RP", sealFill: "#f7d6d6", sealInk: "#9b1c1c" },
  { id: "SL", name: "Saarland", short: "SL", sealFill: "#d9e6f7", sealInk: "#1d4f91" },
  { id: "SN", name: "Sachsen", short: "SN", sealFill: "#dcefdc", sealInk: "#1f6b3a" },
  { id: "ST", name: "Sachsen-Anhalt", short: "ST", sealFill: "#f3e3a1", sealInk: "#1a1a1a" },
  { id: "SH", name: "Schleswig-Holstein", short: "SH", sealFill: "#d9e6f7", sealInk: "#1d4f91" },
  { id: "TH", name: "Thüringen", short: "TH", sealFill: "#f7d6d6", sealInk: "#9b1c1c" },
  { id: "DE", name: "Bund", short: "DE", sealFill: "#f2d36b", sealInk: "#1a1a1a" },
];

const STATE_BY_NAME = new Map(BUNDESLAENDER.map((s) => [s.name, s]));
const STATE_BY_ID = new Map(BUNDESLAENDER.map((s) => [s.id, s]));

export function bundeslandByName(name: string): Bundesland | undefined {
  return STATE_BY_NAME.get(name);
}

export function bundeslandById(id: string): Bundesland | undefined {
  return STATE_BY_ID.get(id);
}

export function defaultStateForDistrict(stateName: string): string {
  if (stateName === "bundesweit") return "Bund";
  if (STATE_BY_NAME.has(stateName)) return stateName;
  return "Berlin";
}
