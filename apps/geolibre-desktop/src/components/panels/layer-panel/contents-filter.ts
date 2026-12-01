/** Contents filters preserve drawing order and reveal matching ancestors without
 * mutating the project's saved folder collapse state. */
export type ContentsMode = "drawing" | "visible" | "hidden" | "selectable";
type Group = { id: string; name: string; parentId?: string | null; visible: boolean };
type Layer = { id: string; name: string; groupId?: string | null; visible: boolean; geojson?: { features?: readonly unknown[] } | null };

export function filterContents(layers: readonly Layer[], groups: readonly Group[], query: string, mode: ContentsMode) {
  const term = query.trim().toLocaleLowerCase();
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const layerIds = new Set<string>();
  const groupIds = new Set<string>();
  const ancestryCache = new Map<string, Group[]>();
  const ancestry = (id?: string | null): Group[] => {
    if (!id) return [];
    const cached = ancestryCache.get(id);
    if (cached) return cached;
    const chain: Group[] = [];
    const seen = new Set<string>();
    let current: string | null | undefined = id;
    while (current && !seen.has(current)) {
      seen.add(current);
      const group = groupById.get(current);
      if (!group) break;
      chain.push(group);
      current = group.parentId;
    }
    ancestryCache.set(id, chain);
    return chain;
  };
  const matches = (name: string) => name.toLocaleLowerCase().includes(term);
  for (const layer of layers) {
    const chain = ancestry(layer.groupId);
    const visible = layer.visible && chain.every((group) => group.visible);
    if (mode === "visible" && !visible || mode === "hidden" && visible ||
        mode === "selectable" && !(layer.geojson?.features?.length)) continue;
    if (term && !matches(layer.name) && !chain.some((group) => matches(group.name))) continue;
    layerIds.add(layer.id);
    for (const group of chain) groupIds.add(group.id);
  }
  if (mode === "drawing") {
    for (const group of groups) {
      const chain = ancestry(group.id);
      if (!term || chain.some((item) => matches(item.name))) {
        for (const item of chain) groupIds.add(item.id);
      }
    }
  }
  return { layerIds, groupIds };
}
