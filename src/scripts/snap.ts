import { field, type Field } from "./field";
import { drive, haltScroll, motionOn, scrollHeld } from "./motion";

/* The page comes to rest only where a picture is whole. One push of the wheel,
   or one key, glides to the next picture; anything else that scrolls the page
   is taken to the nearest one once it stops. Where there is more to read than
   fits on the screen, it scrolls freely from the beginning to the end of that.
   A link to a picture further off doesn't show everything on the way there. And
   in a window that changes its height, the page stays at the picture it is at. */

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
void field.then((ready) => {
	cloud = ready;
	// On a slow line the page may have been scrolled before there was any picture to rest at.
	soon(130);
});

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
	// Somebody else has moved the page: a finger, the scrollbar, a link, or the last of a throw. That may have ended already.
	if (Math.abs(window.scrollY - put) > 3) {
		halt();
		return soon(130);
	}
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
	if (!there) return;
	halt();
	rest();
	// The router writes down where the page is when it hears this, and the last step of a glide often moves nothing.
	dispatchEvent(new Event("scrollend"));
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
/** The picture it goes to. */
let aim: Place | undefined;

function leap(from: number, to: number) {
	// From here on it is the link that moves the page, not the finger that tapped it.
	[swiped, bound] = [false, undefined];
	const all = stops();
	const away = (at: number, stop: { from: number; to: number }) => Math.max(stop.from - at, at - stop.to, 0);
	const nearest = (at: number) => all.reduce((best, stop, index) => (away(at, stop) < away(at, all[best]) ? index : best), 0);
	const main = document.querySelector("main");
	if (!main || leaping || all.length < 2) return false;
	halt();
	haltScroll();
	const picture = nearest(to);
	const there = Math.min(all[picture].to, Math.max(all[picture].from, to));
	// To the picture next to this one it simply glides.
	if (Math.abs(picture - nearest(from)) < 2) {
		window.scrollTo({ top: from, behavior: "instant" });
		glide(there);
		return true;
	}
	if (!cloud!.leap(from, there)) {
		window.scrollTo({ top: to, behavior: "instant" });
		return false;
	}
	aim = spot(there);
	// The words go out, and those over there come up while their picture forms.
	const fade = (leaping = main.animate({ opacity: [1, 0] }, { duration: 360, easing: "ease-in-out", fill: "forwards" }));
	fade.onfinish = () => {
		// Gone to another page meanwhile.
		if (leaping !== fade) return;
		window.scrollTo({ top: there, behavior: "instant" });
		grip = there;
		leaping = main.animate({ opacity: [0, 1] }, { duration: 950, delay: 520, easing: "ease-in-out", fill: "backwards" });
		leaping.onfinish = leaping.oncancel = () => {
			leaping = undefined;
			// The window may have changed meanwhile, or a finger moved the page.
			if (kept) {
				keep();
				kept = undefined;
			}
			soon(60);
		};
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
/** Where the page was when a finger took hold of it, and where it was gliding to. */
let grip = 0;
let bound: number | undefined;

/** `thrown` by a finger, and that has just run out. */
function settle(thrown = false) {
	if (goal !== undefined || touching || leaping) return;
	// Still gliding to a link, perhaps.
	if (!thrown && performance.now() - movedAt < 120) return soon(130);
	const [here, all, finger, sent] = [window.scrollY, stops(), swiped, bound];
	[swiped, bound] = [false, undefined];
	if (all.length < 2) return rest();
	const went = finger && Math.abs(here - grip) > LEAST ? Math.sign(here - grip) : 0;
	// Thrown out of a long part before all of it was seen: that comes first, unless a link was leading out of it.
	const part = went ? all.find(({ from, to }) => grip >= from - 2 && grip <= to + 2) : undefined;
	const end = part && (went > 0 ? part.to : part.from);
	const led = end !== undefined && sent !== undefined && (sent - end) * went > 2;
	if (end !== undefined && !led && Math.abs(end - grip) > window.innerHeight * 0.1 && (here - end) * went > 2) return glide(end);
	if (all.some(({ from, to, still }) => (here >= from - 2 && here <= to + 2) || (!finger && here >= still[0] && here <= still[1]))) return rest();
	const next = all.findIndex(({ from }) => from > here);
	if (next < 1) return glide(next ? all.at(-1)!.to : all[0].from);
	const [above, below] = [all[next - 1].to, all[next].from];
	const way = (here - above) / (below - above);
	// A little is enough for a finger to go on, but a slip is not. Whatever else has scrolled (the scrollbar, a search, the focus) stays near where it went.
	const enough = finger ? 0.12 : 0.5;
	const to = way > (heading > 0 ? enough : 1 - enough) ? below : above;
	// The page was still on its way to a stop: then this push means the one after. A slip doesn't, here either.
	const onward = sent !== undefined && (sent - grip) * went > 0 && Math.abs(here - grip) > (below - above) * 0.12 && (to - sent) * went <= 2;
	const further = onward ? (went > 0 ? all.find(({ from }) => from > sent + 2)?.from : all.findLast(({ to }) => to < sent - 2)?.to) : undefined;
	glide(further ?? to);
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
		// Where the browser tells the end of it, that comes first. But now and then it has told it already, in the same frame.
		if (goal === undefined) soon(tellsEnd ? 600 : 200);
	},
	{ passive: true },
);
// After a finger it goes on at once, or the page would stand still halfway for a moment.
addEventListener("scrollend", () => goal === undefined && (swiped && !touching ? settle(true) : soon(60)));

let touchedAt = -1e4;

const pressed = (on: boolean) => (event: Event) => {
	const now = performance.now();
	const touches = "touches" in event ? (event as TouchEvent).touches.length : undefined;
	if (touches !== undefined) touchedAt = now;
	// After a tap the browser acts the mouse as well.
	else if (event.type.startsWith("mouse") && now - touchedAt < 1000) return;
	swiped = touches !== undefined;
	// One of two fingers may still be there.
	touching = on || !!touches;
	if (on && touches === 1) {
		[grip, bound] = [window.scrollY, goal];
		// A finger on the page holds it.
		halt();
	}
	if (!touching) soon(220);
};
for (const name of ["touchstart", "mousedown"]) addEventListener(name, pressed(true), { passive: true });
for (const name of ["touchend", "touchcancel", "mouseup", "dragend", "blur"]) addEventListener(name, pressed(false), { passive: true });
document.addEventListener("astro:before-swap", ({ navigationType }) => {
	returning = navigationType === "traverse";
	halt();
	// If a finger is still on the old page, nobody will hear of its end.
	[touching, swiped, bound] = [false, false, undefined];
	leaping = aim = place = kept = undefined;
});

/* Every stop moves when the window gets higher or lower, and the page has to go along with the one it is at. */

/** Where the page has come to rest: at which stop, and how far into it. */
interface Place {
	at: number;
	index: number;
	part: number;
}
let place: Place | undefined;
/** The same, from before the window began to change. */
let kept: Place | undefined;
let keeping = 0;
/** The height of the window without the bars of a phone, which come and go. */
const tallness = () => document.querySelector("#field")?.clientHeight ?? 0;
let tall = tallness();

/** Without motion the page rests wherever it is left. Then its parts are what one is at, by the middle of the window. */
const parts = () =>
	[...document.querySelectorAll("main :is(header, section, figure, article > ul, .page, .next, [data-take], [data-stop]):not(:has([data-take], [data-stop])), [data-foot]")].map((part) => {
		const { top, bottom } = part.getBoundingClientRect();
		const middle = window.scrollY - window.innerHeight / 2;
		const [from, to] = [top + middle, bottom + middle];
		return { from, to, still: [from, to] };
	});
const places = () => (motionOn() ? stops() : parts());

function spot(at: number): Place | undefined {
	const all = places();
	const index = all.findIndex(({ from, to, still }) => at >= Math.min(from, still[0]) - 2 && at <= Math.max(to, still[1]) + 2);
	const stop = all[index];
	return stop && { at, index, part: Math.min(1, Math.max(0, (at - stop.from) / (stop.to - stop.from || 1))) };
}

/** Where each page of this visit was left, and in what window: going back may lead there in another one. */
const visited = new Map<string, Place & { size: string }>();
/** Whether this page was come to by going back or forward. A link always begins anew. */
let returning = false;
const entry = () => `${location.pathname} ${history.state?.index}`;
const size = () => `${window.innerWidth} ${tallness()}`;

function rest() {
	place = spot(window.scrollY);
	// On its way back the address is already that of the other page.
	if (place && root.dataset.leaving === undefined) visited.set(entry(), { ...place, size: size() });
}

function keep() {
	const all = places();
	if (!kept || goal !== undefined || touching || leaping || !all.length) return;
	const { from, to } = all[Math.min(kept.index, all.length - 1)];
	// Without motion the first part may be higher than the window: its top is still the top.
	window.scrollTo({ top: kept.at < 2 ? 0 : from + (to - from) * kept.part, behavior: "instant" });
}

addEventListener("resize", () => {
	if (goal === undefined) soon(500);
	const now = tallness();
	if (now === tall) return;
	tall = now;
	// On its way somewhere, that is where it belongs.
	if (leaping) kept = aim;
	else if (goal !== undefined) {
		kept ??= spot(goal);
		halt();
	}
	// The browser may have moved the page already, but nobody has been told yet.
	else if (place && Math.abs(place.at - before) < 3) kept ??= place;
	// The engine measures the page anew after this frame has been laid out, and once more when the window has come to rest.
	requestAnimationFrame(() => setTimeout(keep));
	clearTimeout(keeping);
	keeping = window.setTimeout(() => {
		if (leaping) return;
		keep();
		kept = undefined;
		rest();
		soon(130);
	}, 260);
});
document.addEventListener("astro:page-load", () => {
	before = window.scrollY;
	const was = returning ? visited.get(entry()) : undefined;
	if (was && was.size !== size()) {
		kept = was;
		keep();
		kept = undefined;
	}
	rest();
	setTimeout(rest, 1200);
	// It may have been scrolled already, while it waited for its scripts.
	soon(130);
});
