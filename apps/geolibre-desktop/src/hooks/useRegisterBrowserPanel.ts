import { isRightPanelVisible, openRightPanel } from "@geolibre/plugins/right-panel-registry";
import { useEffect } from "react";
import i18n from "../i18n";
import { registerPersistedRightPanel } from "../lib/persisted-right-panel";

/** Stable id of the Browser (Data Source Manager) right panel. */
export const BROWSER_PANEL_ID = "browser";

/** Registers the dockable data-source tree. Professional desktop layouts
 * open Catalog at the right; compact/mobile layouts retain the original rail.
 * A user who disabled the panel in settings is not overridden.
 */
export function useRegisterBrowserPanel(professionalLayout = false): void {
  useEffect(() => {
    const dispose = registerPersistedRightPanel(
      {
        id: BROWSER_PANEL_ID,
        title: () => professionalLayout
          ? i18n.t("proRibbon.catalog", { defaultValue: "Catalog" })
          : i18n.t("browser.title"),
        dock: professionalLayout ? "replace-style" : "replace-layers",
        render: () => {},
      },
      "browserPanelVisible",
    );
    if (professionalLayout && isRightPanelVisible(BROWSER_PANEL_ID)) {
      openRightPanel(BROWSER_PANEL_ID);
    }
    return dispose;
  }, [professionalLayout]);
}
