import { navigate } from "astro:transitions/client";
import { roles } from "../data/profile";
import { stationIndex, stations } from "../data/stations";
import { comet } from "./comet";
import { field } from "./field";
import { motionOn } from "./motion";
import { scramble } from "./scramble";
import { sound } from "./sound";

const root = document.documentElement;
const hud = document.querySelector<HTMLElement>("[data-hud]")!;
const part = <T extends HTMLElement = HTMLElement>(name: string) => hud.querySelector<T>(`[data-${name}]`)!;

const links = [...hud.querySelectorAll<HTMLAnchorElement>("[data-stations] a:not([data-home])")];
const step = (from: number, by: number) => stations[(from + by + stations.length) % stations.length];
/** The 404 page can sit at any address, so it says itself that it is one. */
const isLost = () => root.dataset.lost !== undefined;
let at = isLost() ? 0 : stationIndex(location.pathname);
let shown = part("station").textContent;
const light = comet(part<HTMLCanvasElement>("comet"));
const markOf = (index: number, lost: boolean) => (lost ? undefined : links[index].querySelector("i")!);
// On a slow line it is a while until the page is complete.
light.to(markOf(at, isLost()));

/* Which station. The HUD outlives the page, so this follows each navigation. */

function tune(path: string, lost = false) {
	const index = lost ? 0 : stationIndex(path);
	at = index;
	links.forEach((link, i) => {
		if (lost || i !== index) link.removeAttribute("aria-current");
		else link.setAttribute("aria-current", path === stations[i].href ? "page" : "true");
	});
	part("home").hidden = path === "/";
	light.to(markOf(index, lost));
	const here = stations[index].label.toLowerCase();
	part("here").textContent = here;
	part<HTMLAnchorElement>("here").href = stations[index].href;
	const name = lost ? "lost" : here;
	if (name !== shown) void scramble(part("station"), name);
	shown = name;
	for (const [name, by, word] of [["prev", -1, "Previous"], ["next", 1, "Next"]] as const) {
		const link = part<HTMLAnchorElement>(name);
		const target = step(index, by);
		link.href = target.href;
		link.ariaLabel = `${word}: ${target.label}`;
	}
}

document.addEventListener("astro:before-preparation", ({ from, to }) => {
	if (from.pathname === to.pathname) return;
	tune(to.pathname);
	sound.ping(at);
	void field.then((cloud) => cloud?.kick());
});
document.addEventListener("astro:after-swap", () => tune(location.pathname, isLost()));

/* Keys. */

const TAKES_ARROWS = "input, textarea, select, audio, video, dialog, summary, details[open], [contenteditable], [role=slider], [role=tab], [role=radio], [role=listbox], [role=menu], .scene";

/** Escape inside something that is open closes that, and nothing else. */
document.addEventListener("keydown", (event) => {
	if (event.key !== "Escape" || event.defaultPrevented || !(event.target instanceof Element)) return;
	const open = event.target.closest<HTMLDetailsElement>("details[open]");
	if (!open || event.target.closest(".scene")) return;
	open.open = false;
	open.querySelector("summary")?.focus();
	event.preventDefault();
});

document.addEventListener("keydown", (event) => {
	if (event.defaultPrevented || event.repeat || event.isComposing) return;
	if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || root.dataset.gate) return;
	const busy = event.target instanceof Element && event.target.closest(TAKES_ARROWS);
	// A closed "See the certificate" has no use for Escape.
	if (busy && !(event.key === "Escape" && busy.matches("summary"))) return;
	if (event.key === "ArrowLeft") void navigate(step(at, -1).href);
	else if (event.key === "ArrowRight") void navigate(step(at, 1).href);
	else if (event.key === "Escape" && location.pathname !== "/") void navigate("/");
	else return;
	event.preventDefault();
	// The page changed under a link that was clicked earlier; don't ring it now.
	if (hud.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
});

/* The time in Colombo, and the role that keeps changing. */

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" });

function tick() {
	part("clock").textContent = ` ${clock.format(new Date())}`;
	setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
}
tick();

let role = 0;
setInterval(() => {
	if (document.hidden || !motionOn() || root.dataset.gate) return;
	role = (role + 1) % roles.length;
	void scramble(part("role"), roles[role]);
}, 9000);

/* Sound. */

const showSound = () => {
	part("sound").ariaPressed = String(sound.on);
	part("sound-state").textContent = sound.on ? "on" : "off";
};
part("sound").hidden = !("AudioContext" in window);
part("sound").addEventListener("click", sound.toggle);
document.addEventListener("sound:change", showSound);

/* The extra lines belong to the top of the page. */

let waiting = 0;

function look() {
	waiting = 0;
	hud.toggleAttribute("data-away", scrollY > 24);
}
const queueLook = () => (waiting ||= requestAnimationFrame(look));

addEventListener("scroll", queueLook, { passive: true });
addEventListener("resize", queueLook);
document.addEventListener("astro:page-load", () => {
	tune(location.pathname, isLost());
	queueLook();
});
