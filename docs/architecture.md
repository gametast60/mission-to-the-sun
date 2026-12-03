# Architecture

One installed PWA contains two independent modules: Book to Action and Problem Finder. They share navigation, presentation primitives and the offline/update mechanism. They do not share records, dashboards, actions or domain rules. Problem Finder has no challenge duration, streak, business score or pipeline.

## Boundaries

- `src/app/`: startup, module registry, hash routing and shell. Only the registry imports module entry points.
- `src/platform/`: PWA, file IO, IndexedDB helpers and lifecycle coordination. No domain-module imports.
- `src/shared/`: text utilities and common presentation. No repositories or business rules.
- `src/modules/book-to-action/`: preserved reading, concepts, projects, experiments, review and recovery. `index.js` coordinates events; `pages/` renders views; `components/editor.js` owns the editor; `domain/` validates/migrates records; `data/` owns IndexedDB; `services/` owns emergency recovery.
- `src/modules/problem-finder/`: independent domain validation, repository, service operations, views and controller. The controller accesses persistence through its service, never directly through IndexedDB.
- `tools/`: local server and generated service-worker build.
- `tests/`: model, persistence and updater checks; `integration/` contains the two-module browser flow.

Do not import another module's internal files, add module-specific rules to platform/shared, or store derived cross-module statistics. Do not create empty layers or generic frameworks for hypothetical future functionality.

## Module contract

Each factory receives `{root, updates, notify}` and returns:

- `mount(route)`: render that module's route.
- `beforeLeave()`: persist the editor and close its current editing UI; reject on failure.
- `flush()`: persist pending edits and await outstanding writes before updating the application.
- `hasUnsaved()`: indicate pending editor changes.

Modules are initialized once on demand. The shell serializes routing, makes the leaving module inert during persistence and keeps the previous route when persistence fails. Problem drafts are independent of the existing Book to Action draft. Theme and type size follow the existing Book preferences and are mirrored into the shell's presentation-only `sb-appearance` key so reopening directly into Problem Finder retains appearance; module data remains separate.

## Routes

Existing Book hashes (`#today`, `#library`, `#projects`, `#review`, `#settings`, `#inbox`, `#trash`) remain valid. Problem routes use `#problems/home`, `library`, `pinned`, `settings`, `trash`. A missing hash reopens the last selected module, defaulting to Book to Action. Detail/editor state is local to the module; durable drafts survive reload.

## Verification

Run `npm test`, `node tests/browser.cjs`, then after the last shipped file edit run `node tools/build-service-worker.cjs` and `node tools/build-service-worker.cjs --check`. Browser checks use an isolated headless Edge profile and temporary test records. They do not use the user's browser profile. Screenshots go to ignored `output/`.

Real mobile device installation and deployed HTTPS checks remain distinct from desktop mobile-viewport tests.
