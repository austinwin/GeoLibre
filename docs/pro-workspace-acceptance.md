# Professional GIS workspace acceptance

The Playwright core suite captures the actual GeoLibre workspace at 1920 × 1080, exercises Contents, table tabs, and measures twenty table-document switches after two warm-up switches. It attaches the PNG, the exact GeoJSON fixture, its SHA-256 hash, runtime environment, raw timing samples (median and nearest-rank p95), and a verified 1920 × 1080 PNG to its report. Results are measurements, not an ArcGIS Pro performance claim.

For a side-by-side comparison, import the same e2e/fixtures/smoke.geojson file twice in ArcGIS Pro, name the layers Water mains and Valves, open their attribute tables, and capture the ArcGIS Pro application with a 1920 × 1080 screenshot. Match theme, display scaling, extent, basemap and table arrangement. Run the same E2E test with ARCGIS_PRO_REFERENCE_PNG pointing to that PNG; the report then includes a side-by-side actual screenshot. Without the reference file, the report explicitly records referenceCompared=false.

Command: `npx playwright test e2e/pro-workspace.spec.ts --project=core --reporter=html`

Use `ARCGIS_PRO_REFERENCE_PNG=/path/to/reference.png` when a real reference screenshot is available. Review the generated HTML report, attachments, and test result; a missing reference is not a passing visual-parity result.

Acceptance requires human review of the screenshot pair, tests passing, and benchmark evidence on a documented machine. The benchmark records both click-to-active-state and click-to-restored-filter/visible-row latency, checking distinct filters on each table. It does not measure map redraw, map/layout document switching, or GPU presentation latency. The screenshot is taken after resetting the table filters. It is not a universal threshold. Point obstacles use native MapLibre collision symbols; line and polygon obstacle optimization remains separate work. Map documents share source data but have different layer lists.


## Desktop ribbon and panes

The core suite also checks that **View → Windows → Contents** and **Command Search → Contents** reopen the pane without resetting its display mode, and that a narrow desktop window keeps the compact toolbar accessible. The ribbon uses one keyboard tab stop, arrow/Home/End movement, and automatic fallback to Map if the selected contextual tab disappears. The desktop title strip groups Quick Access actions and centers Command Search. Reference workflow: [Introducing ArcGIS Pro](https://pro.arcgis.com/en/pro-app/3.6/get-started/introducing-arcgis-pro.htm).

## Named map tabs and Catalog

Named map tabs are separate from project documents: close an active or inactive tab without deleting its map, and reopen it in **Catalog → Maps**. Closed maps are searchable and retain their own camera and display settings. Deleting an inactive map is a separate confirmed Catalog action. The project saves the open tab order; old projects open all saved maps. GeoLibre keeps the last map tab open. Named maps have separate layer membership and start empty unless **Copy current layers** is checked. New layers go to the active map only. Use **Catalog → Layers from other maps** to reuse a project source without copying its features. Removing a layer from a map preserves the source if another map references it. Project save/reopen retains the active map, inactive maps and their sources, including older projects that previously shared a stack. The map-managed layer list is independent. Group definitions and overlays owned by plugin/native controls remain project-wide. Undo applies to the current map and resets when switching maps.

## Print layout workspace

On the professional desktop, use **Open print layout workspace** beside the map tabs or select a saved layout in **Catalog → Layouts**. Layout tabs reopen saved documents without changing the open map tab; closing a tab does not delete its layout. The layout editor uses the live map for capture and temporarily shows the map while drawing an extent. Its existing modal action and exports remain available from the map workspace. Open layout tabs are session state; the named layouts and their configuration still save with the project. In the layout editor, choose a named **Source map** to bind the main frame to it. The source can be a closed map. **Edit frame extent** pans and zooms the frame only; **Use source map view** resets it from the source’s current saved view. The frame and camera survive project save/reopen. **Frame layers** lists the linked map's layers without activating its tab. Old layouts continue to follow the live map unless linked. Linked layouts use one separate 2D MapLibre frame and omit plugin-owned overlays; multiple map frames and a full layout-element Contents tree are not implemented.

## Layout Contents and document navigation

The desktop Contents pane follows the active document. In a layout it shows the map frame's actual source and layers, plus visibility switches for the title, legend, scale bar, north arrow, footer, inset and grid. The Layout ribbon focuses page, frame and element controls, toggles Arrange, refreshes the preview and takes you to export. The original Map Contents remains mounted so returning to a map does not reset its search or display mode. Command Search opens saved maps and layouts by name, including closed tabs. The layout's search context omits background map-editing commands. This still has one linked frame and is not the full ArcGIS Pro multi-frame layout model.

## Primary symbology

**Feature Layer → Symbology** opens the layer styling pane with Primary symbology first. Choose Single Symbol, Unique Values, or Graduated Colors. Unique Values exposes **Add all values**; Graduated Colors separates **Classes** from **Histogram** and preserves the draft when you switch. Both still use the existing classifications, color schemes, validation and Apply action.

### Drawing-order Contents and adaptive labeling

- Compare the compact light-theme Contents pane with Esri's [Contents pane reference](https://doc.esri.com/en/arcgis-pro/latest/help/mapping/map-authoring/contents-pane.html). Verify that selecting a layer does not expand a card; expand its legend separately. The optional full-card view remains under Contents options.
- Right-click the map or a group to create a group layer. Drag directly from a layer name onto a group, onto the map to make it top-level, or to the upper/lower half of a layer row to insert it above/below. Verify nested collapse, group visibility, and ungrouping to the parent. Verify Shift+F10 on a row, Escape, and reopening a saved project.
- For a MapLibre point layer, set two label classes with different preferred anchors and text sizes, then enable Try alternate positions. Verify class-specific first choice, fallback anchors, and marker clearance in the live symbol layer without separating the collision pass. Disable the option and confirm that the preferred anchor becomes fixed. This is not Esri's Maplex engine.

### Desktop attribute-table comparison

Use Esri's [attribute table and Table ribbon examples](https://doc.esri.com/en/arcgis-pro/latest/get-started/common-workflows.html#view-and-modify-tables) as the visual reference, and its [record selection workflow](https://doc.esri.com/en/arcgis-pro/latest/help/data/tables/select-records-in-a-table-interactively.html) for behavior.

- Load the same dataset, open its table from Contents, and check the dock tab, compact Field and Selection commands, pinning of the row-number gutter, context menu at the cursor, and record tools on the bottom bar.
- Select a range from row numbers, enter Show Selected Records, and highlight a record without changing the map selection. Keep Highlighted explicitly replaces the selection; Clear Selection keeps the desktop table in the chosen display mode.
- Navigate first/previous/next/last across virtualized rows without changing the map selection. Check column right-click sort, record context-menu copy, keyboard menu access, and the contextual Table ribbon.
- GeoLibre's review highlight is table-only; ArcGIS Pro also highlights matching features on the map. The current table still follows the active layer and is not a fully independent, movable table-view dock.

## Workspace-wide audit

See the [desktop audit and remaining gaps](pro-workspace-audit.md). The core workspace suite checks that **View → Pane Sets** switches Mapping, Editing and Geoprocessing without closing the map or table, preserves the Catalog query, and restores an individually resized pane when brought back to the foreground.
