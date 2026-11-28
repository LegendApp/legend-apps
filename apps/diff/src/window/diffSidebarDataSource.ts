import type { DiffFileSummary } from "@legend-apps/diff-parser";
import type { DataSourceMutationBatch, DataSourceOperation, LegendListDataSource } from "@legendapp/list/react-native";
import { getDirectoryPath } from "../viewer/diffFilePresentation";
import type { DiffSidebarEntry } from "./diffWindowTypes";

type MutationListener = (batch: DataSourceMutationBatch) => void;
type FolderEntry = Extract<DiffSidebarEntry, { type: "folder" }>;
type FileEntry = Extract<DiffSidebarEntry, { type: "file" }>;

// A folder row followed by its consecutive files. The same folder title can start more than one
// group, so a folder key includes its first file's path.
type FolderGroup = {
  folder: FolderEntry;
  files: FileEntry[];
  outputStart: number;
};

function getOutputCount(group: FolderGroup) {
  return 1 + (group.folder.collapsed ? 0 : group.files.length);
}

function createGroups(files: readonly DiffFileSummary[], collapsedFolders: ReadonlySet<string>) {
  const groups: FolderGroup[] = [];
  let outputStart = 0;
  let group: FolderGroup | undefined;
  for (const file of files) {
    const title = getDirectoryPath(file.path) || "Files";
    if (group?.folder.title !== title) {
      if (group) {
        outputStart += getOutputCount(group);
      }
      group = {
        folder: { collapsed: collapsedFolders.has(title), id: `folder:${title}:${file.path}`, title, type: "folder" },
        files: [],
        outputStart,
      };
      groups.push(group);
    }
    group.files.push({ file, id: `file:${file.path}`, type: "file" });
  }
  return groups;
}

export class DiffSidebarDataSource implements LegendListDataSource<DiffSidebarEntry> {
  private readonly listeners = new Set<MutationListener>();
  private collapsedFolders: ReadonlySet<string>;
  private files: readonly DiffFileSummary[];
  private groups: FolderGroup[];
  private revision = 0;

  constructor(files: readonly DiffFileSummary[], collapsedFolders: ReadonlySet<string>) {
    this.collapsedFolders = collapsedFolders;
    this.files = files;
    this.groups = createGroups(files, collapsedFolders);
  }

  getLength() {
    const last = this.groups[this.groups.length - 1];
    return last ? last.outputStart + getOutputCount(last) : 0;
  }

  getItem(index: number): DiffSidebarEntry | undefined {
    let low = 0;
    let high = this.groups.length;
    while (low < high) {
      const middle = low + Math.floor((high - low) / 2);
      const group = this.groups[middle];
      if (index < group.outputStart) {
        high = middle;
      } else if (index >= group.outputStart + getOutputCount(group)) {
        low = middle + 1;
      } else {
        return index === group.outputStart ? group.folder : group.files[index - group.outputStart - 1];
      }
    }
    return undefined;
  }

  getKey(index: number) {
    return this.getItem(index)?.id ?? `sidebar:missing:${index}`;
  }

  getRevision() {
    return this.revision;
  }

  subscribe(listener: MutationListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  update(files: readonly DiffFileSummary[], collapsedFolders: ReadonlySet<string>) {
    const previousLength = this.getLength();
    const previousCollapsedFolders = this.collapsedFolders;
    this.collapsedFolders = collapsedFolders;
    if (files !== this.files) {
      // A new file list can regroup any folder; rows have fixed heights, so replacing them is exact.
      this.files = files;
      this.groups = createGroups(files, collapsedFolders);
      if (previousLength > 0 || this.getLength() > 0) {
        this.publish(previousLength, [{ type: "splice", index: 0, deleteCount: previousLength, insertCount: this.getLength() }]);
      }
    } else if (collapsedFolders !== previousCollapsedFolders) {
      this.applyFolderCollapse(previousLength, collapsedFolders);
    }
  }

  private applyFolderCollapse(previousLength: number, collapsedFolders: ReadonlySet<string>) {
    const operations: DataSourceOperation[] = [];
    let outputStart = 0;
    for (const group of this.groups) {
      group.outputStart = outputStart;
      const collapsed = collapsedFolders.has(group.folder.title);
      if (collapsed !== group.folder.collapsed) {
        group.folder = { ...group.folder, collapsed };
        operations.push(
          { type: "update", index: outputStart, count: 1, layout: "preserve" },
          {
            type: "splice",
            index: outputStart + 1,
            deleteCount: collapsed ? group.files.length : 0,
            insertCount: collapsed ? 0 : group.files.length,
          },
        );
      }
      outputStart += getOutputCount(group);
    }
    this.publish(previousLength, operations);
  }

  private publish(previousLength: number, operations: DataSourceOperation[]) {
    if (operations.length > 0) {
      const previousRevision = this.revision;
      this.revision += 1;
      const batch: DataSourceMutationBatch = {
        previousRevision,
        revision: this.revision,
        previousLength,
        length: this.getLength(),
        operations,
      };
      this.listeners.forEach((listener) => listener(batch));
    }
  }
}
