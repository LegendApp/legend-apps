import type { DataSourceMutationBatch, LegendListDataSource } from "@legendapp/list/react-native";
import { useLayoutEffect, useState } from "react";

type MutationListener = (batch: DataSourceMutationBatch) => void;

// Reads a list snapshot that its owner only ever replaces as a whole. Each replacement
// publishes a reset, so the list reconciles rows by key instead of receiving invented diffs.
export class SnapshotDataSource<T> implements LegendListDataSource<T> {
    private readonly listeners = new Set<MutationListener>();
    private revision = 0;

    constructor(
        private items: readonly T[],
        private readonly keyOf: (item: T) => string,
    ) {}

    getItem(index: number) {
        return this.items[index];
    }

    getKey(index: number) {
        return this.keyOf(this.items[index]);
    }

    getLength() {
        return this.items.length;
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

    replace(items: readonly T[]) {
        if (items === this.items) {
            return;
        }
        const previousLength = this.items.length;
        const previousRevision = this.revision;
        this.items = items;
        this.revision += 1;
        const batch: DataSourceMutationBatch = {
            length: items.length,
            operations: [{ type: "reset" }],
            previousLength,
            previousRevision,
            revision: this.revision,
        };
        this.listeners.forEach((listener) => listener(batch));
    }
}

export function useSnapshotDataSource<T>(items: readonly T[], keyOf: (item: T) => string) {
    const [source] = useState(() => new SnapshotDataSource(items, keyOf));
    useLayoutEffect(() => {
        source.replace(items);
    }, [items, source]);
    return source;
}
