import { expect, test } from "bun:test";
import { failOnReinsertedKeys } from "@legend-apps/runtime-utils/tests/reinsertedKeys";
const { deletePhoto, photosDataSource, setPhotos, state$ } = await import("../src/systems/State");

const photo = (id) => ({ id, name: `${id}.jpg`, path: `/p/${id}.jpg` });
const keys = () => Array.from({ length: photosDataSource.getLength() }, (_, i) => photosDataSource.getKey(i));
const record = () => {
  const batches = [];
  const unsubscribeInvariant = failOnReinsertedKeys(photosDataSource);
  const unsubscribe = photosDataSource.subscribe((batch) => {
    // Storage must already be readable when the batch arrives.
    expect(photosDataSource.getLength()).toBe(batch.length);
    expect(photosDataSource.getRevision()).toBe(batch.revision);
    batches.push(batch);
  });
  return { batches, unsubscribe: () => { unsubscribe(); unsubscribeInvariant(); } };
};

test("folder changes and reloads publish a reset over state$.photos", () => {
  const { batches, unsubscribe } = record();
  const revision = photosDataSource.getRevision();
  setPhotos([photo("a"), photo("b"), photo("c")]);
  setPhotos([photo("b"), photo("c"), photo("d")]);
  setPhotos([]);
  setPhotos([photo("x"), photo("y")]);
  unsubscribe();
  expect(keys()).toEqual(["x", "y"]);
  expect(photosDataSource.getItem(1)).toBe(state$.photos.peek()[1]);
  expect(batches.map((b) => [b.previousRevision, b.revision, b.previousLength, b.length, b.operations])).toEqual([
    [revision, revision + 1, 0, 3, [{ type: "reset" }]],
    [revision + 1, revision + 2, 3, 3, [{ type: "reset" }]],
    [revision + 2, revision + 3, 3, 0, [{ type: "reset" }]],
    [revision + 3, revision + 4, 0, 2, [{ type: "reset" }]],
  ]);
});

test.each([
  ["at the selection", 2, 2, 2, "d"],
  ["the selected last photo", 4, 4, 3, "d"],
])("deleting %s splices one row and selects the next photo", (_, deleteIndex, selected, nextSelected, nextSelectedId) => {
  setPhotos(["a", "b", "c", "d", "e"].map(photo));
  state$.selectedPhotoIndex.set(selected);
  const { batches, unsubscribe } = record();
  deletePhoto(["a", "b", "c", "d", "e"][deleteIndex]);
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
  deletePhoto("a");
  expect(photosDataSource.getLength()).toBe(0);
  expect(state$.selectedPhotoIndex.peek()).toBe(-1);
});

test("a confirmation that outlived its folder publishes nothing", () => {
  setPhotos([photo("first/a"), photo("first/b")]);
  state$.selectedPhotoIndex.set(1);
  const confirmedId = state$.selectedPhoto.peek().id;
  setPhotos([photo("second/a")]);
  const { batches, unsubscribe } = record();
  deletePhoto(confirmedId);
  unsubscribe();
  expect(batches).toEqual([]);
  expect(keys()).toEqual(["second/a"]);
});

test("a confirmation deletes its photo after the selection moved", () => {
  setPhotos(["a", "b", "c", "d"].map(photo));
  state$.selectedPhotoIndex.set(1);
  const confirmedId = state$.selectedPhoto.peek().id;
  state$.selectedPhotoIndex.set(3);
  const { batches, unsubscribe } = record();
  deletePhoto(confirmedId);
  unsubscribe();
  expect(batches.map((b) => [b.previousLength, b.length, b.operations])).toEqual([
    [4, 3, [{ type: "splice", index: 1, deleteCount: 1, insertCount: 0 }]],
  ]);
  expect(keys()).toEqual(["a", "c", "d"]);
  expect(photosDataSource.getKey(state$.selectedPhotoIndex.peek())).toBe("d");
});
