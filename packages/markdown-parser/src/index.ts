import { NitroModules } from "react-native-nitro-modules";
import type { MarkdownParser } from "./MarkdownParser.nitro";

export type MarkdownFileLoadOptions = Readonly<{
  initialBlockCount?: number;
  editableLines?: boolean;
}>;

const DEFAULT_INITIAL_BLOCK_COUNT = 64;

let markdownParser: MarkdownParser | undefined;

function getMarkdownParser() {
  markdownParser ??= NitroModules.createHybridObject<MarkdownParser>("MarkdownParser");
  return markdownParser;
}

export function resolveMarkdownFilePath(filePath: string) {
  return getMarkdownParser().resolveFilePath(filePath);
}

export function renameMarkdownFilePath(from: string, to: string, expectedIdentity: string) {
  getMarkdownParser().renameFile(from, to, expectedIdentity);
}

export function loadMarkdownFile(filePath: string, options: MarkdownFileLoadOptions = {}) {
  return getMarkdownParser().loadMarkdownFile(filePath, options.initialBlockCount ?? DEFAULT_INITIAL_BLOCK_COUNT, options.editableLines ?? false);
}

export function createMarkdownDocument(markdown = "", options: MarkdownFileLoadOptions = {}) {
  return getMarkdownParser().createMarkdownDocument(markdown, options.initialBlockCount ?? DEFAULT_INITIAL_BLOCK_COUNT, options.editableLines ?? false);
}

export type {
  MarkdownDocument,
  MarkdownDocumentTiming,
  MarkdownDocumentContent,
  MarkdownBlockMetadata,
  MarkdownChangedRange,
  MarkdownFileLoadResult,
  MarkdownRenderBlock,
  MarkdownTransaction,
  MarkdownTransactionResult,
} from "./MarkdownParser.nitro";
