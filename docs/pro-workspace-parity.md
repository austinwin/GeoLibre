# Professional workspace parity tracker

Reference: ArcGIS Pro professional desktop workflows, with independently authored assets and browser-local execution. No pixel or feature parity is claimed without visual/functional tests.

| Area | State | Next validation / gap |
| --- | --- | --- |
| Default light theme | Implemented | Check fresh launch on Windows/macOS and browser |
| Quick access, ribbon | Partial | Mixed-size original GIS icons, split buttons, keyboard navigation, reference screenshots |
| Contextual Feature Layer, Labeling, Data | Partial | Validate actual commands and add full controls; currently basic GeoJSON labeling toggle |
| Contents | Partial | Hierarchy, legend expansion, drawing order, selection modes |
| Catalog | Partial | Project hierarchy, folder/database connections, tabs, project maps and layouts |
| Attribute table | Partial | Virtualized grid, field actions, selection footer; add multi-table tabs and selection workflows |
| Symbology | Partial | Existing editor reachable from contextual ribbon; match pane UX |
| Geoprocessing | Partial | Existing tools; docked searchable pane, parameters, history |
| Maplex-like labeling | Partial foundation | Existing label rendering, polygon anchors, line placement; independently develop conflict priorities, candidate ranking, placement rules, cross-layer collision handling |
| Map/layout tabs | Missing parity | Implement real project map/layout view lifecycle |
| Visual regression | Not verified | Capture matching reference and app screenshots at 1920x1080, 100% scaling, compare layout and interactions |
| Deployment | Prior Vercel commit 2a71cb4 successful | Verify every new deployment and CI |

Do not replace the existing renderer or geoprocessing engine solely to restyle the UI. Keep original icon artwork, accessibility, mobile/embed behavior, and existing access controls.

## Labeling iteration

Added live Labeling ribbon field, visibility, size, color and placement controls. MapLibre point labels now optionally try eight ranked anchors with configurable radial offset and collision clearance; regular line labels expose maximum glyph angle. Polygon interior placement remains separate. This is an incremental renderer enhancement, not a verified Maplex replacement. Remaining: label classes, obstacle weights, global optimization, conflict diagnostics, benchmark harness and reference screenshot comparison.

## Workspace and symbol-clearance iteration

Added a right-docked searchable Geoprocessing pane backed by the existing gated processing registry, with common tools and tool groups. Adaptive point label offsets can now account for the nominal point symbol radius. This does not model per-feature symbol sizes, global feature obstacles or guarantee non-overlap. CI and Vercel remain independent validation gates.

## Ribbon keyboard iteration

Added arrow-key navigation with wrapping, Home/End and RTL direction handling to visible ribbon tabs, activating the focused tab. Added a component regression test. Existing legacy-menu keyboard failures and browser verification remain open; this is not a claim of a clean CI baseline.

## Contents search iteration

Added local case-insensitive layer-name search, match counts and empty results. Search reveals matching layers inside collapsed groups without changing persisted collapse state or drawing order; pointer drag initiation is disabled during filtering. Group headers and basemap remain available. Full hierarchy-aware filtering, legend expansion and browser verification remain open.

## Contents legend iteration

Added per-layer expandable symbol lists using the existing print legend derivation and shared marker/geometry swatches. Legend computation is deferred until expanded. Raster/service entries remain representative rather than full service legends; display modes and hierarchy-aware search remain pending. Component regression coverage added; execution and visual verification pending.

## December 1, 2026 — P0–P4 acceptance tracker

These are the current acceptance gates, not completion claims. The original reference is ArcGIS Pro; the implementation uses original artwork and independently developed algorithms.

| Priority | Delivered | Remaining acceptance gate |
| --- | --- | --- |
| P0 visual/interaction | Compact three-row ribbon groups, highlighted contextual tabs, hierarchy-aware Contents, legends, named map tab chrome | Actual side-by-side desktop screenshots at 1920×1080 and 100% scale; correct spacing, mixed-size original GIS icons, dock/resize/undock, keyboard/accessibility, consistent focus and disabled states. Validate light theme and mobile/embed regressions. |
| P1 project documents | Named map view tabs with saved camera and layer/group visibility over shared project source layers; multiple named print layouts with create/duplicate/rename/delete; persisted in project metadata for compatibility with legacy files | Independent map-specific layer membership, ordering, style, basemap and coordinate system; active map-aware Contents and Catalog; independent layout/map-frame associations, named layout tabs and lifecycle, undo/history and project save/load across file formats. Shared source edits must not be lost. |
| P2 workflows | Virtualized table, selection/clear/invert/filter actions, contextual access to existing editing/symbology; vector tool parameters and execution moved into the dock, recent tools, paging | Multi-table tabs, selection toolbar, edit/create/modify/save workflows, symbology pane parity, actual raster/network/Whitebox/batch parameter panes and processing history/results, validation and cancellation. |
| P3 advanced labeling | Ranked adaptive anchors, symbol clearance, collision padding, line curvature, ordered attribute classes with text/size/color/priority compiled to native MapLibre expressions | Per-class placement/scale/stacking, expressions and geometry rules; symbol and obstacle weights, feature-aware placement, inter-layer priorities and conflict diagnostics; independent optimization benchmark against dense point/line/polygon cases; renderer compatibility. Existing class mode uses literal base fallback for zoom-dependent expressions. |
| P4 verification | Unit and component regression tests added; reproducible Contents benchmark in `scripts/benchmark-pro-contents.mjs` | Clean build/typecheck and targeted tests on actual checkout, then full suite and browser functional/visual tests; measure render/interaction latency and memory at representative feature counts; record actual deployed commit and results. Do not mark any item verified without evidence. |

