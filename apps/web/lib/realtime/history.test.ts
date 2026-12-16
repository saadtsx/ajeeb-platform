import { expect, it } from "vitest";
import { mergeHistoryEntries } from "./reconcile";

const row = (created_at: string, status = "delivered") => ({
  status, created_at, note: null,
});
const delivered = row("2026-01-01T00:00:00.123500Z");
const duplicate = row("2026-01-01T03:00:00.1235+03:00");
const earlier = row("2026-01-01T00:00:00.123499Z", "out_for_delivery");

it("sorts history even when two updates are a microsecond apart", () => {
  expect(mergeHistoryEntries([delivered], [earlier])).toEqual([earlier, delivered]);
});
it("deduplicates a Saudi offset and UTC representation of one event", () => {
  expect(mergeHistoryEntries([delivered], [duplicate])).toEqual([delivered]);
});
it("keeps distinct statuses at one instant and later repeats of a status", () => {
  const tie = { ...delivered, status: "accepted" };
  const later = row("2026-01-01T00:00:00.123501Z");
  const input = [tie, delivered];
  expect(mergeHistoryEntries(input, [later, later])).toEqual([tie, delivered, later]);
  expect(input).toEqual([tie, delivered]);
});
it("collapses repeated reconnects across a date boundary and preserves the first note", () => {
  const first = { ...row("2026-01-01T22:15:00Z"), note: "Received" };
  const copy = row("2026-01-02T01:15:00+03:00");
  expect(mergeHistoryEntries([first, copy], [copy])).toEqual([first]);
});

it("keeps malformed values separate and behind valid history", () => {
  const bad = row("not-a-date");
  expect(mergeHistoryEntries([bad], [delivered, bad, row("unknown")]))
    .toEqual([delivered, bad, row("unknown")]);
});

it("converges for all 720 arrival orders and seven snapshot boundaries", () => {
  const events = [
    row("2025-12-31T23:40:00Z", "placed"),
    row("2025-12-31T23:41:00Z", "accepted"),
    row("2025-12-31T23:43:00Z", "preparing"),
    earlier, delivered, duplicate,
  ];
  const expected = events.slice(0, 5).map(e => e.status);
  let runs = 0;
  function permute(prefix: typeof events, rest: typeof events) {
    if (rest.length) {
      rest.forEach((event, i) => permute([...prefix, event], rest.filter((_, j) => i !== j)));
      return;
    }
    for (let cut = 0; cut <= prefix.length; cut++) {
      const live = prefix.slice(0, cut).reduce(
        (history, event) => mergeHistoryEntries(history, [event]), [] as ReturnType<typeof mergeHistoryEntries>
      );
      const result = mergeHistoryEntries(live, prefix.slice(cut));
      expect(result.map(e => e.status)).toEqual(expected);
      runs++;
    }
  }
  permute([], events);
  expect(runs).toBe(5040);
});
