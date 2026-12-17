# Truly Treats · WEST DIGITAL concept

A standalone, independent commercial concept for a UK frozen wholesale cake and bakes ordering experience. It is unaffiliated with Truly Treats. This is a static, self-contained demonstration adapted from the existing Bakers Pride Concept.

## Demo

- Storefront and selected catalogue — 25 published products across cakes, traybakes, scones, cupcakes and vegan bakes.
- Pack planner — converts guest and serving estimates to whole trade cases.
- Trade portal — place and repeat requests, choose direct delivery, a wholesaler or collection, monitor orders and download CSV summaries.
- Control — confirm, reserve, pack, assign dispatch, deliver or complete collection; sample freezer, production, dispatch and analytics.
- All commercial prices, stock, accounts, delivery allocations and internal operations are illustrative. Requests are stored locally in the browser.

## Run and build

Requires Node 24+.

```sh
npm run start
npm test
npm run lint
npm run build
```

Local site: http://127.0.0.1:4183/

Hash routes: `/#/catalog`, `/#/calculator`, `/#/business`, `/#/control`.

The generated `dist/` directory is suitable for GitHub Pages, including a repository subpath. It includes `.nojekyll` and local media/fonts. Public repository: [truly-treats-concept](https://github.com/Dan2006190/truly-treats-concept). GitHub Pages: https://dan2006190.github.io/truly-treats-concept/.

The optional browser QA script requires a Chromium installation and playwright-core. Provide its module path in `TRULY_PLAYWRIGHT` and set `TRULY_CHROME` if needed. `TRULY_QA_URL` supports verification against the published Pages URL.

## Source information

- [Official site](https://www.trulytreats.com/)
- [Wholesale cakes and bakes](https://www.trulytreats.com/category/wholesale-cakes-and-bakes)
- [Order form](https://www.trulytreats.com/useful-info/order-form) — XLSX orders by email.
- [FAQ](https://www.trulytreats.com/cake-suppliers-find-out-more/faq-s)
- [Wholesalers](https://www.trulytreats.com/cake-wholesalers)

Direct supply uses the published standard 10-day lead time from receipt of a purchase order. The demonstration interprets this as calendar days because the published text does not specify the day type. Direct mixed pallet orders use complete product layers and a minimum half pallet, for which a delivery contribution may apply. Published free delivery applies to a full mixed pallet. The pallet fraction is indicative, calculated from each case count relative to the published SKU-specific full-pallet count. Small or frequent orders can be requested through a preferred wholesaler, which sets its own commercial and delivery terms. Collection has no published minimum, subject to availability.

Published case sizes, gross weight, portions and packing quantities come from the 25 individual official product specification pages linked in the catalogue. The order-form spreadsheet was unavailable for automated retrieval, so the selected catalogue is based on the individual public product pages. Actual allergen information and shelf life are available from those official specifications.
