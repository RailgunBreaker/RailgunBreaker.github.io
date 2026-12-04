# AGENTS.md

## Project Overview

This is a personal portfolio website for RailgunBreaker. It is a Vite-powered React app written in TypeScript, styled with Tailwind CSS v4, React Icons, and HeroUI v3.

Keep the site focused, polished, and portfolio-first. Prefer direct, usable pages and components over marketing filler.

## Tech Stack

- Package manager: `pnpm`
- Framework/runtime: React 19 with Vite
- Language: TypeScript
- UI library: HeroUI v3
- Styling: Tailwind CSS v4 via `@tailwindcss/vite`
- Formatting: Prettier with `prettier-plugin-tailwindcss`
- Linting: ESLint flat config

## Commands

- Install dependencies: `pnpm install`
- Start local development: `pnpm dev`
- Build for production: `pnpm build`
- Build for CI without regenerating rolling images: `pnpm cibuild`
- Lint: `pnpm lint`
- Strict lint check: `pnpm lint:check`
- Format: `pnpm format`
- Check formatting: `pnpm format:check`
- Fix lint and format issues: `pnpm fix`
- Regenerate rolling image data: `pnpm generate:rolling-images`
- Refresh the Pexels snapshot behind the Photos section: `pnpm sync:pexels` (Playwright; commit the updated `src/assets/data/pexels.json`)
- Refresh the TSMC network behind the Work section from SSCIM's `supplier-tiers/data` on GitHub: `pnpm sync:sscim` (or `pnpm sync:sscim <local data dir>`; commit the updated `src/assets/data/sscim-tsmc.json`). It follows SSCIM's own walk and chain-group rules in `app/src/engine/supplierTiers.js`; if SSCIM adds a layer, map it in the script's `GROUP` the way SSCIM's `LAYER_GROUP` does.

Run `pnpm build` before considering larger UI or TypeScript changes complete. For smaller style-only edits, at least run `pnpm lint:check` or explain why it was not run.

## Repository Layout

- `src/main.tsx` is the current React entry point.
- Put reusable React components in `src/components/`.
- The page is one scroll: `src/components/layout/App.tsx` composes the nav and the sections in `src/components/sections/` (Hero, Work, Photos, Journey, Off-hours, Contact).
- Put small reusable UI controls in `src/components/ui/`. Use `SectionHead` for numbered section headings, and the class lists in `src/components/ui/classes.ts` (`card`, `btn`, `chip`, `reveal`, …) for repeated patterns instead of copying long class strings.
- Elements with `data-reveal` fade in on scroll and `data-spot` cards get a pointer spotlight; both are driven by `src/hooks/usePageEffects.ts` and need the matching `reveal` / `card` classes.
- Put framework-free TypeScript (data models, layout maths, audio) in `src/lib/`.
- The Off-hours mini games are imperative canvas engines in `src/lib/` driven by thin tiles: the flight tile's two modes and `taikoGame.ts` (note lane and judgement). Flight **Arcade** is `flightGame.ts` (one-button climb between towers and clouds; scenery and obstacle sprites in `tokyoSkyline.ts`). Flight **Explore** is `flightExplore.ts` (free flight east past Tokyo's landmarks to a landing on Haneda, graded by touchdown rate) over the map in `tokyoMap.ts`: landmarks in `FEATURES`, labelled ones in `SPOTS` (names under `flight.spot.<id>` in `site.json`), filler streets per district, painted lazily in `CHUNK`-wide strips. Both draw in world units 200 tall (GROUND is street level, ~4.3 m a unit, so towers keep their real heights) and share the 787 in `airliner.ts`; `FlightTile` swaps engines on the same canvas when the mode changes. The taiko chart and backing track in `taikoChart.ts` are original compositions (one string per measure); keep them original rather than transcribing charts or songs from commercial games. Both engines pause when their tile leaves the viewport or the tab hides, and keep best scores in localStorage (`rb-flight-best`, `rb-flight-landing-best` (softest touchdown, fpm), `rb-taiko-best-<difficulty>`). The Taiko tile spans the full grid row; Profiles and Also share the row below it on desktop.
- `src/components/network/` holds the TSMC supplier network. `networkEngine.ts` draws the SVG imperatively because the force layout (`src/lib/forceLayout.ts`, ported from SSCIM) redraws every frame; keep its structure (levels 1–3, suppliers left / customers right, drag-to-pin) in step with SSCIM. Node colour encodes chain position (`GROUP_FILL` in `src/lib/sscim.ts`); re-run the dataviz palette validator if those colours change.
- `src/assets/data/` holds generated JSON bundled into the app: `sscim-tsmc.json` (SSCIM supplier tiers for TSMC, from `pnpm sync:sscim`) and `pexels.json` (from `pnpm sync:pexels`). It is excluded from Prettier.
- `src/assets/images/logos/` holds the institution logos shown beside each flight number on the Journey departure board (`DepartureBoard.tsx`). They are SVGs from Wikimedia Commons, with the root `viewBox` cropped to the mark and fixed sizes removed so CSS sizes them; they sit straight on the dark board. Add one per new board row.
- `src/assets/images/sscim-logo.webp` is the SSCIM lockup used as the Work card's heading (its `alt` is the localized title). It is the dark-surface version of the supplied logo: the near-black ink was recoloured to `ink` and the blues lightened so it reads on the dark card.
- Put reusable React hooks in `src/hooks/`.
- Use the `@/` alias for imports from `src/` when it improves readability.
- `src/styles/index.css` imports Tailwind and HeroUI styles. It contains the dark-only color definitions and other global definitions.
- `public/data/rolling-images.json` is generated by `scripts/prepare-image-links.sh` from the nested Playwright scraper under `scripts/rolling-images/` (and by the deploy Lambda), but the current page does not read it. The Pexels snapshot scraper lives in the same nested package (`src/pexels.ts`).
- `vite.config.ts` configures Tailwind, React, and the React Compiler Babel preset.
- `dist/` is generated build output. Do not edit it by hand unless the user explicitly asks.

