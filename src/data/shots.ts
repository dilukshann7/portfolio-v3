import type { DrawingKey } from "../scripts/drawings";

interface Shots {
	/** How many screens its take on the Work page lasts. */
	tall?: number;
	/** One per highlight, in the same order: the drawing that shows it (scripts/drawings), or "words" to write it out. */
	highlights: Array<DrawingKey | "words">;
}

export const shots: Record<string, Shots> = {
	legisdex: { highlights: ["legisdex-answer", "legisdex-checks", "legisdex-issue"] },
	notesploy: { highlights: ["notesploy-saved", "notesploy-found", "notesploy-laptop"] },
	noxhd: { tall: 2, highlights: ["noxhd-models", "noxhd-finishes", "words"] },
	slopflare: { highlights: ["slopflare-token", "slopflare-jump", "slopflare-mock"] },
	"equista-ai": { highlights: ["equista-match", "equista-question", "equista-alphabets"] },
	"rusty-download-manager": { tall: 2, highlights: ["rusty-pieces", "rusty-resumed", "rusty-browser"] },
	termicord: { highlights: ["termicord-prompt", "termicord-kinds", "termicord-keys"] },
	"census-management-system": { tall: 1.9, highlights: ["census-progress", "census-review", "census-office"] },
};
