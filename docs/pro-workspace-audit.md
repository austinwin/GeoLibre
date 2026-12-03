# GeoLibre desktop workspace audit

This is a workflow audit of the light-theme desktop app, not a pixel-difference score. The reference is Esri's [ArcGIS Pro interface guide](https://doc.esri.com/en/arcgis-pro/latest/get-started/get-started.html). Browser coverage uses synthetic data; see [visual acceptance](pro-workspace-acceptance.md) for an identical-data screenshot comparison.

| Workspace | Current behavior | Highest-impact difference from ArcGIS Pro |
| :-- | :-- | :-- |
| Ribbon and docks | Quick Access, searchable commands, contextual tabs, resizable right panes and built-in pane sets | Not a free docking grid: no floating windows, drag-to-dock targets, custom pane sets or saved workspace profiles. The shared dock shows one pane at a time. |
| Map and Contents | Named map tabs, independent managed layer membership, nested groups, reordering, search, legends and layer context menus | Shorter context menus and display modes; group definitions and some plugin-native overlays are still shared across maps. |
| Catalog | Project maps, layouts and layers from other maps; services and favorites; project search and reopen | Not a separate Catalog view with preview and metadata, and no full Portal or style/database item management. |
| Attribute table | Explicit table tabs, separate Contents selection, virtualized records, field menus, selected-record review and record navigation | No floating or cross-map table views, simultaneous per-layer map highlighting, or full schema design. Review highlight is table-only. |
| Editing | Create Features, Modify Features and Attributes connect to the existing edit and writeback paths | Limited feature-template workflows and geometry refinement; Attributes inspection still routes editing to the table. |
| Symbology | Primary symbology, Single Symbol, Unique Values and Graduated Colors with classes and histogram | Smaller symbol library and fewer symbol-layer and formatting tools. |
| Layout | Named layout tabs, layout-specific Contents and one independently linked MapLibre frame with a saved extent | No multiple independent map frames, layout series, or full element stacking and property editing. |
| Geoprocessing | Tool search, favorites and recent tools, docked forms, history, unit choices on supported tools | Existing tools do not share a universal output workspace, CRS and extent environment. |
| Labeling | MapLibre label classes, point position fallback, and marker clearance using the renderer's collision pass | Not Maplex: cross-layer conflict diagnostics and line/polygon obstacle placement still need validation and development. |
| Mobile | Dedicated touch shell and compact sheets | Intentionally kept separate from desktop ArcGIS parity. |

## Changes from this audit

- **View → Pane Sets** adds Mapping, Editing and Geoprocessing. Each restores Contents and opens its relevant set of panes without changing the current map, layout, selection or table. Tool sets are gated by the same deployment and interface permissions as their individual panes. A live docked processing form is not implicitly dismissed when changing sets.
- Pane-set changes preserve position when reopening a pane, and each pane keeps its resized width during the session. Use Left and Right on a focused separator to resize; Shift takes a larger step and Home and End set the bounds.
- Catalog preserves its search and expanded state while switching open panes, keeps a different query in each section, and has a one-click clear control. The pane's state does not persist after closing it completely.
- The desktop regression suite now uses the actual compact Contents context menus rather than expecting buttons in older expanded cards. To rerun UI checks without third-party tiles or plugin-index availability, run with `GEOLIBRE_E2E_OFFLINE=1`. This only stubs the default background and plugin-index endpoints, not the app, imported data, or map interactions.

References: [Pane sets](https://doc.esri.com/en/arcgis-pro/latest/get-started/pane-sets.html), [Contents](https://doc.esri.com/en/arcgis-pro/latest/help/mapping/map-authoring/contents-pane.html), [Catalog views](https://doc.esri.com/en/arcgis-pro/latest/help/projects/use-catalog-views.html), and [layout elements](https://doc.esri.com/en/arcgis-pro/latest/help/layouts/work-with-layout-elements.html).

**Next:** Make table views freely dockable and add source-backed field properties. A native ArcGIS Pro screenshot at matching scale, viewport, extent and data is still required to measure visual parity.

## Visual polish and Fields follow-up

The desktop light interface now shares a neutral palette and matching document tabs, pane captions, tool groups, pane controls, table surfaces and focus styles. Expanded right-side panes use a compact horizontal strip below the work surface, rather than printing the names vertically. Use Left/Right or Home/End to move focus between panes; activate one with Enter. Collapsed panes still use the edge rail, and mobile retains its separate layout. Catalog shows the starting map even before a second view is created and moves its less common multi-view controls out of the way under a disclosure.

The desktop attribute table adds a **Fields** view with a field-name search, observed type, and a table-visibility checkbox for editable layers. It reads existing columns and uses the same saved visibility as the record grid; switching back keeps the record filter. The observed type is sampled from up to 1,000 records, not declared database schema. This does not edit persistent source aliases, convert types, or implement ArcGIS's full schema Fields view. The table dock separator is keyboard-resizable.

## Independent table documents

Open a layer's attribute table explicitly in Contents. Selecting another layer in Contents no longer changes that table or opens another tab. Select an existing table by clicking or by moving between tab names with Left/Right (Home/End jump to the edges) and pressing Enter. Search, record-review controls, sort, column settings and pending edits follow the table's layer. Closing an active table selects a neighboring open table without switching the Contents selection. Removing or undoing the addition of a source clears its open view.

The **Table** ribbon and table toolbar now target the open table. Selection made in a table for a non-active layer does not overwrite the active map layer's selection. Use **Show table selection on map** to explicitly switch the map to that layer's selection, or use the table's zoom command to fit those records. The map still has one live layer highlight; this release does not add simultaneous highlighting across layers, floating table windows, or cross-map table tabs. Switching named maps or reopening a project ends the open table views. Attribute drafts continue to be keyed to their layer.

Behavior reference: [Open tabular data in ArcGIS Pro](https://doc.esri.com/en/arcgis-pro/latest/help/data/tables/open-tabular-data.html).
