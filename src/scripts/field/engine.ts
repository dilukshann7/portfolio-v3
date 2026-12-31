import type { Field } from "../field";
import { air } from "./air";
import { backdrop } from "./backdrop";
import { Cloud, formOf, seeds, view, type Between, type Form, type Moment } from "./cloud";
import { crowd, crowdSlowly } from "./crowd";
import { Flight } from "./flight";
import { check, program, type GL } from "./gl";
import { Road, type Station } from "./road";
import { grainFragment, grainVertex, moveVertex, nothing as noColour } from "./shaders";
import { complete, elementShape, fetchFor, nothing, textShape, type Shape } from "./shape";

/** From everything a good laptop can show down to what an old phone can. */
const LEVELS = [
	{ sharp: 2, keep: 1, river: 1, flare: 1, glow: 1 },
	{ sharp: 1.5, keep: 0.82, river: 0.7, flare: 1, glow: 1 },
	{ sharp: 1.25, keep: 0.66, river: 0.5, flare: 0, glow: 1 },
	{ sharp: 1, keep: 0.5, river: 0.3, flare: 0, glow: 1 },
	{ sharp: 0.8, keep: 0.36, river: 0.16, flare: 0, glow: 0 },
];

/** The glow is a blur, so a few of the grains stand for all of them. */
const GLOWING = 0.25;

/** Where the level that suits this machine is kept, so the next page load doesn't have to find out again. */
const LEVEL = "field-level";
const knownLevel = () => {
	try {
		return Math.min(LEVELS.length - 1, Math.max(0, Number(sessionStorage.getItem(LEVEL)) | 0));
	} catch {
		return 0;
	}
};

/** Where to begin on graphics that share the processor's memory, or have no chip at all. */
function likelyLevel(gl: GL) {
	const names = gl.getExtension("WEBGL_debug_renderer_info");
	const chip = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
	if (/swiftshader|llvmpipe|basic render/i.test(chip)) return LEVELS.length - 1;
	return /intel(?!.*\barc\b)|radeon(\(tm\))? (vega|graphics)/i.test(chip) ? 1 : 0;
}

/** Seconds that a leap to another part of the page takes. */
const LEAP = 1.9;

/** More pixels than this cost more than they show. */
const MAX_PIXELS = 3_600_000;

/** What the swarm is busy with: the page, or for a while something else. */
type Held =
	| { kind: "page" }
	| { kind: "air" }
	| { kind: "text"; form: Form; y: number }
	/** On its way to a picture further off, whatever the page shows meanwhile. `t` is how far it has come. */
	| { kind: "leap"; from: Station; goal: Station; hereAt: [number, number]; nextAt: [number, number]; to: number; t: number; landed: boolean }
	/** `at` is the station it was asked for at; scrolling on lets go of it. */
	| { kind: "element"; form: Form; element: HTMLElement; wide: number; at: number };

const idle = () =>
	new Promise<void>((resolve) => ("requestIdleCallback" in window ? requestIdleCallback(() => resolve(), { timeout: 400 }) : setTimeout(resolve, 40)));

/** Whether a picture has been read, and for the size it has now. */
function fits({ form, frame, size }: Station) {
	if (!form) return false;
	const { width, height } = frame.getBoundingClientRect();
	return Math.abs(size[0] - width) < 1 && Math.abs(size[1] - height) < 1;
}

/** Seconds until pictures that didn't come are asked for again, and how often. */
const RETRY = 4;
const TRIES = 5;

/** Moves `from` towards `to`, by about two thirds every 1 / `rate` seconds. */
const ease = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-dt * rate));

export class Engine implements Field {
	#canvas: HTMLCanvasElement;
	#gl: GL;
	#move;
	#grain;
	#ground;
	#air;
	#seeds: WebGLBuffer;
	#main: Cloud;
	/** Grains that are only air. */
	#loose: Form;
	#held: Held = { kind: "air" };
	/** Each wish overtakes the one before it, even while that is still being read. */
	#ask = 0;
	#settling: Promise<void> = Promise.resolve();
	#target: HTMLElement | null = null;
	#flight?: Flight;
	#road?: Road;
	/** The page has been measured and what it shows first has been read. */
	#ready = false;
	#loading = false;
	#retrying = 0;
	#tries = 0;
	/** Forms that are no longer needed once the swarm has left them. */
	#old = new Set<Form>();
	/** Without motion every picture has a small cloud of its own, so none has to wait for another. */
	#stills: Array<{ element: HTMLElement; cloud: Cloud; form: Form }> = [];
	/** How far the swarm is on its way between two pictures, and whether it has said so. */
	#t = 0;
	#aloft = false;
	/** Which side the very first grains wait on. */
	#aside = Math.random() < 0.5 ? -1 : 1;
	#fresh = true;
	#small = window.innerWidth < 760;
	#level = 0;
	#share = { keep: 1, river: 1 };
	/** The frames looked at, the shortest beat this screen has shown, for how many looks they have been on time, and how many of those it takes to show more again. */
	#pace = { times: [] as number[], beat: 34, rest: 90, calm: 0, patience: 40 };
	/** The most this machine is asked for. */
	#best = 0;
	/** When the page last moved. */
	#moved = 0;

