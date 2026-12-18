#pragma once

#include "HybridMarkdownDocument.hpp"

#include <memory>
#include <string>
#include <vector>

namespace margelo::nitro::legendapps::markdownparser {

struct MarkdownParseResult {
  std::shared_ptr<const MarkdownSource> source;
  std::vector<MarkdownBlockRange> blocks;
  double readMs = 0;
  double mdParseMs = 0;
  double blockRangeMs = 0;
  double parseMs = 0;
};

std::vector<MarkdownBlockRange> parseMarkdownBlocks(const char* bytes, size_t length, size_t lineStartOffset = 0,
    bool editableLines = false, bool atDocumentEnd = true, const std::vector<size_t>& rowStarts = {});
std::vector<MarkdownBlockRange> parseMarkdownBlocks(const std::string& source);
MarkdownParseResult streamMarkdownSource(std::shared_ptr<const MarkdownSource> source, double readMs, bool editableLines = false);

} // namespace margelo::nitro::legendapps::markdownparser
