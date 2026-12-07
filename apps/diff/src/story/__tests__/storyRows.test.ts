import type { DiffSideBySideProjection } from "@legend-apps/diff-parser";
import { mirrorDataSource } from "../../viewer/__tests__/dataSourceMirror";
import { buildStoryRows, nextStorySection, StoryRowsDataSource } from "../storyRows";
import { createStoryReviewStore } from "../storyReview";
import { fixtureInput, fixtureStory, memoryStorage } from "./storyFixtures";

it("orders sections, real hunk rows, compact lists and the mandatory uncovered group", () => {
  const input = fixtureInput();
  const model = buildStoryRows(fixtureStory(), input);
  expect(model.rows[0].type).toBe("section");
  expect(model.sections).toEqual([0]);
  expect(model.coverage).toEqual({ covered: 1, total: 3 });
  expect(model.rows.filter(row => row.type === "hunk").map(row => row.hunk.id)).toEqual(["h1", "h2", "h3"]);
  expect(model.rows.filter(row => row.type === "line").map(row => row.sourceIndex)).toEqual(input.hunks.flatMap(hunk => hunk.rows.map(row => row.index)));
  const last = model.rows.findIndex(row => row.type === "uncovered");
  expect(model.rows.slice(last).filter(row => row.type === "file").map(row => row.path)).toEqual(["src/a.ts", "generated/api.ts"]);
  expect(model.rows.slice(last).some(row => row.type === "section" || row.type === "list")).toBe(false);
});

it("shows only a partial range until expanded, while coverage counts the hunk once", () => {
  const story = fixtureStory([{ hunk: "h1", side: "new", startLine: 41, endLine: 41 }, { hunk: "h1" }]);
  const input = fixtureInput();
  const model = buildStoryRows(story, input);
  const start = model.rows.findIndex(row => row.key === "s1:0");
  expect(model.rows[start]).toMatchObject({ type: "hunk", partial: true, expanded: false });
  expect(model.rows[start + 1]).toMatchObject({ type: "line", sourceIndex: input.hunks[0].rows[2].index });
  expect(model.rows[start + 2].type).toBe("hunk");
  expect(model.coverage.covered).toBe(1);
  const expanded = buildStoryRows(story, input, { expanded: new Set(["s1:0"]) });
  expect(expanded.rows.filter(row => row.key.startsWith("s1:0:")).length).toBe(3);
});

it("maps partial ranges to native side-by-side items without duplicate paired lines", () => {
  const input = fixtureInput();
  const projection = {
    getSourceLocation: (index: number) => ({ listIndex: Math.floor(index / 2) }),
    getItemId: (index: number) => index + 100,
    getItem: (index: number) => ({ itemId: index, kind: "line", hunkStart: true }),
  } as unknown as DiffSideBySideProjection;
  const model = buildStoryRows(fixtureStory([{ hunk: "h1" }]), input, { projection });
  const lines = model.rows.filter(row => row.type === "line" && row.key.startsWith("s1:0:"));
  expect(lines).toHaveLength(2);
  expect(lines.every(row => row.type === "line" && row.item?.hunkStart === false)).toBe(true);
});

it("keeps full coverage explicit and metadata/binary files visible", () => {
  const input = fixtureInput();
  const story = fixtureStory(input.hunks.map(hunk => ({ hunk: hunk.id })));
  expect(buildStoryRows(story, input).rows.at(-1)).toMatchObject({ type: "uncovered", full: true });
  input.files.push({ file: { ...input.files[0].file, index: 9, path: "image.png", isBinary: true }, hunks: [], text: "", classification: "source" });
  const rows = buildStoryRows(story, input).rows;
  expect(rows.find(row => row.type === "uncovered")).toMatchObject({ full: false });
  expect(rows.at(-1)).toMatchObject({ type: "file", path: "image.png", note: "Binary file — no text hunks" });
});

