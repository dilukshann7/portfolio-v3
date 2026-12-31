import { motionOn } from "./motion";

/**
 * The light of the current station in the menu: a small cloud of grains beside
 * its name. When the station changes, it sets off as a comet, swings below the
 * names to the next one, bursts a little and gathers again; its tail drifts
 * apart behind it. Everything goes by the clock, so it looks the same on a fast
 * screen. Without motion the mark in Hud.astro lights up instead.
 */

interface Spot {
	x: number;
	y: number;
}

interface Grain extends Spot {
	vx: number;
	vy: number;
	size: number;
	light: number;
}

/** One of the cloud: x and y are its way off its seat, which goes round the middle. */
interface Seated extends Grain {
	angle: number;
	far: number;
	turn: number;
}

/** One of the tail. It lives for `life` seconds. */
interface Loose extends Grain {
	age: number;
	life: number;
}

/** Half of the cloud is a bright heart, the rest hangs loosely around it. */
const CLOUD = 72;
const HEART = 1.5;
const REACH = 6;
/** A grain of the tail for every so many pixels of the way. */
const EVERY = 0.6;
/** Pictures a second while it only glimmers. */
const REST = 30;

const [WHITE, PALE, COLD] = ["#fff", "#d6d6ee", "#8e98c4"];

const spread = (by: number) => (Math.random() + Math.random() + Math.random() - 1.5) * by;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

/** Where the comet is after a share `t` of the way: a sagging bow. */
function along({ from, to }: { from: Spot; to: Spot }, t: number): Spot {
	const sag = 12 + Math.hypot(to.x - from.x, to.y - from.y) * 0.055;
	return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t + sag * 4 * t * (1 - t) };
}

