import NativeStorage from "@legend-apps/storage/src/NativeStorage";

export async function stageMarkdownQuitChanges(sessionFile: string, snapshot: string, drafts: string[]) {
  if (!await NativeStorage.stageApplicationSupportQuitChanges(sessionFile, snapshot, drafts)) {
    throw new Error("Could not stage the Markdown window session.");
  }
}

export async function clearMarkdownQuitChanges() {
  await NativeStorage.stageApplicationSupportQuitChanges("", null, []);
}
