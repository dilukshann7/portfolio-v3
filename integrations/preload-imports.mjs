// @ts-check
import { glob, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const SCRIPT = /<script type="module" src="\/_astro\/([^"]+\.js)">/g;
/** `import"./a.js"` and `from"./a.js"`, but not `import("./a.js")`, which may never be asked for. */
const IMPORT = /\b(?:import|from)\s*["'`]\.\/([^"'`]+\.js)["'`]/g;

/**
 * Astro puts a page's scripts into its HTML, but not what those import, and what
 * these import in turn. The browser only finds out once it has each of them, and
 * every time costs another round trip: on 3G that is two seconds. This names them
 * all in the page, so that they come together.
 *
 * @returns {import('astro').AstroIntegration}
 */
export default function preloadImports() {
	return {
		name: 'preload-imports',
		hooks: {
			'astro:build:done': async ({ dir, logger }) => {
				const root = fileURLToPath(dir);
				/** @type {Map<string, Promise<string[]>>} */
				const known = new Map();
				/** @param {string} file */
				const importsOf = (file) => {
					if (!known.has(file)) known.set(file, readFile(new URL(`_astro/${file}`, dir), 'utf8').then((code) => [...code.matchAll(IMPORT)].map(([, name]) => name)));
					return /** @type {Promise<string[]>} */ (known.get(file));
				};

				let pages = 0;
				for await (const page of glob('**/*.html', { cwd: root })) {
					const file = new URL(page.replaceAll('\\', '/'), dir);
					const html = await readFile(file, 'utf8');
					const scripts = [...html.matchAll(SCRIPT)].map(([, name]) => name);
					const all = new Set(scripts);
					// A set also visits what is added to it on the way.
					for (const script of all) (await importsOf(script)).forEach((name) => all.add(name));
					const links = [...all].slice(new Set(scripts).size).map((name) => `<link rel="modulepreload" href="/_astro/${name}">`);
					if (!links.length) continue;
					const at = html.search(SCRIPT);
					await writeFile(file, html.slice(0, at) + links.join('') + html.slice(at));
					pages++;
				}
				logger.info(`named the imports of ${pages} pages`);
			},
		},
	};
}