export function comet(canvas: HTMLCanvasElement) {
	const context = canvas.getContext("2d")!;
	const menu = canvas.parentElement!;

	const cloud: Seated[] = Array.from({ length: CLOUD }, (_, i) => {
		const heart = i < CLOUD / 2;
		return {
			...{ x: 0, y: 0, vx: 0, vy: 0 },
			size: heart ? 1.1 + Math.random() * 0.5 : 0.7 + Math.random() * 0.5,
			light: heart ? 0.9 : 0.25 + Math.random() * 0.45,
			angle: Math.random() * Math.PI * 2,
			far: heart ? Math.random() * HEART : HEART + Math.random() ** 1.6 * (REACH - HEART),
			turn: (0.5 + Math.random() * 1.3) * (Math.random() < 0.5 ? -1 : 1),
		};
	});
	let tail: Loose[] = [];
	/** The mark it belongs to, and where the light is. */
	let mark: Element | undefined;
	let at: Spot | undefined;
	let flight: { from: Spot; to: Spot; seconds: number; t: number } | undefined;
	let settled = 0;
	let frame = 0;
	let before = 0;

	const spotOf = (element: Element): Spot => {
		const [inside, outside] = [element.getBoundingClientRect(), canvas.getBoundingClientRect()];
		return { x: inside.left + inside.width / 2 - outside.left, y: inside.top + inside.height / 2 - outside.top };
	};

	const shed = ({ x, y }: Spot, vx: number, vy: number, life: number) =>
		tail.push({ x, y, vx, vy, age: 0, life, size: 0.7 + Math.random() * 0.6, light: 0.5 + Math.random() * 0.5 });

	/** The cloud lets go: its grains stay behind and drift apart. */
	const scatter = (from: Spot) => {
		for (const one of cloud) shed({ x: from.x + one.x + Math.cos(one.angle) * one.far, y: from.y + one.y + Math.sin(one.angle) * one.far }, spread(26), spread(26), 0.35 + Math.random() * 0.8);
	};

	/** The cloud comes together, out of a burst that still has some of the comet's way on it. */
	const gather = (vx = 0, vy = 0) => {
		for (const one of cloud) {
			const back = Math.random() * 0.09;
			Object.assign(one, { x: spread(15) - vx * back, y: spread(15) - vy * back, vx: vx * 0.25 + spread(90), vy: vy * 0.25 + spread(90) });
		}
		settled = 0;
	};

	function move(seconds: number) {
		if (flight) {
			const was = ease(flight.t);
			flight.t = Math.min(1, flight.t + seconds / flight.seconds);
			const now = ease(flight.t);
			const [start, end] = [along(flight, was), along(flight, now)];
			const way = Math.hypot(end.x - start.x, end.y - start.y);
			const [vx, vy] = [(end.x - start.x) / seconds, (end.y - start.y) / seconds];
			for (let i = 0, count = Math.round(way / EVERY); i < count; i++) {
				const spot = along(flight, was + ((now - was) * (i + Math.random())) / count);
				shed({ x: spot.x + spread(0.9), y: spot.y + spread(0.9) }, vx * 0.03 + spread(20), vy * 0.03 + spread(20) + 3, 0.45 + Math.random() * 1.05);
			}
			at = end;
			if (flight.t === 1) {
				const { from, to } = flight;
				flight = undefined;
				const last = along({ from, to }, 0.96);
				const far = Math.hypot(to.x - last.x, to.y - last.y) || 1;
				gather(((to.x - last.x) / far) * 110, ((to.y - last.y) / far) * 110);
			}
		} else if (at) {
			settled += seconds;
			for (const one of cloud) {
				one.angle += one.turn * seconds;
				one.vx += (-46 * one.x - 11 * one.vx) * seconds;
				one.vy += (-46 * one.y - 11 * one.vy) * seconds;
				one.x += one.vx * seconds;
				one.y += one.vy * seconds;
			}
		}
		const drag = 0.25 ** seconds;
		tail = tail.filter((one) => {
			one.age += seconds;
			one.x += one.vx * seconds;
			one.y += one.vy * seconds;
			one.vx *= drag;
			one.vy *= drag;
			return one.age < one.life;
		});
	}

	function dot(x: number, y: number, size: number, color: string, light: number) {
		context.globalAlpha = light;
		context.fillStyle = color;
		context.fillRect(x - size / 2, y - size / 2, size, size);
	}

	function glow({ x, y }: Spot, size: number, light: number) {
		const halo = context.createRadialGradient(x, y, 0, x, y, size);
		halo.addColorStop(0, "rgb(214 214 240 / 0.75)");
		halo.addColorStop(0.45, "rgb(190 190 230 / 0.22)");
		halo.addColorStop(1, "rgb(190 190 230 / 0)");
		context.globalAlpha = light;
		context.fillStyle = halo;
		context.fillRect(x - size, y - size, size * 2, size * 2);
	}

	function draw(now: number) {
		// Zooming the page, or taking it to another screen, changes how many pixels there are.
		const ratio = Math.min(2, devicePixelRatio);
		const [wide, high] = [canvas.clientWidth, canvas.clientHeight];
		if (canvas.width !== Math.round(wide * ratio)) [canvas.width, canvas.height] = [Math.round(wide * ratio), Math.round(high * ratio)];
		context.setTransform(ratio, 0, 0, ratio, 0, 0);
		context.clearRect(0, 0, wide, high);
		context.globalCompositeOperation = "lighter";
		for (const one of tail) {
			const left = 1 - one.age / one.life;
			dot(one.x, one.y, one.size, left > 0.75 ? WHITE : left > 0.45 ? PALE : COLD, one.light * left ** 1.3);
		}
		if (flight && at) {
			glow(at, 13, 1);
			context.globalAlpha = 1;
			context.fillStyle = WHITE;
			context.beginPath();
			context.arc(at.x, at.y, 1.9, 0, Math.PI * 2);
			context.fill();
		} else if (at) {
			glow(at, 12, 0.8 + 0.08 * Math.sin(now / 900));
			for (const one of cloud) {
				const glimmer = 0.72 + 0.28 * Math.sin(now / 420 + one.angle * 5);
				dot(at.x + one.x + Math.cos(one.angle) * one.far, at.y + one.y + Math.sin(one.angle) * one.far, one.size, one.far < HEART ? WHITE : PALE, one.light * glimmer);
			}
		}
	}

	function tick(now: number) {
		frame = requestAnimationFrame(tick);
		if (!flight && !tail.length && settled > 2 && now - before < 1000 / REST - 2) return;
		// A page change holds the pictures up for a moment: the comet waits, it doesn't jump.
		const seconds = Math.min(0.04, Math.max(0.001, (now - before) / 1000));
		before = now;
		// The opening of the site hides the menu.
		if (document.documentElement.dataset.gate) return;
		move(seconds);
		draw(now);
		if (!at && !tail.length) stop();
	}

	function start() {
		if (frame) return;
		before = performance.now();
		frame = requestAnimationFrame(tick);
	}

	function stop() {
		cancelAnimationFrame(frame);
		frame = 0;
	}

	/** Lets the light go to another mark, or go out. */
	function to(next: Element | undefined) {
		const same = next === mark;
		mark = next;
		const able = motionOn() && canvas.clientWidth > 0;
		// Puts out the mark itself, so only once there is something in its place.
		menu.toggleAttribute("data-lit", able && !!next);
		if (!able) {
			[at, flight, tail] = [undefined, undefined, []];
			context.resetTransform();
			context.clearRect(0, 0, canvas.width, canvas.height);
			return stop();
		}
		if (same && flight) return;
		start();
		const spot = next && spotOf(next);
		if (!spot) {
			if (at && !flight) scatter(at);
			[at, flight] = [undefined, undefined];
		} else if (!at) {
			at = spot;
			gather();
		} else if (same) at = spot;
		else {
			if (!flight) scatter(at);
			flight = { from: at, to: spot, seconds: 0.56 + Math.hypot(spot.x - at.x, spot.y - at.y) * 0.0006, t: 0 };
		}
	}

	/* The menu is not there on a phone, and comes and goes as a window or a tablet is turned. */
	new ResizeObserver(() => {
		// What was measured before no longer holds.
		if (flight) [at, flight] = [undefined, undefined];
		to(mark);
	}).observe(canvas);
	// Names in another font are as wide as they will be only once it is there.
	void document.fonts.ready.then(() => !flight && to(mark));

	return { to };
}
