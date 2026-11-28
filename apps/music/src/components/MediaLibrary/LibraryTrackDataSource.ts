import type {
    DataSourceMutationBatch,
    DataSourceOperation,
    LegendListDataSource,
} from "@legendapp/list/react-native";

type MutationListener = (batch: DataSourceMutationBatch) => void;

// Reads the derived library view's track IDs in place. The view is rebuilt as a whole by
// filter, sort and view changes, so a new ID order publishes a replace; the same order means
// only row metadata changed and rerenders the rows with their layout kept.
export class LibraryTrackDataSource implements LegendListDataSource<string> {
    private readonly listeners = new Set<MutationListener>();
    private revision = 0;

    constructor(private trackIds: readonly string[]) {}

    getLength() {
        return this.trackIds.length;
    }

    getItem(index: number) {
        return this.trackIds[index];
    }

    getKey(index: number) {
        return this.trackIds[index];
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

    setTrackIds(trackIds: readonly string[]) {
        const previous = this.trackIds;
        if (previous === trackIds) {
            return;
        }
        this.trackIds = trackIds;
        const sameOrder = previous.length === trackIds.length && previous.every((id, index) => id === trackIds[index]);
        if (sameOrder && trackIds.length === 0) {
            return;
        }
        const operation: DataSourceOperation = sameOrder
            ? { type: "update", index: 0, count: trackIds.length, layout: "preserve" }
            : { type: "splice", index: 0, deleteCount: previous.length, insertCount: trackIds.length };
        const previousRevision = this.revision;
        this.revision += 1;
        const batch: DataSourceMutationBatch = {
            length: trackIds.length,
            operations: [operation],
            previousLength: previous.length,
            previousRevision,
            revision: this.revision,
        };
        this.listeners.forEach((listener) => listener(batch));
    }
}
