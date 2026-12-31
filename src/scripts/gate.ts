import { field } from "./field";
import { holdScroll, motionOn } from "./motion";
import { sound } from "./sound";

/* The opening, once a session: a word out of the dark, two buttons, then three
   short lines said by the particles. Base.astro decides before first paint
   whether to show it. */

const HELLO = "Welcome";
const LINES = ["I’m Dilukshan.", "Full-stack developer.", "AI engineer."];

/** How slowly the grains gather; 1 is a page change. The first word takes about 4s, a line about 2.9. */
const SLOW = 2;
const PACE = 1.4;
/** The dark before the first light. */
const DARK = 900;
/** A line that has formed stays this long, enough to read it twice. */
const HOLD = 1900;
/** A slow machine may take this long over a line; then the film goes on. */
const CEILING = 6500;
/** A little above the middle, with room for the buttons below. */
const Y = 0.44;

const root = document.documentElement;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Time for the visitor: it starts again if the tab was hidden meanwhile. */
async function pause(ms: number) {
	await wait(ms);
	while (document.hidden) {
		await new Promise((resolve) => document.addEventListener("visibilitychange", resolve, { once: true }));
		await wait(ms);
	}
}

/** Home's name forms as slowly as the lines did; its paragraph waits for it. */
async function present(hurried: boolean) {
	const mark = document.querySelector<HTMLElement>("main [data-field-main]");
	const done = new AbortController();
	const show = () => {
		done.abort();
		delete root.dataset.opening;
	};
	for (const name of ["wheel", "touchmove", "keydown", "scroll"]) addEventListener(name, show, { signal: done.signal, passive: true });

	const cloud = await field;
	const formed = cloud?.follow(mark, { pace: hurried ? 1.2 : PACE });
	await (hurried || !motionOn() ? wait(300) : Promise.race([formed, pause(CEILING)]));
	show();
}

async function open(gate: HTMLElement) {
	const find = (name: string) => gate.querySelector<HTMLElement>(`[data-gate-${name}]`)!;
	const behind = [...document.querySelectorAll<HTMLElement>("main, [data-hud], [data-foot], .skip")];
	const listening = new AbortController();
	const { signal } = listening;

	let entered = false;
	let closed = false;
	let enteredAt = 0;
	let lastWheel = 0;
	let pushed = 0;
	/** Where the finger came down; undefined once this drag has counted. */
	let touchY: number | undefined;

	/** Resolves when the line can be read. The text itself shows if the particles are gone. */
	async function say(text: string, pace = PACE) {
		find("line").textContent = text;
		const cloud = await field;
		if (motionOn()) await Promise.race([cloud?.say(text, { y: Y, pace }), pause(CEILING)]);
	}

	function close(hurried = true) {
		if (closed) return;
		closed = true;
		listening.abort();
		sessionStorage.setItem("entered", "1");
		root.dataset.opening = "";
		delete root.dataset.gate;
		behind.forEach((element) => (element.inert = false));
		if (gate.contains(document.activeElement)) document.querySelector<HTMLElement>("main")?.focus({ preventScroll: true });
		// Lets the last of the wheel's momentum run out first.
		void wait(450).then(() => {
			holdScroll(false);
			void present(hurried);
		});
	}

	async function enter(withSound: boolean) {
		if (entered || closed) return;
		entered = true;
		enteredAt = performance.now();
		if (withSound) sound.start();
		gate.dataset.step = "intro";
		find("skip").focus({ preventScroll: true });
		for (const line of LINES) {
			await say(line);
			if (closed) return;
			await pause(HOLD);
			if (closed) return;
		}
		close(false);
	}

	/** Enters from the gate, and skips from the intro. */
	const push = () => (entered ? close() : void enter(false));

	behind.forEach((element) => (element.inert = true));
	holdScroll(true);
	scrollTo(0, 0);
	gate.focus({ preventScroll: true });

	find("loud").addEventListener("click", () => void enter(true), { signal });
	find("quiet").addEventListener("click", () => void enter(false), { signal });
	find("skip").addEventListener("click", () => close(), { signal });

	addEventListener(
		"keydown",
		(event) => {
			if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
			if (["Tab", "Shift"].includes(event.key)) return;
			// A focused button answers Enter and Space by itself.
			if (["Enter", " "].includes(event.key) && document.activeElement instanceof HTMLButtonElement) return;
			if (!entered && !["Escape", "Enter", " ", "ArrowDown", "PageDown"].includes(event.key)) return;
			event.preventDefault();
			push();
		},
		{ signal },
	);
	addEventListener(
		"wheel",
		(event) => {
			if (event.ctrlKey) return;
			// One long push of a trackpad counts once, not as enter and then skip.
			const now = performance.now();
			const fresh = now - lastWheel > 260 && now - enteredAt > 900;
			lastWheel = now;
			if (fresh) pushed = 0;
			if (pushed < 0) return;
			pushed += Math.abs(event.deltaY);
			if (pushed < 40) return;
			pushed = -1;
			push();
		},
		{ signal, passive: true },
	);
	addEventListener("touchstart", (event) => (touchY = event.touches[0].clientY), { signal, passive: true });
	addEventListener(
		"touchmove",
		(event) => {
			if (touchY === undefined || Math.abs(event.touches[0].clientY - touchY) < 40) return;
			touchY = undefined;
			push();
		},
		{ signal, passive: true },
	);

	// A graphics card that comes back has forgotten the line it was drawing.
	document.querySelector("#field")?.addEventListener("webglcontextrestored", () => void say(find("line").textContent!), { signal });

	// Only now do the buttons fade up: they answer from the first moment they are seen.
	const line = gate.querySelector<HTMLElement>(".mono")!;
	// On a slow line it is coming up by itself already (Gate.astro), and goes on from there.
	const up = Number(getComputedStyle(line).opacity);
	gate.dataset.step = "ask";
	if (up) line.animate({ opacity: [up, 1] }, { duration: 750, easing: "ease-in-out" });
	if (!(await field)) return close();
	await pause(DARK);
	if (!entered && !closed) void say(HELLO, SLOW);
}

const gate = document.querySelector<HTMLElement>("[data-gate-panel]");
if (gate && root.dataset.gate === "open") void open(gate);