## Coding Guidelines

- Follow the existing Vite + React + TypeScript patterns.
- Prefer functional React components and typed props when extracting components.
- Keep components small and portfolio-oriented; avoid adding broad app architecture until the site needs it.
- Use Tailwind utilities for layout and styling. Keep class names readable and let Prettier sort Tailwind classes.
- Apply styles through Tailwind whenever possible.
- Keep `src/styles/index.css` clean and limited to essential global imports or necessary custom styles that cannot be expressed with Tailwind.
- Avoid one-off CSS unless Tailwind or HeroUI cannot express the design cleanly.
- Keep generated assets and build artifacts out of source edits unless they are intentionally part of the requested change.
- Update this `AGENTS.md` when changes introduce new conventions, commands, structure, or workflow details that future agents should know. Only include important information that is not already obvious from the code or project structure.

## Design Guidelines

- Design for a personal portfolio: clear identity, strong project presentation, and fast scanning.
- Make the first viewport communicate RailgunBreaker's work or persona immediately.
- Use HeroUI controls for interactive UI where appropriate.
- Keep layout responsive across mobile and desktop.
- Avoid oversized decorative sections that delay access to actual portfolio content.
- Do not add instructional text about how the UI works unless it is necessary for the user experience.
- Colors should assume the site is dark-only.

## Quality Bar

- Preserve TypeScript correctness.
- Keep ESLint and Prettier clean.
- When adding dependencies, justify the need and prefer packages that fit the current Vite/React stack.
- Respect existing uncommitted user changes. Do not revert or overwrite unrelated edits.

## Internationalization

- Text contents should be available in three languages: English, Japanese, and Chinese. The contents should be put under `src/assets/i18n/` in JSON format, and the website should load the active language from `src/hooks/stores/useLanguage.ts`.
- Language state supports `en`, `zh`, and `ja`; default from the browser locale and persist the selected language to localStorage.
- Typography uses Google Fonts: `Space Grotesk` for Latin text, `Space Mono` for mono labels, and `LXGW WenKai TC` for Japanese/Chinese characters through a CSS `unicode-range`, independent of the active language.
- `content.json` holds the biographical content; `site.json` holds the page's UI strings. Keys must be unique across all i18n files. Strings may contain `{name}` placeholders filled by `t(key, { name })`.
- Japanese prose uses plain form (だ・である調).

## Hooks

- Put reusable Zustand stores under `src/hooks/stores/`.
- `src/hooks/useContent.ts`: loads every JSON file in `src/assets/i18n/`, validates it with Zod, and returns `{ t, language, locale }` for the active language from `useLanguage`.
- `src/hooks/stores/useLanguage.ts`: owns persisted language state.

## Theme

- The site is dark-only. Do not add alternate color modes or system color-mode switching unless explicitly requested.
- Design tokens are Tailwind theme variables in `src/styles/index.css` (`night-*` backgrounds, `ink` / `mist` / `dim` text, `glow`, `azure`, `gold`, `mint`, `line`, the `snap` easing and the named animations). Use them before reaching for raw colours.
