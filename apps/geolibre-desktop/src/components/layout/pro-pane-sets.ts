import {
  closeRightPanel,
  getRightPanel,
  getRightPanelSnapshot,
  openRightPanel,
} from "@geolibre/plugins/right-panel-registry";

/** Apply a pane set without changing the active document or any project data.
 * The last pane in a set is brought to the foreground in the shared dock. */
export function activateProPaneSet(panelIds: readonly string[], openContents: () => void): void {
  // Registration can change with the layout or capabilities. Avoid closing
  // anything if the requested set cannot actually be opened.
  if (!panelIds.length || panelIds.some((id) => !getRightPanel(id))) return;
  const { visibleIds } = getRightPanelSnapshot();
  for (const id of visibleIds) {
    if (!panelIds.includes(id)) closeRightPanel(id, { rememberDock: true });
  }
  const foreground = panelIds[panelIds.length - 1];
  for (const id of panelIds) {
    if (id !== foreground && !visibleIds.includes(id)) openRightPanel(id);
  }
  openRightPanel(foreground);
  openContents();
}
