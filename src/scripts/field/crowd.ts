import type { Moment, Place } from "./cloud";
import { STRIDE } from "./lens";
import { due, rest, type Points, type Shape } from "./shape";

/** Barely there: this light is only seen once the wind has the grain. */
const DARK = -0.0011;

const bell = () => Math.random() + Math.random() + Math.random() - 1.5;

/** One long sheet in the air, folded over itself. */
function sheet(moment: Moment, place: Place, deep: number, aside = 0) {
	const { width, height, depth } = moment;
	const [turn, lean] = [Math.random() * 6, Math.random() * 6];
	return (into: Points, at: number, light: number) => {
		const [along, across] = [Math.random(), Math.random() - 0.5];
		const fold = Math.sin(along * 4.4 + across * 2.8 + turn);
		into[at] = (along * 1.3 - 0.15 + across * 0.2 * fold + aside) * width - place.x;
		into[at + 1] = (0.42 + 0.24 * fold + across * (0.3 + 0.35 * along)) * height - place.y;
		into[at + 2] = (deep + 0.34 * Math.sin(along * 3.2 - across * 4.6 + lean)) * depth;
		into[at + 3] = light;
	};
}

/** How many grains are handled before asking whether the page needs a turn. */
const SLICE = 6000;

function* gather({ points, many }: Shape, count: number, moment: Moment, place: Place, aside: number): Generator<void, Points> {
	const grains = new Float32Array(count * 4);
	const formed = Math.min(many, count);
	grains.set(points.subarray(0, formed * 4));
	const reach = Math.min(moment.width, moment.height) * 0.16;
	const air = sheet(moment, place, formed ? 0.55 : 0.2, aside);
	for (let i = formed; i < count; i++) {
		if (i % SLICE === 0) yield;
		const at = i * 4;
		const luck = Math.random();
		if (!formed) air(grains, at, -0.06 - 0.5 * luck ** 3);
		else if (luck < 0.55) {
			const near = Math.floor(Math.random() * formed) * 4;
			const far = reach * (0.12 + Math.random() ** 3 * 1.6);
			grains[at] = points[near] + bell() * far;
			grains[at + 1] = points[near + 1] + bell() * far;
			grains[at + 2] = bell() * far * 1.8;
			grains[at + 3] = luck < 0.4 ? -0.05 - 0.6 * Math.random() ** 3 : DARK;
		} else air(grains, at, luck < 0.7 ? -0.03 - 0.12 * Math.random() : DARK);
	}
	return yield* ranked(grains, count);
}

/** Which grain is the one of a given rank: the reverse of `ranked()` in lens.ts. */
const inverses = new Map<number, number>();
function inverse(count: number) {
	let found = inverses.get(count);
	if (found === undefined) {
		for (found = 1; (found * STRIDE) % count !== 1; ) found++;
		inverses.set(count, found);
	}
	return found;
}

/** Ranks grains from left to right, closely enough for a wind to meet them in order. */
function* ranked(grains: Points, count: number): Generator<void, Points> {
	const RANKS = 4096;
	let [least, most] = [Infinity, -Infinity];
	for (let i = 0; i < count; i++) {
		least = Math.min(least, grains[i * 4]);
		most = Math.max(most, grains[i * 4]);
	}
	yield;
	const scale = (RANKS - 1) / (most - least || 1);
	const rank = new Uint16Array(count);
	const next = new Uint32Array(RANKS + 1);
	for (let i = 0; i < count; i++) {
		rank[i] = (grains[i * 4] - least) * scale;
		next[rank[i] + 1]++;
	}
	for (let i = 1; i <= RANKS; i++) next[i] += next[i - 1];
	const back = inverse(count);
	const sorted = new Float32Array(count * 4);
	for (let i = 0; i < count; i++) {
		if (i % SLICE === 0) yield;
		const to = ((next[rank[i]]++ * back) % count) * 4;
		for (let part = 0; part < 4; part++) sorted[to + part] = grains[i * 4 + part];
	}
	return sorted;
}

/**
 * Gives every grain of a cloud a place. A shape is hung about with loose
 * grains, thick close by and thin further off; without one they are all air.
 */
export function crowd(shape: Shape, count: number, moment: Moment, place: Place, aside = 0): Points {
	const work = gather(shape, count, moment, place, aside);
	for (;;) {
		const { done, value } = work.next();
		if (done) return value;
	}
}

/** The same, but the page gets its turn in between. */
export async function crowdSlowly(shape: Shape, count: number, moment: Moment, place: Place): Promise<Points> {
	const work = gather(shape, count, moment, place, 0);
	for (;;) {
		const { done, value } = work.next();
		if (done) return value;
		if (due()) await rest();
	}
}