it("persists review marks per diff hash across store recreation and supports unreview", () => {
  const storage = memoryStorage();
  const first = createStoryReviewStore(storage);
  first.setReviewed("sha256:one", "s1", true);
  first.setReviewed("sha256:one", "s1", true);
  const second = createStoryReviewStore(storage);
  second.load("sha256:one"); second.load("sha256:two");
  expect(second.reviewed$["sha256:one"].peek()).toEqual(["s1"]);
  expect(second.reviewed$["sha256:two"].peek()).toEqual([]);
  second.setReviewed("sha256:one", "s1", false);
  expect(second.reviewed$["sha256:one"].peek()).toEqual([]);
});

it("bounds section shortcut navigation", () => {
  expect(nextStorySection([0, 5], -1, 1)).toBe(0);
  expect(nextStorySection([0, 5], 0, 1)).toBe(1);
  expect(nextStorySection([0, 5], 1, 1)).toBe(1);
  expect(nextStorySection([0, 5], 0, -1)).toBe(0);
  expect(nextStorySection([], 0, 1)).toBe(-1);
});

it("splices only the toggled hunk's lines and shifts later section indexes", () => {
  const input = fixtureInput();
  const story = fixtureStory([{ hunk: "h1", side: "new", startLine: 41, endLine: 41 }]);
  story.sections.push({ id: "s2", title: "Later", description: "", refs: [{ hunk: "h2" }] });
  const source = new StoryRowsDataSource();
  const mirror = mirrorDataSource(source);

  source.replace({ story, input });
  const sections = [...source.getSectionListIndexes()];
  const hunkIndex = mirror.getKeys().indexOf("s1:0");
  expect(sections[0]).toBe(1);
  expect(mirror.getKeys()[sections[1]]).toBe("section:s2");

  source.toggleExpanded("s1:0");
  expect(source.getItem(hunkIndex)).toMatchObject({ type: "hunk", expanded: true });
  expect(mirror.getKeys()[source.getSectionListIndexes()[1]]).toBe("section:s2");
  expect(source.getSectionListIndexes()[1]).toBe(sections[1] + 2);

  source.toggleExpanded("s1:0");
  expect(source.getSectionListIndexes()).toEqual(sections);

  // Expanded context survives a new result for the same input, as when the view mode changes.
  source.toggleExpanded("s1:0");
  source.replace({ story, input });
  expect(source.getItem(hunkIndex)).toMatchObject({ type: "hunk", expanded: true });
  source.resetExpanded();
  source.replace(null);
  expect(mirror.getKeys()).toEqual(["header"]);

  // The partial range's line stays mounted while the rest of the hunk opens and closes around it.
  expect(mirror.getOperations().slice(0, 3)).toEqual([
    [{ type: "reset" }],
    [{ type: "update", index: hunkIndex, count: 1, layout: "preserve" }, { type: "splice", index: hunkIndex + 1, deleteCount: 0, insertCount: 2 }],
    [{ type: "update", index: hunkIndex, count: 1, layout: "preserve" }, { type: "splice", index: hunkIndex + 1, deleteCount: 2, insertCount: 0 }],
  ]);
});

it("keeps a mid-hunk partial line mounted while its hunk expands and collapses", () => {
  const source = new StoryRowsDataSource();
  const mirror = mirrorDataSource(source);
  source.replace({ story: fixtureStory([{ hunk: "h1", side: "old", startLine: 41, endLine: 41 }]), input: fixtureInput() });
  const hunkIndex = mirror.getKeys().indexOf("s1:0");
  const line = mirror.getKeys()[hunkIndex + 1];

  source.toggleExpanded("s1:0");
  expect(mirror.getKeys()[hunkIndex + 2]).toBe(line);
  source.toggleExpanded("s1:0");
  expect(mirror.getKeys()[hunkIndex + 1]).toBe(line);
  expect(mirror.getOperations().slice(1)).toEqual([
    [{ type: "update", index: hunkIndex, count: 1, layout: "preserve" }, { type: "splice", index: hunkIndex + 1, deleteCount: 0, insertCount: 1 }, { type: "splice", index: hunkIndex + 3, deleteCount: 0, insertCount: 1 }],
    [{ type: "update", index: hunkIndex, count: 1, layout: "preserve" }, { type: "splice", index: hunkIndex + 1, deleteCount: 1, insertCount: 0 }, { type: "splice", index: hunkIndex + 2, deleteCount: 1, insertCount: 0 }],
  ]);
});