### Evidence and limitations

- GitHub commits `b49f604`, `943a324`, `d2443d7`, `140ed84` and `0d94387` implement the above incremental changes.
- Eight isolated assertions passed against exact Git-blob-verified copies of the Contents filtering and label-class compilation helpers. In one local run with 10,000 synthetic layers, 30 samples of Contents filtering had median 0.91 ms and p95 1.17 ms. This is a pure-function measurement, not a map-rendering or large-feature benchmark.
- Full checkout/build/browser execution was unavailable in the current environment (GitHub DNS inaccessible from local execution); CI was pending for `0d94387`. Added repository regression tests have not yet been executed as a suite. Visual parity and full feature parity remain unverified.
- Named map workspaces share the project's source collection and styling; they are not independent ArcGIS-style map documents yet. The vector geoprocessing dock is not yet a universal tool host. The label classes share a native symbol layer and collision index; they are not full Maplex parity.
- Next iteration: inspect actual CI/build errors before expanding architecture; address independent document membership and style with source sharing, dock the remaining processing tools, then verify live visual behavior.

## December 1 — Engineering units and processing dock update

- Existing shared linear-unit definitions now cover feet (international), US survey feet, yards, miles, nautical miles, metres, kilometres, centimetres and millimetres. Movement analysis and kriging also use the shared definitions.
- Simplify can run with linear tolerance in an explicitly selected projected CRS. Omitted units keep the legacy angular tolerance; geographic CRS inputs are rejected for linear tolerance. Browser Turf and Python Shapely use independent geometry algorithms; equivalent unit conversions are supported, not a claim of identical topology output.
- Cut/fill reporting supports square metres/feet/survey feet, acres, hectares, cubic metres/feet/survey feet, cubic yards and acre-feet. Internal summary totals remain in SI and the difference raster retains its elevation unit.
- Project Map settings persist a preferred distance unit for supported new vector, network and statistics forms. Physical numeric defaults are converted and historical parameters are left untouched. This does not change raster input CRS or the units of existing attributes.
- Tool favorites and recent launches persist in local application storage. The dock opens the existing Processing History dialog; vector, network and statistics execution forms share a dock host while retaining their original modal fallback.
- Isolated verification: 25 assertions passed against the exact Git blob of `linear-units.ts` at commit `d61bec4`. Full build, i18n generator, repository tests, CRS/grid-shift validation and visual verification could not be executed from the current environment. Regression coverage was added, not represented as executed.
- Still open: universal raster/Whitebox/batch dock, full processing environments, projected/geodesic method selection throughout the catalog, default units for all measurement/geometry/snapping tools, independent map and layout documents, complete edit/symbology workflows, advanced label optimization, and live parity/performance acceptance.

## Desktop interaction iteration

- P0: Imagery and Help ribbon tabs reuse existing gated commands; semantic icon colors and compact dock form styles. No pixel-comparison claim.
- P1: Shared vector/network/statistics/raster/batch dock frame and Whitebox dock integration. Environments reports project context only; general output CRS/extent/workspace overrides remain pending.
- P2: Named maps retain layer order, opacity and styling over shared source data; table tab navigation reuses the active virtualized grid. Independent layer membership, basemap/CRS, independent table selection, and layout tabs remain pending.
- P3: Catalog exposes named map activation and respects geometry-edit/collaboration restrictions. Contents Snapping view edits actual project-wide tolerance; per-layer snapping, selection eligibility and editing panes remain pending.
- P4: Class match operators, prefix/suffix, wrap width and duplicate/missing field diagnostics. This is not full cross-layer Maplex placement optimization.
- P5: Added regression assertions. Full build, browser screenshot comparison and performance verification are required before parity is claimed.

### Visual verification harness
- `e2e/pro-workspace.spec.ts` exercises the ribbon, Contents snapping and table tabs at 1920×1080 and attaches the resulting screenshot to the test report. This captures GeoLibre only; compare with a separately acquired ArcGIS Pro reference using the same display scale, theme, and representative dataset.
- New component tests exercise Imagery/Help commands, retained table tabs and shared dock tab switching without resetting the form. They have not been executed in the connector-only editing environment.


## Independent map membership

Named maps now own the list of map-managed layers. New maps can start empty or copy the current list, and layers can be added from other maps in Catalog without copying their source data. Save/reopen and older project migration preserve both active and inactive sources. Plugin-owned native overlays and group definitions remain project-wide. Linked layout frames and their Contents tree are the next document-model gap.
