export const PRO_CREATE_PANEL = "pro-create-features";
export const PRO_MODIFY_PANEL = "pro-modify-features";
export const PRO_ATTRIBUTES_PANEL = "pro-attributes";
export const PRO_EDITING_PANEL_IDS = [PRO_CREATE_PANEL, PRO_MODIFY_PANEL, PRO_ATTRIBUTES_PANEL] as const;
export const isProEditingPanel = (id:string|null):boolean => PRO_EDITING_PANEL_IDS.some(panel=>panel===id);
