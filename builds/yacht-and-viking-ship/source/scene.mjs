// Sizes shared by the SVG tanks and the WebGL scenes, in metres. U is SVG world units per metre.
export const U = 10;
export const L = 12;         // half the side of each block of sea
export const DEEP = 4.4;     // water depth
export const W = 1160;
export const H = 850;
export const TANKS = [-13.1, 13.1]; // x of each tank's centre: yacht behind, longship in front
export const FANS = { y: -14.4, z: 5.2, r: 1.72, xs: Array.from({ length: 12 }, (_, i) => -22.6 + i * 4.11) };
