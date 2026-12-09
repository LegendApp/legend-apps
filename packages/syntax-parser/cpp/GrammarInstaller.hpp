#pragma once
#include <functional>
#include <string>
namespace margelo::nitro::legendapps::syntaxparser {
// Blocking worker API; download progress is throttled in the transport delegate.
std::string installGrammarPack(const std::string& name, const std::string& url,
  const std::string& sha256, double size, const std::function<void(double, double)>& progress);
// Receives each language a Markdown code block needs that is not loaded yet.
void setCodeBlockGrammarRequestListener(std::function<void(const std::string&)> listener);
}
