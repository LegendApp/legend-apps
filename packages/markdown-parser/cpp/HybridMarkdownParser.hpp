#pragma once

#include "../nitrogen/generated/shared/c++/HybridMarkdownParserSpec.hpp"

namespace margelo::nitro::legendapps::markdownparser {

class HybridMarkdownParser final : public HybridMarkdownParserSpec {
public:
  HybridMarkdownParser();

  std::string resolveFilePath(const std::string& filePath) override;
  void renameFile(const std::string& from, const std::string& to, const std::string& expectedIdentity) override;

  std::shared_ptr<Promise<MarkdownFileLoadResult>> createMarkdownDocument(
      const std::string& markdown,
      double initialBlockCount, bool editableLines = false) override;

  std::shared_ptr<Promise<MarkdownFileLoadResult>> loadMarkdownFile(
      const std::string& filePath,
      double initialBlockCount, bool editableLines = false) override;
};

} // namespace margelo::nitro::legendapps::markdownparser
