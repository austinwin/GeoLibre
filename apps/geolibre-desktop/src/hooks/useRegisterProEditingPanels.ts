import { useEffect } from "react";
import { registerRightPanel } from "@geolibre/plugins/right-panel-registry";
import i18n from "../i18n";
import { PRO_CREATE_PANEL, PRO_MODIFY_PANEL, PRO_ATTRIBUTES_PANEL } from "../components/layout/pro-editing-panels";
export function useRegisterProEditingPanels(enabled:boolean) {
  useEffect(()=>{
    if (!enabled) return;
    const dispose = [
      registerRightPanel({id:PRO_CREATE_PANEL,title:()=>i18n.t("proEdit.create",{defaultValue:"Create Features"}),dock:"replace-style",render:()=>{}}),
      registerRightPanel({id:PRO_MODIFY_PANEL,title:()=>i18n.t("proEdit.modify",{defaultValue:"Modify Features"}),dock:"replace-style",render:()=>{}}),
      registerRightPanel({id:PRO_ATTRIBUTES_PANEL,title:()=>i18n.t("proEdit.attributes",{defaultValue:"Attributes"}),dock:"replace-style",render:()=>{}}),
    ];
    return ()=>dispose.forEach(fn=>fn());
  },[enabled]);
}
