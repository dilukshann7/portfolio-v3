import { field } from "./field";
import { flat } from "./tub/flat";
import type { Look, Painter } from "./tub/shape";
import { solid } from "./tub/solid";

const idle = () =>
	new Promise<void>((resolve) => ("requestIdleCallback" in window ? requestIdleCallback(() => resolve(), { timeout: 400 }) : setTimeout(resolve, 40)));

/**
 * A canvas the graphics chip has had takes nothing else, and shows up white once
 * the chip lets go of it. So a fresh one steps into its place.
 */
function twin(canvas: HTMLCanvasElement) {
	const next = canvas.cloneNode() as HTMLCanvasElement;
	const focused = document.activeElement === canvas;
	canvas.replaceWith(next);
	if (focused) next.focus({ preventScroll: true });
	return next;
}

/**
 * Paints the hot tub as `look` has it: on the graphics chip, or piece by piece on
 * a 2D canvas where there is no chip or it gave up. `take` gets the canvas it
 * happens on, and gets another one if that has to change.
 */
export function tub(canvas: HTMLCanvasElement, look: Look, take: (canvas: HTMLCanvasElement) => void) {
	let painter: Painter | undefined;
	let gone = false;

	const lost = () => {
		canvas.removeEventListener("webglcontextlost", lost);
		if (gone) return;
		painter = flat(canvas);
		if (!painter) {
			canvas = twin(canvas);
			painter = flat(canvas);
			take(canvas);
		}
		painter?.draw(look);
	};

	const start = async () => {
		// Getting hold of the chip takes a moment. The page and its particles go first.
		await field.catch(() => null);
		await idle();
		if (gone) return;
		canvas.addEventListener("webglcontextlost", lost);
		const chip = await solid(canvas);
		// Meanwhile the page may be gone, or the chip.
		if (gone || painter) return chip?.free();
		if (!chip) return lost();
		painter = chip;
		painter.draw(look);
	};
	take(canvas);
	void start();

	return {
		draw: () => painter?.draw(look),
		free() {
			gone = true;
			painter?.free();
		},
	};
}
