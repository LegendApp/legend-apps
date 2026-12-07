import type { DataSourceMutationBatch, DataSourceOperation, LegendListDataSource } from "@legendapp/list/react-native";
import type { Observable } from "@legendapp/state";
import type { QueuedTrack } from "./LocalAudioPlayer";

/** Reads the queue observable by index; queue writers publish the operation they applied. */
export class QueueDataSource implements LegendListDataSource<QueuedTrack> {
    private readonly listeners = new Set<(batch: DataSourceMutationBatch) => void>();
    private revision = 0;

    constructor(private readonly tracks$: Observable<QueuedTrack[]>) {}

    getItem(index: number) {
        return this.tracks$.peek()[index];
    }

    getKey(index: number) {
        return `queue-${this.tracks$.peek()[index].queueEntryId}`;
    }

    getLength() {
        return this.tracks$.peek().length;
    }

    getRevision() {
        return this.revision;
    }

    subscribe(listener: (batch: DataSourceMutationBatch) => void) {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    publish(previousLength: number, operations: DataSourceOperation[]) {
        const previousRevision = this.revision;
        this.revision += 1;
        const batch: DataSourceMutationBatch = {
            length: this.getLength(),
            operations,
            previousLength,
            previousRevision,
            revision: this.revision,
        };
        this.listeners.forEach((listener) => listener(batch));
    }
}
