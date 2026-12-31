import type { Form } from "./cloud";
import type { Flight } from "./flight";

/** One picture along the page, and where on the page the grains stand in it. */
export interface Station {
	element: HTMLElement;
	/** What its shape is measured from. */
	frame: HTMLElement;
	/** Scroll positions between which it stands. */
	hold: [from: number, to: number];
	/** Where the page comes to rest for it: at one spot, or anywhere between two if there is more to read than fits. */
	stop: [from: number, to: number];
	/** Its view is pinned, so within its hold nothing moves. */
	pinned: boolean;
	/** Where the top of its frame is on the screen as it begins to stand, and as it stops. */
	rest: [arriving: number, leaving: number];
	/** Words for the grains to write, which have to stay where the page has them. */
	written: boolean;
	/** Nothing to draw: the swarm hangs loose in the frame while the page goes by. */
	air: boolean;
	/** On its way in or out it moves this much of what the page moves, so that it changes in view. */
	cling: number;
	form?: Form;
	/** The size it had when its shape was read. */
	size: [width: number, height: number];
	/** One of its pictures didn't come. */
	lacking?: boolean;
}

/** A place where the page may come to rest. */
export interface Stop {
	from: number;
	to: number;
	still: [from: number, to: number];
}

/** Between two stations, `t` of the way from one to the next. */
export interface Spot {
	here: number;
	next: number;
	t: number;
}

const PARTS = "[data-field-text], [data-field-draw], [data-field-image]";
/** How far down the name of the site and the menu reach into the page, in pixels. */
const CORNERS = 48;
/** How far a "p" reaches out of the box of its line. */
const TAIL = 16;
/** The least scrolling, in screens, between two pictures. The page glides from stop to stop, and most of that is for the change. */
const WAY = 1.25;
const smooth = (from: number, to: number, value: number) => {
	const t = Math.min(1, Math.max(0, (value - from) / (to - from || 1)));
	return t * t * (3 - 2 * t);
};

/** Every picture of a page in the order it is scrolled past. */
export class Road {
	readonly stations: Station[];
	#takes: Array<{ element: HTMLElement; near: number }>;
	#flight?: Flight;

	constructor(flight?: Flight) {
		this.#flight = flight;
		this.stations = [...document.querySelectorAll<HTMLElement>("[data-field-main], [data-stop]")].map((element) => ({
			element,
			frame: element.querySelector<HTMLElement>(":scope > [data-stop-view]") ?? element,
			hold: [0, 0],
			stop: [0, 0],
			pinned: false,
			rest: [0, 0],
			written: element.matches("[data-field-text]") || !!element.querySelector("[data-field-text]"),
			air: !element.matches(PARTS) && !element.querySelector(PARTS),
			// A title with page text around it goes along with that.
			cling: element.closest("[data-take], [data-stop], [data-first]") ? 0.4 : 1,
			size: [0, 0],
		}));
		this.#takes = [...document.querySelectorAll<HTMLElement>("[data-take]")].map((element) => ({ element, near: -1 }));
	}

	measure(height: number) {
		const { stations } = this;
		const scroll = window.scrollY;
		const end = Math.max(0, document.documentElement.scrollHeight - height);
		for (const station of stations) {
			const { element, frame } = station;
			const box = frame.getBoundingClientRect();
			const stand = this.#flight?.stand(element);
			const take = element.closest<HTMLElement>("[data-take]:not([data-loose])");
			if (stand) {
				station.hold = stand;
				station.rest = [0, 0];
				station.pinned = true;
			} else if (take) {
				const { top, bottom } = take.getBoundingClientRect();
				const inside = box.top - take.querySelector("[data-take-view]")!.getBoundingClientRect().top;
				station.hold = [top + scroll, bottom + scroll - height];
				station.rest = [inside, inside];
				station.pinned = true;
			} else {
				const top = box.top + scroll;
				const within = (at: number) => Math.min(end, Math.max(0, at));
				station.stop = this.#fit(element, height).map((at) => within(at + scroll)) as Station["stop"];
				// Where a title would come to rest cut off by the window, or among what stands in its corners, the page scrolls on until it is gone.
				const [over, gone] = [top - station.stop[1], box.bottom + scroll + TAIL];
				if (station.stop[1] - station.stop[0] > 4 && element.matches("[data-field-text]") && over < CORNERS && gone > station.stop[1] && gone - station.stop[1] < height * 0.35) station.stop[1] = within(gone);
				const [from, to] = [within(station.stop[0] - height * 0.1), within(station.stop[1] + height * 0.1)];
				station.hold = [from, to];
				station.rest = [top - from, top - to];
				station.pinned = false;
			}
			if (station.pinned) station.stop = [0, 1].map(() => (station.hold[0] + station.hold[1]) / 2) as Station["stop"];
		}

		// Where the page leaves too little room between two of them, both give some.
		stations.slice(1).forEach((after, index) => {
			const before = stations[index];
			const short = WAY * height - (after.hold[0] - before.hold[1]);
			if (short <= 0) return;
			// But never the place where the page rests: a picture has to have arrived there.
			const spare = [before.hold[1] - before.stop[1], after.stop[0] - after.hold[0]].map((room, side) => {
				const [from, to] = [before, after][side].hold;
				return Math.min((to - from) * 0.45, room);
			});
			const share = Math.min(1, short / (spare[0] + spare[1] || 1));
			this.#move(before, 1, -spare[0] * share);
			this.#move(after, 0, spare[1] * share);
		});
	}

