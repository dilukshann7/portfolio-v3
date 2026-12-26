import type { ImageMetadata } from "astro";
import census from "../assets/projects/census.jpg";
import equista from "../assets/projects/equista-ai.jpg";
import legisdex from "../assets/projects/legisdex.jpg";
import notesploy from "../assets/projects/notesploy.jpg";
import noxhd from "../assets/projects/noxhd.jpg";
import rustyLogo from "../assets/projects/rusty-logo.png";
import slopflare from "../assets/projects/slopflare.jpg";
import termicord from "../assets/projects/termicord.jpg";

export type ProjectLink = {
	label: string;
	href: string;
	type: "live" | "repository";
};

export type Project = {
	/** Reference number used for every citation on the site. */
	ref: number;
	slug: string;
	year: string;
	status: string;
	name: string;
	description: string;
	seoTitle: string;
	seoDescription: string;
	details: string[];
	role: string;
	platform: string;
	credit?: string;
	stack: string[];
	highlights: string[];
	/** The project's own colour, and the text colour that reads on it. */
	color: string;
	ink: string;
	/** Only for link previews; pages draw a scene from components/scenes instead. */
	image: ImageMetadata;
	imageAlt: string;
	links: ProjectLink[];
	/** Shown in the opening scene. The projects that have it are the lead projects. */
	evidence?: string;
};

