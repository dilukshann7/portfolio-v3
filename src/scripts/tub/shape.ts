/*
 * The hot tub of Tub.astro, in numbers. Two painters go by them: the graphics
 * chip (solid.ts), and the 2D canvas where there is none (flat.ts). Both put the
 * pieces on top of each other from the back to the front, in the order they have here.
 */

export type Point = [number, number, number];
type Edge = [size: number, height: number];

/** What the tub looks like now. It is one object for good, so that no frame leaves rubbish behind. */
export interface Look {
	yaw: number;
	time: number;
	/** The paints below, as red, green and blue one after the other. */
	paints: Float32Array<ArrayBuffer>;
}

export interface Painter {
	draw(look: Look): void;
	free(): void;
}

export const PAINTS = 4;
export const [SHELL, CABINET, GAP, REST] = [0, 1, 2, 3];
/** The two that no finish changes. */
export const FIXED = [10, 10, 11, 52, 52, 57];

export const AROUND = 72;
/** The light stays with the camera, so pieces brighten as they come round. */
export const LIGHT: Point = [-0.45, 0.72, 0.53];
/** How far the camera looks down on it, and from how far away. */
export const TILT = 0.56;
export const AWAY = 7;
/** Half the tub's size in pixels, on a canvas of this size. */
export const scaleOf = (width: number, height: number) => Math.min(width * 0.335, height * 0.43);

/** The tub stands on this. */
export const FLOOR = -0.36;
export const WATER = 0.62;
export const WATER_SIZE = 0.803;
export const RINGS = 5;

// The tub is a stack of rounded squares: [size, height], from the foot of the
// cabinet up over the rim and down into the seat and the footwell.
const BOARDS: Edge[] = [0, 0.13, 0.26, 0.39, 0.52, 0.65].map((y) => [0.965, y]);
const RIM: Edge[] = [[1.02, 0.65], [1.03, 0.73], [0.995, 0.77], [0.86, 0.77], [0.82, 0.73]];
const BASIN: Edge[] = [[0.82, 0.73], [0.77, 0.42], [0.5, 0.38], [0.45, 0.08]];

const LOOP = Array.from({ length: AROUND }, (_, index) => {
	const angle = (index / AROUND) * Math.PI * 2;
	const c = Math.cos(angle);
	const s = Math.sin(angle);
	const n = 0.36;
	return [Math.sign(c) * Math.abs(c) ** n * 1.12, Math.sign(s) * Math.abs(s) ** n];
});
/** A corner of the rounded square of this size. */
export const ring = (index: number, size: number, y: number): Point => {
	const [x, z] = LOOP[(index + AROUND) % AROUND];
	return [x * size, y + FLOOR, z * size];
};

/** Which way a flat piece faces. */
export const facing = (a: Point, b: Point, d: Point): Point => {
	const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
	const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
	const normal: Point = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
	const length = Math.hypot(...normal) || 1;
	return normal.map((n) => n / length) as Point;
};

/** One strip around the tub. */
export interface Band {
	from: Edge;
	to: Edge;
	paint: (index: number) => number;
	shine: number;
}
const band = (from: Edge, to: Edge, paint: Band["paint"], shine = 1): Band => ({ from, to, paint, shine });

/** A lighter post at each corner of the cabinet. */
const post = (index: number) => {
	const corner = ((index + 0.5) / AROUND) * 4 - 0.5;
	return Math.abs(corner - Math.round(corner)) < 0.075;
};
const shell = () => SHELL;
const board = (index: number) => (post(index) ? SHELL : CABINET);
const gap = (index: number) => (post(index) ? SHELL : GAP);

/** The bottom of the footwell. No light gets there: it has this share of the shell's colour from every side. */
export const BOTTOM = { size: 0.45, height: 0.08, tone: 0.62 };

/** Inside, from the bottom up. */
export const inside = [3, 2, 1].map((k) => band(BASIN[k - 1], BASIN[k], shell, k === 2 ? 1 : 0.86));

/** The cabinet is five boards. The rim goes over it, and over everything inside. */
export const outside = [
	...BOARDS.slice(1).flatMap(([size, top], k) => {
		const foot = BOARDS[k][1];
		return [band([size, foot], [size, foot + 0.012], gap), band([size, foot + 0.012], [size, top], board)];
	}),
	band([0.965, 0.65], RIM[0], shell, 0.5),
	...RIM.slice(1).map((to, k) => band(RIM[k], to, shell, 1.04)),
];

/** Jets sit in the wall above the seats. Those that face away from the camera by more than this are not seen. */
export const jets = Array.from({ length: AROUND / 6 }, (_, k) => ring(k * 6 + 3, 0.788, 0.53));
export const JET_BEHIND = -0.12;

/** Head rests, two on each long side, of four flat pieces each. */
export const rests = [0.25, 0.75].flatMap((at) => [-0.055, 0.055].flatMap((side) => {
	const start = Math.round((at + side) * AROUND) - 2;
	return [0, 1, 2, 3].map((k) => start + k).map((i) => [ring(i, 0.955, 0.785), ring(i, 0.835, 0.79), ring(i + 1, 0.835, 0.79), ring(i + 1, 0.955, 0.785)]);
}));
