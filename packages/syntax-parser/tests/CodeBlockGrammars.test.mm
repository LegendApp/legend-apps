// react-native-enriched-markdown's host-grammar highlighter, through this package's bridge.
#include "../cpp/GrammarInstaller.hpp"
#include "CodeBlockHighlighter.hpp"
#include <cassert>
#include <iostream>
#include <vector>

using namespace margelo::nitro::legendapps::syntaxparser;
using Markdown::HighlightTokenType;

static bool has(const std::vector<Markdown::HighlightToken>& tokens, const std::u16string& code, const std::u16string& text, HighlightTokenType type) {
  const auto at = code.find(text);
  for (const auto& token : tokens) if (token.start == at && token.end == at + text.size() && token.type == type) return true;
  return false;
}

int main() {
  std::vector<std::string> requests;
  setCodeBlockGrammarRequestListener([&](const std::string& language) { requests.push_back(language); });

  // UTF-16 offsets: the emoji is a surrogate pair before the tokens.
  const std::u16string python = u"# 😀\ndef greet(name):\n    return \"hi\"\n";
  const auto tokens = Markdown::highlightCode("# 😀\ndef greet(name):\n    return \"hi\"\n", "py");
  assert(has(tokens, python, u"def", HighlightTokenType::Keyword));
  assert(has(tokens, python, u"greet", HighlightTokenType::Function));
  assert(has(tokens, python, u"\"hi\"", HighlightTokenType::String));
  assert(has(tokens, python, u"# 😀", HighlightTokenType::Comment));
  assert(!Markdown::highlightCode("const a = 1;", "TS").empty());
  assert(requests.empty());

  // Unloaded grammars stay plain and are requested once, by this library's aliases.
  assert(Markdown::highlightCode("echo hi", "zsh").empty());
  assert(Markdown::highlightCode("echo hi", "sh").empty());
  assert(Markdown::highlightCode("fn main() {}", "rs").empty());
  assert(Markdown::highlightCode("x", "").empty());
  assert((requests == std::vector<std::string>{"bash", "rust"}));

  // Over the size cap stays plain without asking for a grammar.
  assert(Markdown::highlightCode(std::string(60 * 1024, 'x'), "go").empty());
  assert(requests.size() == 2);

  // Setting the listener again (after a failed download) lets the next render ask again.
  std::vector<std::string> retries;
  setCodeBlockGrammarRequestListener([&](const std::string& language) { retries.push_back(language); });
  assert(Markdown::highlightCode("echo hi", "sh").empty());
  assert((retries == std::vector<std::string>{"bash"}));
  std::cout << "Code block grammar bridge tests passed\n";
}
