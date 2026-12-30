import { describe, expect, it } from "vitest";
import { BUNDESLAENDER, defaultStateForDistrict } from "../src/states";
import { WAPPEN_FILES, wappenKey } from "../src/wappen";
import sources from "../public/wappen/SOURCES.md?raw";

const svgModules = import.meta.glob("../public/wappen/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

describe("Landeswappen", () => {
  it("has a local SVG for every Bundesland and for federal plates", () => {
    for (const land of BUNDESLAENDER) {
      const svg = svgModules[`../public/wappen/${land.id}.svg`];
      expect(svg, land.name).toContain("<svg");
    }
    for (const id of WAPPEN_FILES) {
      expect(svgModules[`../public/wappen/${id}.svg`], id).toContain("<svg");
    }
  });

  it("records the Commons source of every file", () => {
    for (const id of WAPPEN_FILES) {
      expect(sources).toContain(`\`${id}.svg\``);
    }
    expect(sources).toContain("commons.wikimedia.org");
  });

  it("selects the seal from the district and uses the Bundeswehr eagle for Y", () => {
    expect(defaultStateForDistrict("Berlin")).toBe("Berlin");
    expect(defaultStateForDistrict("bundesweit")).toBe("Bund");
    expect(wappenKey("Berlin", "B")).toBe("BE");
    expect(wappenKey("Sachsen-Anhalt", "ABG")).toBe("ST");
    expect(wappenKey("Bund", "Y")).toBe("DE-Y");
    expect(wappenKey("Bund", "BD")).toBe("DE");
  });
});
