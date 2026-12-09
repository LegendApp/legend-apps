module.exports = require("../../scripts/jest/spark.cjs")({
  rootDir: "../..",
  testMatch: [
    "<rootDir>/packages/markdown-document/src/**/*.test.ts",
    "<rootDir>/packages/markdown-document/src/**/*.test.tsx",
  ],
  setupFilesAfterEnv: ["<rootDir>/packages/markdown-document/jest.setup.cjs"],
  transform: {
    "MarkdownBlockRow\\.tsx$": [
      "babel-jest",
      {
        presets: ["module:@react-native/babel-preset"],
        plugins: [["babel-plugin-react-compiler", { target: "19" }]],
      },
    ],
    "^.+\\.(js|jsx|ts|tsx)$": [
      "babel-jest",
      {
        presets: ["module:@react-native/babel-preset"],
      },
    ],
  },
  transformIgnorePatterns: [
    "node_modules/(?!(react-native|@react-native|@react-native-community|@legendapp|pele)/)",
  ],
});
