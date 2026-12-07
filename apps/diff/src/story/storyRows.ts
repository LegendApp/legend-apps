import type { DiffSideBySideProjection, DiffSideBySideProjectionItem } from "@legend-apps/diff-parser";
import type { DataSourceMutationBatch, DataSourceOperation, LegendListDataSource } from "@legendapp/list/react-native";
import { validateStory, type ChangeStory, type StoryRef } from "./storyContract";
import type { StoryHunk, StoryInput } from "./storyHunks";

export type StoryRow = { key: string } & (
  | { type: "section"; section: ChangeStory["sections"][number] }
  | { type: "hunk"; hunk: StoryHunk; ref: StoryRef; contextKey: string; expanded: boolean; partial: boolean }
  | { type: "line"; sourceIndex: number; item?: DiffSideBySideProjectionItem; listIndex?: number }
  | { type: "list"; title: string; items: string[] }
  | { type: "uncovered"; full: boolean }
  | { type: "file"; path: string; note?: string }
);

function createStoryLineRows(hunk: StoryHunk, ref: StoryRef, key: string, expanded: boolean, projection?: DiffSideBySideProjection) {
  const rows: StoryRow[] = [];
  const selected = ref.side !== undefined && !expanded ? hunk.rows.filter(row => {
    const line = ref.side === "old" ? row.oldLineNumber : row.newLineNumber;
    return line >= ref.startLine! && line <= ref.endLine!;
  }) : hunk.rows;
  if (projection) {
    const indexes = new Set(selected.map(row => projection.getSourceLocation(row.index).listIndex));
    for (const listIndex of [...indexes].sort((a, b) => a - b)) {
      const itemId = projection.getItemId(listIndex);
      const item = projection.getItem(itemId);
      rows.push({ type: "line", key: `${key}:${itemId}`, sourceIndex: itemId, listIndex, item: { ...item, hunkStart: false } });
    }
  } else for (const row of selected) rows.push({ type: "line", key: `${key}:${row.index}`, sourceIndex: row.index });
  return rows;
}

export function buildStoryRows(story: ChangeStory, input: StoryInput, options: {
  expanded?: ReadonlySet<string>; projection?: DiffSideBySideProjection;
} = {}) {
  const rows: StoryRow[] = [];
  const sections: number[] = [];
  const byId = new Map(input.hunks.map(hunk => [hunk.id, hunk]));
  const validation = validateStory(story, input.hunks);
  function appendRef(ref: StoryRef, key: string) {
    const hunk = byId.get(ref.hunk)!;
    const expanded = options.expanded?.has(key) ?? false;
    rows.push({ type: "hunk", key, hunk, ref, contextKey: key, expanded, partial: ref.side !== undefined },
      ...createStoryLineRows(hunk, ref, key, expanded, options.projection));
  }
  for (const section of validation.story.sections) {
    sections.push(rows.length);
    rows.push({ type: "section", key: `section:${section.id}`, section });
    section.refs.forEach((ref, index) => appendRef(ref, `${section.id}:${index}`));
  }
  const lists = [
    { title: "Behavior changes", items: story.behaviorChanges.map(item => `${item.change}\nBefore: ${item.before}\nNow: ${item.now}\nWhen: ${item.when}\nWhy: ${item.why}`) },
    { title: "Evidence", items: story.evidence.map(item => `${item.ran ? "Ran" : "Not run"}: ${item.text}`) },
    { title: "Not verified", items: story.notVerified },
    { title: "Decisions", items: story.decisions },
  ];
  for (const list of lists) if (list.items.length) rows.push({ type: "list", key: list.title, ...list });
  const withoutHunks = input.files.filter(file => !file.hunks.length);
  rows.push({ type: "uncovered", key: "uncovered", full: validation.uncovered.length === 0 && withoutHunks.length === 0 });
  for (const group of validation.uncovered) {
    rows.push({ type: "file", key: `uncovered:${group.file}`, path: group.file });
    group.hunkIds.forEach(hunk => appendRef({ hunk }, `uncovered:${hunk}`));
  }
  for (const { file } of withoutHunks) rows.push({ type: "file", key: `metadata:${file.index}`, path: file.path,
    note: file.isBinary ? "Binary file — no text hunks" : "Metadata-only change — no text hunks" });
  return { rows, sections, coverage: { covered: validation.coveredHunkIds.length, total: input.hunks.length } };
}

