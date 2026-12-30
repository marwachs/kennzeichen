import { describe, expect, it } from "vitest";
import { huMarkAngle, huMonthAngle, huYearRotation } from "../src/hu-sticker";

const TOP = -Math.PI / 2;
const RIGHT = 0;
const LEFT = Math.PI;
const BOTTOM = Math.PI / 2;

function near(actual: number, expected: number): void {
  const delta = Math.atan2(Math.sin(actual - expected), Math.cos(actual - expected));
  expect(Math.abs(delta)).toBeLessThan(1e-9);
}

describe("HU Prüfplakette", () => {
  it("places month 1 counter-clockwise from 12, to the left", () => {
    near(huMonthAngle(12, 12), TOP);
    near(huMonthAngle(1, 12), TOP - Math.PI / 6);
    near(huMonthAngle(11, 12), TOP + Math.PI / 6);
    near(huMonthAngle(3, 12), LEFT);
    near(huMonthAngle(9, 12), RIGHT);
  });

  it("puts the black 12-mark at the clock position of the due month", () => {
    near(huMonthAngle(3, 3), TOP);
    near(huMarkAngle(3), RIGHT);
    near(huMonthAngle(10, 10), TOP);
    near(huMarkAngle(10), TOP - Math.PI / 3);
    near(huMarkAngle(6), BOTTOM);
    near(huMarkAngle(12), TOP);
  });

  it("rotates the year with the sticker", () => {
    near(huYearRotation(12), 0);
    near(huYearRotation(3), Math.PI / 2);
    near(huYearRotation(6), Math.PI);
  });
});
