import { drawings } from "../drawings";
import { scrolling } from "../motion";

/** Where grains should gather: x, y, depth and light for each, in CSS pixels. */
export type Points = Float32Array<ArrayBuffer>;

export interface Shape {
	/** x, y, depth and light, four by four. A light above 2 belongs to a letter. */
	points: Points;
	many: number;
	/** What the shape covers, measured like its points. */
	box: [left: number, top: number, right: number, bottom: number];
	/** How wide a grain may be, in CSS pixels, for its neighbours to stay apart. */
	grain: number;
	/** How much finer the grains of its letters are. */
	fine: number;
	/** A picture in it could not be fetched. */
	lacking?: boolean;
}

export const PARTS = "[data-field-text], [data-field-draw], [data-field-image]";
const partsOf = (element: HTMLElement) => [...(element.matches(PARTS) ? [element] : []), ...element.querySelectorAll<HTMLElement>(PARTS)];

const MAX_PIXELS = 1_300_000;

/** Grains per square pixel of solid ink, at the finest that the screen can show. */
const finest = (isText: boolean) => (isText ? 0.95 : 1.25) * (window.devicePixelRatio > 1.4 ? 2 : 1);

const grainFor = (dense: number) => Math.min(2.1, 1.28 / Math.sqrt(dense));

export const nothing: Shape = { points: new Float32Array(0), many: 0, box: [0, 0, 0, 0], grain: 1.3, fine: 1 };

function finish(points: number[], dense: number, letters = dense): Shape {
	const box: Shape["box"] = [Infinity, Infinity, -Infinity, -Infinity];
	for (let i = 0; i < points.length; i += 4) {
		box[0] = Math.min(box[0], points[i]);
		box[1] = Math.min(box[1], points[i + 1]);
		box[2] = Math.max(box[2], points[i]);
		box[3] = Math.max(box[3], points[i + 1]);
	}
	return points.length ? { points: new Float32Array(points), many: points.length / 4, box, grain: grainFor(dense), fine: grainFor(letters) / grainFor(dense) } : nothing;
}

/** Reading a picture takes longer than a frame lasts, so it stops now and then to let the page draw. */
let resumed = 0;
export const due = () => performance.now() - resumed > 2.5;
export async function rest() {
	// While the page goes by it gets one turn a frame, right after that has been drawn, when most time is left.
	if (scrolling() && !document.hidden) await new Promise((resolve) => requestAnimationFrame(resolve));
	await new Promise((resolve) => setTimeout(resolve));
	resumed = performance.now();
}

let sheet: CanvasRenderingContext2D | null | undefined;

/** One scratch canvas, scaled so that callers draw in CSS pixels. */
function paper(width: number, height: number) {
	sheet ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
	if (!sheet || width < 1 || height < 1) return;
	const scale = Math.min(2, Math.sqrt(MAX_PIXELS / (width * height)));
	sheet.canvas.width = Math.ceil(width * scale);
	sheet.canvas.height = Math.ceil(height * scale);
	sheet.scale(scale, scale);
	sheet.fillStyle = sheet.strokeStyle = "#fff";
	return { ctx: sheet, scale };
}

interface Ink {
	left: number;
	top: number;
	scale: number;
	width: number;
	height: number;
	alpha: Uint8Array;
	/** Solid ink in square CSS pixels. */
	area: number;
}

async function ink(ctx: CanvasRenderingContext2D, scale: number, left: number, top: number): Promise<Ink> {
	const { width, height } = ctx.canvas;
	const { data } = ctx.getImageData(0, 0, width, height);
	const alpha = new Uint8Array(width * height);
	let sum = 0;
	for (let i = 0; i < alpha.length; i++) {
		if (i % 65536 === 0 && due()) await rest();
		sum += alpha[i] = data[i * 4 + 3];
	}
	return { left, top, scale, width, height, alpha, area: sum / 255 / scale / scale };
}

