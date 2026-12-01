# Professional GIS workspace acceptance

The Playwright core suite captures the actual GeoLibre workspace at 1920 × 1080, exercises Contents, table tabs, and measures ten document-tab interactions. It attaches the PNG, the exact GeoJSON fixture and raw timing samples (median and p95) to its report. Results are measurements, not an ArcGIS Pro performance claim.

For a side-by-side comparison, import the same e2e/fixtures/smoke.geojson file twice in ArcGIS Pro, name the layers Water mains and Valves, open their attribute tables, and capture the ArcGIS Pro application with a 1920 × 1080 screenshot. Match theme, display scaling, extent, basemap and table arrangement. Run the same E2E test with ARCGIS_PRO_REFERENCE_PNG pointing to that PNG; the report then includes a side-by-side actual screenshot. Without the reference file, the report explicitly records referenceCompared=false.

Command: `npx playwright test e2e/pro-workspace.spec.ts --project=core`

Acceptance requires human review of the screenshot pair, tests passing, and benchmark evidence on a documented machine. The benchmark measures click-to-active-state, not full map redraw latency. It is not a universal threshold. Point obstacles use native MapLibre collision symbols; line and polygon obstacle optimization remains separate work. Map documents currently share layer membership.
