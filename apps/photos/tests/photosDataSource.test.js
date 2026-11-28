import { expect, test } from "bun:test";
const { deletePhoto, photosDataSource, setPhotos, state$ } = await import("../src/systems/State");

const photo = (id) => ({ id, name: `${id}.jpg`, path: `/p/${id}.jpg` });
const keys = () => Array.from({ length: photosDataSource.getLength() }, (_, i) => photosDataSource.getKey(i));
const record = () => {
  const batches = [];
  const unsubscribe = photosDataSource.subscribe((batch) => {
    // Storage must already be readable when the batch arrives.
    expect(photosDataSource.getLength()).toBe(batch.length);
    expect(photosDataSource.getRevision()).toBe(batch.revision);
    batches.push(batch);
  });
  return { batches, unsubscribe };
};

test("folder changes publish a full replace over state$.photos", () => {
  const { batches, unsubscribe } = record();
  const revision = photosDataSource.getRevision();
  setPhotos([photo("a"), photo("b"), photo("c")]);
  setPhotos([]);
  setPhotos([photo("x"), photo("y")]);
  unsubscribe();
  expect(keys()).toEqual(["x", "y"]);
  expect(photosDataSource.getItem(1)).toBe(state$.photos.peek()[1]);
  expect(batches.map((b) => [b.previousRevision, b.revision, b.previousLength, b.length, b.operations])).toEqual([
    [revision, revision + 1, 0, 3, [{ type: "splice", index: 0, deleteCount: 0, insertCount: 3 }]],
    [revision + 1, revision + 2, 3, 0, [{ type: "splice", index: 0, deleteCount: 3, insertCount: 0 }]],
    [revision + 2, revision + 3, 0, 2, [{ type: "splice", index: 0, deleteCount: 0, insertCount: 2 }]],
  ]);
});

test.each([
  ["before the selection", 1, 3, 2, "d"],
  ["at the selection", 2, 2, 2, "d"],
  ["after the selection", 3, 2, 2, "c"],
  ["the selected last photo", 4, 4, 3, "d"],
])("deleting %s splices one row and keeps selection on the right photo", (_, deleteIndex, selected, nextSelected, nextSelectedId) => {
  setPhotos(["a", "b", "c", "d", "e"].map(photo));
  state$.selectedPhotoIndex.set(selected);
  const { batches, unsubscribe } = record();
  deletePhoto(deleteIndex);
  unsubscribe();
  expect(batches).toHaveLength(1);
  expect(batches[0]).toMatchObject({ previousLength: 5, length: 4, operations: [{ type: "splice", index: deleteIndex, deleteCount: 1, insertCount: 0 }] });
  expect(keys()).toEqual(["a", "b", "c", "d", "e"].filter((_, i) => i !== deleteIndex));
  expect(state$.selectedPhotoIndex.peek()).toBe(nextSelected);
  expect(photosDataSource.getKey(nextSelected)).toBe(nextSelectedId);
});

test("deleting the only photo clears selection", () => {
  setPhotos([photo("a")]);
  state$.selectedPhotoIndex.set(0);
  deletePhoto(0);
  expect(photosDataSource.getLength()).toBe(0);
  expect(state$.selectedPhotoIndex.peek()).toBe(-1);
});
