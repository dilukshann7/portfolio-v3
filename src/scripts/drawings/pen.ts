/** Draws in white on a transparent canvas; more opaque means more grains. */
export interface Drawing {
	(ctx: CanvasRenderingContext2D, w: number, h: number): void;
	/** Width over height of the sheet it is drawn on; it is fitted into the canvas and centred. */
	aspect: number;
}

export type Pen = {
	/** Strokes an SVG path, dashed if asked. */
	line: (path: string, opacity?: number, width?: number, dash?: number[]) => void;
	/** Fills an SVG path. */
	fill: (path: string, opacity?: number) => void;
	/** Fills a path from one opacity to another, along the line between two points. */
	shade: (path: string, from: [x: number, y: number, opacity: number], to: [x: number, y: number, opacity: number]) => void;
	/** A soft round light. */
	glow: (x: number, y: number, r: number, opacity: number) => void;
	/** A rounded box. */
	box: (x: number, y: number, w: number, h: number, r: number, opacity?: number, width?: number) => void;
	/** Lines of writing too small to read: [x, y, length] each. */
	text: (rows: Array<[number, number, number]>, opacity?: number, width?: number) => void;
	/** A word that can be read up close. */
	word: (text: string, x: number, y: number, size: number, opacity?: number, family?: string) => void;
	/** Rubs out a filled path, so one thing can stand in front of another. */
	clear: (path: string) => void;
	/** Draws in another plane: a, b, c, d, e, f as in an SVG matrix. */
	plane: (matrix: [number, number, number, number, number, number], draw: () => void) => void;
};

const MONO = 'ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, "Roboto Mono", monospace';

/** A drawing on its own W x H sheet, fitted into the canvas and centred. */
export const sheet = (W: number, H: number, draw: (pen: Pen) => void): Drawing => {
	const drawing = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
		const scale = Math.min(w / W, h / H);
		ctx.save();
		ctx.translate((w - W * scale) / 2, (h - H * scale) / 2);
		ctx.scale(scale, scale);
		ctx.strokeStyle = ctx.fillStyle = "#fff";
		ctx.lineCap = ctx.lineJoin = "round";
		// Small canvases get heavier lines, so a stroke still holds a few grains.
		draw(penFor(ctx, Math.max(1, 0.72 / scale)));
		ctx.restore();
	};
	return Object.assign(drawing, { aspect: W / H });
};

/** One piece of a larger sheet as a drawing of its own: x, y, width and height of where it lies, and what draws it. */
export const piece = (x: number, y: number, w: number, h: number, ...parts: Array<(pen: Pen) => void>): Drawing =>
	sheet(w, h, (pen) => pen.plane([1, 0, 0, 1, -x, -y], () => parts.forEach((part) => part(pen))));

function penFor(ctx: CanvasRenderingContext2D, heavier: number): Pen {
	const pen: Pen = {
		line(path, opacity = 0.65, width = 7, dash) {
			ctx.globalAlpha = opacity;
			ctx.lineWidth = width * heavier;
			ctx.setLineDash(dash ?? []);
			ctx.stroke(new Path2D(path));
		},
		fill(path, opacity = 1) {
			ctx.globalAlpha = opacity;
			ctx.fill(new Path2D(path));
		},
		shade(path, [x0, y0, a], [x1, y1, b]) {
			const light = ctx.createLinearGradient(x0, y0, x1, y1);
			light.addColorStop(0, `rgb(255 255 255 / ${a})`);
			light.addColorStop(1, `rgb(255 255 255 / ${b})`);
			ctx.fillStyle = light;
			pen.fill(path);
			ctx.fillStyle = "#fff";
		},
		glow(x, y, r, opacity) {
			const light = ctx.createRadialGradient(x, y, 0, x, y, r);
			light.addColorStop(0, `rgb(255 255 255 / ${opacity})`);
			light.addColorStop(0.5, `rgb(255 255 255 / ${opacity * 0.38})`);
			light.addColorStop(1, "rgb(255 255 255 / 0)");
			ctx.fillStyle = light;
			pen.fill(circle(x, y, r));
			ctx.fillStyle = "#fff";
		},
		box(x, y, w, h, r, opacity, width) {
			pen.line(roundBox(x, y, w, h, r), opacity, width);
		},
		text(rows, opacity = 0.45, width = 6) {
			rows.forEach(([x, y, length]) => pen.line(`M${x} ${y}h${length}`, opacity, width));
		},
		word(text, x, y, size, opacity = 0.9, family = MONO) {
			ctx.globalAlpha = opacity;
			ctx.font = `600 ${size}px ${family}`;
			ctx.fillText(text, x, y);
		},
		clear(path) {
			ctx.globalCompositeOperation = "destination-out";
			pen.fill(path);
			ctx.globalCompositeOperation = "source-over";
		},
		plane(matrix, draw) {
			ctx.save();
			ctx.transform(...matrix);
			draw();
			ctx.restore();
		},
	};
	return pen;
}

export const roundBox = (x: number, y: number, w: number, h: number, r: number) =>
	`M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;

export const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

export const polyline = (points: number[][], close = false) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}${close ? "z" : ""}`;

/** `count` values from 0 to 1, both included. */
export const steps = (count: number) => Array.from({ length: count }, (_, i) => i / (count - 1));

/** A camera: turns the scene about the upright axis, tilts it, and puts it on the sheet. Gives x, y and how far away. */
export const lens = ({ turn, tilt, far, zoom, x: left, y: top }: { turn: number; tilt: number; far: number; zoom: number; x: number; y: number }) =>
	(x: number, y: number, z: number): [x: number, y: number, away: number] => {
		const across = x * Math.cos(turn) + z * Math.sin(turn);
		const back = z * Math.cos(turn) - x * Math.sin(turn);
		const away = back * Math.cos(tilt) - y * Math.sin(tilt);
		const scale = zoom / (far + away);
		return [left + across * scale, top - (y * Math.cos(tilt) + back * Math.sin(tilt)) * scale, away];
	};

/** Pseudo-random, but the same every time: a drawing must not change when it is measured again. */
export const noise = (seed: number) => {
	const n = Math.sin(seed * 127.1) * 43758.5453;
	return n - Math.floor(n);
};
