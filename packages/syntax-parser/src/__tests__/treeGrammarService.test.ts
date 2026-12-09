import { NitroModules } from "react-native-nitro-modules";
import { serveCodeBlockGrammarRequests, treeGrammarManager } from "../treeGrammarService";

jest.mock("../grammarDownloads", () => ({
  createGrammarManager: () => ({ ensure: jest.fn() }),
  detectGrammar: jest.fn(),
  isKnownGrammar: (language: string) => language === "python",
  validateGrammarManifest: jest.fn(),
}));
jest.mock("../syntaxAssets", () => ({}));
jest.mock("react-native-nitro-modules", () => {
  const parser = { setGrammarRequestListener: jest.fn() };
  return { NitroModules: { createHybridObject: jest.fn(() => parser) } };
});

const parser = () => jest.mocked(NitroModules.createHybridObject).mock.results[0].value;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("code block grammar requests", () => {
  it("sets the native listener again after a failed download so a later render retries", async () => {
    jest.mocked(treeGrammarManager.ensure).mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    serveCodeBlockGrammarRequests();
    const listener = parser().setGrammarRequestListener.mock.calls[0][0];
    listener("python");
    await flush();
    expect(parser().setGrammarRequestListener).toHaveBeenCalledTimes(2);
    parser().setGrammarRequestListener.mock.calls[1][0]("python");
    await flush();
    expect(treeGrammarManager.ensure).toHaveBeenCalledTimes(2);
    expect(parser().setGrammarRequestListener).toHaveBeenCalledTimes(2);
  });
  it("ignores languages without a grammar pack", () => {
    jest.mocked(treeGrammarManager.ensure).mockClear();
    parser().setGrammarRequestListener.mock.calls[0][0]("mermaid");
    expect(treeGrammarManager.ensure).not.toHaveBeenCalled();
  });
});
