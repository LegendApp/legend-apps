export type Platform = "macos" | "ios" | "android";

export type MacOSReleaseArch = "arm" | "x86";

export type MacOSDocumentType = {
  name: string;
  role?: "Editor" | "Viewer" | "Shell" | "None";
  extensions?: string[];
  contentTypes?: string[];
  iconFile?: string;
  handlerRank?: "Owner" | "Default" | "Alternate" | "None";
};

export type MacOSReleaseMetadata = {
  sparkle: {
    publicEdKey: string;
    signingAccount?: string;
    feedPath?: string;
  };
};

export type AppManifest = {
  id: string;
  displayName: string;
  platforms: Platform[];
  bundleIds: {
    ios: string;
    macos: string;
  };
  androidPackage: string;
  expoModules?: Partial<Record<Platform, boolean>>;
  hostWindow?: {
    macos?: {
      hidden?: boolean;
      windowless?: boolean;
      startupBackgroundColors?: {
        dark: string;
        light: string;
      };
    };
  };
  nativeModules: Record<Platform, string[]>;
  recentDocuments?: { macos?: boolean };
  documentTypes?: {
    macos?: MacOSDocumentType[];
  };
  urlSchemes?: {
    macos?: string[];
  };
  infoPlist?: {
    macos?: Record<string, string | string[]>;
  };
  signing?: {
    macos?: {
      developmentTeam?: string;
    };
  };
  release?: {
    macos?: MacOSReleaseMetadata;
  };
};

export type AppPackageMetadata = {
  version: string;
};

export type NativePackage = {
  name: string;
  root: string;
  platforms: Platform[];
};
