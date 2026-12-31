/* A small light instead of the arrow, for as long as the particles run. */

const root = document.documentElement;
const dot = document.querySelector<HTMLElement>("[data-cursor-dot]")!;

const OWN = ".scene, input, textarea, select";
const LINKS = "a, button, summary, label, [role=button]";

let x = -1;
let y = -1;
let waiting = 0;

function show(under: Element | null) {
	const running = root.dataset.field === "on" && root.dataset.motion === "on";
	if (!running || x < 0 || under?.closest(OWN)) {
		delete root.dataset.cursor;
		return;
	}
	root.dataset.cursor = "on";
	dot.style.transform = `translate(${x}px, ${y}px)`;
	dot.toggleAttribute("data-over", !!under?.closest(LINKS));
}

/** The page can also move under a resting pointer. */
function look() {
	waiting = 0;
	if (x >= 0) show(document.elementFromPoint(x, y));
}
/** Asking what is under it makes the browser stop and measure, so not on every frame. */
const queueLook = () => (waiting ||= window.setTimeout(look, 120));

function leave() {
	x = -1;
	show(null);
}

if (matchMedia("(pointer: fine)").matches) {
	addEventListener(
		"pointermove",
		(event) => {
			if (event.pointerType !== "mouse") return leave();
			// Dragging a link away, or a menu of the system, swallows the pointerup.
			if (!event.buttons) dot.removeAttribute("data-down");
			x = event.clientX;
			y = event.clientY;
			show(event.target instanceof Element ? event.target : null);
		},
		{ passive: true },
	);
	addEventListener("pointerdown", () => dot.setAttribute("data-down", ""));
	addEventListener("pointerup", () => dot.removeAttribute("data-down"));
	addEventListener("scroll", queueLook, { passive: true });
	addEventListener("click", () => setTimeout(look, 60));
	document.addEventListener("astro:page-load", () => {
		queueLook();
		// While one page turns into the next, there is nothing under the pointer yet.
		setTimeout(look, 700);
	});
	root.addEventListener("pointerleave", leave);
}
