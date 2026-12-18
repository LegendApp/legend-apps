#include "MarkdownBlockParser.hpp"

#include <algorithm>
#include <chrono>
#include <string>
#include <string_view>
#include <utility>

namespace margelo::nitro::legendapps::markdownparser {

namespace {

struct LineInfo {
  size_t start = 0;
  size_t end = 0;
  size_t contentStart = 0;
  char first = 0;
  bool blank = false;
};

using Clock = std::chrono::steady_clock;

double elapsedMs(Clock::time_point start, Clock::time_point end) {
  return std::chrono::duration<double, std::milli>(end - start).count();
}

bool isLineBreak(char value) {
  return value == '\n' || value == '\r';
}

bool isWhitespace(char value) {
  return value == ' ' || value == '\t' || value == '\n' || value == '\r';
}

size_t lineEnd(const char* bytes, size_t length, size_t offset) {
  while (offset < length && !isLineBreak(bytes[offset])) {
    offset += 1;
  }
  return offset;
}

bool lineIsBlank(const char* bytes, size_t start, size_t end) {
  for (size_t index = start; index < end; index += 1) {
    if (!isWhitespace(bytes[index])) {
      return false;
    }
  }
  return true;
}

size_t trimLinePrefix(const char* bytes, size_t start, size_t end) {
  while (start < end && (bytes[start] == ' ' || bytes[start] == '\t')) {
    start += 1;
  }
  return start;
}

LineInfo lineInfo(const char* bytes, size_t start, size_t end) {
  const size_t contentStart = trimLinePrefix(bytes, start, end);
  const bool blank = contentStart >= end;
  return LineInfo{
      start,
      end,
      contentStart,
      blank ? '\0' : bytes[contentStart],
      blank,
  };
}

LineInfo lineInfoAt(const char* bytes, size_t length, size_t start) {
  return lineInfo(bytes, start, lineEnd(bytes, length, start));
}

bool lineStartsHeading(const char* bytes, const LineInfo& line) {
  size_t start = line.contentStart;
  const size_t end = line.end;
  if (line.first != '#') {
    return false;
  }

  size_t hashCount = 0;
  while (start + hashCount < end && bytes[start + hashCount] == '#') {
    hashCount += 1;
  }
  return hashCount > 0 && hashCount <= 6 && start + hashCount < end && isWhitespace(bytes[start + hashCount]);
}

size_t headingLevelForLine(const char* bytes, const LineInfo& line) {
  if (!lineStartsHeading(bytes, line)) {
    return 0;
  }

  size_t level = 0;
  while (line.contentStart + level < line.end && bytes[line.contentStart + level] == '#') {
    level += 1;
  }
  return level;
}

size_t lineFenceLength(const char* bytes, const LineInfo& line, char fenceChar) {
  size_t start = line.contentStart;
  const size_t end = line.end;
  size_t fenceCount = 0;
  while (start + fenceCount < end && bytes[start + fenceCount] == fenceChar) {
    fenceCount += 1;
  }
  return fenceCount;
}

char lineFenceChar(const char* bytes, const LineInfo& line) {
  if (line.first != '`' && line.first != '~') {
    return 0;
  }
  return lineFenceLength(bytes, line, line.first) >= 3 ? line.first : 0;
}

bool lineStartsBlockquote(const LineInfo& line) {
  return line.first == '>';
}

bool lineStartsUnorderedList(const char* bytes, const LineInfo& line) {
  const size_t start = line.contentStart;
  const size_t end = line.end;
  return start + 1 < end && (bytes[start] == '-' || bytes[start] == '*' || bytes[start] == '+') && isWhitespace(bytes[start + 1]);
}

bool lineStartsOrderedList(const char* bytes, const LineInfo& line) {
  size_t index = line.contentStart;
  const size_t start = index;
  const size_t end = line.end;
  if (line.first < '0' || line.first > '9') {
    return false;
  }
  while (index < end && bytes[index] >= '0' && bytes[index] <= '9') {
    index += 1;
  }
  return index > start && index + 1 < end && (bytes[index] == '.' || bytes[index] == ')') && isWhitespace(bytes[index + 1]);
}

bool lineStartsOrderedListAtOne(const char* bytes, const LineInfo& line) {
  size_t index = line.contentStart;
  const size_t start = index;
  const size_t end = line.end;
  if (line.first < '0' || line.first > '9') {
    return false;
  }
  size_t value = 0;
  while (index < end && bytes[index] >= '0' && bytes[index] <= '9') {
    value = value * 10 + static_cast<size_t>(bytes[index] - '0');
    index += 1;
  }
  return value == 1 && index > start && index + 1 < end && (bytes[index] == '.' || bytes[index] == ')') &&
      isWhitespace(bytes[index + 1]);
}

bool lineStartsThematicBreak(const char* bytes, const LineInfo& line) {
  const size_t start = line.contentStart;
  const size_t end = line.end;
  if (line.first != '-' && line.first != '*' && line.first != '_') {
    return false;
  }

  const char marker = line.first;
  size_t count = 0;
  for (size_t index = start; index < end; index += 1) {
    if (bytes[index] == marker) {
      count += 1;
    } else if (!isWhitespace(bytes[index])) {
      return false;
    }
  }
  return count >= 3;
}

bool lineLooksLikeTableDelimiter(const char* bytes, const LineInfo& line) {
  bool hasDash = false;
  bool hasPipe = false;
  for (size_t index = line.contentStart; index < line.end; index += 1) {
    const char value = bytes[index];
    if (value == '-') {
      hasDash = true;
    } else if (value == '|') {
      hasPipe = true;
    } else if (value != ':' && !isWhitespace(value)) {
      return false;
    }
  }
  return hasDash && hasPipe;
}

bool lineHasPipe(const char* bytes, const LineInfo& line) {
  for (size_t index = line.contentStart; index < line.end; index += 1) {
    if (bytes[index] == '|') {
      return true;
    }
  }
  return false;
}

size_t nextPhysicalLineStart(const char* bytes, size_t length, size_t end) {
  if (end < length && bytes[end] == '\r') {
    end += 1;
  }
  if (end < length && bytes[end] == '\n') {
    end += 1;
  }
  return end;
}

bool lineStartsBoundaryBlock(const char* bytes, const LineInfo& line) {
  return lineStartsHeading(bytes, line) ||
      lineFenceChar(bytes, line) != 0 ||
      lineStartsThematicBreak(bytes, line);
}

bool lineInterruptsParagraph(const char* bytes, const LineInfo& line) {
  return lineStartsBoundaryBlock(bytes, line) ||
      lineStartsUnorderedList(bytes, line) ||
      lineStartsOrderedListAtOne(bytes, line);
}

size_t fencedCodeBlockEnd(const char* bytes, size_t length, const LineInfo& opening);

MarkdownBlockType scannedStreamingBlockType(const char* bytes, size_t length, const LineInfo& line) {
  switch (line.first) {
    case '#':
      if (lineStartsHeading(bytes, line)) {
        return MarkdownBlockType::Heading;
      }
      break;
    case '`':
    case '~':
      if (lineFenceChar(bytes, line) != 0) {
        return MarkdownBlockType::CodeBlock;
      }
      break;
    case '-':
    case '*':
      if (lineStartsThematicBreak(bytes, line)) {
        return MarkdownBlockType::ThematicBreak;
      }
      if (lineStartsUnorderedList(bytes, line)) {
        return MarkdownBlockType::UnorderedList;
      }
      break;
    case '_':
      if (lineStartsThematicBreak(bytes, line)) {
        return MarkdownBlockType::ThematicBreak;
      }
      break;
    case '>':
      if (lineStartsBlockquote(line)) {
        return MarkdownBlockType::Quote;
      }
      break;
    case '+':
      if (lineStartsUnorderedList(bytes, line)) {
        return MarkdownBlockType::UnorderedList;
      }
      break;
    default:
      if (line.first >= '0' && line.first <= '9' && lineStartsOrderedList(bytes, line)) {
        return MarkdownBlockType::OrderedList;
      }
      break;
  }

  const size_t nextStart = nextPhysicalLineStart(bytes, length, line.end);
  if (nextStart < length && lineHasPipe(bytes, line)) {
    const LineInfo nextLine = lineInfoAt(bytes, length, nextStart);
    if (lineLooksLikeTableDelimiter(bytes, nextLine)) {
      return MarkdownBlockType::Table;
    }
  }

  return MarkdownBlockType::Paragraph;
}

size_t scannedStreamingBlockEnd(
    const char* bytes,
    size_t length,
    const LineInfo& line,
    MarkdownBlockType type,
    const std::vector<size_t>& rowStarts) {
  size_t end = line.end;
  if (type == MarkdownBlockType::Heading || type == MarkdownBlockType::ThematicBreak) {
    return end;
  }

  if (type == MarkdownBlockType::CodeBlock) {
    return fencedCodeBlockEnd(bytes, length, line);
  }

  size_t nextStart = nextPhysicalLineStart(bytes, length, end);
  while (nextStart < length) {
    const LineInfo nextLine = lineInfoAt(bytes, length, nextStart);
    if (nextLine.blank || (type == MarkdownBlockType::Paragraph &&
        std::binary_search(rowStarts.begin(), rowStarts.end(), nextStart))) {
      break;
    }
    if (type == MarkdownBlockType::Paragraph && lineInterruptsParagraph(bytes, nextLine)) {
      break;
    }
    end = nextLine.end;
    nextStart = nextPhysicalLineStart(bytes, length, end);
  }
  return end;
}

size_t fencedCodeBlockEnd(const char* bytes, size_t length, const LineInfo& opening) {
  const char fenceChar = opening.first;
  const size_t openingLength = lineFenceLength(bytes, opening, fenceChar);
  size_t start = opening.end;
  while (start < length) {
    while (start < length && isLineBreak(bytes[start])) {
      start += 1;
    }
    const size_t end = lineEnd(bytes, length, start);
    const auto closing = lineInfo(bytes, start, end);
    const size_t closingLength = lineFenceLength(bytes, closing, fenceChar);
    if (closing.contentStart - start <= 3 &&
        closingLength >= openingLength &&
        lineIsBlank(bytes, closing.contentStart + closingLength, end)) {
      return end;
    }
    start = end;
  }
  size_t end = length;
  while (end > 0 && isLineBreak(bytes[end - 1])) {
    end -= 1;
  }
  return end;
}

// Only a complete document can have frontmatter. Edit windows may start at a thematic break.
size_t frontmatterEnd(const char* bytes, size_t length) {
  const std::string_view source(bytes, length);
  const size_t start = source.substr(0, 3) == "\xef\xbb\xbf" ? 3 : 0;
  if (source.substr(start, 3) != "---") return 0;
  for (size_t offset = start; offset < length;) {
    const auto line = lineInfoAt(bytes, length, offset);
    auto text = source.substr(offset, line.end - offset);
    text = text.substr(0, text.find_last_not_of(" \t") + 1);
    const size_t next = nextPhysicalLineStart(bytes, length, line.end);
    if (offset == start) {
      if (text != "---") return 0;
    } else if (text == "---" || text == "...") {
      return next;
    } else if (!line.blank && line.contentStart == offset && line.first != '#' &&
               line.first != '-' && text.find(':') == std::string_view::npos) {
      return 0;
    }
    offset = next;
  }
  return 0;
}

} // namespace

std::vector<MarkdownBlockRange> parseMarkdownBlocks(const char* bytes, size_t length, size_t lineStartOffset,
    bool editableLines, bool atDocumentEnd, const std::vector<size_t>& rowStarts) {
  std::vector<MarkdownBlockRange> blocks;
  if (length > 0) {
    blocks.reserve(std::max<size_t>(16, length / 128));
  }

  while (lineStartOffset < length) {
    const LineInfo line = lineInfoAt(bytes, length, lineStartOffset);
    if (line.blank) {
      if (editableLines) {
        blocks.push_back(MarkdownBlockRange{.index = blocks.size(), .markdownStart = line.start,
            .markdownEnd = line.end, .contentStart = line.start, .contentEnd = line.end});
      }
      lineStartOffset = nextPhysicalLineStart(bytes, length, line.end);
      continue;
    }

    const MarkdownBlockType type = scannedStreamingBlockType(bytes, length, line);
    const size_t end = scannedStreamingBlockEnd(bytes, length, line, type, rowStarts);
    blocks.push_back(MarkdownBlockRange{
        "",
        blocks.size(),
        1,
        type == MarkdownBlockType::Heading ? headingLevelForLine(bytes, line) : 0,
        line.start,
        std::min(end, length),
        line.contentStart,
        std::min(end, length),
        0,
        type,
    });
    lineStartOffset = nextPhysicalLineStart(bytes, length, end);
  }

  if (editableLines && atDocumentEnd && length > 0 && isLineBreak(bytes[length - 1])) {
    blocks.push_back(MarkdownBlockRange{.index = blocks.size(), .markdownStart = length, .markdownEnd = length,
        .contentStart = length, .contentEnd = length});
  }
  return blocks;
}

std::vector<MarkdownBlockRange> parseMarkdownBlocks(const std::string& source) {
  return parseMarkdownBlocks(source.data(), source.size());
}

MarkdownParseResult streamMarkdownSource(std::shared_ptr<const MarkdownSource> source, double readMs, bool editableLines) {
  const auto scanStartedAt = Clock::now();
  const size_t bodyStart = frontmatterEnd(source->data(), source->size());
  auto blocks = parseMarkdownBlocks(source->data(), source->size(), bodyStart, editableLines);
  if (bodyStart && blocks.empty()) {
    MarkdownBlockRange block;
    block.markdownStart = block.markdownEnd = block.contentStart = block.contentEnd = bodyStart;
    blocks.push_back(block);
  }
  const double blockRangeMs = elapsedMs(scanStartedAt, Clock::now());
  return MarkdownParseResult{
      std::move(source),
      std::move(blocks),
      readMs,
      0,
      blockRangeMs,
      blockRangeMs,
  };
}

} // namespace margelo::nitro::legendapps::markdownparser
