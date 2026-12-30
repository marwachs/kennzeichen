/** Geometry of the HU Prüfplakette after the due month is rotated to the top.
 *  Printed layout (Anlage IX StVZO): 12 at the top, numbers 1–12 counter-clockwise,
 *  so 1 sits to the left of 12. The black field stays on the printed 12.
 */

export function huMonthAngle(printedMonth: number, dueMonth: number): number {
  const steps = (printedMonth - dueMonth + 12) % 12;
  return -Math.PI / 2 - (steps * Math.PI) / 6;
}

/** Angle of the black 12-mark. March on top puts it at 3 o'clock. */
export function huMarkAngle(dueMonth: number): number {
  return huMonthAngle(12, dueMonth);
}

/** The sticker is one printed piece, so the year turns with it. */
export function huYearRotation(dueMonth: number): number {
  return ((dueMonth % 12) * Math.PI) / 6;
}
