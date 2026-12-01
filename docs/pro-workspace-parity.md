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