export function nextStorySection(sectionIndexes: readonly number[], current: number, direction: -1 | 1) {
  return sectionIndexes.length ? Math.max(0, Math.min(sectionIndexes.length - 1, current + direction)) : -1;
}

export type StoryListRow = StoryRow | { type: "header"; key: "header" };
const headerRow: StoryListRow = { type: "header", key: "header" };

// The story list: a pane header followed by the story rows. Section indexes are list indexes and
// move with every splice, so scrolling to a section stays correct after context expands.
export class StoryRowsDataSource implements LegendListDataSource<StoryListRow> {
  private readonly listeners = new Set<(batch: DataSourceMutationBatch) => void>();
  private expanded = new Set<string>();
  private projection: DiffSideBySideProjection | undefined;
  private revision = 0;
  private rows: StoryListRow[] = [headerRow];
  private sections: number[] = [];
  coverage: { covered: number; total: number } | null = null;

  getLength() { return this.rows.length; }
  getItem(index: number) { return this.rows[index]; }
  getKey(index: number) { return this.rows[index]?.key ?? `story:missing:${index}`; }
  getRevision() { return this.revision; }
  getSectionListIndexes(): readonly number[] { return this.sections; }

  subscribe(listener: (batch: DataSourceMutationBatch) => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  resetExpanded() { this.expanded = new Set(); }

  replace(model: { story: ChangeStory; input: StoryInput; projection?: DiffSideBySideProjection } | null) {
    const previousLength = this.rows.length;
    const built = model ? buildStoryRows(model.story, model.input, { expanded: this.expanded, projection: model.projection }) : null;
    this.projection = model?.projection;
    this.rows = [headerRow, ...(built?.rows ?? [])];
    this.sections = built?.sections.map(index => index + 1) ?? [];
    this.coverage = built?.coverage ?? null;
    // A rebuilt story can keep row keys at new positions, which only a reset reconciles.
    this.publish(previousLength, [{ type: "reset" }]);
  }

  toggleExpanded(contextKey: string) {
    const index = this.rows.findIndex(row => row.type === "hunk" && row.contextKey === contextKey);
    const row = this.rows[index];
    if (row?.type === "hunk") {
      const previousLength = this.rows.length;
      const expanded = !row.expanded;
      if (expanded) this.expanded.add(contextKey); else this.expanded.delete(contextKey);
      let lineCount = 0;
      while (this.rows[index + 1 + lineCount]?.type === "line") lineCount += 1;
      const previousLines = this.rows.slice(index + 1, index + 1 + lineCount);
      const lines = createStoryLineRows(row.hunk, row.ref, row.key, expanded, this.projection);
      this.rows.splice(index, 1 + lineCount, { ...row, expanded }, ...lines);
      // The partial range's lines are a subsequence of the full hunk's, so each line in both keeps its row.
      const [all, kept] = expanded ? [lines, previousLines] : [previousLines, lines];
      const keptKeys = new Set(kept.map(line => line.key));
      const operations: DataSourceOperation[] = [{ type: "update", index, count: 1, layout: "preserve" }];
      let at = index + 1;
      for (const line of all) {
        if (keptKeys.has(line.key)) { at += 1; continue; }
        const last = operations.at(-1)!;
        if (last.type === "splice" && last.index + last.insertCount === at) {
          if (expanded) last.insertCount += 1; else last.deleteCount += 1;
        } else operations.push({ type: "splice", index: at, deleteCount: expanded ? 0 : 1, insertCount: expanded ? 1 : 0 });
        if (expanded) at += 1;
      }
      this.sections = this.sections.map(section => section > index ? section + lines.length - lineCount : section);
      this.publish(previousLength, operations);
    }
  }

  private publish(previousLength: number, operations: DataSourceOperation[]) {
    const previousRevision = this.revision;
    this.revision += 1;
    const batch: DataSourceMutationBatch = { previousRevision, revision: this.revision, previousLength, length: this.rows.length, operations };
    this.listeners.forEach(listener => listener(batch));
  }
}
