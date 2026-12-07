import { readText, watch } from "@legendapp/spark/files";
import { ownRegistration } from "@legend-apps/runtime-utils";
import { listWorkspaceDirectory, type IgnoreScope } from "@legend-apps/workspace";
import { useEffect, useState } from "react";
import { VaultLinkIndex } from "./markdownLinkIndex";
import { isMarkdownPath } from "./markdownFiles";

const readBatchSize = 32;

/** Walks the vault with the sidebar's listing rules and reads every Markdown note, a batch at a time. */
export async function scanVault(root: string, isCancelled: () => boolean = () => false) {
  const index = new VaultLinkIndex(root);
  const files: string[] = [];
  const queue: { directory: string; parentScopes: IgnoreScope[] }[] = [{ directory: root, parentScopes: [] }];
  while (queue.length > 0 && !isCancelled()) {
    const { directory, parentScopes } = queue.shift()!;
    const listing = await listWorkspaceDirectory(directory, parentScopes).catch(() => null);
    if (!listing) continue;
    for (const entry of listing.entries) {
      if (entry.isDirectory) queue.push({ directory: entry.path, parentScopes: listing.scopes });
      else if (isMarkdownPath(entry.path)) files.push(entry.path);
    }
  }
  for (let start = 0; start < files.length && !isCancelled(); start += readBatchSize) {
    const batch = files.slice(start, start + readBatchSize);
    const texts = await Promise.all(batch.map(path => readText(path).catch(() => null)));
    batch.forEach((path, i) => { if (texts[i] !== null) index.set(path, texts[i]); });
  }
  return index;
}

/** Indexes the vault and refreshes it when Spark invalidates the watched root. */
export function useVaultLinkIndex(root: string | null, onError: (error: unknown) => void) {
  const [state, setState] = useState<{ root: string; index: VaultLinkIndex } | null>(null);
  useEffect(() => {
    setState(null);
    if (!root) return;

    let active = true;
    let scanning = false;
    let invalidated = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => { void refresh(); }, 150);
    };
    const refresh = async () => {
      if (!active || scanning) return;
      scanning = true;
      invalidated = false;
      try {
        const index = await scanVault(root, () => !active);
        if (active) setState({ root, index });
      } catch (error) {
        if (active) onError(error);
      } finally {
        scanning = false;
        if (active && invalidated) schedule();
      }
    };
    const subscription = ownRegistration(watch(root, () => {
      if (!active) return;
      invalidated = true;
      schedule();
    }, { recursive: true }), onError);
    // Read even if live updates are unavailable. A successful registration closes the initial scan race.
    void subscription.ready.then(refresh, refresh);
    return () => {
      active = false;
      clearTimeout(timeout);
      void subscription.remove().catch(() => {});
    };
  }, [onError, root]);
  return state?.root === root ? state : { index: null };
}
