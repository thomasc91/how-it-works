// The two bows stand at one scale and the range below is drawn at another, through the same camera.
export const W = 1160, H = 876, AZ = 70, EL = 22;
export const U = 100;                       // SVG units per metre for the stands
export const SPOTS = [[-1.3, -0.45], [1.02, 0.4]]; // longbow behind, compound in front
export const BASE = { x: -2.66, y: -1.08, w: 4.38, d: 2.02 };
export const RIG = { scale: 1.24, origin: [446, 486] };
export const FIELD = { long: 500, lane: 46, gap: 10, scale: 1.36, origin: [128, 694] }; // metres; the far lane is the longbow's
export const VIEW = [0, -44, 870, 674];       // the part of the stage the WebGL canvas covers
