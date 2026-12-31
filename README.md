# Dilukshan Niranjan — Portfolio

A responsive personal portfolio showcasing selected projects, technical expertise, and certifications.

Built with Astro, TypeScript, raw WebGL2, WebAudio, and Lenis smooth scrolling.

The theme is near-black with greys and a faint cold tint, set in `src/styles/global.css`. One field of particles (`src/scripts/field.ts`, `src/components/Field.astro`) stays alive between pages and draws the names, titles and pictures. It is one swarm for the whole page: scrolling turns each picture into the next, and scrolling back up turns it back (`src/scripts/field/road.ts`). The page comes to rest only where a picture is whole: one push of the wheel, one swipe or one key goes to the next, and a link to one further off goes straight there (`src/scripts/snap.ts`). `src/data/shots.ts` says which pieces of a drawing (`src/scripts/drawings/projects.ts`) each case study shows. Each project also has a small scene drawn in code (`src/components/scenes`). All text is ordinary HTML, so the site also works without WebGL, without JavaScript, and with reduced motion.

The first visit in a session starts with a short opening (`src/components/Gate.astro`, `src/scripts/gate.ts`): “Welcome”, two buttons, then three lines about me, with a skip button throughout. To see it again, clear `entered` from the session storage. A small HUD in the corners (`src/components/Hud.astro`) holds the navigation: the left and right arrow keys move between pages and Escape goes home. The light beside the current page is a small cloud of grains that flies to the next one like a comet (`src/scripts/comet.ts`). Sound (`src/scripts/sound.ts`) is generated in the browser, follows the particles, and is off until you turn it on.

The production site is configured for `https://dilukshan.dev` with canonical URLs, Open Graph and Twitter metadata, JSON-LD structured data, `robots.txt`, and an automatically generated XML sitemap.

## Run locally

```sh
npm install
npx astro dev --background
```

The site will be available at `http://localhost:4321`.

Use `npx astro dev stop` to stop the background development server.

Run the Astro type and component checks without starting a server:

```sh
npm run check
```

## Project structure

- `src/pages` — Site pages and project routes
- `src/components` — Shared Astro components
- `src/scripts` — Particle field, motion, sound and keyboard navigation
- `src/data` — Pages, project and certification content
- `public` — Images, icons, and static assets
