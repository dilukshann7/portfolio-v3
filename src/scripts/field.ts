import { Engine } from "./field/engine";
import type { Stop } from "./field/road";

/**
 * The particle field behind every page: one WebGL2 canvas (Field.astro) that
 * stays alive across navigation, and one swarm of grains in it.
 *
 * Markup it understands:
 * - `data-field-main`  a picture for the swarm. A page may hold many. Scrolling
 *   from one to the next turns one into the other, grain by grain, forwards and
 *   backwards (field/road.ts). It is one of these, or holds several of them:
 *   - `data-field-text`  drawn with the element's own text, font and line breaks.
 *   - `data-field-draw="key"`  drawings[key], drawn inside the element's box.
 *   - `data-field-image="/path.svg"`  the ink of a picture from this site.
 *   With none of them the swarm spreads out into the open air.
 *   `data-field-pace`  how slowly it forms when a page opens on it: 1 is a page
 *   change, 2 the opening.
 * - `data-take`  a stretch of page around one picture (Take.astro). It gets
 *   `--near`: 0..1 as it comes on stage, 1 while it holds, back down as it leaves.
 * - `data-flight` > `data-stop` > `data-stop-view`  a flight into the depth, with
 *   a picture at every stop. Views are sticky at the top of the viewport. Let
 *   neighbouring stops overlap by one screen (`[data-stop] + [data-stop] {
 *   margin-top: -100vh }`), so a view is still pinned while the next one comes
 *   up and its caption fades in place. Each stop gets `--near` too, and the
 *   closest one gets `data-current`.
 *
 * `document` gets `field:blow` (detail: { pace, strength }) when the swarm lets
 * go of a picture and `field:form` when it has settled in one.
 *
 * With motion off, everything is drawn formed and in place, and only when
 * something changed.
 */
export interface Field {
	/** The swarm forms this text centred in the viewport. Resolves once it is formed and in focus. */
	say(text: string, options?: { size?: number; y?: number; pace?: number }): Promise<void>;
	/**
	 * The swarm takes the shape of an element and stays glued to it, until the
	 * page is scrolled on. For a picture of the page it goes back to following
	 * the scroll. null lets go.
	 */
	follow(element: HTMLElement | null, options?: { pace?: number }): Promise<void>;
	/** A short gust, for changing station. */
	kick(strength?: number): void;
	/** Where the page may come to rest, from top to bottom. */
	readonly stops: Stop[];
	/** Takes the swarm straight to the picture at another scroll position. False if it can't; then the page has to scroll there. */
	leap(from: number, to: number): boolean;
}

const root = document.documentElement;
let engine: Engine | null = null;

function start(canvas: HTMLCanvasElement): Engine | null {
	const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
	try {
		engine = gl && !gl.isContextLost() ? new Engine(canvas, gl) : null;
	} catch (error) {
		console.warn(error);
		engine = null;
	}
	show();
	return engine;
}

/** Tells the page whether its headings are drawn here, or must show themselves. Where they already do, because all this came late, they go on doing so. */
function show() {
	if (engine && !window.__plain) root.dataset.field = "on";
	else delete root.dataset.field;
}

function enter() {
	if (!window.__plain) engine?.enter();
}

/** Outlives the engine: after a lost context the next one takes the same calls. */
const face: Field = {
	say: async (text, options) => engine?.say(text, options),
	follow: async (element, options) => engine?.follow(element, options),
	kick: (strength) => engine?.kick(strength),
	get stops() {
		return engine?.stops ?? [];
	},
	leap: (from, to) => engine?.leap(from, to) ?? false,
};

const canvas = document.querySelector<HTMLCanvasElement>("#field");

/** Starting takes a moment, so the page gets to show itself first. */
const painted = () =>
	new Promise<void>((resolve) => {
		requestAnimationFrame(() => setTimeout(resolve));
		setTimeout(resolve, 300);
	});

let loaded = false;

/** null without WebGL2; the DOM text shows then. */
export const field: Promise<Field | null> = canvas
	? painted().then(() => {
			if (!start(canvas)) return null;
			if (loaded) enter();
			return face;
		})
	: Promise.resolve(null);

if (canvas) {
	canvas.addEventListener("webglcontextlost", (event) => {
		event.preventDefault();
		engine?.stop();
		engine = null;
		show();
	});
	canvas.addEventListener("webglcontextrestored", () => {
		start(canvas);
		enter();
	});
	document.addEventListener("astro:before-preparation", () => engine?.leave());
	// Going back restores the scroll during the swap, so the page has to be as tall by then as it was.
	document.addEventListener("astro:before-swap", ({ newDocument }) => {
		show();
		const { field, motion } = root.dataset;
		Object.assign(newDocument.documentElement.dataset, field && { field }, motion && { motion });
	});
	document.addEventListener("astro:after-swap", show);
	document.addEventListener("astro:page-load", () => {
		loaded = true;
		enter();
	});
}
