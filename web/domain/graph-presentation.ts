/**
 * Read-only visual focus for the Dependency Map.
 * This never changes task edges, risk evidence, or proposal permissions.
 */
export type DiagramLens = "all" | "risks" | "chain";
type DirectedLink = { predecessor_id: string; successor_id: string };

export function diagramFocus(
  ids: readonly string[],
  links: readonly DirectedLink[],
  riskIds: readonly string[],
  selectedId: string | null | undefined,
  lens: DiagramLens,
): Set<string> {
  const known = new Set(ids);
  if (lens === "all" || (lens === "chain" && (!selectedId || !known.has(selectedId)))) return known;
  const forwards = new Map(ids.map(id => [id, new Set<string>()]));
  const backwards = new Map(ids.map(id => [id, new Set<string>()]));
  for (const link of links) {
    if (!known.has(link.predecessor_id) || !known.has(link.successor_id) || link.predecessor_id === link.successor_id) continue;
    forwards.get(link.predecessor_id)!.add(link.successor_id);
    backwards.get(link.successor_id)!.add(link.predecessor_id);
  }
  const focus = new Set<string>();
  const traverse = (starts: readonly string[], adjacency: Map<string, Set<string>>) => {
    const pending = starts.filter(id => known.has(id));
    while (pending.length) {
      const id = pending.pop()!;
      if (focus.has(id)) continue;
      focus.add(id);
      for (const next of adjacency.get(id) ?? []) pending.push(next);
    }
  };
  if (lens === "risks") {
    traverse(riskIds, forwards);
    return focus.size ? focus : known;
  }
  traverse([selectedId!], forwards);
  // Reverse traversal must not be suppressed by the already visited selection.
  const backwardFocus = new Set<string>();
  const pending = [selectedId!];
  while (pending.length) {
    const id = pending.pop()!;
    if (backwardFocus.has(id)) continue;
    backwardFocus.add(id);
    for (const parent of backwards.get(id) ?? []) pending.push(parent);
  }
  for (const id of backwardFocus) focus.add(id);
  return focus;
}

export function diagramConnectionsWithinFocus(links: readonly DirectedLink[], focus: ReadonlySet<string>) {
  return links.filter(link => focus.has(link.predecessor_id) && focus.has(link.successor_id)).length;
}
