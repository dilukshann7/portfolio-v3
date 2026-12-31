import "./field";
import { motionOn, mount } from "./motion";
import { scramble } from "./scramble";
import "./still";

const root = document.documentElement;

/** The first words leave as the page starts to move, before the name on its way past the camera gets to them. */
mount("[data-first]", (first) => {
	if (!motionOn()) return;
	const listening = new AbortController();
	const { signal } = listening;
	let last = -1;
	const fade = () => {
		// On a short screen they may still have to come up from below.
		const below = Math.max(0, first.offsetHeight - window.innerHeight);
		const gone = Math.min(1, Math.max(0, ((window.scrollY - below) / window.innerHeight - 0.02) / 0.2));
		if (gone === last) return;
		last = gone;
		first.style.setProperty("--gone", gone.toFixed(3));
	};
	addEventListener("scroll", fade, { passive: true, signal });
	addEventListener("resize", fade, { signal });
	first.addEventListener("focusin", ({ target }) => last > 0 && (target as HTMLElement).matches(":focus-visible") && window.scrollTo({ top: 0, behavior: "smooth" }), { signal });
	fade();

	// The paragraph comes up once the name stands, or a little later without it.
	const say = () => first.setAttribute("data-said", "");
	document.addEventListener("field:form", say, { signal });
	first.addEventListener("focusin", say, { signal });
	const patience = setTimeout(say, 3400);
	return () => {
		clearTimeout(patience);
		listening.abort();
	};
});

/** Without particles there is no camera to fly with: one project to a screen, each with a still drawing. */
mount("[data-flight]", (flight) => {
	const check = () => {
		const plain = root.dataset.field !== "on";
		if (plain === "plain" in flight.dataset) return;
		flight.toggleAttribute("data-plain", plain);
		// The browser has already gone to #work, as it lay before.
		if (plain && location.hash && window.scrollY) document.getElementById(location.hash.slice(1))?.scrollIntoView();
	};
	const watch = new MutationObserver(check);
	watch.observe(root, { attributeFilter: ["data-field"] });
	check();
	return () => watch.disconnect();
});

/** Going back to Home restores the scroll during the swap, so the page has to be as tall by then as it was. */
document.addEventListener("astro:before-swap", ({ newDocument }) => {
	const flight = newDocument.querySelector("[data-flight]");
	if (!flight) return;
	const { field, motion } = root.dataset;
	flight.toggleAttribute("data-plain", field !== "on");
	Object.assign(newDocument.documentElement.dataset, field && { field }, motion && { motion });
});

/** Below this a stop's caption can't be seen; Flight.astro uses the same number. */
const READABLE = 0.72;

/** The small line at a stop decodes each time the camera arrives. The engine writes --near as it moves. */
mount("[data-facts]", (line) => {
	const stop = line.closest<HTMLElement>("[data-stop]");
	if (!stop || !motionOn()) return;
	const text = line.textContent!;
	let near = 0;
	const watch = new MutationObserver(() => {
		const now = Number(stop.style.getPropertyValue("--near"));
		if (near < READABLE && now >= READABLE) {
			// It keeps its height, or the name above it would move while its place is being read.
			line.style.minHeight = `${line.offsetHeight}px`;
			void scramble(line, text).then(() => (line.style.minHeight = ""));
		}
		near = now;
	});
	watch.observe(stop, { attributeFilter: ["style"] });
	return () => watch.disconnect();
});

/** Tabbing to a link at a stop flies there. */
mount("[data-stop]", (stop) => {
	const arrive = ({ target }: FocusEvent) => {
		const link = target as HTMLElement;
		if (!motionOn() || stop.closest("[data-plain]") || !link.closest("[data-caption]") || !link.matches(":focus-visible")) return;
		const top = stop.getBoundingClientRect().top + window.scrollY;
		window.scrollTo({ top: top + (stop.offsetHeight - window.innerHeight) / 2, behavior: "smooth" });
	};
	stop.addEventListener("focusin", arrive);
	return () => stop.removeEventListener("focusin", arrive);
});
