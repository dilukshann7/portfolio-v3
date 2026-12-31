import { motionOn, mount } from "./motion";

/* In the mono font a line keeps its width meanwhile. The lines of the HUD are not, and have nothing beside them that would move. */
const NOISE = "/\\|_-=+*<>:.0179#%";
const HEAD = 5;
const running = new WeakMap<Element, number>();

const noise = () => NOISE[Math.floor(Math.random() * NOISE.length)];

/**
 * Decodes `text` into the element, left to right, with a few noisy characters
 * at the front. Plain text only; screen readers never meet the noise.
 */
export function scramble(element: HTMLElement, text: string, speed = 34): Promise<void> {
	cancelAnimationFrame(running.get(element) ?? 0);
	if (!motionOn()) {
		element.textContent = text;
		return Promise.resolve();
	}

	const plain = Object.assign(document.createElement("span"), { className: "unseen", textContent: text });
	const shown = document.createElement("span");
	shown.ariaHidden = "true";
	element.replaceChildren(plain, shown);

	const length = Math.min(speed * text.length, 1600);
	return new Promise((resolve) => {
		let start = 0;
		let last = -1;
		const frame = (now: number) => {
			start ||= now;
			const at = Math.floor(((now - start) / length) * (text.length + HEAD));
			if (at >= text.length + HEAD) {
				running.delete(element);
				element.textContent = text;
				resolve();
				return;
			}
			if (at !== last) {
				last = at;
				const done = Math.max(0, at - HEAD);
				const head = [...text.slice(done, at)].map((char) => (/\s/.test(char) ? char : noise())).join("");
				shown.textContent = text.slice(0, done) + head;
			}
			running.set(element, requestAnimationFrame(frame));
		};
		running.set(element, requestAnimationFrame(frame));
	});
}

/** Decodes when it comes into view, and holds its place until then. */
mount("[data-scramble]", (element) => {
	const text = element.textContent?.trim() ?? "";
	if (!motionOn() || !text || element.childElementCount) return;
	const observer = new IntersectionObserver(
		([entry]) => {
			if (!entry.isIntersecting || document.documentElement.dataset.gate) return;
			observer.disconnect();
			element.style.minHeight = `${element.offsetHeight}px`;
			void scramble(element, text).then(() => (element.style.minHeight = ""));
		},
		{ rootMargin: "0px 0px -6%" },
	);
	observer.observe(element);
	return () => observer.disconnect();
});