export const projects: Project[] = [
	{
		ref: 1,
		slug: "legisdex",
		year: "2025–26",
		status: "Live",
		name: "LegisDex",
		description: "An AI contract workspace for architects, engineers and construction teams.",
		seoTitle: "LegisDex: AI Contract Assistant | Dilukshan Niranjan",
		seoDescription: "See how Dilukshan Niranjan built LegisDex, an AI contract workspace for construction teams that ties every answer back to the clause it came from.",
		details: [
			"Construction contracts hide costly obligations in dense clauses. LegisDex lets a team ask about variations, extensions of time or retention in plain English and get an answer tied to the contract.",
			"The rule behind the product is simple: an answer you can’t check isn’t useful. Retrieval finds the clause first, and the answer is written from it.",
		],
		role: "Product, design and engineering",
		platform: "Web app",
		stack: ["Next.js", "TypeScript", "OpenAI", "PostgreSQL", "Drizzle ORM", "Stripe", "Payload CMS", "Three.js"],
		highlights: ["Contract Q&A with clause-backed answers", "Compliance checks and reports", "Risks turned into tracked issues"],
		color: "#2440f0",
		ink: "#ffffff",
		image: legisdex,
		imageAlt: "LegisDex homepage beside a contract question and its clause-backed answer",
		links: [{ label: "Open LegisDex", href: "https://legisdex.com/", type: "live" }],
		evidence: "Ask a construction contract a question. The answer comes from the clause, and shows you which one.",
	},
	{
		ref: 2,
		slug: "notesploy",
		year: "2026",
		status: "Live",
		name: "Notesploy",
		description: "Turns saved videos and articles into private notes you can search.",
		seoTitle: "Notesploy: Searchable Notes From Saved Videos | Dilukshan Niranjan",
		seoDescription: "Notesploy turns saved Reels, TikToks, YouTube videos and articles into private, searchable notes. Designed and built by Dilukshan Niranjan across web, mobile and desktop.",
		details: [
			"People save things to come back to them, then can’t find them again. Notesploy takes a link to a video or article and writes a private note you can search for a word you remember.",
			"It’s one product across several surfaces: a web app, an API, a mobile app, a browser extension and a desktop app that keeps working offline.",
		],
		role: "Product, design and engineering",
		platform: "Web, mobile, browser and desktop",
		stack: ["TypeScript", "React", "Cloudflare", "Electron"],
		highlights: ["Notes from videos and articles", "Search by any word you remember", "Desktop app with offline reading and editing"],
		color: "#c9b6ff",
		ink: "#1c1033",
		image: notesploy,
		imageAlt: "Notesploy homepage with saved videos and notes around a search bar",
		links: [
			{ label: "Open Notesploy", href: "https://notesploy.com/", type: "live" },
			{ label: "Desktop app source", href: "https://github.com/notesploy/notesploy-desktop", type: "repository" },
		],
		evidence: "Save a Reel, a TikTok or an article. Find it again by the one word you remember. Try “pasta”.",
	},
	{
		ref: 3,
		slug: "noxhd",
		year: "2026",
		status: "Live",
		name: "NoxHD & PoolSpace",
		description: "A 3D studio’s website, and a viewer that lets you turn, open and refinish its products.",
		seoTitle: "NoxHD & PoolSpace: 3D Product Viewer | Dilukshan Niranjan",
		seoDescription: "The NoxHD studio website and PoolSpace, an interactive 3D viewer for pool enclosures and spas, developed by Dilukshan Niranjan with WebGL and GSAP.",
		details: [
			"NoxHD makes 3D, configurators and websites for pool, pergola and outdoor-living brands. The site has to prove that before anyone reads a word, so the hero is a live 3D scene.",
			"PoolSpace is the working demo: ten enclosures and spas that you can turn, open and refinish in the browser.",
		],
		role: "Website and 3D viewer",
		platform: "Web and WebGL",
		stack: ["Next.js", "TypeScript", "WebGL", "GSAP", "Tailwind CSS"],
		highlights: ["Ten models in one viewer", "Finishes you can compare", "English and French"],
		color: "#0a0d18",
		ink: "#f3f5fb",
		image: noxhd,
		imageAlt: "NoxHD homepage with a pergola shown half as wireframe and half as a finished render",
		links: [
			{ label: "Open the 3D viewer", href: "https://poolspace.noxhd.com/models", type: "live" },
			{ label: "Visit NoxHD", href: "https://www.noxhd.com/", type: "live" },
		],
		evidence: "A 3D viewer for pools and spas, and the studio site around it. Go on, drag the tub.",
	},
	{
		ref: 4,
		slug: "slopflare",
		year: "2026",
		status: "Early release",
		name: "Slopflare",
		description: "An unofficial Windows desktop client for Cloudflare.",
		seoTitle: "Slopflare: Desktop Client for Cloudflare | Dilukshan Niranjan",
		seoDescription: "Slopflare is an unofficial, open-source Windows client for Cloudflare by Dilukshan Niranjan, built with Electron, React and TypeScript.",
		details: [
			"Slopflare puts Cloudflare in a desktop app: domains, DNS, Workers, storage, Zero Trust and logs, with a Ctrl K jump to anything.",
			"It works with a token you create. The token is encrypted for your Windows account, held only by the main process, and sent only to Cloudflare. It’s an early release, and it isn’t made or endorsed by Cloudflare.",
		],
		role: "Design and engineering",
		platform: "Windows",
		stack: ["Electron", "React", "TypeScript"],
		highlights: ["View-only or full access, with an encrypted token", "Jump anywhere with Ctrl K", "Mock mode for trying it without an account"],
		color: "#93dfa0",
		ink: "#0c2413",
		image: slopflare,
		imageAlt: "Slopflare overview page with made-up traffic data",
		links: [
			{ label: "Download for Windows", href: "https://github.com/dilukshann7/slopflare/releases/latest", type: "live" },
			{ label: "View source", href: "https://github.com/dilukshann7/slopflare", type: "repository" },
		],
		evidence: "An unofficial Windows client for the whole dashboard. The numbers here are made up; the app isn’t.",
	},
	{
		ref: 5,
		slug: "equista-ai",
		year: "2026",
		status: "Team project",
		name: "EquistaAI",
		description: "Campus lost and found that matches belongings to owners without giving away the proof.",
		seoTitle: "EquistaAI: AI Lost and Found | Dilukshan Niranjan",
		seoDescription: "EquistaAI matches lost and found reports on campus by text and photo, and checks ownership with hidden questions. Built by a team of four including Dilukshan Niranjan.",
		details: [
			"If a lost-and-found app shows you the photo, you can describe it and claim it. EquistaAI only counts an answer as proof if the app never showed it to you, so matched people see a blur and answer hidden questions.",
			"Reports are matched by text and photo in English, Sinhala and Tamil. Clear claims on low-value items pass by fixed rules, and a person decides the rest.",
		],
		role: "Full-stack engineering, in a team of four",
		platform: "Web app",
		credit: "Built with three teammates for the Higher Diploma in Software Engineering at NIBM.",
		stack: ["Next.js", "React", "PostgreSQL", "pgvector", "Cloudflare Workers"],
		highlights: ["Matching by text and photo", "Ownership checks with hidden questions", "English, Sinhala and Tamil"],
		color: "#ffa3d1",
		ink: "#1b1233",
		image: equista,
		imageAlt: "EquistaAI desk dashboard with claims waiting to be checked, using invented demo data",
		links: [{ label: "View source", href: "https://github.com/anjanadulan/Equista-Ai", type: "repository" }],
	},
	{
		ref: 6,
		slug: "rusty-download-manager",
		year: "2026",
		status: "Beta",
		name: "Rusty Download Manager",
		description: "A native Windows download manager in Rust. No Electron, no web view.",
		seoTitle: "Rusty Download Manager: Native Windows App in Rust | Dilukshan Niranjan",
		seoDescription: "Rusty is a native Windows download manager by Dilukshan Niranjan, written in Rust with segmented transfers, real resume, queues and browser capture.",
		details: [
			"Rusty splits each file across up to 16 connections and splits the segments again as they finish. Unfinished downloads survive a restart, and an expired link can be swapped for a fresh one.",
			"The interface is plain Win32. Browser extensions hand downloads over through a small native bridge.",
		],
		role: "Design and engineering",
		platform: "Windows",
		stack: ["Rust", "Win32", "JavaScript"],
		highlights: ["1–16 connections per file", "Resume that survives a restart", "Chrome, Edge, Brave and Firefox capture"],
		color: "#ff8147",
		ink: "#200f05",
		image: rustyLogo,
		imageAlt: "Rusty Download Manager logo",
		links: [{ label: "View source", href: "https://github.com/dilukshann7/rusty_idm", type: "repository" }],
	},
	{
		ref: 7,
		slug: "termicord",
		year: "2026",
		status: "Completed",
		name: "termicord",
		description: "A terminal app for downloading Discord attachments.",
		seoTitle: "termicord: Discord Attachment Downloader | Dilukshan Niranjan",
		seoDescription: "Explore termicord, a terminal-native Discord attachment downloader by Dilukshan Niranjan, built with Bun, TypeScript, and OpenTUI for focused workflows.",
		details: [
			"termicord downloads the attachments from a Discord channel without leaving the terminal. Give it a channel, choose what to skip, and start.",
			"I kept the interface direct and readable: tabs, fields, a log, and a shortcut for each action.",
		],
		role: "Design and engineering",
		platform: "Terminal",
		stack: ["Bun", "TypeScript", "OpenTUI", "Zig", "Discord API"],
		highlights: ["Runs in the terminal", "Skips file types you don’t want", "A shortcut for every step"],
		color: "#2b1459",
		ink: "#eadcff",
		image: termicord,
		imageAlt: "termicord running in a terminal with fields for token, channel and download folder",
		links: [{ label: "View source", href: "https://github.com/dilukshann7/termicord", type: "repository" }],
	},
	{
		ref: 8,
		slug: "census-management-system",
		year: "2026",
		status: "Live",
		name: "Census Management System",
		description: "Household data collection and review for a local government division.",
		seoTitle: "SvelteKit Census Management System | Dilukshan Niranjan",
		seoDescription: "See how Dilukshan Niranjan built a SvelteKit census management system with PostgreSQL, field data collection, administrative review, and approval workflows.",
		details: [
			"Built for the Wiharagala GN Division, this connects the person filling in a household form with the person who has to approve it.",
			"Submission, checking, approval and management happen in one place.",
		],
		role: "Design and engineering",
		platform: "Web app",
		stack: ["SvelteKit", "Tailwind CSS", "Drizzle ORM", "PostgreSQL", "Better Auth", "Zod"],
		highlights: ["From submission to approval", "Admin review", "Made for a real local office"],
		color: "#a9d3ff",
		ink: "#0b2340",
		image: census,
		imageAlt: "Cover artwork for the Census Management System",
		links: [
			{ label: "Open the app", href: "https://census-lk.vercel.app/", type: "live" },
			{ label: "View source", href: "https://github.com/dilukshann7/census-ms", type: "repository" },
		],
	},
];

/** The four projects in the opening scene. */
export const leadProjects = projects.filter((project) => project.evidence);
export const moreProjects = projects.filter((project) => !project.evidence);

/** Inline style that hands a project's colours to a component. */
export const tone = ({ color, ink }: Project) => `--panel:${color};--panel-ink:${ink}`;

/** Smaller things worth a line, not a page. */
export const alsoBuilt = [
	{ name: "rusty_dlp", note: "a desktop app for yt-dlp, in Rust", href: "https://github.com/dilukshann7/rusty_dlp" },
	{ name: "DineIQ", note: "camera-based table monitoring for restaurants, built by two", href: "https://github.com/dilukshann7/dineiq" },
	{ name: "LocalLens", note: "a day-trip planner for Ella and Beragala", href: "https://locallens-app.vercel.app" },
	{ name: "NIBM Calendar Sync", note: "a timetable that stays up to date", href: "https://calsync.dilukshan.dev" },
	{ name: "ImagePress", note: "offline batch image compression", href: "https://github.com/dilukshann7/imagepress" },
];