	#move({ hold, rest, pinned }: Station, side: 0 | 1, by: number) {
		hold[side] += by;
		// What is pinned stays where it is on the screen; the rest moves with the page.
		if (!pinned) rest[side] -= by;
	}

	/** How far to scroll from here to have the part of the page around a picture well in view: from its beginning to its end. */
	#fit(element: HTMLElement, height: number): [from: number, to: number] {
		const part = element.closest<HTMLElement>("[data-take], header, section, figure, ul, a") ?? element;
		const { top, bottom, height: tall } = part.getBoundingClientRect();
		const middle = (top + bottom - height) / 2;
		if (tall <= height * 1.02) return [middle, middle];
		const padded = getComputedStyle(part.querySelector("[data-take-view]") ?? part);
		const [above, below] = [parseFloat(padded.paddingTop) || 0, parseFloat(padded.paddingBottom) || 0];
		if (tall - above - below <= height * 0.84) {
			const at = middle + (above - below) / 2;
			return [at, at];
		}
		return [top + Math.max(0, above - height * 0.12), bottom - Math.max(0, below - height * 0.14) - height];
	}

	/** Where the page may come to rest, from top to bottom. `still` is how far around a stop nothing would be seen to move. */
	get stops(): Stop[] {
		const end = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
		const stops: Stop[] = this.stations.map(({ stop, hold, pinned }) => ({ from: stop[0], to: stop[1], still: pinned ? [...hold] : [...stop] }));
		// The very top can always be reached.
		if (stops[0] && stops[0].from < window.innerHeight * 0.5) stops[0].from = stops[0].still[0] = 0;
		const [last, title] = [stops.at(-1), this.stations.at(-1)?.element];
		if (!last || !title || end - last.to < 4) return stops;
		// The last picture is still standing there: then the end is as good a place for it.
		if (end <= last.still[1] + 2) return [...stops.slice(0, -1), { from: end, to: end, still: last.still }];
		// The end of the page is a stop too, instead of the last one if that can still be seen from there.
		const left = title.getBoundingClientRect().top + window.scrollY - end;
		if (end - last.to < window.innerHeight * 0.45 && left > window.innerHeight * 0.1) stops.pop();
		return [...stops, { from: end, to: end, still: [end, end] }];
	}

	/** Which picture the page is at, or between which two. */
	at(scroll: number): Spot {
		const last = this.stations.length - 1;
		const next = this.stations.findIndex(({ hold }) => scroll < hold[0]);
		if (next === 0) return { here: 0, next: Math.min(1, last), t: 0 };
		const here = next < 0 ? last : next - 1;
		if (next < 0 || scroll <= this.stations[here].hold[1]) return { here, next: Math.min(here + 1, last), t: 0 };
		const from = this.stations[here].hold[1];
		return { here, next, t: (scroll - from) / (this.stations[next].hold[0] - from || 1) };
	}

	/** Where a picture is on the screen. On its way in or out it lags behind the page. */
	seat(station: Station, scroll: number): [x: number, y: number] {
		const { frame, hold, rest, air, cling } = station;
		const { left, top } = frame.getBoundingClientRect();
		if (air) return [left, rest[0]];
		const { stations } = this;
		if (scroll < hold[0] && station !== stations[0]) return [left, rest[0] + (top - rest[0]) * cling];
		if (scroll > hold[1] && station !== stations.at(-1)) return [left, rest[1] + (top - rest[1]) * cling];
		return [left, top];
	}

	/** Tells each take how fully it is on stage. */
	report(height: number, still: boolean) {
		const boxes = still ? [] : this.#takes.map(({ element }) => element.getBoundingClientRect());
		const end = this.stations.at(-1)?.element;
		this.#takes.forEach((take, index) => {
			const box = boxes[index];
			// The words leave faster than their picture, so they are gone before they reach it. The last ones stay with theirs.
			const leaving = box && !take.element.contains(end ?? null) ? smooth(0.86, 0.99, box.bottom / height) : 1;
			const near = box ? Math.min(1 - smooth(0.02, 0.42, box.top / height), leaving) : 1;
			if (Math.abs(near - take.near) < 0.004 && (near === take.near || (near > 0 && near < 1))) return;
			take.near = near;
			take.element.style.setProperty("--near", near.toFixed(3));
		});
	}
}
