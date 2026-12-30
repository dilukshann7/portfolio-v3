import { field, type Field } from "./field";
import { drive, haltScroll, motionOn, scrollHeld } from "./motion";

/* The page comes to rest only where a picture is whole. One push of the wheel,
   or one key, glides to the next picture; anything else that scrolls the page
   is taken to the nearest one once it stops. Where there is more to read than
   fits on the screen, it scrolls freely from the beginning to the end of that.
   A link to a picture further off doesn't show everything on the way there. */

/** How firmly the page is drawn to a stop; it is there after about 6 / GLIDE seconds. */
const GLIDE = 4.8;
/** The same within a long part, where it follows the hand. */
const FOLLOW = 16;
/** Silence that ends a push, in milliseconds. */
const PAUSE = 180;
/** How soon a new push goes on to the picture after, and how soon the same one does if it doesn't let up. */
const AGAIN = 450;
const ONWARD = 750;
/** The least push that counts, in pixels. */
const LEAST = 10;

const root = document.documentElement;
let cloud: Field | null = null;
void field.then((ready) => (cloud = ready));

const stops = () => (root.dataset.field === "on" && motionOn() && !scrollHeld() ? (cloud?.stops ?? []) : []);

/* The glide: a spring that never swings over, and that can be given another goal on its way. */

let goal: number | undefined;
let firm = GLIDE;
/** Where the page is, to a fraction of a pixel, and where the browser has rounded that to. */
let at = 0;
let put = 0;
let speed = 0;
let last = 0;
let steppedAt = -1e4;

function glide(to: number, how = GLIDE) {
	if (goal === undefined) {
		haltScroll();
		at = put = window.scrollY;
		speed = 0;
		last = 0;
	}
	[goal, firm] = [to, how];
}

function halt() {
	goal = undefined;
}

function step(now: number) {
	if (goal === undefined) return;
	// Somebody else has moved the page: a finger, the scrollbar, a link.
	if (Math.abs(window.scrollY - put) > 3) return halt();
	const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
	last = now;
	const off = at - goal;
	const pull = speed + firm * off;
	const fade = Math.exp(-firm * dt);
	at = goal + (off + pull * dt) * fade;
	speed = (speed - firm * pull * dt) * fade;
	const there = Math.abs(at - goal) < 0.4 && Math.abs(speed) < 6;
	if (there) at = goal;
	window.scrollTo({ top: at, behavior: "instant" });
	put = window.scrollY;
	if (there) halt();
}

/** On to the next stop that way. False if there is none. */
function go(way: number) {
	const from = goal ?? window.scrollY;
	const least = window.innerHeight * 0.05;
	const all = stops();
	const next = way > 0 ? all.find((stop) => stop.from > from + least)?.from : all.findLast((stop) => stop.to < from - least)?.to;
	if (next === undefined) return false;
	steppedAt = performance.now();
	glide(next);
	return true;
}

/** The long part the page is in, if it can still scroll that way in it. */
function room(way: number) {
	const from = goal ?? window.scrollY;
	return stops().find((stop) => stop.to - stop.from > 4 && from >= stop.from - 2 && from <= stop.to + 2 && (way > 0 ? from < stop.to - 2 : from > stop.from + 2));
}

function read(by: number, { from, to }: { from: number; to: number }) {
	glide(Math.min(to, Math.max(from, (goal ?? window.scrollY) + by)), FOLLOW);
}

/* The wheel, and the trackpad, which goes on for a while after the fingers have left it. */

let turns: Array<{ at: number; by: number }> = [];
let turnedAt = -1e4;
let turned = 0;
let gathered = 0;
/** What this push has done so far. */
let push: "nothing" | "read" | "step" = "nothing";

/** How fast it has been turning, in pixels per millisecond. A busy browser hands over several small turns as one, so single ones say little. */
const flow = (now: number, from: number, to: number) => turns.reduce((sum, { at, by }) => (now - at >= from && now - at < to ? sum + by : sum), 0) / (to - from);
/** A wheel with notches stops when the finger does. */
const notched = () => {
	const least = Math.min(...turns.map(({ by }) => by));
	return least >= 50 && turns.every(({ by }) => by % least === 0);
};
/** How slow it has become since nobody pushes any more; 0 while somebody does. However long the rest of it goes on, it counts for nothing until it speeds up again. */
let ebb = 0;

function wheel(event: WheelEvent, delta: number) {
	if (event.ctrlKey || !delta || Math.abs(event.deltaX) > Math.abs(event.deltaY) || !stops().length) return false;
	if (event.cancelable) event.preventDefault();
	if (leaping) return true;
	// When it was turned, not when a busy page got round to it.
	const now = event.timeStamp;
	const way = Math.sign(delta);
	const turning = way !== turned;
	if (turning || now - turnedAt > PAUSE) [turns, gathered, push, ebb] = [[], 0, "nothing", 0];
	[turnedAt, turned] = [now, way];
	turns = [...turns.filter(({ at }) => now - at < 260), { at: now, by: Math.abs(delta) }];
	const fast = flow(now, 0, 80);
	if (ebb && fast > ebb * 2 + 0.4) [turns, gathered, push, ebb] = [turns.slice(-1), 0, "nothing", 0];
	else if (ebb || (now - turns[0].at > 160 && !notched() && fast < flow(now, 80, 240) * 0.9)) ebb = Math.min(ebb || fast, fast);
	gathered += delta;

	const part = push !== "step" && room(way);
	if (part) {
		push = "read";
		read(delta, part);
		return true;
	}
	// Having come to the end of a long part, it takes another push to leave it.
	if (push === "read" || Math.abs(gathered) < (now - steppedAt < 1200 ? LEAST * 4 : LEAST)) return true;
	if (push === "step" && (ebb || now - steppedAt < ONWARD)) return true;
	if (!turning && now - steppedAt < AGAIN) return true;
	if (go(way)) push = "step";
	return true;
}

