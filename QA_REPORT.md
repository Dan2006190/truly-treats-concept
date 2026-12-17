# Verification

The project is verified locally using Node 24 and Chromium.

- 11 domain regression tests cover UK lead time, direct PO and mixed-pallet validation, wholesaler and collection requests, reservations, packing, dispatch, cancellation, shortage rollback, kg dispatch capacity, freezer operations, pack planning and isolated local state.
- Browser QA exercises the public catalogue and checkout, case planner, direct B2B order, lead-time validation, case reservation, packing, route assignment, dispatch, delivery completion, CSV, repeat and cancellation, collection without a route, reset and reduced-motion mode.
- 76 responsive route checks across 19 routes and four viewport widths (1920, 1440, 768 and 390 px). No horizontal overflow, console exceptions or HTTP errors in the completed run.
- Desktop and mobile screenshots inspected. Static hero and all catalogue image assets are served locally. No videos.
- Build output is ready for a GitHub Pages project path, including `.nojekyll`.

Public deployment verification will be performed after repository creation is approved.
