import Lenis from "lenis";
import "lenis/dist/lenis.css";

type Cleanup = () => void;
type Setup<T extends HTMLElement> = (element: T) => Cleanup | void;

const setups: Array<{ selector: string; setup: Setup<HTMLElement> }> = [];
let cleanups: Cleanup[] = [];
let lenis: Lenis | undefined;
let mounted: HTMLElement | undefined;

/** Set before first paint by the boot script in Base.astro. */
export const motionOn = () => document.documentElement.dataset.motion === "on";

export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const range = (value: number, from: number, to: number) => clamp((value - from) / (to - from));
export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

export function scrollToY(y: number, duration = 1.4) {
	return new Promise<void>((resolve) => {
		if (!lenis || !motionOn()) {
			window.scrollTo(0, y);
			resolve();
			return;
		}
		lenis.scrollTo(y, { duration, lock: true, onComplete: () => resolve() });
	});
}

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

document.addEventListener("astro:before-swap", unmount);
document.addEventListener("astro:page-load", () => {
	if (motionOn() && !lenis) {
		lenis = new Lenis({ autoRaf: true, anchors: true, lerp: 0.12, stopInertiaOnNavigate: true });
	}
	lenis?.resize();
	lenis?.scrollTo(window.scrollY, { immediate: true, force: true });
	mountPage();
});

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
	const take = () => (taken = true);
	const events = ["pointerdown", "keydown", "focusin"] as const;
	events.forEach((name) => element.addEventListener(name, take));
	const stop = whileVisible(element, () => {
		const timer = window.setInterval(() => !taken && step(), every);
		return () => window.clearInterval(timer);
	});
	return () => {
		stop();
		events.forEach((name) => element.removeEventListener(name, take));
	};
}

/** The header steps aside while reading down and returns on the way up. */
mount("[data-site-head]", (head) => {
	let last = window.scrollY;
	head.toggleAttribute("data-floating", last > 80);
	const onScroll = () => {
		const y = window.scrollY;
		if (y < 8) head.removeAttribute("data-floating");
		if (Math.abs(y - last) < 6) return;
		const away = y > last && y > 80;
		head.toggleAttribute("data-away", away);
		if (!away && y > 80) head.setAttribute("data-floating", "");
		last = y;
	};
	window.addEventListener("scroll", onScroll, { passive: true });
	return () => window.removeEventListener("scroll", onScroll);
});