	#frame = 0;
	#last = 0;
	#busy = 0;
	#scroll = window.scrollY;
	#speed = 0;
	#kick: [number, number, number] = [0, 0, 0];
	#drift = [0, 0, 0];
	#gale = [0, 0, 0];
	#gust = [0, 0, 0];
	#river = { flow: Math.random(), bend: Math.random() * 6, light: 0 };
	#mouse = { x: 0, y: 0, lastX: 0, lastY: 0, down: 0 };
	#moment: Moment = {
		time: 20,
		width: 1,
		height: 1,
		cam: 0,
		depth: 1,
		sway: [0, 0],
		pointer: [-999, -999, 0, 70],
		pointerSpeed: [0, 0],
		kick: this.#kick,
	};
	#listeners = new AbortController();
	#resizing = 0;
	#reshaped = false;
	/** Until then the page only moves because its window has changed. */
	#steady = 0;
	#sized = false;
	#watch: ResizeObserver;

	constructor(canvas: HTMLCanvasElement, gl: GL) {
		this.#canvas = canvas;
		this.#gl = gl;
		this.#best = likelyLevel(gl);
		this.#level = Math.max(knownLevel(), this.#best);
		Object.assign(this.#share, { keep: LEVELS[this.#level].keep, river: LEVELS[this.#level].river });
		this.#move = program(gl, moveVertex, noColour, ["o_pos", "o_vel", "o_light"]);
		this.#grain = program(gl, grainVertex, grainFragment);
		this.#ground = backdrop(gl, [4 / 255, 4 / 255, 5 / 255]);
		this.#air = air(gl, this.#small);
		gl.blendFunc(gl.ONE, gl.ONE);
		gl.clearColor(0, 0, 0, 0);

		const count = this.#small ? 32000 : 84000;
		this.#seeds = seeds(gl, count);
		check();
		this.#size();
		const loose = crowd(nothing, count, this.#moment, { x: 0, y: 0, z: 0 }, this.#aside * 0.85);
		this.#loose = formOf(gl, loose, nothing);
		this.#main = new Cloud(gl, this.#seeds, count, this.#loose);
		this.#main.fill(loose, false);

		const on = <K extends keyof WindowEventMap>(name: K, act: (event: WindowEventMap[K]) => void) =>
			window.addEventListener(name, act, { passive: true, signal: this.#listeners.signal });
		on("pointermove", (event) => this.#point(event, event.pointerType === "touch" ? 0.8 : 1));
		on("pointerdown", (event) => this.#point(event, 1));
		on("pointerup", ({ pointerType }) => pointerType === "touch" && (this.#mouse.down = 0));
		on("pointercancel", () => (this.#mouse.down = 0));
		document.documentElement.addEventListener("pointerleave", () => (this.#mouse.down = 0), { signal: this.#listeners.signal });
		on("scroll", () => this.wake());
		on("resize", () => this.#resized());
		on("online", () => {
			this.#tries = 0;
			this.#retry(0);
		});
		document.addEventListener("visibilitychange", () => this.wake(), { signal: this.#listeners.signal });
		// Late images and fonts move things about; the stops must follow.
		this.#watch = new ResizeObserver(() => {
			this.#measure();
			this.#refit();
			this.wake();
		});
		this.wake();
	}

	/** Where the page may come to rest. Empty while nothing moves by itself, and from the moment a new page is there until its scripts are: the old one's stops lead nowhere. */
	get stops() {
		return this.#still || !this.#road?.stations[0]?.element.isConnected ? [] : this.#road.stops;
	}

	get #still() {
		return document.documentElement.dataset.motion !== "on";
	}

	get #gated() {
		return document.documentElement.dataset.gate === "open";
	}

	say(text: string, { size, y = 0.42, pace = 1 }: { size?: number; y?: number; pace?: number } = {}) {
		return (this.#settling = this.#wish(async () => {
			const form = await this.#form(await textShape(text, this.#moment, size, this.#budget), true, this.#moment.width / 2, this.#moment.height * y);
			return { held: { kind: "text", form, y }, pace };
		}));
	}

	follow(element: HTMLElement | null, { pace }: { pace?: number } = {}) {
		if (element && element === this.#target) return this.#settling;
		this.#target = element;
		pace ??= Number(element?.dataset.fieldPace) || 1;
		// The first shape of a visit takes its time.
		if (element && this.#fresh) pace = Math.max(pace, 1.6);
		const road = this.#road;
		return (this.#settling = this.#wish(async () => {
			if (!element) return { held: { kind: "air" }, pace };
			const station = road?.stations.find((one) => one.element === element);
			if (station) {
				await this.#arrive();
				return { held: { kind: "page" }, pace };
			}
			const { left, top, width: wide } = element.getBoundingClientRect();
			const form = await this.#form(await elementShape(element, this.#budget), false, left, top);
			return { held: { kind: "element", form, element, wide, at: road?.at(window.scrollY).here ?? 0 }, pace };
		}));
	}

	kick(strength = 1) {
		if (this.#still) return;
		const side = Math.random() < 0.5 ? -1 : 1;
		const [x, y, z] = [side * 4200 * strength, (Math.random() - 0.5) * 2200 * strength, (Math.random() - 0.6) * 2000 * strength];
		[x, y, z].forEach((push, axis) => {
			this.#kick[axis] += push;
			this.#gale[axis] += push * 0.09;
		});
		this.wake();
	}

	/**
	 * From the picture at one place of the page straight to the one at another, as
	 * if they were neighbours. The page itself is left at `from`; whoever asked
	 * takes it to `to` when its words are out of sight.
	 */
	leap(from: number, to: number): boolean {
		const road = this.#road;
		if (this.#still || !this.#ready || this.#held.kind !== "page" || !road?.stations.length) return false;
		const stand = (scroll: number) => {
			window.scrollTo({ top: scroll, behavior: "instant" });
			const { here, next, t } = road.at(scroll);
			const station = road.stations[t < 0.5 ? here : next];
			return { station, at: road.seat(station, scroll) };
		};
		const [goal, start] = [stand(to), stand(from)];
		if (goal.station === start.station) return false;
		const ask = ++this.#ask;
		const go = () => {
			if (ask !== this.#ask || road !== this.#road) return;
			this.#held = { kind: "leap", from: start.station, goal: goal.station, hereAt: start.at, nextAt: goal.at, to, t: 0, landed: false };
			this.wake();
		};
		if (goal.station.form) go();
		else void this.#read(goal.station).then(go);
		return true;
	}

	/** A new page is in place: find what it wants drawn. */
	enter() {
		this.#clear();
		const container = document.querySelector<HTMLElement>("[data-flight]");
		this.#flight = container ? new Flight(container) : undefined;
		this.#road = new Road(this.#flight);
		this.#measure();
		this.#moment.cam = this.#camera();
		this.#scroll = window.scrollY;
		this.#target = null;
		this.#watch.disconnect();
		this.#watch.observe(document.body);
		clearTimeout(this.#retrying);
		this.#tries = 0;
		// Loading a page is slow for reasons of its own. A verdict already reached stays.
		Object.assign(this.#pace, { times: [], rest: Math.max(this.#pace.rest, 90) });
		void this.#sampleStills();
		if (!this.#still && !this.#gated) void this.follow(this.#nearest?.element ?? null);
		this.wake();
	}

	/** The page is about to go; its title lets go first. */
	leave() {
		if (this.#held.kind !== "air") void this.follow(null);
	}

	/** The last page is gone, but the swarm may still be leaving its pictures. */
	#clear() {
		this.#road?.stations.forEach(({ form }) => form && this.#old.add(form));
		this.#road = undefined;
		this.#ready = this.#loading = false;
		this.#stills.forEach(({ cloud, form }) => {
			cloud.free();
			this.#gl.deleteBuffer(form.buffer);
		});
		this.#stills = [];
	}

	stop() {
		cancelAnimationFrame(this.#frame);
		clearTimeout(this.#resizing);
		clearTimeout(this.#retrying);
		this.#listeners.abort();
		this.#watch.disconnect();
		this.#main.free();
		this.#stills.forEach(({ cloud }) => cloud.free());
	}

	wake() {
		this.#busy = performance.now();
		if (this.#frame || document.hidden) return;
		this.#last = 0;
		this.#frame = requestAnimationFrame((now) => this.#tick(now));
	}

	/** The picture the page is scrolled to. */
	get #nearest(): Station | undefined {
		const spot = this.#road?.stations.length ? this.#road.at(window.scrollY) : undefined;
		return spot && this.#road!.stations[spot.t < 0.5 ? spot.here : spot.next];
	}

	/** So many grains may stand in a shape; the others hang about it. */
	get #budget() {
		return this.#main.count * 0.74;
	}

	async #form(shape: Shape, close: boolean, x: number, y: number) {
		return formOf(this.#gl, await crowdSlowly(shape, this.#main.count, this.#moment, { x, y, z: 0 }), shape, close);
	}

	/** Reads the shape of one picture, for the size it has now. */
	async #read(station: Station) {
		const { element, frame } = station;
		const road = this.#road;
		const { width, height, left } = frame.getBoundingClientRect();
		station.size = [width, height];
		const shape = await elementShape(element, this.#budget, frame);
		const form = await this.#form(shape, !station.written, left, station.rest[0]);
		const now = frame.getBoundingClientRect();
		// The visitor may have gone to another page meanwhile, or be changing the size of the window.
		if (road !== this.#road || Math.abs(now.width - width) >= 1 || Math.abs(now.height - height) >= 1) return void this.#old.add(form);
		if (station.form) this.#old.add(station.form);
		station.form = form;
		station.lacking = shape.lacking;
	}

	/** Waits until the pictures on either side of where the page is can be shown. */
	async #arrive() {
		const road = this.#road;
		if (!road?.stations.length) return;
		const { here, next, t } = road.at(window.scrollY);
		for (const index of t > 0 ? [here, next] : [here]) {
			const station = road.stations[index];
			while (!station.form) {
				await this.#read(station);
				if (road !== this.#road) return;
			}
		}
		this.#ready = true;
		void this.#load();
	}

	/** Reads every other picture ahead of time, the nearest first, whenever there is nothing else to do. And again when its size has changed: until then the old one is shown. */
	async #load() {
		if (this.#loading || this.#still || !this.#ready) return;
		this.#loading = true;
		const road = this.#road!;
		// By now the page shows its first picture, so nothing more urgent is on the line.
		road.stations.forEach(({ element }) => fetchFor(element));
		for (;;) {
			await idle();
			// The next page reads its own pictures, and doesn't wait for one of this page that never comes.
			if (road !== this.#road) return;
			const { here, t } = road.at(window.scrollY);
			const at = here + t;
			const left = road.stations.map((station, index) => ({ station, away: Math.abs(index - at - 0.1) })).filter(({ station }) => !fits(station));
			if (!left.length) {
				if (road.stations.some(({ lacking }) => lacking)) this.#retry(RETRY);
				break;
			}
			// Whatever still waits for a file lets the others go first.
			const there = left.filter(({ station }) => complete(station.element));
			const [{ station, away }] = (there.length ? there : left).sort((a, b) => a.away - b.away);
			// While the page moves, only what is about to be seen is worth the time.
			if (away > 0.95 && performance.now() - this.#moved < 250) {
				await new Promise((resolve) => setTimeout(resolve, 120));
				continue;
			}
			await this.#read(station);
			this.wake();
		}
		this.#loading = false;
	}

	/** Has the pictures that didn't come fetched again, after so many seconds. */
	#retry(after: number) {
		clearTimeout(this.#retrying);
		if (this.#tries++ >= TRIES) return;
		this.#retrying = window.setTimeout(() => {
			const lacking = this.#road?.stations.filter((station) => station.lacking) ?? [];
			for (const station of lacking) station.size = [0, 0];
			if (!lacking.length) return;
			if (this.#still) void this.#sampleStills(lacking);
			else void this.#load();
		}, after * 1000);
	}

	/** Lays out the road again. */
	#measure() {
		this.#flight?.measure(this.#moment.depth, this.#moment.height);
		this.#road?.measure(window.innerHeight);
	}

	/** Has whatever changed its size read anew, once that is over: while somebody drags the edge of the window, no size lasts. */
	#refit() {
		clearTimeout(this.#resizing);
		this.#resizing = window.setTimeout(() => {
			this.#measure();
			const reshaped = this.#reshaped;
			this.#reshaped = false;
			if (this.#still && reshaped) return this.enter();
			void this.#load();
			const held = this.#held;
			if (held.kind !== "element" || !held.element.isConnected || Math.abs(held.element.getBoundingClientRect().width - held.wide) < 1) return;
			this.#target = null;
			void this.follow(held.element);
		}, 160);
	}

	/** Where the grains belong at this moment. */
	#way(): Between {
		const held = this.#held;
		const alone = (form: Form, x: number, y: number): Between => ({ here: form, next: form, t: 0, hereAt: [x, y], nextAt: [x, y], off: y, salt: 0 });
		if (held.kind === "text") return alone(held.form, this.#moment.width / 2, window.innerHeight * held.y);
		if (held.kind === "element") {
			const { left, top } = held.element.getBoundingClientRect();
			return alone(held.form, left, top);
		}
		const between = (from: Station, to: Station, t: number, hereAt: [number, number], nextAt: [number, number], salt: number): Between => {
			const [above, below] = [hereAt[1] - from.rest[0], nextAt[1] - to.rest[0]];
			const off = above + (below - above) * t * t * (3 - 2 * t);
			return { here: from.form ?? this.#loose, next: to.form ?? from.form ?? this.#loose, t, hereAt, nextAt, off, salt };
		};
		if (held.kind === "leap") return between(held.from, held.goal, held.t, held.hereAt, held.nextAt, held.to % 9);
		const road = this.#road;
		if (held.kind === "air" || !road?.stations.length) return alone(this.#loose, 0, 0);
		const scroll = window.scrollY;
		const { here, next, t } = road.at(scroll);
		const [from, to] = [road.stations[here], road.stations[next]];
		return between(from, to, t, road.seat(from, scroll), road.seat(to, scroll), here * 1.9);
	}

	/** Has the wind take the swarm to something new, as soon as that has been read. */
	async #wish(read: () => Promise<{ held: Held; pace: number }>): Promise<void> {
		const ask = ++this.#ask;
		const { held, pace } = await read();
		const passed = ask !== this.#ask;
		if ("form" in held) this.#old.add(held.form);
		if (passed) return;
		this.#held = held;
		this.#aloft = false;
		await this.#fly(pace, () => ask === this.#ask);
	}

	#fly(pace: number, current: () => boolean) {
		const { width, height, cam } = this.#moment;
		const main = this.#main;
		const way = this.#way();
		const [form, [x]] = way.t < 0.5 ? [way.here, way.hereAt] : [way.next, way.nextAt];
		const bare = !form.many;

		// The sheet crosses the frame towards the new shape, or into whatever room there is.
		const span = Math.min(width, height * 1.8);
		const from = this.#fresh ? width / 2 + this.#aside * width : main.middle;
		const off = x + (form.box[0] + form.box[2]) / 2 - from;
		const room = from < width / 2 ? 1 : -1;
		const across = bare || Math.abs(off) < width * 0.15 ? room * width * 0.3 : Math.sign(off) * Math.min(Math.abs(off), width * 0.8);
		const wind: [number, number, number] = [across * 1.15, (Math.random() - 0.55) * span * 0.26, (Math.random() - 0.3) * span * 0.35];
		if (!bare) this.#fresh = false;
		const settled = main.blow(way, cam, { wind, swirl: span * (0.72 + Math.random() * 0.2), pace });
		this.#gale = wind.map((axis) => (axis * 0.5) / pace);
		document.dispatchEvent(new CustomEvent("field:blow", { detail: { pace, strength: bare ? 0.6 : 1 } }));
		if (!bare) void settled.then(() => current() && document.dispatchEvent(new CustomEvent("field:form")));
		this.wake();
		return settled;
	}

	/** Without motion: draws the pictures of the page, or only these. */
	async #sampleStills(stations = this.#road?.stations) {
		const road = this.#road;
		if (!this.#still || !road || !stations) return;
		const count = this.#small ? 16000 : 36000;
		const left = [...stations];
		let first = true;
		while (left.length) {
			// Whatever still waits for a file lets the others go first.
			const [station] = left.splice(Math.max(0, left.findIndex(({ element }) => complete(element))), 1);
			const { element, frame } = station;
			const shape = await elementShape(element, count * 0.86, frame);
			if (road !== this.#road) return;
			station.lacking = shape.lacking;
			if (first) left.forEach((one) => fetchFor(one.element));
			first = false;
			if (!shape.many || !element.isConnected) continue;
			const points = await crowdSlowly(shape, count, this.#moment, { x: 0, y: 0, z: 0 });
			if (road !== this.#road) return;
			const form = formOf(this.#gl, points, shape);
			const cloud = new Cloud(this.#gl, this.#seeds, count, form);
			cloud.grain = shape.grain;
			cloud.fill(points);
			// It may have been there already, without what was lacking.
			const before = this.#stills.find((one) => one.element === frame);
			before?.cloud.free();
			if (before) this.#gl.deleteBuffer(before.form.buffer);
			this.#stills = [...this.#stills.filter((one) => one !== before), { element: frame, cloud, form }];
			this.wake();
			await idle();
		}
		if (road.stations.some(({ lacking }) => lacking)) this.#retry(RETRY);
	}

	#camera() {
		return this.#still || !this.#flight ? 0 : this.#flight.camera(window.scrollY);
	}

	#size() {
		const { clientWidth: width, clientHeight: height } = this.#canvas;
		const moment = this.#moment;
		moment.width = width;
		moment.height = height;
		moment.depth = Math.max(620, Math.min(width, height) * 1.05);
		moment.pointer[3] = this.#small ? 38 : 46;
		const { sharp: most } = LEVELS[this.#level];
		const sharp = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2, most, Math.sqrt(MAX_PIXELS / (width * height || 1)));
		const [across, down] = [Math.round(width * sharp), Math.round(height * sharp)];
		// Another level of quality often has just as many pixels.
		if (across === this.#canvas.width && down === this.#canvas.height && this.#sized) return;
		this.#sized = true;
		this.#canvas.width = across;
		this.#canvas.height = down;
		this.#ground.resize(width, height, this.#canvas.width, this.#canvas.height);
	}

	#resized() {
		const { clientWidth, clientHeight } = this.#canvas;
		if (clientWidth === this.#moment.width && clientHeight === this.#moment.height) return;
		this.#reshaped = true;
		this.#steady = performance.now() + 400;
		this.#size();
		this.wake();
		this.#refit();
	}

	#point({ clientX, clientY }: PointerEvent, down: number) {
		const mouse = this.#mouse;
		if (!mouse.down) [mouse.lastX, mouse.lastY] = [clientX, clientY];
		Object.assign(mouse, { x: clientX, y: clientY, down });
		this.#busy = performance.now();
	}

	#tick(now: number) {
		this.#frame = 0;
		if (document.hidden) return;
		const still = this.#still;
		if (!still) this.#frame = requestAnimationFrame((next) => this.#tick(next));

		const since = this.#last ? now - this.#last : 16;
		// Drifting dust looks the same at 30 frames a second, for half the battery.
		const quiet = now - this.#busy > 5000 && !this.#main.changing;
		if (!still && quiet && since < 26) return;
		if (!quiet) this.#judge(since);
		this.#last = now;
		this.#advance(Math.min(since / 1000, 0.05), still, now);
		this.#draw(still);
	}

	/** Shows less while frames keep missing their turn on the screen, and more again once they have been on time for a good while. */
	#judge(since: number) {
		const pace = this.#pace;
		if (pace.rest-- > 0 || since > 250) return;
		if (pace.times.push(since) < 36) return;
		const times = pace.times.sort((a, b) => a - b);
		pace.times = [];
		// A fast screen shows a missed frame as plainly as a slow one, so it is held to its own beat.
		pace.beat = Math.min(pace.beat, Math.max(4, times[4]));
		const late = times.filter((time) => time > Math.min(pace.beat * 1.5, 24)).length;
		pace.calm = late < 2 ? pace.calm + 1 : 0;
		if (late >= 6 && this.#level < LEVELS.length - 1) {
			this.#level++;
			pace.rest = 16;
			// It was too much before, so it takes longer to try it again.
			pace.patience *= 1.5;
		} else if (late > 32) {
			// A browser that saves power draws every frame late whatever we do.
			this.#level = this.#best;
			pace.rest = Infinity;
		} else if (pace.calm > pace.patience && this.#level > this.#best) {
			this.#level--;
			pace.calm = 0;
			pace.rest = 16;
		} else return;
		try {
			sessionStorage.setItem(LEVEL, String(this.#level));
		} catch {
			// Then the next page load finds out for itself.
		}
		this.#size();
	}

	#advance(dt: number, still: boolean, now: number) {
		const moment = this.#moment;
		const scroll = window.scrollY;
		// In a leap the page is swapped for another part of itself, and in a new window it is laid out anew; nothing passes by.
		const travelled = this.#held.kind === "leap" || now < this.#steady ? 0 : scroll - this.#scroll;
		this.#scroll = scroll;
		if (travelled) this.#busy = this.#moved = now;
		if (still) {
			this.#report(still);
			moment.cam = 0;
			for (const { element, cloud, form } of this.#stills) {
				const { left, top } = element.getBoundingClientRect();
				cloud.lead({ here: form, next: form, t: 0, hereAt: [left, top], nextAt: [left, top], off: top, salt: 0 }, 0);
			}
			return;
		}

		this.#speed = ease(this.#speed, travelled / Math.max(dt, 0.008), 14, dt);
		moment.time += dt;
		const cam = this.#camera();
		moment.cam = Math.abs(cam - moment.cam) < 0.2 ? cam : ease(moment.cam, cam, 6.5, dt);
		this.#follow(dt);
		this.#weather(dt, travelled);
		const { keep, river } = LEVELS[this.#level];
		this.#share.keep = ease(this.#share.keep, keep, 2, dt);
		this.#share.river = ease(this.#share.river, river, 2, dt);
		this.#travel(dt, travelled);
		this.#report(still);

		const steps = dt > 0.021 ? 2 : 1;
		for (let i = 0; i < steps; i++) {
			this.#main.step(this.#move, dt / steps, moment, this.#share.keep);
			this.#kick.forEach((push, axis) => (this.#kick[axis] = Math.abs(push) < 5 ? 0 : push * Math.exp((-dt / steps) * 6)));
		}
	}

	/** Tells the page how near everything is. It is measured before anything is written, so the browser lays it out once. */
	#report(still: boolean) {
		const { cam, height } = this.#moment;
		this.#road?.report(height, still);
		this.#flight?.report(cam, still, this.#scroll, height);
	}

	/** Moves the swarm along with the page. */
	#travel(dt: number, travelled: number) {
		const { height, cam } = this.#moment;
		const main = this.#main;
		const held = this.#held;
		const onPage = held.kind === "page" || held.kind === "leap";
		if (held.kind === "leap") {
			held.t = Math.min(1, held.t + dt / LEAP);
			const there = Math.abs(this.#scroll - held.to) < 3;
			held.landed ||= there;
			this.#busy = this.#moved = performance.now();
			// Arrived, or the visitor has scrolled on from there.
			if (held.landed && (held.t === 1 || !there)) this.#held = { kind: "page" };
		}
		if (held.kind === "element") {
			const { here, t } = this.#road!.at(this.#scroll);
			// A new window moves the page, not the visitor.
			if (performance.now() < this.#steady) held.at = here;
			// Scrolled on, or gone: back to the pictures of the page.
			else if (here !== held.at || t > 0.12 || !held.element.isConnected) void this.follow(this.#nearest?.element ?? null);
		}

		// Carried off to another part of the page in one go, there is no way to follow.
		if (onPage && Math.abs(travelled) > height * 1.4) void this.#wish(async () => ({ held: await this.#arrive().then(() => ({ kind: "page" as const })), pace: 1 }));

		const way = this.#way();
		main.lead(way, cam);
		// Racing past several pictures it stays a swarm, and gathers where the visitor stops.
		const rush = onPage ? Math.min(1, Math.max(0, Math.abs(this.#speed) / height - 4.6) / 2.5) : 0;
		main.rush = ease(main.rush, rush, rush > main.rush ? 7 : 3, dt);

		this.#t = way.t;
		const aloft = onPage && way.t > 0.06 && way.t < 0.94;
		if (aloft !== this.#aloft && onPage && !main.changing) {
			if (aloft) document.dispatchEvent(new CustomEvent("field:blow", { detail: { pace: 1.2, strength: 0.6 } }));
			else if ((way.t < 0.5 ? way.here : way.next).many) {
				document.dispatchEvent(new CustomEvent("field:form"));
				main.sweep();
			}
		}
		if (!main.changing) this.#aloft = aloft;

		for (const form of this.#old) {
			if (main.uses(form)) continue;
			this.#gl.deleteBuffer(form.buffer);
			this.#old.delete(form);
		}
	}

	/** The pointer, and the camera swaying after it. */
	#follow(dt: number) {
		const { pointer, sway, time, width, height } = this.#moment;
		const mouse = this.#mouse;
		const [x, y, strength] = pointer;
		pointer[0] = strength < 0.02 ? mouse.x : ease(x, mouse.x, 26, dt);
		pointer[1] = strength < 0.02 ? mouse.y : ease(y, mouse.y, 26, dt);
		pointer[2] = ease(strength, mouse.down, 7, dt);
		const pace = (value: number) => Math.max(-1600, Math.min(1600, value / Math.max(dt, 0.008)));
		const [across, down] = this.#moment.pointerSpeed;
		this.#moment.pointerSpeed = [ease(across, pace(mouse.x - mouse.lastX), 26, dt), ease(down, pace(mouse.y - mouse.lastY), 26, dt)];
		[mouse.lastX, mouse.lastY] = [mouse.x, mouse.y];

		// A hand-held camera on a very steady hand.
		const lean = mouse.down ? [mouse.x / width - 0.5, mouse.y / height - 0.5] : [0, 0];
		sway[0] = ease(sway[0], lean[0] * -54 + Math.sin(time * 0.23) * 11 + Math.sin(time * 0.11 + 2) * 9, 1.6, dt);
		sway[1] = ease(sway[1], lean[1] * -38 + Math.sin(time * 0.19 + 1) * 8, 1.6, dt);
	}

	/** Wind and current: what every gust, every scroll and every change of shape leaves in the air. */
	#weather(dt: number, travelled: number) {
		const { height } = this.#moment;
		const calmer = Math.exp(-dt * 1.7);
		for (const axis of [0, 1, 2]) {
			this.#drift[axis] += this.#gale[axis] * dt;
			this.#gust[axis] = ease(this.#gust[axis], this.#gale[axis] * 0.24, 1.3, dt);
			this.#gale[axis] *= calmer;
		}
		this.#drift[1] -= travelled * 0.22;
		this.#gale[1] = Math.max(-900, Math.min(900, this.#gale[1] - travelled * 0.35));

		const river = this.#river;
		const rush = Math.min(4, Math.abs(this.#speed) / height) + Math.hypot(...this.#gale) / 700;
		river.flow = (river.flow + dt * (0.011 + 0.02 * rush)) % 1000;
		// Every stretch of every page has the river in another bed.
		const page = [...location.pathname].reduce((sum, letter) => (sum * 7 + letter.charCodeAt(0)) % 60, 0) / 10;
		river.bend = ease(river.bend, page + (this.#scroll / height) * 0.3, 1.8, dt);
		// Far off and faint behind a picture and its words; it swells when the swarm is on the move.
		const moving = this.#held.kind === "air" ? 1 : 4 * this.#t * (1 - this.#t);
		river.light = ease(river.light, 0.3 + 0.5 * moving, 1.6, dt);
	}

	/** The clouds worth drawing. */
	#seen(still: boolean, height: number): Cloud[] {
		if (!still) return [this.#main];
		return this.#stills.filter(({ element, cloud: { place } }) => place.y < height * 1.1 && place.y + element.offsetHeight > height * -0.1).map(({ cloud }) => cloud);
	}

	#draw(still: boolean) {
		const gl = this.#gl;
		const moment = this.#moment;
		const { width, height } = moment;
		const { glow, flare } = LEVELS[this.#level];
		const { keep, river } = this.#share;
		const seen = this.#seen(still, height);
		const sharp = this.#canvas.width / width;

		const grains = (px: number, swell: number, gain: number, share: number) => {
			const { at, use } = this.#grain;
			use();
			view(gl, this.#grain, moment);
			gl.uniform1f(at("u_px"), px);
			gl.uniform1f(at("u_blur"), 24);
			gl.uniform1f(at("u_keep"), keep);
			gl.uniform1f(at("u_gain"), gain);
			for (const cloud of seen) cloud.draw(this.#grain, swell, height, share);
		};

		if (glow) this.#ground.collect(() => grains(0.2, 3.6, 0.011 / GLOWING, keep * GLOWING), flare > 0);
		const { light, flow, bend } = this.#river;
		this.#ground.distance(moment, this.#drift, glow ? 1 : 0, glow ? flare : 0, () => this.#air.river(moment, sharp / 2, river, still ? 0.35 : light, flow, bend, this.#gust));
		gl.viewport(0, 0, this.#canvas.width, this.#canvas.height);
		this.#ground.film(moment);

		gl.enable(gl.BLEND);
		this.#air.dust(moment, this.#drift, sharp, keep);
		grains(sharp, 1, 1.6, keep);
		gl.disable(gl.BLEND);
	}
}
