interface Stop {
	element: HTMLElement;
	view: HTMLElement;
	/** How deep it lies: the camera stands here to read it. */
	z: number;
	/** Scroll positions between which its view is pinned. */
	pinned: [from: number, to: number];
	/** Without a sticky view it scrolls by with the page. */
	loose: boolean;
	near: number;
}

const smooth = (from: number, to: number, value: number) => {
	const t = Math.min(1, Math.max(0, (value - from) / (to - from || 1)));
	return t * t * (3 - 2 * t);
};

/** The stops of a page, and how far the camera has flown into the depth for a given scroll. */
export class Flight {
	readonly stops: Stop[];
	#legs: Array<[from: number, to: number, distance: number]> = [];
	#gap = 1;
	#current?: Stop;

	constructor(container: HTMLElement) {
		this.stops = [...container.querySelectorAll<HTMLElement>("[data-stop]")].map((element) => ({
			element,
			view: element.querySelector<HTMLElement>("[data-stop-view]") ?? element,
			z: 0,
			pinned: [0, 0],
			loose: false,
			near: -1,
		}));
	}

	measure(depth: number, height: number) {
		this.#gap = depth * 1.25;
		this.#legs = [];
		let left = 0;
		this.stops.forEach((stop, index) => {
			const { top, height: tall } = stop.element.getBoundingClientRect();
			const from = top + window.scrollY;
			stop.pinned = [from, Math.max(from, from + tall - height)];
			stop.z = this.#gap * (index + 1);
			stop.loose = getComputedStyle(stop.view).position !== "sticky";
		});
		// Between two stops the camera needs about a screen of scrolling. What the
		// layout doesn't leave between them is taken from both plateaus.
		this.stops.forEach(({ pinned: [from, to] }, index) => {
			const before = this.stops[index - 1]?.pinned;
			const gap = from - (before ? before[1] : from - height);
			const lead = before ? this.#share(from, to, gap, height) : 0;
			this.#legs.push([before ? left : Math.max(0, from - height), from + lead, this.#gap]);
			const after = this.stops[index + 1];
			left = after && !after.loose ? to - this.#share(from, to, after.pinned[0] - to, height) : to;
		});
		// Past the last stop, on into the dark, and there before whatever follows is.
		const last = this.stops.at(-1);
		if (last) this.#legs.push([left, last.pinned[1] + height * 0.9, this.#gap]);
	}

	#share(from: number, to: number, gap: number, height: number) {
		return Math.min((to - from) * 0.36, Math.max((to - from) * 0.08, (1.1 * height - gap) / 2));
	}

	/** Between which scroll positions the camera stands at a stop. */
	stand(element: HTMLElement): [from: number, to: number] | undefined {
		const index = this.stops.findIndex((stop) => stop.element === element && !stop.loose);
		return index < 0 || !this.#legs.length ? undefined : [this.#legs[index][1], this.#legs[index + 1][0]];
	}

	camera(scroll: number) {
		return this.#legs.reduce((z, [from, to, distance]) => z + smooth(from, to, scroll) * distance, 0);
	}

	/** Tells the page how close each stop is. Without a camera all of them are at hand. */
	report(cam: number, still: boolean, scroll: number, height: number) {
		let nearest: Stop | undefined;
		let least = Infinity;
		for (const stop of this.stops) {
			const away = Math.abs(cam - stop.z);
			const off = still ? Math.abs((stop.pinned[0] + stop.pinned[1]) / 2 - scroll) : away;
			if (off < least && off < (still ? height * 2 : this.#gap * 0.6)) [nearest, least] = [stop, off];
			const near = still ? 1 : 1 - smooth(this.#gap * 0.004, this.#gap * 0.13, away);
			if (Math.abs(near - stop.near) > 0.004 || (near !== stop.near && (near === 0 || near === 1))) {
				stop.near = near;
				stop.element.style.setProperty("--near", near.toFixed(3));
			}
		}
		if (nearest === this.#current) return;
		this.#current?.element.removeAttribute("data-current");
		nearest?.element.setAttribute("data-current", "");
		this.#current = nearest;
	}
}