const fontOf = (style: CSSStyleDeclaration) => `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;

/** A web font only counts once it has arrived, but a slow one must not hold the page up. */
async function ready(font: string, text: string) {
	const wait = new Promise((resolve) => setTimeout(resolve, 2500));
	await Promise.race([document.fonts.load(font, text).catch(() => []), wait]);
}

/** Draws an element's own letters where the browser put them, line breaks and kerning included. */
async function letters(element: HTMLElement, box: DOMRect, room: number): Promise<Ink | undefined> {
	const page = paper(box.width + room * 2, box.height + room * 2);
	if (!page) return;
	const { ctx, scale } = page;
	const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
	const range = document.createRange();
	while (walker.nextNode()) {
		const node = walker.currentNode as Text;
		const style = getComputedStyle(node.parentElement!);
		ctx.font = fontOf(style);
		const rise = ctx.measureText("x").fontBoundingBoxAscent;
		let at = 0;
		for (const letter of node.data) {
			range.setStart(node, at);
			range.setEnd(node, (at += letter.length));
			if (!letter.trim()) continue;
			const place = range.getClientRects()[0];
			if (!place) continue;
			const { textTransform } = style;
			const shown = textTransform === "uppercase" ? letter.toUpperCase() : textTransform === "lowercase" ? letter.toLowerCase() : letter;
			ctx.fillText(shown, place.left - box.left + room, place.top - box.top + room + rise);
		}
	}
	return ink(ctx, scale, -room, -room);
}

function drawing(key: string, box: DOMRect): Promise<Ink> | undefined {
	const draw = drawings[key] as (typeof drawings)[string] | undefined;
	const page = paper(box.width, box.height);
	if (!draw || !page) return;
	draw(page.ctx, box.width, box.height);
	return ink(page.ctx, page.scale, 0, 0);
}

const pictures = new Map<string, Promise<HTMLImageElement>>();
const arrived = new Set<string>();

/** An SVG that doesn't say how large it is can't be drawn everywhere, so that is filled in. */
async function load(source: string) {
	const picture = new Image();
	if (/\.svg($|\?)/.test(source)) {
		const answer = await fetch(source);
		if (!answer.ok) throw new Error(`${answer.status}: ${source}`);
		const svg = new DOMParser().parseFromString(await answer.text(), "image/svg+xml").documentElement;
		const [, , w, h] = (svg.getAttribute("viewBox") ?? "0 0 100 100").split(/[\s,]+/).map(Number);
		svg.setAttribute("width", String((800 * w) / Math.max(w, h)));
		svg.setAttribute("height", String((800 * h) / Math.max(w, h)));
		picture.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
	} else picture.src = source;
	await picture.decode();
	arrived.add(source);
	return picture;
}

/** Each is fetched once. One that didn't come is tried again the next time somebody asks; null until then. */
function pictureAt(source: string): Promise<HTMLImageElement | null> {
	let coming = pictures.get(source);
	if (!coming) {
		pictures.set(source, (coming = load(source)));
		coming.catch(() => pictures.delete(source));
	}
	return coming.catch(() => null);
}

/** Sends for all the pictures of an element, without waiting for them. */
export const fetchFor = (element: HTMLElement) => partsOf(element).forEach(({ dataset: { fieldImage } }) => fieldImage && void pictureAt(fieldImage));
/** Whether they are all there. */
export const complete = (element: HTMLElement) => partsOf(element).every(({ dataset: { fieldImage } }) => !fieldImage || arrived.has(fieldImage));

/**
 * The ink of a picture. A flat silhouette is all ink. One of several tones keeps
 * them apart: its most common tone is the ground, whatever differs from it is
 * the figure.
 */
async function image(source: string, box: DOMRect): Promise<Ink | undefined> {
	const picture = await pictureAt(source);
	const page = picture && paper(box.width, box.height);
	if (!picture || !page) return;
	const fit = Math.min(box.width / picture.naturalWidth, box.height / picture.naturalHeight);
	const [w, h] = [picture.naturalWidth * fit, picture.naturalHeight * fit];
	page.ctx.drawImage(picture, (box.width - w) / 2, (box.height - h) / 2, w, h);
	const { width, height } = page.ctx.canvas;
	const { data } = page.ctx.getImageData(0, 0, width, height);
	const tone = (i: number) => (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) | 0;
	const tones = new Uint32Array(16);
	let solid = 0;
	for (let i = 0; i < data.length; i += 4) {
		if (data[i + 3] < 200) continue;
		tones[tone(i) >> 4]++;
		solid++;
	}
	const whole = solid > w * h * 0.94 * page.scale ** 2;
	// Half of what is left over, which can be next to nothing instead of nothing.
	const inside = (spare: number) => Math.ceil((spare / 2) * page.scale - 1e-6) + 1;
	const corner = (inside(box.height - h) * width + inside(box.width - w)) * 4;
	// Behind a figure on a plate is the plate; in a crest it is whatever there is most of.
	const ground = whole ? tone(corner) >> 4 : tones.indexOf(Math.max(...tones));
	const apart = tones.reduce((sum, many, index) => (Math.abs(index - ground) > 1 ? sum + many : sum), 0) / (solid || 1);
	if (apart > 0.04) {
		// A plate behind everything goes; part of the figure itself only dims.
		const plate = whole ? 0 : 0.3;
		const middle = ground * 16 + 8;
		for (let i = 0; i < data.length; i += 4) data[i + 3] *= plate + (1 - plate) * smooth(14, 60, Math.abs(tone(i) - middle));
	}
	const alpha = new Uint8Array(width * height);
	let sum = 0;
	for (let i = 0; i < alpha.length; i++) sum += alpha[i] = data[i * 4 + 3];
	return { left: 0, top: 0, scale: page.scale, width, height, alpha, area: sum / 255 / page.scale ** 2 };
}

const smooth = (from: number, to: number, value: number) => {
	const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
	return t * t * (3 - 2 * t);
};

/**
 * Scatters `count` grains over the ink. Every cell of a grid gets its share at
 * a random spot, which stays even without looking like a grid.
 */
async function scatter({ alpha, width, height, scale, area, left, top }: Ink, count: number, isText: boolean, points: number[]) {
	if (area <= 0 || count <= 0) return;
	const side = Math.max(1, Math.sqrt(area / count) * scale);
	const [deep, lit] = isText ? [12, 2.55] : [76, 0.55];
	for (let y0 = 0; y0 < height; y0 += side) {
		if (due()) await rest();
		const y1 = Math.min(height, Math.ceil(y0 + side));
		for (let x0 = 0; x0 < width; x0 += side) {
			const x1 = Math.min(width, Math.ceil(x0 + side));
			const [fromX, fromY] = [Math.floor(x0), Math.floor(y0)];
			let sum = 0;
			for (let y = fromY; y < y1; y++) for (let x = fromX; x < x1; x++) sum += alpha[y * width + x];
			if (!sum) continue;
			// Cells that don't fall on whole pixels cover a little more than their share.
			const share = (sum / 255 / ((x1 - fromX) * (y1 - fromY))) * ((Math.min(side, width - x0) * Math.min(side, height - y0)) / (side * side));
			if (Math.random() > share) continue;
			let pick = Math.random() * sum;
			search: for (let y = fromY; y < y1; y++) {
				for (let x = fromX; x < x1; x++) {
					pick -= alpha[y * width + x];
					if (pick > 0) continue;
					points.push(left + (x + Math.random()) / scale, top + (y + Math.random()) / scale, (Math.random() - 0.5) * deep, lit + (alpha[y * width + x] / 255) * 0.45);
					break search;
				}
			}
		}
	}
}

/** The shape of an element, measured from the top left corner of `frame`. */
export async function elementShape(element: HTMLElement, budget: number, frame = element): Promise<Shape> {
	const parts = partsOf(element);
	// All at once: on a slow line one after the other would take a while.
	fetchFor(element);
	await Promise.all(parts.map((part) => part.hasAttribute("data-field-text") && ready(fontOf(getComputedStyle(part)), part.textContent ?? "")));

	const inks: Array<Ink & { part: HTMLElement; isText: boolean }> = [];
	for (const part of parts) {
		const { fieldDraw: key, fieldImage: source } = part.dataset;
		const isText = !key && !source;
		if (due()) await rest();
		const box = part.getBoundingClientRect();
		const found = key ? await drawing(key, box) : source ? await image(source, box) : await letters(part, box, 24);
		if (found) inks.push({ ...found, part, isText });
	}
	// When there aren't grains enough for everything, letters get twice their share: they are read.
	const share = (isText: boolean) => (isText ? 2 : 1);
	const wanted = inks.reduce((sum, { area, isText }) => sum + area * share(isText), 0);
	const dense = (isText: boolean) => Math.min(finest(isText), (budget / Math.max(wanted, 1)) * share(isText));

	// All measured at once: the page may scroll while grains are being scattered.
	const home = frame.getBoundingClientRect();
	for (const found of inks) {
		const box = found.part.getBoundingClientRect();
		found.left += box.left - home.left;
		found.top += box.top - home.top;
	}
	const points: number[] = [];
	for (const found of inks) await scatter(found, found.area * dense(found.isText), found.isText, points);
	return { ...finish(points, dense(inks.every(({ isText }) => isText)), dense(true)), lacking: !complete(element) };
}

/** A line of text on its own, centred on x = 0 with its middle at y = 0. */
export async function textShape(text: string, view: { width: number; height: number }, size: number | undefined, budget: number): Promise<Shape> {
	const root = getComputedStyle(document.documentElement);
	const family = root.getPropertyValue("--display").trim() || root.fontFamily;
	const font = (pixels: number) => `600 ${pixels}px ${family}`;
	await ready(font(100), text);

	const page = paper(1, 1);
	if (!page) return nothing;
	const wide = (line: string) => {
		page.ctx.font = font(100);
		return page.ctx.measureText(line).width / 100 - line.length * 0.03;
	};
	const phone = view.width < 720;
	const room = view.width * (phone ? 0.86 : 0.72);
	const largest = Math.min(view.width * 0.17, view.height * 0.17, 152);
	const fit = (lines: string[]) => Math.min(size ?? largest, room / Math.max(...lines.map(wide)));

	// Break into two even lines when one would have to be small.
	const words = text.split(" ");
	let lines = [text];
	if (words.length > 1 && fit(lines) < Math.min(size ?? largest, view.width * (phone ? 0.115 : 0.05))) {
		const breaks = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
		const best = breaks.sort((a, b) => fit(b) - fit(a))[0];
		if (fit(best) > fit(lines) * 1.25) lines = best;
	}

	const pixels = fit(lines);
	const leading = pixels * 1.12;
	const width = Math.max(...lines.map(wide)) * pixels + 48;
	const height = lines.length * leading + pixels * 0.5;
	const { ctx, scale } = paper(width, height)!;
	ctx.font = font(pixels);
	ctx.textAlign = "center";
	ctx.textBaseline = "alphabetic";
	if ("letterSpacing" in ctx) ctx.letterSpacing = `${-0.03 * pixels}px`;
	const { actualBoundingBoxAscent: rise } = ctx.measureText("H");
	lines.forEach((line, i) => ctx.fillText(line, width / 2, height / 2 + rise / 2 + (i - (lines.length - 1) / 2) * leading));

	const points: number[] = [];
	const found = await ink(ctx, scale, -width / 2, -height / 2);
	const dense = Math.min(finest(true), budget / Math.max(found.area, 1));
	await scatter(found, found.area * dense, true, points);
	return finish(points, dense);
}
