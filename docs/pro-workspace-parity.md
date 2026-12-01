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
