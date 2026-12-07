import { createMarkdownCommentStore } from "../markdownComments";

jest.mock("../markdownStorage", () => ({ markdownStorage: {} }));

const passage = {
  blockIndex: 3, sourceHash: "fixture", markdown: "A **quote**.", renderedText: "A quote.",
  start: 2, end: 7, quote: "quote",
};

it("reloads comments from app storage and preserves the current thread if the next write fails", () => {
  const path = "/notes/one.md";
  let file: string | undefined;
  const storage = { list: () => [], read: () => file, write: jest.fn((_path: string, value: string) => { file = value; }) };
  const first = createMarkdownCommentStore(storage);
  first.add(path, passage, "Comment");
  const id = first.threads(path)[0]!.id;
  expect(first.threads(path)[0]?.passage).toBe(passage);
  first.reply(path, id, "Reply");
  first.setResolved(path, id, true);

  const restarted = createMarkdownCommentStore(storage);
  restarted.load();
  expect(restarted.threads(path)).toEqual([{ id, passage, comment: "Comment", replies: ["Reply"], resolved: true }]);
  expect(restarted.threads("/other/one.md")).toEqual([]);
  storage.write.mockImplementationOnce(() => { throw new Error("Write failed"); });
  expect(() => restarted.setResolved(path, id, false)).toThrow("Write failed");
  expect(restarted.threads(path)[0]?.resolved).toBe(true);
  restarted.setResolved(path, id, false);
  expect(JSON.parse(file!).byFilename[path][0].resolved).toBe(false);
});

it("saves a review batch atomically, retains attribution and reuses duplicate threads", () => {
  const path = "/notes/review.md";
  const finding = {
    editorialFocus: "clarity" as const, comment: "Describe the timeline.",
    passage: { blockIndex: 1, sourceHash: "review", markdown: "The timeline.", quote: "timeline", sourceQuote: true as const },
  };
  const second = { ...finding, comment: "Define the scope.", passage: { ...finding.passage, blockIndex: 2 } };
  let file: string | undefined;
  const storage = { list: () => [], read: () => file, write: jest.fn((_path: string, value: string) => { file = value; }) };
  const store = createMarkdownCommentStore(storage);
  store.add(path, passage, "Manual comment");
  storage.write.mockImplementationOnce(() => { throw new Error("Write failed"); });
  expect(() => store.addEditorialReview(path, [finding, second])).toThrow("Write failed");
  expect(store.threads(path)).toHaveLength(1);
  expect(store.addEditorialReview(path, [finding, finding, second])).toBe(2);
  expect(storage.write).toHaveBeenCalledTimes(3);

  const restarted = createMarkdownCommentStore(storage);
  restarted.load();
  expect(restarted.threads(path)).toEqual([
    expect.objectContaining({ id: 1, comment: "Manual comment" }),
    { ...finding, id: 2, replies: [], resolved: false },
    { ...second, id: 3, replies: [], resolved: false },
  ]);
  expect(restarted.addEditorialReview(path, [finding, second])).toBe(2);
  expect(storage.write).toHaveBeenCalledTimes(3);
  expect(restarted.addEditorialReview("/other/review.md", [finding])).toBe(4);
});
