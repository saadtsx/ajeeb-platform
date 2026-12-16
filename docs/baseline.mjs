// Reference from 16387dc, mergeHistoryEntries with types removed.
export function mergeHistoryEntries(
  current,
  incoming
) {
  const merged = [...current];
  for (const entry of incoming) {
    const exists = merged.some(
      (h) => h.status === entry.status && h.created_at === entry.created_at
    );
    if (!exists) merged.push(entry);
  }
  merged.sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
  return merged;
}
