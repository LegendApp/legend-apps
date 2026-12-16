// Only used for typechecking with the published Spark 0.0.8, where the command is hidden.
// Remove with the Metro fallback once the pinned SDK ships fff.
export interface FileFinder {
  waitForIndexReady(timeout: number): Promise<boolean>;
  multiGrep(options: {
    patterns: string[];
    cursor: number;
    pageSize: number;
    timeBudgetMs: number;
    enforceTimeBudget: boolean;
  }): Promise<{
    items: {
      byteOffset: number;
      col: number;
      isBinary: boolean;
      lineContent: string;
      lineNumber: number;
      relativePath: string;
    }[];
    nextCursor?: number;
  }>;
  cancelSearches(): void;
  close(): Promise<void>;
}

export const FileFinder: {
  create(options: { basePath: string; followSymlinks: boolean }): Promise<FileFinder>;
};
