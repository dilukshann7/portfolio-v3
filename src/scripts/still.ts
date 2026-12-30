import { drawings } from "./drawings";
import { mount } from "./motion";

/**
 * Paints every `canvas[data-still="key"]` in still grains wherever the particle
 * field is not running.
 */

const root = document.documentElement;
const canvases = new Set<HTMLCanvasElement>();
const painted = new WeakMap<Element, string>();

// Only what is on screen or about to be, and only while it has a size.
const sizes = new ResizeObserver((entries) => entries.forEach(({ target }) => paint(target as HTMLCanvasElement)));
const near = new IntersectionObserver(
	(entries) => entries.forEach(({ target, isIntersecting }) => (isIntersecting ? sizes.observe(target) : sizes.unobserve(target))),
	{ rootMargin: "50% 0px" },
);

function check() {
	near.disconnect();
	sizes.disconnect();
	if (root.dataset.field !== "on") canvases.forEach((canvas) => near.observe(canvas));
}
new MutationObserver(check).observe(root, { attributeFilter: ["data-field"] });

mount<HTMLCanvasElement>("canvas[data-still]", (canvas) => {
	canvases.add(canvas);
	if (root.dataset.field !== "on") near.observe(canvas);
	return () => {
		canvases.delete(canvas);
		near.unobserve(canvas);
		sizes.unobserve(canvas);
	};
});

function paint(canvas: HTMLCanvasElement) {
	const density = Math.min(window.devicePixelRatio, 2);
	const w = Math.round(canvas.clientWidth * density);
	const h = Math.round(canvas.clientHeight * density);
	const draw = drawings[canvas.dataset.still!];
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	if (!w || !h || !ctx || !draw || painted.get(canvas) === `${w} ${h}`) return;
	painted.set(canvas, `${w} ${h}`);
	canvas.width = w;
	canvas.height = h;

	draw(ctx, w, h);
	const { data } = ctx.getImageData(0, 0, w, h);

	ctx.clearRect(0, 0, w, h);
	ctx.fillStyle = "#dcdce6";
	const grain = 1.25 * density;
	for (let y = 0; y < h; y += grain) {
		for (let x = 0; x < w; x += grain) {
			const ink = data[(Math.floor(y) * w + Math.floor(x)) * 4 + 3];
			if (!ink || Math.random() * 280 > ink) continue;
			ctx.globalAlpha = 0.3 + Math.random() * 0.7;
			ctx.fillRect(x + Math.random() * grain * 0.5, y + Math.random() * grain * 0.5, grain * 0.8, grain * 0.8);
		}
	}
}
