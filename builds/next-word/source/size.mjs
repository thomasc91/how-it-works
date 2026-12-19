// Sizes shared by the drawing, the page and the check, in the figure's own units.
export const TEXT = 8.2, CHAR = 0.64 * TEXT, GAP = 1.6;
export const tileWidth = (word) => Math.max(1, word.length) * CHAR + 6.5;
export const RAIL = { x0: -170, x1: 130, y: 52, z: 17 };
