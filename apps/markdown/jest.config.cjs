module.exports = require("../../scripts/jest/spark.cjs")({
  rootDir: "../..",
  testEnvironmentOptions: { customExportConditions: ["react-native"] },
  modulePathIgnorePatterns: ["<rootDir>/shell/.legend/"],
  testMatch: [
    "<rootDir>/apps/markdown/src/**/*.test.ts",
    "<rootDir>/apps/markdown/src/**/*.test.tsx",
  ],
  moduleNameMapper: {
    "^@gorhom/portal$": "<rootDir>/apps/markdown/jest/gorhomPortalMock.cjs",
    "^@legend-apps/workspace/file-search$": "<rootDir>/packages/workspace/src/WorkspaceFileSearch.tsx",
    "^@legend-apps/workspace/menu-items$": "<rootDir>/packages/workspace/src/menuItems.ts",
    "^@legend-apps/runtime-utils/src/sha256$": "<rootDir>/packages/runtime-utils/src/sha256.ts",
    "^@legend-apps/(.*)$": "<rootDir>/packages/$1/src",
    "^react-native$": "<rootDir>/apps/markdown/jest/reactNativeMock.cjs",
    "^uniwind$": "<rootDir>/apps/markdown/jest/uniwindMock.cjs",
  },
  setupFilesAfterEnv: ["<rootDir>/apps/markdown/jest.setup.cjs"],
  transform: {
    "^.+\\.(js|jsx|ts|tsx)$": [
      "babel-jest",
      {
        presets: ["module:@react-native/babel-preset"],
      },
    ],
  },
  transformIgnorePatterns: [
    "node_modules/(?!(react-native|@react-native|@react-native-community|@legendapp)/)",
  ],
});
