import Lenis from "lenis";
import "lenis/dist/lenis.css";

type Cleanup = () => void;
type Setup<T extends HTMLElement> = (element: T) => Cleanup | void;

const setups: Array<{ selector: string; setup: Setup<HTMLElement> }> = [];
let cleanups: Cleanup[] = [];
let lenis: Lenis | undefined;
let mounted: HTMLElement | undefined;
let held = false;
let driver: Driver | undefined;

/** Moves the page itself instead of leaving that to Lenis (snap.ts). */
export interface Driver {
	/** Whether it has dealt with this turn of the wheel. */
	wheel(event: WheelEvent, delta: number): boolean;
	/** Takes the page to another part of itself in its own way, or leaves it to Lenis. */
	leap(from: number, to: number): boolean;
	/** Called first thing in every frame, so whatever is drawn later finds the page in its place. */
	step(now: number): void;
}
export const drive = (by: Driver) => (driver = by);
/** Nobody may scroll now. */
export const scrollHeld = () => held;
/** Ends a glide that is under way. */
export const haltScroll = () => lenis?.isScrolling === "smooth" && lenis.scrollTo(window.scrollY, { immediate: true, force: true });

let scrolledAt = -1e4;
addEventListener("scroll", () => (scrolledAt = performance.now()), { passive: true });
/** The page is on the move, or was a moment ago. */
export const scrolling = () => performance.now() - scrolledAt < 200;

const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** Set before first paint by the boot script in Base.astro. */
export const motionOn = () => root.dataset.motion === "on";

function runOn({ selector, setup }: (typeof setups)[number]) {
	document.querySelectorAll<HTMLElement>(selector).forEach((element) => {
		const cleanup = setup(element);
		if (cleanup) cleanups.push(cleanup);
	});
}

function unmount() {
	cleanups.forEach((cleanup) => cleanup());
	cleanups = [];
	mounted = undefined;
}

function mountPage() {
	if (mounted === document.body) return;
	unmount();
	mounted = document.body;
	setups.forEach(runOn);
}

/**
 * Runs `setup` for every match on each page, including after client-side
 * navigation, and runs the returned cleanup before the page is swapped out.
 */
export function mount<T extends HTMLElement>(selector: string, setup: Setup<T>) {
	const entry = { selector, setup: setup as unknown as Setup<HTMLElement> };
	setups.push(entry);
	if (mounted === document.body) runOn(entry);
}

document.addEventListener("astro:before-swap", (event) => {
	unmount();
	// This page has stayed plain because its scripts were late. They are here now.
	if (window.__plain) {
		window.__plain = false;
		if (!calm.matches) root.dataset.motion = "on";
	}
	// The router restores the scroll position as soon as the page is swapped.
	const { swap } = event;
	event.swap = () => {
		swap();
		window.__fit?.();
	};
});
document.addEventListener("astro:page-load", () => {
	clearTimeout(window.__plainTimer);
	// It rolls out softly, but answers the hand at once.
	if (motionOn() && !lenis) {
		lenis = new Lenis({
			lerp: 0.11,
			stopInertiaOnNavigate: true,
			virtualScroll: ({ event, deltaY }) => held || !(event instanceof WheelEvent) || !driver?.wheel(event, deltaY),
		});
		const frame = (now: number) => {
			requestAnimationFrame(frame);
			driver?.step(now);
			lenis!.raf(now);
		};
		requestAnimationFrame(frame);
	}
	if (held) lenis?.stop();
	lenis?.resize();
	lenis?.scrollTo(window.scrollY, { immediate: true, force: true });
	mountPage();
});

/** Stops the page from scrolling, while the gate is in front of it. */
export function holdScroll(on: boolean) {
	held = on;
	if (on) lenis?.stop();
	else lenis?.start();
}

/* A link within the page. The router jumps there at once, and puts it in the
   history; what is seen is a glide from where the visitor was. */

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

