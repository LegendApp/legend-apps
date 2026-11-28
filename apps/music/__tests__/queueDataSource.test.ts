import type { DataSourceMutationBatch } from "@legendapp/list/react-native";
import { failOnReinsertedKeys } from "@legend-apps/runtime-utils/tests/reinsertedKeys";
import { localPlayerState$, queue$, queueControls, queueDataSource } from "../src/components/LocalAudioPlayer";
import { mapIndexThroughOperation } from "../src/hooks/usePlaylistSelection";
import type { LocalTrack } from "../src/systems/LocalMusicState";

function createTrack(id: string): LocalTrack {
    return {
        id,
        filePath: `/music/${id}.mp3`,
        fileName: `${id}.mp3`,
        title: `Track ${id}`,
        artist: "Test Artist",
        duration: "1:00",
    };
}

const ids = () => queue$.tracks.peek().map((track) => track.id);
const keys = () => Array.from({ length: queueDataSource.getLength() }, (_, index) => queueDataSource.getKey(index));

describe("queue dataSource", () => {
    let batches: DataSourceMutationBatch[];
    let unsubscribe: () => void;
    let unsubscribeInvariant: () => void;

    beforeEach(() => {
        queueControls.replace(["a", "b", "c", "d", "e"].map(createTrack), { playImmediately: false });
        localPlayerState$.currentIndex.set(-1);
        batches = [];
        unsubscribeInvariant = failOnReinsertedKeys(queueDataSource);
        unsubscribe = queueDataSource.subscribe((batch) => {
            // Each batch must arrive after the queue reached the state it describes.
            expect(queueDataSource.getLength()).toBe(batch.length);
            expect(queueDataSource.getRevision()).toBe(batch.revision);
            batches.push(batch);
        });
    });

    afterEach(() => {
        unsubscribe();
        unsubscribeInvariant();
        queueControls.clear();
    });

    it("publishes each queue edit as its exact operation and keeps selection on the same entries", () => {
        const startRevision = queueDataSource.getRevision();
        // Selected entries: b, d, e.
        const selectedEntries = [1, 3, 4].map((index) => queue$.tracks.peek()[index].queueEntryId);
        let selection = [1, 3, 4];
        const applyBatch = (batch: DataSourceMutationBatch) => {
            selection = selection
                .map((index) => batch.operations.reduce((mapped, op) => (mapped === -1 ? -1 : mapIndexThroughOperation(mapped, op)), index))
                .filter((index) => index !== -1);
        };

        queueControls.insertAt(1, [createTrack("x"), createTrack("y")]);
        queueControls.append(createTrack("z"));
        queueControls.reorder(0, 4);
        queueControls.remove([1, 3]);

        // Starting playback hydrates the current entry in place; those batches are update-preserve only.
        const structural = batches.filter((batch) => batch.operations[0].type !== "update");
        expect(batches.filter((batch) => !structural.includes(batch)).flatMap((batch) => batch.operations))
            .toEqual(expect.arrayContaining([expect.objectContaining({ type: "update", count: 1, layout: "preserve" })]));
        expect(structural.map((batch) => batch.operations)).toEqual([
            [{ type: "splice", index: 1, deleteCount: 0, insertCount: 2 }],
            [{ type: "splice", index: 7, deleteCount: 0, insertCount: 1 }],
            [{ type: "move", from: 0, to: 3, count: 1 }],
            [
                { type: "splice", index: 3, deleteCount: 1, insertCount: 0 },
                { type: "splice", index: 1, deleteCount: 1, insertCount: 0 },
            ],
        ]);
        expect(structural.map((batch) => [batch.previousLength, batch.length])).toEqual([[5, 7], [7, 8], [8, 8], [8, 6]]);
        expect(batches.map((batch) => batch.previousRevision)).toEqual(batches.map((_, offset) => startRevision + offset));

        // a x y b c d e z -> move a to 3 -> x y b a c d e z -> remove 1 (y), 3 (a)
        expect(ids()).toEqual(["x", "b", "c", "d", "e", "z"]);
        expect(keys()).toEqual(queue$.tracks.peek().map((track) => `queue-${track.queueEntryId}`));
        expect(queueDataSource.getItem(1)?.id).toBe("b");

        batches.forEach(applyBatch);
        expect(selection.map((index) => queue$.tracks.peek()[index].queueEntryId)).toEqual(selectedEntries);
    });

    it("drops a removed selection and publishes replace and clear as full splices", () => {
        queueControls.remove([2]);
        expect(mapIndexThroughOperation(2, batches[0].operations[0])).toBe(-1);
        expect(mapIndexThroughOperation(3, batches[0].operations[0])).toBe(2);

        queueControls.replace([createTrack("n")], { playImmediately: false });
        queueControls.clear();
        expect(batches.slice(1).filter((batch) => batch.operations[0].type !== "update").map((batch) => batch.operations)).toEqual([
            [{ type: "splice", index: 0, deleteCount: 4, insertCount: 1 }],
            [{ type: "splice", index: 0, deleteCount: 1, insertCount: 0 }],
        ]);
        expect(queueDataSource.getLength()).toBe(0);
    });

    it("maps moves in both directions like the reorder selection sync", () => {
        const down = { type: "move", from: 1, to: 3, count: 1 } as const;
        expect([0, 1, 2, 3, 4].map((index) => mapIndexThroughOperation(index, down))).toEqual([0, 3, 1, 2, 4]);
        const up = { type: "move", from: 3, to: 1, count: 1 } as const;
        expect([0, 1, 2, 3, 4].map((index) => mapIndexThroughOperation(index, up))).toEqual([0, 2, 3, 1, 4]);
    });
});
