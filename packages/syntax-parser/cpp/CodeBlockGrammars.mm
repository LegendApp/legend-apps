#include "GrammarInstaller.hpp"
#include "TreeSitterHighlighter.hpp"
#import <Foundation/Foundation.h>
#include <mutex>
#include <set>

namespace margelo::nitro::legendapps::syntaxparser {
namespace {
std::mutex requestMutex;
// Never destroyed: a JS callback must not be released during process teardown.
auto& requestListener = *new std::function<void(const std::string&)>();
std::set<std::string> requested;
}
void setCodeBlockGrammarRequestListener(std::function<void(const std::string&)> listener) {
  std::lock_guard lock(requestMutex);
  requestListener = std::move(listener);
  requested.clear();
}
}

using namespace margelo::nitro::legendapps::syntaxparser;

// Code-block highlighting for react-native-enriched-markdown's host-grammar mode.
// Spans are UTF-16 offsets into code. Without a loaded grammar, asks the listener
// once per language (until the listener is set again) and returns false so the block stays plain.
extern "C" bool legend_syntax_highlight_code_block(const char* code, size_t size, const char* language, void* context,
    void (*capture)(void* context, uint32_t start, uint32_t end, const char* name, size_t length)) {
  try {
    if (!TreeSitterHighlighter::supports(language)) {
      std::lock_guard lock(requestMutex);
      if (requestListener && requested.insert(language).second) requestListener(language);
      return false;
    }
    std::u16string text;
    @autoreleasepool {
      NSString* string = [[NSString alloc] initWithBytes:code length:size encoding:NSUTF8StringEncoding];
      if (!string) return false;
      text.resize(string.length);
      [string getCharacters:reinterpret_cast<unichar*>(text.data()) range:NSMakeRange(0, string.length)];
    }
    const auto length = static_cast<uint32_t>(text.size());
    TreeSitterHighlighter highlighter(language);
    if (!highlighter.parse({length, [&](uint32_t offset) { return std::u16string_view(text).substr(offset); }})) return false;
    for (const auto& span : highlighter.highlight(0, length))
      capture(context, span.start, span.start + span.length, span.capture.data(), span.capture.size());
    return true;
  } catch (...) {
    return false;
  }
}
