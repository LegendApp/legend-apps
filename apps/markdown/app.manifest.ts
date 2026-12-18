import type { AppManifest } from "../../scripts/lib/types";

const manifest = {
  id: "markdown",
  displayName: "Legend Markdown",
  platforms: ["macos"],
  bundleIds: {
    ios: "so.legend.markdown",
    macos: "so.legend.markdown.macos",
  },
  androidPackage: "so.legend.markdown",
  expoModules: {
    macos: false,
  },
  hostWindow: {
    macos: {
      hidden: true,
      windowless: true,
    },
  },
  recentDocuments: { macos: true },
  nativeModules: {
    macos: [
      "@legend-apps/storage",
      "@legendapp/spark/app",
      "@legendapp/spark/links",
      "@legendapp/spark/ui",
      "@legendapp/spark/updates",
      "@legendapp/spark/context-menu",
      "@legendapp/spark/dialogs",
      "@legendapp/spark/drag-drop",
      "@legendapp/spark/files",
      "@legendapp/spark/shortcuts",
      "@legendapp/list-synchronous-scroll",
      "@legend-apps/markdown-block-editor",
      "@legend-apps/markdown-parser",
      "@legend-apps/syntax-parser",
      "@legendapp/spark/menus",
      "@legendapp/spark/processes",
      "@legendapp/spark/windows",
      "react-native-enriched-markdown",
      "@legendapp/spark/fff",
      "react-native-webview",
    ],
    ios: [],
    android: [],
  },
  documentTypes: {
    macos: [
      {
        name: "Markdown text file",
        role: "Editor",
        extensions: ["md", "markdown", "mdown", "mkd", "mdx"],
        contentTypes: ["net.daringfireball.markdown"],
      },
    ],
  },
  release: {
    macos: {
      sparkle: {
        signingAccount: "so.legend.markdown.macos",
        publicEdKey: "w6CKxXs6Mkd3kKUFFGy0oNuCwGZlHwpmqXydFRNmFzk=",
      },
    },
  },
} satisfies AppManifest;

export default manifest;
