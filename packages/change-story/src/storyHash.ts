export { sha256 as storyHash } from "@legend-apps/runtime-utils/src/sha256";

export function normalizeStoryDiff(text: string) {
  return text.replace(/\r\n/g, "\n").replace(/\n*$/, "\n");
}
