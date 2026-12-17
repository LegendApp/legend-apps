import { list, listEntries, readText, stat } from "@legendapp/spark/files";
import { alwaysIgnoredNames, isIgnored, parseGitignore, type IgnoreScope } from "./gitignore";

export type WorkspaceEntry = { isDirectory: boolean; name: string; path: string };
export type DirectoryListing = { entries: WorkspaceEntry[]; scopes: IgnoreScope[] };
export type WorkspaceTreeRow = WorkspaceEntry & { depth: number; expanded: boolean; parent: string | null };

export function findWorkspaceRoot(folders: readonly string[], path: string) {
  const root = folders.map(folder => folder.replace(/\/+$/, ""))
    .filter(folder => path.startsWith(`${folder}/`))
    .sort((a, b) => b.length - a.length)[0];
  return root === "" ? "/" : root;
}

export function getPathName(path: string) {
  return path.slice(path.lastIndexOf("/") + 1) || path;
}

function compareEntries(a: WorkspaceEntry, b: WorkspaceEntry) {
  return a.isDirectory === b.isDirectory ? a.name.localeCompare(b.name) : a.isDirectory ? -1 : 1;
}

/** Children with their link-preserving types, so symlinks stay leaves and a link cycle cannot recurse. */
async function listChildren(directory: string): Promise<WorkspaceEntry[]> {
  try {
    // One native call on macOS instead of a stat per child.
    return (await listEntries(directory)).flatMap(({ name, path, type }) => alwaysIgnoredNames.has(name) ? [] : [{ isDirectory: type === "directory", name, path }]);
  } catch (error) {
    // Other platforms, and hosts built before listEntries ("Unknown filesystem operation"), use list and stat.
    const code = (error as { code?: unknown } | null)?.code;
    if (code !== "E_UNSUPPORTED_PLATFORM" && code !== "E_INVALID_ARGUMENT") throw error;
  }
  const children = (await list(directory)).filter(({ name }) => !alwaysIgnoredNames.has(name));
  const entries = await Promise.all(children.map(({ name, path }) => stat(path).then(
    ({ type }) => [{ isDirectory: type === "directory", name, path }],
    // Gone since the listing, as an atomic save's temporary file is.
    (error: unknown) => { if (isNotFoundError(error)) return []; throw error; },
  )));
  return entries.flat();
}

/** Lists one directory, hiding ignored entries. Pass the parent's scopes so nested .gitignore files combine. */
export async function listWorkspaceDirectory(directory: string, parentScopes: readonly IgnoreScope[] = []): Promise<DirectoryListing> {
  const children = await listChildren(directory);
  const gitignore = children.find(({ name }) => name === ".gitignore");
  const rules = gitignore ? parseGitignore(await readText(gitignore.path).catch(() => "")) : [];
  const scopes = rules.length > 0 ? [...parentScopes, { base: directory, rules }] : [...parentScopes];
  return { entries: children.filter(entry => !isIgnored(scopes, entry.path, entry.isDirectory)).sort(compareEntries), scopes };
}

export function isNotFoundError(error: unknown) {
  return (error as { code?: unknown } | null)?.code === "E_NOT_FOUND";
}

/** Whether two listings show the same entries under the same ignore rules. */
export function isSameListing(a: DirectoryListing, b: DirectoryListing) {
  const serialize = (listing: DirectoryListing) => JSON.stringify(listing, (_key, value) => value instanceof RegExp ? value.source : value);
  return serialize(a) === serialize(b);
}

export function flattenWorkspaceTree(
  roots: readonly WorkspaceEntry[],
  listings: ReadonlyMap<string, DirectoryListing>,
  expanded: ReadonlySet<string>,
  showHiddenFiles = true,
) {
  const rows: WorkspaceTreeRow[] = [];
  const seen = new Set<string>();
  const visit = (entry: WorkspaceEntry, depth: number, parent: string | null) => {
    if (!showHiddenFiles && parent !== null && entry.name.startsWith(".")) return;
    if (seen.has(entry.path)) return;
    seen.add(entry.path);
    const isExpanded = entry.isDirectory && expanded.has(entry.path);
    rows.push({ ...entry, depth, expanded: isExpanded, parent });
    if (isExpanded) for (const child of listings.get(entry.path)?.entries ?? []) visit(child, depth + 1, entry.path);
  };
  for (const root of roots) visit(root, 0, null);
  return rows;
}

/** Every file under the folders, including nested and collapsed folders, subject to ignore rules. */
export async function listWorkspaceFiles(folders: readonly string[], onError: (error: unknown) => void): Promise<string[]> {
  const files = new Set<string>();
  const visit = async (directory: string, scopes: readonly IgnoreScope[]): Promise<void> => {
    const listing = await listWorkspaceDirectory(directory, scopes).catch((error: unknown) => { onError(error); return undefined; });
    if (!listing) return;
    await Promise.all(listing.entries.map(entry => entry.isDirectory ? visit(entry.path, listing.scopes) : void files.add(entry.path)));
  };
  await Promise.all(folders.map(folder => visit(folder, [])));
  return [...files];
}