let leftAt = 0;
document.addEventListener("click", () => (leftAt = window.scrollY), { capture: true });
addEventListener("click", (event) => {
	const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>("a[href]");
	if (!link || !lenis || !link.hash || link.pathname !== location.pathname || event.metaKey || event.ctrlKey || event.shiftKey) return;
	const landed = window.scrollY;
	const screens = Math.abs(landed - leftAt) / window.innerHeight;
	if (screens < 0.05 || driver?.leap(leftAt, landed)) return;
	lenis.scrollTo(leftAt, { immediate: true, force: true });
	lenis.scrollTo(landed, { duration: Math.min(1.9, 1 + screens * 0.12), easing: easeInOut });
});

/* Between pages: the text goes dark, and the next
   page comes up (global.css). The particles behind it never stop. */

const FADE = 420;
/** The navigation that is under way, and what has been faded out for it. */
let leaving: Event | undefined;
let fades: Animation[] = [];

/** Nothing has come of it: the visitor went back, or the line is gone. The page comes up again as it went, and everybody takes it for a new one. */
function stay() {
	leaving = undefined;
	delete root.dataset.leaving;
	fades.forEach((fade) => fade.reverse());
	fades = [];
	document.dispatchEvent(new Event("astro:page-load"));
}

document.addEventListener("astro:before-preparation", (event) => {
	leaving = event;
	// Nothing on it can be clicked any more, and on a slow line the HUD shows that something is coming.
	root.dataset.leaving = "";
	// Another navigation takes the place of this one right away; going back to a part of this page does not.
	event.signal.addEventListener("abort", () => setTimeout(() => leaving === event && stay()));
	const load = event.loader;
	event.loader = async () => {
		if (motionOn()) {
			document.querySelectorAll("main, [data-foot]").forEach((part) => fades.push(part.animate({ opacity: 0 }, { duration: FADE, easing: "ease-in-out", fill: "forwards" })));
			await Promise.all([load(), new Promise((resolve) => setTimeout(resolve, FADE))]);
		} else await load();
		// Without a line the router leaves it to the browser to open the address. After going back that is
		// the address already, and with a # in it nothing would come of it.
		if (event.defaultPrevented && !event.signal.aborted && event.to.hash && location.href === event.to.href) setTimeout(() => location.reload());
	};
});
document.addEventListener("astro:after-swap", () => {
	leaving = undefined;
	fades = [];
});
// Back from the browser's own page about a lost connection: this one is shown as it was left.
addEventListener("pageshow", ({ persisted }) => persisted && leaving && stay());

mount("[data-reveal]", (element) => {
	if (!motionOn()) return;
	const observer = new IntersectionObserver(
		([entry]) => {
			if (!entry.isIntersecting) return;
			element.classList.add("is-in");
			observer.disconnect();
		},
		{ rootMargin: "0px 0px -8%" },
	);
	observer.observe(element);
	return () => observer.disconnect();
});

/** Runs `start` whenever the element is on screen, and its cleanup when it leaves. */
export function whileVisible(element: Element, start: () => Cleanup): Cleanup {
	let stop: Cleanup | undefined;
	const observer = new IntersectionObserver(([entry]) => {
		if (entry.isIntersecting && !stop) stop = start();
		else if (!entry.isIntersecting && stop) {
			stop();
			stop = undefined;
		}
	});
	observer.observe(element);
	return () => {
		observer.disconnect();
		stop?.();
	};
}

/** Plays a scene by itself while visible, until the visitor takes over. */
export function autoplay(element: HTMLElement, every: number, step: () => void): Cleanup {
	if (!motionOn()) return () => {};
	let taken = false;
	let before = false;
	const take = ({ type }: Event) => {
		if (type === "pointerdown") before = taken;
		// A finger that only began here has gone on to scroll the page.
		taken = type === "pointercancel" ? before : true;
	};
	const events = ["pointerdown", "pointercancel", "keydown", "focusin"] as const;
	events.forEach((name) => element.addEventListener(name, take));
	const stop = whileVisible(element, () => {
		// Not while the page goes by: a scene that changes has to be drawn anew.
		const timer = window.setInterval(() => !taken && !scrolling() && step(), every);
		return () => window.clearInterval(timer);
	});
	return () => {
		stop();
		events.forEach((name) => element.removeEventListener(name, take));
	};
}
