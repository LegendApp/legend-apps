import { serveCodeBlockGrammarRequests } from "@legend-apps/syntax-parser";

// Before any code block renders: blocks request missing grammars as they draw.
serveCodeBlockGrammarRequests();

export { App, default } from "./App";