/* Links to another part of the page. */

let leaping: Animation | undefined;

function leap(from: number, to: number) {
	const all = stops();
	const away = (at: number, stop: { from: number; to: number }) => Math.max(stop.from - at, at - stop.to, 0);
	const nearest = (at: number) => all.reduce((best, stop, index) => (away(at, stop) < away(at, all[best]) ? index : best), 0);
	const goal = nearest(to);
	const main = document.querySelector("main");
	// To the picture next to this one it simply glides.
	if (!main || leaping || all.length < 2 || Math.abs(goal - nearest(from)) < 2) return false;
	halt();
	haltScroll();
	const there = Math.min(all[goal].to, Math.max(all[goal].from, to));
	if (!cloud!.leap(from, there)) {
		window.scrollTo({ top: to, behavior: "instant" });
		return false;
	}
	// The words go out, and those over there come up while their picture forms.
	const fade = (leaping = main.animate({ opacity: [1, 0] }, { duration: 360, easing: "ease-in-out", fill: "forwards" }));
	fade.onfinish = () => {
		// Gone to another page meanwhile.
		if (leaping !== fade) return;
		window.scrollTo({ top: there, behavior: "instant" });
		leaping = main.animate({ opacity: [0, 1] }, { duration: 950, delay: 520, easing: "ease-in-out", fill: "backwards" });
		leaping.onfinish = leaping.oncancel = () => (leaping = undefined);
		fade.cancel();
	};
	return true;
}

drive({ wheel, step, leap });

/* Keys. */

const OWN_KEYS = "input, textarea, select, audio, video, dialog, [contenteditable], [role=slider], [role=listbox], [role=menu], .scene";
const PRESSED_BY_SPACE = "button, summary, a, [role=button]";

addEventListener("keydown", (event) => {
	if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || root.dataset.gate) return;
	const on = event.target instanceof Element ? event.target : root;
	const space = event.key === " ";
	const way = event.key === "ArrowDown" || event.key === "PageDown" ? 1 : event.key === "ArrowUp" || event.key === "PageUp" ? -1 : space ? (event.shiftKey ? -1 : 1) : 0;
	if (!way || (event.shiftKey && !space) || on.closest(OWN_KEYS) || (space && on.closest(PRESSED_BY_SPACE)) || !stops().length) return;
	if (leaping) return event.preventDefault();
	const part = room(way);
	if (part) read(way * (event.key.startsWith("Arrow") ? 120 : window.innerHeight * 0.8), part);
	else if (performance.now() - steppedAt > AGAIN) go(way);
	event.preventDefault();
});

/* Everything else that scrolls. */

let before = window.scrollY;
let heading = 1;
let touching = false;
let swiped = false;
let settling = 0;
let movedAt = 0;

function settle() {
	if (goal !== undefined || touching || leaping) return;
	// Still gliding to a link, perhaps.
	if (performance.now() - movedAt < 120) return soon(130);
	const [here, all] = [window.scrollY, stops()];
	if (all.length < 2 || all.some(({ from, to, still }) => (here >= from - 2 && here <= to + 2) || (!swiped && here >= still[0] && here <= still[1]))) return;
	const next = all.findIndex(({ from }) => from > here);
	if (next < 1) return glide(next ? all.at(-1)!.to : all[0].from);
	const [above, below] = [all[next - 1].to, all[next].from];
	const way = (here - above) / (below - above);
	// A little is enough for a finger to go on, but a slip is not. Whatever else has scrolled (the scrollbar, a search, the focus) stays near where it went.
	const enough = swiped ? 0.12 : 0.5;
	swiped = false;
	glide(way > (heading > 0 ? enough : 1 - enough) ? below : above);
}

const soon = (wait: number) => {
	clearTimeout(settling);
	settling = window.setTimeout(settle, wait);
};

const tellsEnd = "onscrollend" in window;
// Every step of a glide counts as a scroll that has ended. The router would write each one down in the history, and that takes a while.
addEventListener("scrollend", (event) => goal !== undefined && event.stopPropagation(), { capture: true });
addEventListener(
	"scroll",
	() => {
		const here = window.scrollY;
		if (Math.abs(here - before) > 0.5) heading = Math.sign(here - before);
		before = here;
		movedAt = performance.now();
		if (goal === undefined) tellsEnd ? clearTimeout(settling) : soon(200);
	},
	{ passive: true },
);
addEventListener("scrollend", () => goal === undefined && soon(60));
addEventListener("resize", () => goal === undefined && soon(500));

const pressed = (on: boolean) => (event: Event) => {
	touching = on;
	swiped = event.type.startsWith("touch");
	// A finger on the page holds it.
	if (on && event.type === "touchstart") halt();
	if (!on) soon(220);
};
for (const name of ["touchstart", "mousedown"]) addEventListener(name, pressed(true), { passive: true });
for (const name of ["touchend", "touchcancel", "mouseup", "dragend", "blur"]) addEventListener(name, pressed(false), { passive: true });
document.addEventListener("astro:before-swap", () => {
	halt();
	leaping = undefined;
});
