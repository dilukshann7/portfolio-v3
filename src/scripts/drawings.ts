import { sriLanka } from "./drawings/island";
import type { Drawing } from "./drawings/pen";
import * as projects from "./drawings/projects";
import { ai, desktop, threeD, web } from "./drawings/services";

export type { Drawing };

/**
 * Line drawings the particle field can take the shape of: one per project, by
 * slug, with the pieces of it that show its highlights; one per service on
 * Home; and the map on Contact.
 */
const all = {
	legisdex: projects.legisdex,
	"legisdex-answer": projects.legisdexAnswer,
	"legisdex-checks": projects.legisdexChecks,
	"legisdex-issue": projects.legisdexIssue,
	notesploy: projects.notesploy,
	"notesploy-saved": projects.notesploySaved,
	"notesploy-found": projects.notesployFound,
	"notesploy-laptop": projects.notesployLaptop,
	noxhd: projects.noxhd,
	"noxhd-models": projects.noxhdModels,
	"noxhd-finishes": projects.noxhdFinishes,
	slopflare: projects.slopflare,
	"slopflare-token": projects.slopflareToken,
	"slopflare-jump": projects.slopflareJump,
	"slopflare-mock": projects.slopflareMock,
	"equista-ai": projects.equista,
	"equista-match": projects.equistaMatch,
	"equista-question": projects.equistaQuestion,
	"equista-alphabets": projects.equistaAlphabets,
	"rusty-download-manager": projects.rusty,
	"rusty-pieces": projects.rustyPieces,
	"rusty-resumed": projects.rustyResumed,
	"rusty-browser": projects.rustyBrowser,
	termicord: projects.termicord,
	"termicord-prompt": projects.termicordPrompt,
	"termicord-kinds": projects.termicordKinds,
	"termicord-keys": projects.termicordKeys,
	"census-management-system": projects.census,
	"census-progress": projects.censusProgress,
	"census-review": projects.censusReview,
	"census-office": projects.censusOffice,
	"service-ai": ai,
	"service-3d": threeD,
	"service-desktop": desktop,
	"service-web": web,
	"sri-lanka": sriLanka,
};

export type DrawingKey = keyof typeof all;
export const drawings: Record<string, Drawing> = all;
