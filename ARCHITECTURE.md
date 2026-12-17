# Architecture

This independent version retains the existing Bakers Pride static SPA structure. The application has three connected surfaces sharing the same domain state.

- `src/commerce.js`, `src/cinematic.js`, `src/public-editorial.js` — public storefront, static hero, animated editorial sections, catalogue, planner, checkout.
- `src/business.js` — trade catalogue, location orders, status, order history and repeat.
- `src/control.js`, `src/workspace.js` — order processing, stock, freezer staging, production, dispatch and analytics.
- `src/data.ts` — selected published product specifications and illustrative UK accounts, cases, stock and logistics.
- `src/domain.ts` — case quantities, GBP quote, gross kg, pallet fraction, supply-method constraints, reservation and stock transitions.
- `src/store.ts` — isolated local persistence with the key `truly-treats-demo.v1`.
- `scripts/build.mjs` — dependency-free static production build (Node 24).

Trade requests use one of three supply methods. Direct requires a PO reference, complete product layers, an indicative minimum half pallet and the assumed 10-calendar-day lead time. Distributor requests capture a preferred wholesaler; collection requests use the published bakery collection address. Control simulates internal fulfilment and dispatch using illustrative kg capacities. There is no live backend, payment, account approval, stock feed or transmission of orders.

All routes work using hash routing so a project site can be served from a GitHub Pages subdirectory. Previous project repositories and browser storage are separate.
