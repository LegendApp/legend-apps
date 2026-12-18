#include "../cpp/HybridMarkdownParser.hpp"
#include "../cpp/MarkdownDocumentRegistry.hpp"

#include <atomic>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <optional>
#include <sstream>
#include <stdexcept>
#include <string>
#include <thread>
#include <unordered_set>
#include <vector>

#include <unistd.h>
#include <sys/stat.h>
#if defined(__APPLE__)
#include <sys/xattr.h>
#include <fcntl.h>
#endif

using namespace margelo::nitro::legendapps::markdownparser;

namespace {

struct TempFile {
  explicit TempFile(const std::string& contents = "") {
    char pathTemplate[] = "/tmp/legend-markdown-parser-test-XXXXXX";
    const int fd = mkstemp(pathTemplate);
    if (fd < 0) {
      throw std::runtime_error("mkstemp failed");
    }
    path = pathTemplate;
    if (!contents.empty()) {
      const ssize_t written = write(fd, contents.data(), contents.size());
      if (written < 0 || static_cast<size_t>(written) != contents.size()) {
        close(fd);
        throw std::runtime_error("failed to write temp markdown file");
      }
    }
    close(fd);
  }

  TempFile(const TempFile&) = delete;
  TempFile& operator=(const TempFile&) = delete;

  ~TempFile() {
    if (!path.empty()) {
      std::remove(path.c_str());
    }
  }

  std::string path;
};

struct LoadedDocument {
  TempFile file;
  std::shared_ptr<HybridMarkdownDocumentSpec> document;

  explicit LoadedDocument(const std::string& source) : file(source) {
    HybridMarkdownParser parser;
    const auto result = parser.loadMarkdownFile(file.path, 1000)->get();
    document = result.document;
  }
};

void expect(bool condition, const std::string& message) {
  if (!condition) {
    throw std::runtime_error(message);
  }
}

void expectEqual(const std::string& actual, const std::string& expected, const std::string& label) {
  if (actual != expected) {
    std::ostringstream output;
    output << label << "\nexpected: " << expected << "\nactual:   " << actual;
    throw std::runtime_error(output.str());
  }
}

void expectEqual(size_t actual, size_t expected, const std::string& label) {
  if (actual != expected) {
    std::ostringstream output;
    output << label << "\nexpected: " << expected << "\nactual:   " << actual;
    throw std::runtime_error(output.str());
  }
}

std::vector<MarkdownRenderBlock> blocksFor(const std::shared_ptr<HybridMarkdownDocumentSpec>& document) {
  return document->getRenderBlocks(0, document->getBlockCount());
}

std::vector<std::string> blockIdsFor(const std::vector<MarkdownRenderBlock>& blocks) {
  std::vector<std::string> blockIds;
  blockIds.reserve(blocks.size());
  for (const auto& block : blocks) {
    blockIds.push_back(block.id);
  }
  return blockIds;
}

std::string savedSourceFor(const std::shared_ptr<HybridMarkdownDocumentSpec>& document) {
  TempFile saved;
  document->saveAs(saved.path);
  std::ifstream input(saved.path, std::ios::binary);
  std::ostringstream buffer;
  buffer << input.rdbuf();
  return buffer.str();
}

void expectBlockSourceSlices(
    const std::shared_ptr<HybridMarkdownDocumentSpec>& document,
    const std::string& expectedSource) {
  const auto blocks = blocksFor(document);
  size_t previousEnd = 0;
  for (const auto& block : blocks) {
    expect(block.sourceStartByte <= block.sourceEndByte, "block source range is inverted");
    expect(block.sourceEndByte <= expectedSource.size(), "block source range exceeds source size");
    expect(block.sourceStartByte >= previousEnd, "block source ranges overlap or move backwards");
    expectEqual(
        expectedSource.substr(block.sourceStartByte, block.sourceEndByte - block.sourceStartByte),
        block.markdown,
        "block markdown must match its source slice");
    previousEnd = block.sourceEndByte;
  }
}

bool containsBlockId(const std::vector<MarkdownRenderBlock>& blocks, const std::string& blockId) {
  for (const auto& block : blocks) {
    if (block.id == blockId) {
      return true;
    }
  }
  return false;
}

void expectUniqueBlockIds(const std::vector<MarkdownRenderBlock>& blocks) {
  std::unordered_set<std::string> seen;
  for (const auto& block : blocks) {
    expect(!block.id.empty(), "block id must not be empty");
    expect(seen.insert(block.id).second, "block id must be unique: " + block.id);
  }
}

void expectDocumentInvariants(const std::shared_ptr<HybridMarkdownDocumentSpec>& document) {
  const auto blocks = blocksFor(document);
  const auto source = savedSourceFor(document);
  expectEqual(blocks.size(), static_cast<size_t>(document->getBlockCount()), "render block count matches document count");
  expectUniqueBlockIds(blocks);
  for (size_t index = 0; index < blocks.size(); index += 1) {
    expectEqual(static_cast<size_t>(blocks[index].index), index, "block index matches storage position");
    expectEqual(document->getBlockKey(static_cast<double>(index)), blocks[index].id, "native block key matches storage position");
    expectEqual(
        static_cast<size_t>(document->getIndexForBlockId(blocks[index].id)),
        index,
        "native block id index matches storage position");
    expectEqual(document->getRenderBlockById(blocks[index].id).id, blocks[index].id, "native render block by id resolves live block");
  }
  expectEqual(document->getBlockKey(-1), "", "negative native block key is empty");
  expectEqual(document->getBlockKey(static_cast<double>(blocks.size())), "", "out of bounds native block key is empty");
  expect(document->getIndexForBlockId("missing:block") < 0, "missing native block id index is negative");
  expectEqual(static_cast<size_t>(document->getSourceSize()), source.size(), "source size matches saved source size");
  expectBlockSourceSlices(document, source);
}

void expectTransactionResultInvariants(
    const std::vector<MarkdownRenderBlock>& before,
    const std::vector<MarkdownRenderBlock>& after,
    const MarkdownTransactionResult& result,
    const std::string& savedSource) {
  const auto startBlockIndex = static_cast<size_t>(result.changedRange.startBlockIndex);
  const auto deleteCount = static_cast<size_t>(result.changedRange.deleteCount);
  expect(startBlockIndex <= before.size(), "changed range starts after previous block list");
  expect(startBlockIndex + deleteCount <= before.size(), "changed range deletes past previous block list");
  expectEqual(static_cast<size_t>(result.sourceLength), savedSource.size(), "transaction source length matches saved source");

  auto expectedBlockIds = blockIdsFor(before);
  expectedBlockIds.erase(
      expectedBlockIds.begin() + static_cast<long long>(startBlockIndex),
      expectedBlockIds.begin() + static_cast<long long>(startBlockIndex + deleteCount));
  expectedBlockIds.insert(
      expectedBlockIds.begin() + static_cast<long long>(startBlockIndex),
      result.changedRange.blockIds.begin(),
      result.changedRange.blockIds.end());

  const auto afterBlockIds = blockIdsFor(after);
  expectEqual(expectedBlockIds.size(), afterBlockIds.size(), "changed range splice result size");
  for (size_t index = 0; index < afterBlockIds.size(); index += 1) {
    expectEqual(afterBlockIds[index], expectedBlockIds[index], "changed range splice id");
  }

  std::unordered_set<std::string> changedBlockIds;
  for (const auto& block : result.changedBlocks) {
    changedBlockIds.insert(block.id);
  }
  for (const auto& blockId : result.changedRange.blockIds) {
    expect(containsBlockId(after, blockId), "changed range block id must be live: " + blockId);
    expect(changedBlockIds.contains(blockId), "changed range block id must have changed block payload: " + blockId);
  }
  for (const auto& retiredBlockId : result.retiredBlockIds) {
    expect(!containsBlockId(after, retiredBlockId), "retired block id must not remain live: " + retiredBlockId);
  }
}

MarkdownTransaction updateBlock(std::string blockId, std::string markdown) {
  return MarkdownTransaction("updateBlockMarkdown", std::move(blockId), std::move(markdown), std::nullopt, std::nullopt, std::nullopt);
}

MarkdownTransaction splitBlock(std::string blockId, std::string beforeMarkdown, std::string afterMarkdown) {
  return MarkdownTransaction(
      "splitBlock",
      std::move(blockId),
      std::nullopt,
      std::move(beforeMarkdown),
      std::move(afterMarkdown),
      std::nullopt);
}

MarkdownTransaction replaceBlockRange(std::string startBlockId, std::string endBlockId, std::optional<std::string> markdown) {
  return MarkdownTransaction(
      "replaceBlockRange",
      std::move(startBlockId),
      std::move(markdown),
      std::move(endBlockId),
      std::nullopt,
      std::nullopt);
}

MarkdownTransaction moveBlockRange(
    std::string startBlockId,
    std::string endBlockId,
    std::string targetBlockId,
    std::string placement,
    std::optional<std::vector<MarkdownMoveSeparator>> moveSeparators = std::nullopt) {
  return MarkdownTransaction(
      "moveBlockRange",
      std::move(startBlockId),
      std::move(targetBlockId),
      std::move(endBlockId),
      std::move(placement),
      std::move(moveSeparators));
}

void testLoadsBaselineBlocks() {
  LoadedDocument loaded("# Title\n\nParagraph\n\n```js\nconst x = 1\n```\n");
  const auto blocks = blocksFor(loaded.document);

  expectEqual(blocks.size(), 3, "baseline block count");
  expectEqual(blocks[0].type, "heading", "heading type");
  expectEqual(blocks[1].type, "paragraph", "paragraph type");
  expectEqual(blocks[2].type, "codeBlock", "code block type");
  expectDocumentInvariants(loaded.document);
}

void testSavePreservesDocumentSymlinks() {
  for (bool saveAs : {false, true}) {
    TempFile target("Original");
    TempFile link;
    std::remove(link.path.c_str());
    expect(symlink(target.path.c_str(), link.path.c_str()) == 0, "create document symlink");
    HybridMarkdownParser parser;
    auto document = parser.loadMarkdownFile(saveAs ? target.path : link.path, 1000)->get().document;
    document->applyTransaction(updateBlock(document->getBlockKey(0), "Edited"));
    if (saveAs) document->saveAs(link.path); else document->save(std::nullopt);
    struct stat info;
    expect(lstat(link.path.c_str(), &info) == 0 && S_ISLNK(info.st_mode), "saving must retain the document symlink");
    std::ifstream file(target.path);
    const std::string contents((std::istreambuf_iterator<char>(file)), std::istreambuf_iterator<char>());
    expectEqual(contents, "Edited", "save updates the symlink target");
    expectEqual(document->getFileStatus()->get(), "unchanged", "symlink save establishes the new baseline");
  }
}

void testMixedLineEndingEditPreservesUntouchedBytes() {
  for (const std::string separator : {"\r\n\n", "\n\r\n", "\r\n\r\n", "\n\n"}) {
    const std::string source = "alpha first" + separator + "untouched\r\n";
    LoadedDocument loaded(source);
    const auto blocks = blocksFor(loaded.document);
    loaded.document->applyTransaction(updateBlock(blocks[0].id, "ALPHA first"));
    expectEqual(savedSourceFor(loaded.document), "ALPHA first" + separator + "untouched\r\n", "mixed ending edit bytes");
  }
}

void testFrontmatter() {
  for (const std::string prefix : {"---\n---\n", "---\r\ntags:\r\n  - one\r\n...\r\n\r\n"}) {
    LoadedDocument loaded(prefix + "Body");
    const auto blocks = blocksFor(loaded.document);
    expect(blocks.size() == 1 && blocks.front().markdown == "Body", "metadata is outside the editor");
    loaded.document->applyTransaction(updateBlock(blocks.front().id, "Edited"));
    expectEqual(savedSourceFor(loaded.document), prefix + "Edited", "metadata bytes survive edits");
  }
  for (const std::string prefix : {"---\n---", "---\n---  "}) {
    LoadedDocument empty(prefix);
    expectEqual(savedSourceFor(empty.document), prefix, "metadata without final newline");
    empty.document->applyTransaction(updateBlock(blocksFor(empty.document).front().id, "Body"));
    expectEqual(savedSourceFor(empty.document), prefix + "\nBody", "first insertion after metadata");
  }
  for (const std::string source : {"---\nkey: value", "---\nOrdinary prose\n---\nBody"}) {
    LoadedDocument loaded(source);
    expect(blocksFor(loaded.document).front().markdown == "---", "thematic break remains visible");
  }
}

void testTypingIntoBlankSourcePreservesWhitespace() {
  for (const std::string source : {"\t \r\n\r\n", "\n\n", " \t", ""}) {
    LoadedDocument loaded(source);
    const auto blocks = blocksFor(loaded.document);
    expectEqual(blocks[0].markdown, "", "blank source has an empty editor target");
    expectEqual(savedSourceFor(loaded.document), source, "no-edit blank save bytes");
    loaded.document->applyTransaction(updateBlock(blocks[0].id, "BLANK EDIT"));
    expectEqual(savedSourceFor(loaded.document), "BLANK EDIT" + source, "typing prefixes blank source exactly");
    expectEqual(blocksFor(loaded.document)[0].markdown, "BLANK EDIT", "untouched whitespace stays outside the editor");
    loaded.document->applyTransaction(updateBlock(blocks[0].id, "BLANK EDIT@"));
    expectEqual(savedSourceFor(loaded.document), "BLANK EDIT@" + source, "separate keystrokes preserve blank bytes");
    loaded.document->applyTransaction(updateBlock(blocks[0].id, ""));
    expectEqual(savedSourceFor(loaded.document), source, "undo restores the exact blank source");
    loaded.document->applyTransaction(updateBlock(blocks[0].id, "BLANK EDIT@"));
    expectEqual(savedSourceFor(loaded.document), "BLANK EDIT@" + source, "redo restores typing without duplicating blank bytes");
  }
}

void testSaveRejectsReadOnlyDestination() {
  LoadedDocument loaded("Original sentinel\n");
  const auto id = loaded.document->getBlockKey(0);
  loaded.document->applyTransaction(updateBlock(id, "Original CHANGED"));
  expect(chmod(loaded.file.path.c_str(), 0444) == 0, "make fixture read-only");
  for (bool saveAs : {false, true}) {
    bool rejected = false;
    try {
      if (saveAs) loaded.document->saveAs(loaded.file.path); else loaded.document->save(std::nullopt);
    } catch (const std::exception& error) { rejected = std::string(error.what()).find("read-only") != std::string::npos; }
    expect(rejected, "read-only save must reject");
    std::ifstream input(loaded.file.path, std::ios::binary);
    expectEqual(std::string(std::istreambuf_iterator<char>(input), {}), "Original sentinel\n", "read-only source remains byte-exact");
  }
  expectEqual(savedSourceFor(loaded.document), "Original CHANGED\n", "failed save retains local draft for Save As");
}

void testFailedSaveAsKeepsOriginalAndRetryRoundTrips() {
  const std::string tail = "\r\n\r\n```js\n  const city = '東京';  \n```\n\n\t\n";
  const std::string original = "Before" + tail;
  const std::string edited = "After 📝 e\u0301";
  LoadedDocument loaded(original);
  auto document = loaded.document;
  document->applyTransaction(updateBlock(document->getBlockKey(0), edited));

  // Fail the final replacement after staging the bytes, not the initial open.
  TempFile destination;
  expect(std::remove(destination.path.c_str()) == 0 && mkdir(destination.path.c_str(), 0700) == 0, "stage a directory");
  bool rejected = false;
  try {
    document->saveAs(destination.path);
  } catch (const std::exception&) {
    rejected = true;
  }
  expect(rmdir(destination.path.c_str()) == 0, "failed Save As leaves the directory intact");
  expect(rejected, "Save As must report the failed replacement");
  expectEqual(document->getFileStatus()->get(), "unchanged", "original path and baseline survive failed Save As");
  document->saveAs(destination.path);
  std::ifstream input(loaded.file.path, std::ios::binary);
  expectEqual(std::string(std::istreambuf_iterator<char>(input), {}), original, "Save As leaves original bytes intact");
  HybridMarkdownParser parser;
  const auto reopened = parser.loadMarkdownFile(destination.path, 1000)->get().document;
  expectEqual(savedSourceFor(reopened), edited + tail, "retry and reopen retain Unicode, code and mixed line endings");
}

void testSavePreservesExtendedAttributes() {
#if defined(__APPLE__)
  LoadedDocument loaded("Original\n");
  const std::string value = "retain metadata";
  expect(setxattr(loaded.file.path.c_str(), "com.legend.qa", value.data(), value.size(), 0, 0) == 0, "set fixture xattr");
  loaded.document->applyTransaction(updateBlock(loaded.document->getBlockKey(0), "Edited"));
  loaded.document->save(std::nullopt);
  char bytes[64];
  const auto size = getxattr(loaded.file.path.c_str(), "com.legend.qa", bytes, sizeof(bytes), 0, 0);
  expect(size >= 0, "saved xattr exists");
  expectEqual(std::string(bytes, static_cast<size_t>(size)), value, "saved xattr bytes");
#endif
}

void testSavePreservesPermissions() {
  LoadedDocument loaded("Original");
  for (mode_t mode : {0600, 0640, 0644}) {
    expect(chmod(loaded.file.path.c_str(), mode) == 0, "set original permissions");
    loaded.document->save(std::nullopt);
    struct stat info;
    expect(stat(loaded.file.path.c_str(), &info) == 0, "read saved permissions");
    expectEqual(info.st_mode & 0777, mode, "save retains destination permissions");
    TempFile destination;
    expect(chmod(destination.path.c_str(), mode) == 0, "set save-as permissions");
    loaded.document->saveAs(destination.path);
    expect(stat(destination.path.c_str(), &info) == 0, "read save-as permissions");
    expectEqual(info.st_mode & 0777, mode, "save-as retains destination permissions");
    loaded.document->saveAs(loaded.file.path);
  }
}

void testSavePreservesTemporaryFileNeighbors() {
  LoadedDocument loaded("Document contents");
  const std::string neighbor = loaded.file.path + ".tmp";
  { std::ofstream file(neighbor); file << "Unrelated neighbor"; }
  loaded.document->save(std::nullopt);
  std::ifstream file(neighbor);
  const std::string contents((std::istreambuf_iterator<char>(file)), std::istreambuf_iterator<char>());
  std::remove(neighbor.c_str());
  expectEqual(contents, "Unrelated neighbor", "save preserves existing temporary-file neighbor");

  TempFile target("Unrelated symlink target");
  expect(symlink(target.path.c_str(), neighbor.c_str()) == 0, "create neighbor symlink");
  loaded.document->save(std::nullopt);
  std::ifstream targetFile(target.path);
  const std::string targetContents((std::istreambuf_iterator<char>(targetFile)), std::istreambuf_iterator<char>());
  std::remove(neighbor.c_str());
  expectEqual(targetContents, "Unrelated symlink target", "save does not follow a neighboring symlink");
}

void testEmptyDocumentsRemainEditable() {
  for (const std::string source : {"", " \t\n\n"}) {
    LoadedDocument loaded(source);
    const auto blocks = blocksFor(loaded.document);
    expectEqual(blocks.size(), 1, "blank file has one editable block");
    expectEqual(savedSourceFor(loaded.document), source, "opening preserves blank source");
    loaded.document->applyTransaction(updateBlock(blocks[0].id, "First words"));
    expectEqual(savedSourceFor(loaded.document), "First words" + source, "can type into blank file");
    expectEqual(blocksFor(loaded.document)[0].id, blocks[0].id, "typing retains blank block id");
  }
  HybridMarkdownParser parser;
  const auto created = parser.createMarkdownDocument("", 64)->get();
  expectEqual(created.initialBlocks.size(), 1, "untitled document exposes editable block");
  created.document->applyTransaction(splitBlock(created.initialBlocks[0].id, "First", "Second"));
  expect(blocksFor(created.document)[0].id != blocksFor(created.document)[1].id, "new block ids stay unique");
}

void testCreatesDocumentFromMarkdownString() {
  HybridMarkdownParser parser;
  const auto result = parser.createMarkdownDocument("# Untitled\n\nDraft paragraph\n", 1000)->get();
  const auto blocks = blocksFor(result.document);
  const std::string source = savedSourceFor(result.document);

  expectEqual(blocks.size(), 2, "string document block count");
  expectEqual(blocks[0].type, "heading", "string document heading type");
  expectEqual(blocks[1].type, "paragraph", "string document paragraph type");
  expectEqual(source, "# Untitled\n\nDraft paragraph\n", "string document save-as source");
  expectDocumentInvariants(result.document);
}

void testUpdateParagraphPreservesId() {
  LoadedDocument loaded("First paragraph\n\nSecond paragraph\n");
  const auto before = blocksFor(loaded.document);
  const auto result = loaded.document->applyTransaction(updateBlock(before[0].id, "Updated paragraph"));
  const auto after = blocksFor(loaded.document);
  const std::string source = savedSourceFor(loaded.document);

  expectEqual(after.size(), 2, "paragraph update block count");
  expectEqual(after[0].id, before[0].id, "paragraph update preserves id");
  expectEqual(after[0].markdown, "Updated paragraph", "paragraph update markdown");
  expectEqual(result.changedRange.deleteCount, 1, "paragraph update delete count");
  expect(result.changedRange.retainsFirstChangedBlock, "paragraph update reports retained first block");
  expectTransactionResultInvariants(before, after, result, source);
  expectDocumentInvariants(loaded.document);
}

void testUpdateParagraphToHeadingPreservesIdAndTypeChanges() {
  LoadedDocument loaded("Paragraph\n\nNext\n");
  const auto before = blocksFor(loaded.document);
  loaded.document->applyTransaction(updateBlock(before[0].id, "## Heading"));
  const auto after = blocksFor(loaded.document);

  expectEqual(after[0].id, before[0].id, "heading update preserves id");
  expectEqual(after[0].type, "heading", "heading update type");
  expectEqual(static_cast<size_t>(after[0].headingLevel), 2, "heading update level");
  expectDocumentInvariants(loaded.document);
}

void testEditableLines() {
  HybridMarkdownParser parser;
  for (const std::string ending : {"\n", "\r\n"}) {
    auto doc = parser.createMarkdownDocument("First" + ending + "Last", 64, true)->get().document;
    const auto first = doc->getBlockKey(0);
    const auto line = doc->applyTransaction(splitBlock(first, "First" + ending + "Last", "")).changedBlocks.at(1).id;
    doc->applyTransaction(updateBlock(line, "Next"));
    expectEqual(savedSourceFor(doc), "First" + ending + "Last" + ending + "Next", "one break after Enter");
    const auto gap = doc->applyTransaction(splitBlock(line, "", "Next")).changedBlocks.at(0).id;
    const auto source = "First" + ending + "Last" + ending + ending + "Next";
    expectEqual(savedSourceFor(doc), source, "two breaks after two Enters");
    expectEqual(blocksFor(doc).at(1).markdown, "", "blank has a caret target");
    auto reopened = parser.createMarkdownDocument(source, 64, true)->get().document;
    expectEqual(blocksFor(reopened).size(), 3, "blank survives reload");
    reopened->applyTransaction(updateBlock(reopened->getBlockKey(1), "Middle"));
    expectEqual(savedSourceFor(reopened), "First" + ending + "Last" + ending + "Middle" + ending + "Next", "edit blank");
    doc->applyTransaction(updateBlock(gap, "# Heading"));
    expectEqual(savedSourceFor(doc), "First" + ending + "Last" + ending + "# Heading" + ending + "Next", "heading on blank");
  }
}

void testSplitBlockCreatesSecondBlock() {
  LoadedDocument loaded("Hello world\n\nNext\n");
  const auto before = blocksFor(loaded.document);
  const auto result = loaded.document->applyTransaction(splitBlock(before[0].id, "Hello", "world"));
  const auto after = blocksFor(loaded.document);

  expectEqual(after.size(), 3, "split block count");
  expectEqual(after[0].id, before[0].id, "split preserves first id");
  expect(after[1].id != before[0].id, "split creates new second id");
  expectEqual(after[0].markdown, "Hello", "split first markdown");
  expectEqual(after[1].markdown, "world", "split second markdown");
  expectEqual(result.changedRange.deleteCount, 1, "split delete count");
  expectEqual(result.changedRange.blockIds.size(), 2, "split inserted block ids");
  expect(result.changedRange.retainsFirstChangedBlock, "split reports retained first block");
  expectTransactionResultInvariants(before, after, result, savedSourceFor(loaded.document));
  expectDocumentInvariants(loaded.document);
}

void testTypingAfterSplitPreservesPreviousParagraph() {
  for (const std::string lineEnding : {"\n", "\r\n"}) {
    LoadedDocument loaded("First paragraph" + lineEnding + lineEnding + "Tail" + lineEnding);
    const auto firstId = loaded.document->getBlockKey(0);
    const auto split = loaded.document->applyTransaction(splitBlock(firstId, "First paragraph", ""));
    const auto nextId = split.changedRange.blockIds[1];
    const auto update = loaded.document->applyTransaction(updateBlock(nextId, "Added after Enter"));
    expectEqual(update.changedRange.startBlockIndex, 1, "typing changes only the new paragraph");
    expectEqual(update.changedRange.deleteCount, 1, "typing retains previous paragraph");
    expectEqual(loaded.document->getRenderBlockById(firstId).markdown, "First paragraph", "previous paragraph is unchanged");
    expectEqual(loaded.document->getRenderBlockById(nextId).markdown, "Added after Enter", "new paragraph contains typed text");
    loaded.document->applyTransaction(splitBlock(nextId, "Added after Enter", ""));
    expectEqual(savedSourceFor(loaded.document),
        "First paragraph" + lineEnding + lineEnding + "Added after Enter" + lineEnding + lineEnding + lineEnding + lineEnding + "Tail" + lineEnding,
        "repeated Enter saves both paragraphs");
    expectDocumentInvariants(loaded.document);
  }
}

void testTypingAfterMultipleEnterPreservesEmptyBlocks() {
  // Multiple Return presses create consecutive empty blocks. Typing in the last one must
  // not drop the empty blocks before it.
  LoadedDocument loaded("Hello\n\nTail\n");
  const auto helloId = loaded.document->getBlockKey(0);
  const auto tailId = loaded.document->getBlockKey(1);
  // First Enter: split "Hello" → ["Hello", "", "Tail"]
  const auto firstSplit = loaded.document->applyTransaction(splitBlock(helloId, "Hello", ""));
  const auto emptyId = firstSplit.changedRange.blockIds[1];
  // Second Enter: split the empty block → ["Hello", "", "", "Tail"]
  const auto secondSplit = loaded.document->applyTransaction(splitBlock(emptyId, "", ""));
  const auto lastEmptyId = secondSplit.changedRange.blockIds[1];
  expectEqual(loaded.document->getBlockCount(), 4, "two Enters create four blocks");
  // Type in the last empty block.
  const auto update = loaded.document->applyTransaction(updateBlock(lastEmptyId, "World"));
  expectEqual(update.changedRange.deleteCount, 1, "typing changes only the last block");
  expectEqual(loaded.document->getBlockCount(), 4, "empty block between Hello and World is preserved");
  expectEqual(loaded.document->getRenderBlockById(helloId).markdown, "Hello", "first paragraph unchanged");
  expectEqual(loaded.document->getRenderBlockById(emptyId).markdown, "", "empty block is preserved");
  expectEqual(loaded.document->getRenderBlockById(lastEmptyId).markdown, "World", "last block contains typed text");
  expectEqual(loaded.document->getRenderBlockById(tailId).markdown, "Tail", "tail unchanged");
  expectDocumentInvariants(loaded.document);
}

void testTypingInFirstOfTwoBlankRowsPreservesFollowingRow() {
  for (const std::string lineEnding : {"\n", "\r\n"}) {
    const auto separator = lineEnding + lineEnding;
    LoadedDocument loaded("Hello" + separator + "Tail" + lineEnding);
    const auto firstBlank = loaded.document->applyTransaction(
        splitBlock(loaded.document->getBlockKey(0), "Hello", "")).changedRange.blockIds[1];
    const auto secondBlank = loaded.document->applyTransaction(splitBlock(firstBlank, "", "")).changedRange.blockIds[1];
    const auto before = blocksFor(loaded.document);

    const auto result = loaded.document->applyTransaction(updateBlock(firstBlank, "World"));
    const auto after = blocksFor(loaded.document);
    const auto expected = "Hello" + separator + "World" + separator + separator + "Tail" + lineEnding;
    expectEqual(savedSourceFor(loaded.document), expected, "typing preserves the exact separator bytes");
    expect(blockIdsFor(after) == blockIdsFor(before), "typing in the first blank keeps all row identities");
    expectEqual(loaded.document->getRenderBlockById(secondBlank).markdown, "", "the second blank stays editable");
    expectTransactionResultInvariants(before, after, result, expected);
  }
}

void testOpeningFenceReparsesPastBlankRows() {
  LoadedDocument loaded("Hello\n\nTail\n");
  const auto first = loaded.document->getBlockKey(0);
  const auto blank = loaded.document->applyTransaction(splitBlock(first, "Hello", "")).changedRange.blockIds[1];
  loaded.document->applyTransaction(splitBlock(blank, "", ""));

  loaded.document->applyTransaction(updateBlock(first, "```"));
  const auto after = blocksFor(loaded.document);
  expectEqual(after.size(), 1, "opening a fence consumes blank rows and following text");
  expectEqual(after.front().type, "codeBlock", "the reparse reaches the fence body");
  expectEqual(after.front().markdown, "```\n\n\n\n\n\nTail", "the code block contains the original separators and tail");
  expectDocumentInvariants(loaded.document);
}

void testWhitespaceInBlankAfterUnclosedFenceIsSavedOnce() {
  for (const std::string lineEnding : {"\n", "\r\n"}) {
    LoadedDocument loaded("Intro" + lineEnding);
    const auto first = loaded.document->getBlockKey(0);
    const auto blank = loaded.document->applyTransaction(splitBlock(first, "Intro", "")).changedRange.blockIds[1];
    const auto fence = "```js" + lineEnding + "code";
    loaded.document->applyTransaction(updateBlock(first, fence));
    const auto before = blocksFor(loaded.document);
    expectEqual(before.size(), 2, "untouched trailing blank is initially editable");

    const auto result = loaded.document->applyTransaction(updateBlock(blank, " "));
    const auto expected = fence + lineEnding + lineEnding + " " + lineEnding;
    const auto after = blocksFor(loaded.document);
    expectEqual(savedSourceFor(loaded.document), expected, "typing inside an unclosed fence saves whitespace once");
    expectEqual(after.size(), 1, "the expanded fence owns the typed whitespace");
    expectEqual(after[0].markdown, fence + lineEnding + lineEnding + " ", "fence source includes the typed whitespace");
    expectTransactionResultInvariants(before, after, result, expected);
    expectDocumentInvariants(loaded.document);
  }
}

void testJoinEmptyBlocksPreservesNeighbors() {
  for (const std::string lineEnding : {"\n", "\r\n"}) {
    const std::string separator = lineEnding + lineEnding;
    LoadedDocument loaded("Hello" + lineEnding);
    auto id = loaded.document->getBlockKey(0);
    for (size_t index = 0; index < 5; index += 1) {
      const auto split = loaded.document->applyTransaction(splitBlock(id, index == 0 ? "Hello" : "", ""));
      id = split.changedRange.blockIds[1];
    }
    loaded.document->applyTransaction(updateBlock(id, "World"));
    const auto before = blocksFor(loaded.document);
    const auto result = loaded.document->applyTransaction(
        MarkdownTransaction("joinEmptyBlocks", before[2].id, std::nullopt, before[3].id, std::nullopt, std::nullopt));
    const auto after = blocksFor(loaded.document);

    expectEqual(after.size(), static_cast<size_t>(5), "joining two empty rows removes one row");
    expectEqual(result.changedRange.blockIds.size(), static_cast<size_t>(1), "the surviving empty row can be focused");
    expectEqual(after[2].id, before[2].id, "the left row retains its id");
    expect(after[2].markdown.empty(), "the left row stays empty");
    expectEqual(after[1].id, before[1].id, "the preceding empty row retains its id");
    expectEqual(after[3].id, before[4].id, "the following empty row retains its id");
    expectEqual(after[4].id, before[5].id, "the following paragraph retains its id");
    expectEqual(after[1].sourceStartByte, before[1].sourceStartByte, "preceding source span is unchanged");
    expectEqual(after[3].sourceStartByte + separator.size(), before[4].sourceStartByte, "following blank shifts by the removed separator");
    expectEqual(after[4].sourceEndByte + separator.size(), before[5].sourceEndByte, "following paragraph shifts by the removed separator");
    const auto source = savedSourceFor(loaded.document);
    expectEqual(source, "Hello" + separator + separator + separator + separator + "World" + lineEnding,
        "joining removes exactly one separator");
    expectTransactionResultInvariants(before, after, result, source);
    expectDocumentInvariants(loaded.document);
  }
}

void testJoinEmptyBlocksRestoresExactSeparator() {
  const std::string leftSeparator = "\n \n\n";
  const std::string rightSeparator = "\r\n\t\r\n";
  LoadedDocument loaded("A" + leftSeparator + "B" + rightSeparator + "C\n");
  const auto left = loaded.document->getBlockKey(0);
  auto right = loaded.document->getBlockKey(1);
  loaded.document->applyTransaction(updateBlock(left, ""));
  loaded.document->applyTransaction(updateBlock(right, ""));
  const auto original = savedSourceFor(loaded.document);
  expectEqual(original, leftSeparator + rightSeparator + "C\n", "cleared rows retain mixed separator bytes");

  for (size_t index = 0; index < 2; index += 1) {
    const auto joined = loaded.document->applyTransaction(
        MarkdownTransaction("joinEmptyBlocks", left, std::nullopt, right, std::nullopt, std::nullopt));
    expect(joined.removedSeparator.has_value(), "join returns removed source bytes");
    expectEqual(*joined.removedSeparator, leftSeparator, "join returns the exact separator");
    expectEqual(savedSourceFor(loaded.document), rightSeparator + "C\n", "join preserves the trailing separator");
    const auto split = loaded.document->applyTransaction(
        MarkdownTransaction("splitBlock", left, joined.removedSeparator, "", "", std::nullopt));
    right = split.changedRange.blockIds[1];
    expectEqual(savedSourceFor(loaded.document), original, "restoring two rows restores all source bytes");
    expectDocumentInvariants(loaded.document);
  }
}

void testSplitSeparatorOverrideOnlyAcceptsBlankWhitespace() {
  LoadedDocument loaded("Hello\n");
  const auto first = loaded.document->applyTransaction(splitBlock(loaded.document->getBlockKey(0), "Hello", ""));
  const auto blank = first.changedRange.blockIds[1];
  const auto original = savedSourceFor(loaded.document);
  const MarkdownTransaction invalid[] = {
      MarkdownTransaction("splitBlock", blank, "X", "", "", std::nullopt),
      MarkdownTransaction("splitBlock", blank, "\n", "A", "", std::nullopt),
      MarkdownTransaction("splitBlock", blank, "\n", "", "B", std::nullopt),
  };
  for (const auto& transaction : invalid) {
    bool refused = false;
    try {
      loaded.document->applyTransaction(transaction);
    } catch (const std::runtime_error&) {
      refused = true;
    }
    expect(refused, "split refuses a non-whitespace separator or nonempty halves");
    expectEqual(savedSourceFor(loaded.document), original, "refused split keeps the source");
  }

  const auto result = loaded.document->applyTransaction(MarkdownTransaction("splitBlock", blank, "", "", "", std::nullopt));
  expectEqual(result.changedRange.blockIds.size(), static_cast<size_t>(2), "an explicitly empty separator restores both rows");
  expectEqual(savedSourceFor(loaded.document), original, "an explicitly empty separator leaves source bytes unchanged");
  expectDocumentInvariants(loaded.document);
}

void testJoinEmptyBlocksPreservesEof() {
  for (const std::string lineEnding : {"\n", "\r\n"}) {
    LoadedDocument loaded("Hello" + lineEnding);
    const auto first = loaded.document->applyTransaction(splitBlock(loaded.document->getBlockKey(0), "Hello", ""));
    const auto second = loaded.document->applyTransaction(splitBlock(first.changedRange.blockIds[1], "", ""));
    const auto result = loaded.document->applyTransaction(
        MarkdownTransaction("joinEmptyBlocks", second.changedRange.blockIds[0], std::nullopt,
            second.changedRange.blockIds[1], std::nullopt, std::nullopt));
    expectEqual(loaded.document->getBlockCount(), static_cast<size_t>(2), "only the trailing empty row is removed");
    expectEqual(result.changedRange.blockIds[0], second.changedRange.blockIds[0], "the retained row can be focused");
    expectEqual(savedSourceFor(loaded.document), "Hello" + lineEnding + lineEnding + lineEnding,
        "the original final line ending is preserved");
    expectDocumentInvariants(loaded.document);
  }
}

void testReplaceBlockTextRefusesNeighborChanges() {
  LoadedDocument loaded("Please log in to continue.\n\nNext\n");
  const auto targetId = loaded.document->getBlockKey(0);
  const auto expectRefused = [&](const std::string& markdown) {
    const auto source = savedSourceFor(loaded.document);
    const auto before = blocksFor(loaded.document);
    bool refused = false;
    try {
      loaded.document->applyTransaction(MarkdownTransaction("replaceBlockText", targetId, markdown, std::nullopt, std::nullopt, std::nullopt));
    } catch (const std::runtime_error& error) {
      refused = std::string(error.what()) == "This fix could change the document structure.";
    }
    expect(refused, "text replacement refuses a change beyond its text: " + markdown);
    expectEqual(savedSourceFor(loaded.document), source, "refused replacement keeps the source");
    const auto after = blocksFor(loaded.document);
    expectEqual(after.size(), before.size(), "refused replacement keeps the rows");
    for (size_t index = 0; index < after.size(); index += 1) {
      expectEqual(after[index].id, before[index].id, "refused replacement keeps row ids");
      expectEqual(after[index].markdown, before[index].markdown, "refused replacement keeps row markdown");
    }
  };

  expectRefused("- Please log in to continue.");
  expectRefused("Please log in\n\nto continue.");
  expectRefused("\nPlease log in to continue.");
  const auto replaced = loaded.document->applyTransaction(
      MarkdownTransaction("replaceBlockText", targetId, "Please sign in to continue.", std::nullopt, std::nullopt, std::nullopt));
  expectEqual(replaced.changedRange.deleteCount, 1, "text replacement changes one block");
  expectEqual(loaded.document->getRenderBlockById(targetId).markdown, "Please sign in to continue.", "text replacement applies");

  const auto emptyId = loaded.document->applyTransaction(splitBlock(targetId, "Please sign in to continue.", "")).changedRange.blockIds[1];
  const auto adjacentEdit = loaded.document->applyTransaction(
      MarkdownTransaction("replaceBlockText", targetId, "Please log in to continue.", std::nullopt, std::nullopt, std::nullopt));
  expectEqual(adjacentEdit.changedRange.deleteCount, 1, "text replacement leaves the neighboring blank row in place");
  expectEqual(loaded.document->getIndexForBlockId(emptyId), 1, "the row Return created stays addressable");
  expectDocumentInvariants(loaded.document);
}

void testRegisteredBlockReadsDuringStructuralEdits() {
  LoadedDocument loaded("Hello world\n\nTail\n");
  const auto blockId = loaded.document->getBlockKey(0);
  const auto tailId = loaded.document->getBlockKey(1);
  expectEqual(pathForRegisteredBlockId(blockId), loaded.file.path, "rendering uses the owning document path");
  expectEqual(pathForRegisteredBlockId("missing"), "", "unregistered blocks have no image base path");
  std::atomic<size_t> readCount = 0;
  std::atomic<bool> invalidRead = false;
  {
    // Native layout/keyboard callbacks read through the registry, concurrently
    // with JS transactions. Two readers also exercise lazy text-cache access.
    auto readBlocks = [&](std::stop_token stop) {
      while (!stop.stop_requested()) {
        const auto metadata = metadataForRegisteredBlockId(blockId);
        const auto markdown = markdownForRegisteredBlockId(blockId);
        if (metadata.id != blockId || metadata.type != "paragraph" ||
            (markdown != "Hello" && markdown != "Hello world") ||
            markdownForRegisteredBlockId(tailId) != "Tail") {
          invalidRead = true;
        }
        readCount.fetch_add(1);
      }
    };
    std::jthread firstReader(readBlocks);
    std::jthread secondReader(readBlocks);
    while (readCount.load() == 0) {
      std::this_thread::yield();
    }
    for (size_t index = 0; index < 500; index += 1) {
      const auto result = loaded.document->applyTransaction(splitBlock(blockId, "Hello", "world"));
      loaded.document->applyTransaction(replaceBlockRange(blockId, result.changedRange.blockIds[1], "Hello world"));
    }
  }
  expect(!invalidRead.load(), "registered reads return complete blocks during structural edits");
  expectEqual(loaded.document->getBlockCount(), 2, "concurrent editing preserves block count");
  expectDocumentInvariants(loaded.document);
}

void testUpdateBlockCanBecomeMultipleParagraphs() {
  LoadedDocument loaded("First\n\nTail\n");
  const auto before = blocksFor(loaded.document);
  const auto result = loaded.document->applyTransaction(updateBlock(before[0].id, "First\n\nInserted"));
  const auto after = blocksFor(loaded.document);
  const std::string source = savedSourceFor(loaded.document);

  expectEqual(source, "First\n\nInserted\n\nTail\n", "multi-paragraph source");
  expectEqual(after.size(), 3, "multi-paragraph block count");
  expectEqual(after[0].id, before[0].id, "multi-paragraph preserves first id");
  expectEqual(after[0].markdown, "First", "multi-paragraph first block");
  expectEqual(after[1].markdown, "Inserted", "multi-paragraph inserted block");
  expectEqual(after[2].id, before[1].id, "multi-paragraph preserves suffix id");
  expectEqual(result.changedRange.deleteCount, 1, "multi-paragraph delete count");
  expectEqual(result.changedRange.blockIds.size(), 2, "multi-paragraph inserted range count");
  expectTransactionResultInvariants(before, after, result, source);
  expectDocumentInvariants(loaded.document);
}

void testMoveWithEmptyEditableBlocks() {
  LoadedDocument loaded("Alpha\n\nBeta\n\nGamma\n");
  auto blocks = blocksFor(loaded.document);
  const auto emptyId = blocks[1].id;
  const auto gammaId = blocks[2].id;
  loaded.document->applyTransaction(updateBlock(emptyId, ""));
  for (const auto& placement : {"after", "before"}) {
    const auto before = blocksFor(loaded.document);
    const auto result = loaded.document->applyTransaction(moveBlockRange(emptyId, emptyId, gammaId, placement));
    const auto after = blocksFor(loaded.document);
    expectEqual(after.size(), 3, "move retains empty row");
    expectEqual(loaded.document->getRenderBlockById(emptyId).markdown, "", "empty row identity remains editable");
    expectEqual(after[placement == std::string("after") ? 2 : 1].id, emptyId, "empty row moves to requested position");
    expectTransactionResultInvariants(before, after, result, savedSourceFor(loaded.document));
    expectDocumentInvariants(loaded.document);
  }
}

void testFenceLengthsAndUnclosedBlocks() {
  const std::vector<std::string> fencedBlocks = {
      "````md\n```\nnested example\n```\n````",
      "~~~~ts\n~~~\nstill code\n~~~~~",
      "```ts\n```not a closing fence\ncode\n```",
      "```ts\n    ```\ncode\n```",
  };
  for (const auto& fenced : fencedBlocks) {
    LoadedDocument loaded(fenced + "\n\nTail\n");
    const auto blocks = blocksFor(loaded.document);
    expectEqual(blocks.size(), 2, "fence boundaries preserve following paragraph");
    expectEqual(blocks[0].markdown, fenced, "short or invalid closing fences remain code");
    expectEqual(blocks[1].markdown, "Tail", "text after valid closing fence");
    expectDocumentInvariants(loaded.document);
  }
  LoadedDocument unclosed("```ts\ncode\n\n# still code\n\nlast line\n");
  const auto blocks = blocksFor(unclosed.document);
  expectEqual(blocks.size(), 1, "unclosed fence consumes the remaining document");
  expectEqual(blocks[0].markdown, "```ts\ncode\n\n# still code\n\nlast line", "unclosed fence content");
}

void testUpdateBlockUsesParserForCodeBlockBoundaries() {
  LoadedDocument loaded("Intro\n\nTail\n");
  const auto before = blocksFor(loaded.document);
  loaded.document->applyTransaction(updateBlock(before[0].id, "```js\nconst x = 1\n```\n\nAfter code"));
  const auto after = blocksFor(loaded.document);
  const std::string source = savedSourceFor(loaded.document);

  expectEqual(source, "```js\nconst x = 1\n```\n\nAfter code\n\nTail\n", "code block source");
  expectEqual(after.size(), 3, "code block structural edit count");
  expectEqual(after[0].id, before[0].id, "code block preserves edited id");
  expectEqual(after[0].type, "codeBlock", "code block type");
  expectEqual(after[0].markdown, "```js\nconst x = 1\n```", "code block markdown");
  expectEqual(after[1].markdown, "After code", "code block following paragraph");
  expectEqual(after[2].id, before[1].id, "code block preserves suffix id");
  expectDocumentInvariants(loaded.document);
}

void testUpdateBlockUsesParserForTables() {
  LoadedDocument loaded("Intro\n\nTail\n");
  const auto before = blocksFor(loaded.document);
  loaded.document->applyTransaction(updateBlock(before[0].id, "| A | B |\n|---|---|\n| 1 | 2 |"));
  const auto after = blocksFor(loaded.document);

  expectEqual(after.size(), 2, "table edit block count");
  expectEqual(after[0].id, before[0].id, "table edit preserves id");
  expectEqual(after[0].type, "table", "table edit type");
  expectEqual(after[0].markdown, "| A | B |\n|---|---|\n| 1 | 2 |", "table markdown");
  expectEqual(after[1].id, before[1].id, "table edit preserves suffix id");
  expectDocumentInvariants(loaded.document);
}

void testUpdateBlockToEmptyPreservesEditableBlock() {
  LoadedDocument loaded("First\n\nSecond\n");
  const auto before = blocksFor(loaded.document);
  const auto result = loaded.document->applyTransaction(updateBlock(before[0].id, ""));
  const auto after = blocksFor(loaded.document);
  const std::string source = savedSourceFor(loaded.document);

  expectEqual(source, "\n\nSecond\n", "empty update source");
  expectEqual(after.size(), 2, "empty update block count");
  expectEqual(after[0].id, before[0].id, "empty update preserves edited id");
  expectEqual(after[0].markdown, "", "empty update markdown");
  expectEqual(after[0].type, "paragraph", "empty update type");
  expectEqual(after[1].id, before[1].id, "empty update preserves suffix id");
  expectEqual(result.changedRange.deleteCount, 1, "empty update delete count");
  expectTransactionResultInvariants(before, after, result, source);
  expectDocumentInvariants(loaded.document);
}

void testUpdateBlockToWhitespaceOnlyPreservesEditableBlock() {
  LoadedDocument loaded("First\n\nSecond\n");
  const auto before = blocksFor(loaded.document);
  const auto result = loaded.document->applyTransaction(updateBlock(before[0].id, "\n \n"));
  const auto after = blocksFor(loaded.document);
  const std::string source = savedSourceFor(loaded.document);

  expect(source.find("Second\n") != std::string::npos, "whitespace update preserves suffix source");
  expectEqual(after.size(), 2, "whitespace update block count");
  expectEqual(after[0].id, before[0].id, "whitespace update preserves edited id");
  expectEqual(after[0].markdown, "", "whitespace update markdown");
  expectEqual(after[0].type, "paragraph", "whitespace update type");
  expectEqual(after[1].id, before[1].id, "whitespace update preserves suffix id");
  expectEqual(result.changedRange.deleteCount, 1, "whitespace update delete count");
  expectTransactionResultInvariants(before, after, result, source);
  expectDocumentInvariants(loaded.document);
}

void testDeletingAllBlocksPreservesEditableBlockAndExactHistory() {
  {
    LoadedDocument loaded("First\n\nSecond");
    const auto before = blocksFor(loaded.document);
    const auto deleted = loaded.document->applyTransaction(replaceBlockRange(before.front().id, before.back().id, ""));
    const auto after = blocksFor(loaded.document);
    expectEqual(after.size(), 1, "empty range replacement leaves an editable block");
    expectEqual(after[0].id, before.front().id, "editable block keeps the first selected id");
    expectTransactionResultInvariants(before, after, deleted, "");
  }
  for (const bool precedingBlank : {false, true}) {
    LoadedDocument loaded("Only");
    std::string textId = loaded.document->getBlockKey(0);
    if (precedingBlank) {
      const auto split = loaded.document->applyTransaction(splitBlock(textId, "", "Only"));
      textId = split.changedRange.blockIds.at(1);
    }
    loaded.document->applyTransaction(splitBlock(textId, "Only", ""));
    const auto before = blocksFor(loaded.document);
    const auto beforeIds = blockIdsFor(before);
    const std::string prefix = precedingBlank ? "\n\n" : "";
    const std::string blankSource = prefix + "\n\n";
    const auto cleared = loaded.document->applyTransaction(replaceBlockRange(textId, textId, ""));
    const auto empty = blocksFor(loaded.document);
    expect(blockIdsFor(empty) == beforeIds, "narrow deletion keeps the edit target and unselected blanks");
    expectEqual(empty[precedingBlank ? 1 : 0].markdown, "", "edit target is now blank");
    expect(cleared.changedRange.blockIds == std::vector<std::string>{textId}, "Undo can target the edited row directly");
    expectEqual(savedSourceFor(loaded.document), blankSource, "narrow deletion preserves separator bytes");
    expectTransactionResultInvariants(before, empty, cleared, blankSource);

    loaded.document->applyTransaction(replaceBlockRange(textId, textId, "Only"));
    expectEqual(savedSourceFor(loaded.document), prefix + "Only\n\n", "ordinary range Undo restores exact bytes");
    expect(blockIdsFor(blocksFor(loaded.document)) == beforeIds, "ordinary range Undo keeps row IDs");
  }
  const std::string source = "\r\nFirst\r\n\r\n\r\nSecond\r\n";
  LoadedDocument loaded(source);
  const auto initial = blocksFor(loaded.document);
  const std::string firstId = initial.front().id;
  const std::string lastId = initial.back().id;
  loaded.document->applyTransaction(splitBlock(firstId, "First", ""));
  const std::string beforeEdit = savedSourceFor(loaded.document);
  const auto edited = loaded.document->applyTransaction(updateBlock(lastId, "Edited Second"));
  const auto before = blocksFor(loaded.document);
  const auto beforeClear = savedSourceFor(loaded.document);
  expectEqual(before.size(), 3, "Return leaves a live blank row before the edited paragraph");
  expectEqual(before[1].markdown, "", "middle row is an editable placeholder");

  const auto deleted = loaded.document->replaceDocument(firstId, lastId, std::nullopt);
  const auto empty = blocksFor(loaded.document);
  expectEqual(empty.size(), 1, "cleared document has one editable block");
  expectEqual(empty[0].id, firstId, "clearing keeps the first selected id");
  expectEqual(empty[0].markdown, "", "editable block is blank");
  expectEqual(empty[0].type, "paragraph", "editable block uses the normal paragraph row");
  expectEqual(savedSourceFor(loaded.document), "", "clearing removes every source byte");
  expect(deleted.revision > edited.revision, "clear advances the revision");
  expect(deleted.removedDocument.has_value(), "clearing records the previous document");
  expectEqual((*deleted.removedDocument)->getSourceSize(), beforeClear.size(), "undo state owns the complete source");
  expectTransactionResultInvariants(before, empty, deleted, "");

  LoadedDocument reopened("");
  const std::string reopenedId = reopened.document->getBlockKey(0);
  bool rejectedForeign = false;
  try {
    reopened.document->replaceDocument(reopenedId, reopenedId, deleted.removedDocument);
  } catch (const std::runtime_error&) {
    rejectedForeign = true;
  }
  expect(rejectedForeign, "reopening creates a different owner for Undo state");
  expectEqual(savedSourceFor(reopened.document), "", "rejecting a foreign state preserves source");

  const auto restored = loaded.document->replaceDocument(firstId, firstId, deleted.removedDocument);
  const auto after = blocksFor(loaded.document);
  expectEqual(after.size(), before.size(), "undo preserves the live block partition");
  expectEqual(after[1].id, before[1].id, "undo restores the same editable blank row");
  expectEqual(after[1].markdown, "", "restored blank row stays editable");
  expectEqual(after.back().id, lastId, "undo restores the original following-row ID");
  expectEqual(savedSourceFor(loaded.document), beforeClear, "undo restores exact source bytes");
  expect(restored.revision > deleted.revision, "undo advances the revision");
  expectTransactionResultInvariants(empty, after, restored, beforeClear);

  bool rejectedConsumed = false;
  try {
    loaded.document->replaceDocument(firstId, lastId, deleted.removedDocument);
  } catch (const std::runtime_error&) {
    rejectedConsumed = true;
  }
  expect(rejectedConsumed, "an installed undo state cannot be reused");

  loaded.document->applyTransaction(updateBlock(lastId, "Second"));
  expectEqual(savedSourceFor(loaded.document), beforeEdit, "earlier Undo still targets the original paragraph");
  loaded.document->applyTransaction(updateBlock(lastId, "Edited Second"));
  const auto redone = loaded.document->replaceDocument(firstId, lastId, restored.removedDocument);
  expectEqual(savedSourceFor(loaded.document), "", "redo clears all bytes again");
  expect(redone.revision > restored.revision, "redo advances the revision");
  loaded.document->replaceDocument(firstId, firstId, redone.removedDocument);
  expectEqual(blocksFor(loaded.document)[1].id, before[1].id, "Undo after Redo still restores the original blank row");
  expectEqual(savedSourceFor(loaded.document), beforeClear, "Undo after Redo preserves exact bytes");

  loaded.document->applyTransaction(splitBlock(lastId, "Edited Second", "New"));
  const auto newId = blocksFor(loaded.document).back().id;
  expect(!containsBlockId(before, newId), "an unrelated edit allocates a new block ID");
  expectDocumentInvariants(loaded.document);

  std::weak_ptr<HybridMarkdownDocumentContentSpec> dropped;
  {
    const auto current = blocksFor(loaded.document);
    const auto clear = loaded.document->replaceDocument(current.front().id, current.back().id, std::nullopt);
    dropped = *clear.removedDocument;
  }
  expect(dropped.expired(), "discarding the Undo state releases the previous document graph");
}

void testReplaceBlockRangeUsesParserForCodeBlockBoundaries() {
  LoadedDocument loaded("Intro\n\nMiddle\n\nTail\n");
  const auto before = blocksFor(loaded.document);
  const auto result = loaded.document->applyTransaction(replaceBlockRange(
      before[0].id,
      before[1].id,
      "```js\nconst x = 1\n```\n\nAfter code"));
  const auto after = blocksFor(loaded.document);
  const std::string source = savedSourceFor(loaded.document);

  expectEqual(source, "```js\nconst x = 1\n```\n\nAfter code\n\nTail\n", "range code block source");
  expectEqual(after.size(), 3, "range code block count");
  expectEqual(after[0].type, "codeBlock", "range code block type");
  expectEqual(after[0].markdown, "```js\nconst x = 1\n```", "range code block markdown");
  expectEqual(after[1].markdown, "After code", "range following paragraph");
  expectEqual(after[2].id, before[2].id, "range code block preserves suffix id");
  expectEqual(result.retiredBlockIds.size(), 1, "range code block retired count");
  expectTransactionResultInvariants(before, after, result, source);
  expectDocumentInvariants(loaded.document);
}

void testReplaceBlockRangeUsesParserForTables() {
  LoadedDocument loaded("Intro\n\nMiddle\n\nTail\n");
  const auto before = blocksFor(loaded.document);
  loaded.document->applyTransaction(replaceBlockRange(before[0].id, before[1].id, "| A | B |\n|---|---|\n| 1 | 2 |"));
  const auto after = blocksFor(loaded.document);
  const std::string source = savedSourceFor(loaded.document);

  expectEqual(source, "| A | B |\n|---|---|\n| 1 | 2 |\n\nTail\n", "range table source");
  expectEqual(after.size(), 2, "range table count");
  expectEqual(after[0].type, "table", "range table type");
  expectEqual(after[0].markdown, "| A | B |\n|---|---|\n| 1 | 2 |", "range table markdown");
  expectEqual(after[1].id, before[2].id, "range table preserves suffix id");
  expectDocumentInvariants(loaded.document);
}

void testReplaceBlockRangeWithWhitespaceOnlyPreservesEditableBlock() {
  LoadedDocument loaded("Intro\n\nMiddle\n\nTail\n");
  const auto before = blocksFor(loaded.document);
  const auto result = loaded.document->applyTransaction(replaceBlockRange(before[0].id, before[1].id, "\n \n"));
  const auto after = blocksFor(loaded.document);
  const std::string source = savedSourceFor(loaded.document);

  expect(source.find("Tail\n") != std::string::npos, "range whitespace preserves suffix source");
  expectEqual(after.size(), 2, "range whitespace block count");
  expectEqual(after[0].id, before[0].id, "range whitespace preserves first selected id");
  expectEqual(after[0].markdown, "", "range whitespace markdown");
  expectEqual(after[0].type, "paragraph", "range whitespace type");
  expectEqual(after[1].id, before[2].id, "range whitespace preserves suffix id");
  expectEqual(result.retiredBlockIds.size(), 1, "range whitespace retired count");
  expectTransactionResultInvariants(before, after, result, source);
  expectDocumentInvariants(loaded.document);
}

void testDeleteToEofWithEmptyPredecessorTrimsItsSeparator() {
  // Deleting to EOF when the preceding block is empty must trim that block's trailing separator.
  // Previously the EOF separator-trim path missed the excluded-empty-predecessor window.
  for (const auto& lineEnding : std::vector<std::string>{"\n", "\r\n"}) {
    const std::string sep = lineEnding + lineEnding;
    // Start with ["A", "B"], then split A to get ["A", "", "B"].
    LoadedDocument loaded("A" + sep + "B" + lineEnding);
    const auto initial = blocksFor(loaded.document);
    const auto aId = initial[0].id;
    const auto bId = initial[1].id;
    // splitBlock("A", "A", "") → ["A" (id=aId), "" (new id), "B" (id=bId)]
    const auto split = loaded.document->applyTransaction(splitBlock(aId, "A", ""));
    const auto emptyId = split.changedRange.blockIds[1];
    // Delete block B at EOF. The preceding block is empty.
    loaded.document->applyTransaction(replaceBlockRange(bId, bId, std::nullopt));
    const auto after = blocksFor(loaded.document);
    expectEqual(after.size(), 2, "delete EOF with empty predecessor: two blocks remain");
    expectEqual(after[0].id, aId, "A id preserved");
    expectEqual(after[0].markdown, "A", "A content preserved");
    expectEqual(after[1].id, emptyId, "empty block id preserved");
    expectEqual(after[1].markdown, "", "empty block content preserved");
    // Saved source must be "A" + sep (no trailing separator from the now-last empty block).
    const std::string savedSource = savedSourceFor(loaded.document);
    const std::string label = std::string("delete EOF trims empty predecessor separator (") + (lineEnding == "\n" ? "LF" : "CRLF") + ")";
    expectEqual(savedSource, "A" + sep, label);
    expectDocumentInvariants(loaded.document);
  }
}

void testMoveBlockRangeMovesSingleBlockUp() {
  LoadedDocument loaded("First\n\nSecond\n\nThird\n");
  const auto before = blocksFor(loaded.document);
  const auto result = loaded.document->applyTransaction(moveBlockRange(before[1].id, before[1].id, before[0].id, "before"));
  const auto after = blocksFor(loaded.document);
  const std::string source = savedSourceFor(loaded.document);

  expectEqual(source, "Second\n\nFirst\n\nThird\n", "move single block up source");
  expect(!result.changedRange.retainsFirstChangedBlock, "move reports changed range as a splice");
  expectEqual(after[0].id, before[1].id, "move up first id");
  expectEqual(after[1].id, before[0].id, "move up second id");
  expectEqual(after[2].id, before[2].id, "move up suffix id");
  expectEqual(result.retiredBlockIds.size(), 0, "move up retired ids");
  expectTransactionResultInvariants(before, after, result, source);
  expectDocumentInvariants(loaded.document);
}

void testMoveBlockRangePreservesSeparatorBytes() {
  const std::string original = "\r\n\nAlpha\r\n\r\nBeta\n\n\nGamma\r\n\r\n";
  LoadedDocument loaded(original);
  const auto before = blocksFor(loaded.document);
  const auto alpha = before[0].id;
  const auto beta = before[1].id;
  const auto moved = loaded.document->applyTransaction(moveBlockRange(beta, beta, alpha, "before"));
  const auto after = blocksFor(loaded.document);
  const auto expected = "\r\n\nBeta\r\n\r\nAlpha\n\n\nGamma\r\n\r\n";
  expectEqual(savedSourceFor(loaded.document), expected, "moving rows retains leading, trailing and mixed separators");
  expect(!moved.moveSeparators, "unchanged gaps do not need Undo state");
  expectEqual(after[2].id, before[2].id, "moving rows preserves the untouched block identity");
  expectTransactionResultInvariants(before, after, moved, expected);

  const auto undone = loaded.document->applyTransaction(moveBlockRange(beta, beta, alpha, "after"));
  const auto restored = blocksFor(loaded.document);
  expectEqual(savedSourceFor(loaded.document), original, "moving back restores original bytes");
  expect(blockIdsFor(restored) == blockIdsFor(before), "moving back restores original row identities");
  expectTransactionResultInvariants(after, restored, undone, original);
  expectDocumentInvariants(loaded.document);
}

void testMoveBlockRangeSeparatesNewParagraphNeighbors() {
  const std::string original = "Prev\r\n# Heading\n\nAlpha\n\nBeta\n# Untouched\nTail\n";
  LoadedDocument loaded(original);
  const auto before = blocksFor(loaded.document);
  const auto heading = before[1].id;
  const auto beta = before[3].id;
  const auto moved = loaded.document->applyTransaction(moveBlockRange(heading, heading, beta, "after"));
  const auto after = blocksFor(loaded.document);
  const auto expected = "Prev\r\n\r\nAlpha\n\nBeta\n\n# Heading\n# Untouched\nTail\n";
  expectEqual(savedSourceFor(loaded.document), expected, "the new paragraph pair needs a blank line and the untouched heading does not");
  expectEqual(after[1].id, before[2].id, "moving the heading keeps Alpha editable");
  expectEqual(after[2].id, beta, "moving the heading keeps Beta editable");
  expectEqual(after[3].id, heading, "moving the heading keeps its identity");
  expectTransactionResultInvariants(before, after, moved, expected);
  expectDocumentInvariants(loaded.document);

  expect(moved.moveSeparators == std::vector{MarkdownMoveSeparator(1, "\r\n")}, "the move captures only the padded separator");
  const auto undone = loaded.document->applyTransaction(moveBlockRange(heading, heading, before[0].id, "after", moved.moveSeparators));
  const auto restored = blocksFor(loaded.document);
  expectEqual(savedSourceFor(loaded.document), original, "undo restores the exact original separator");
  expect(blockIdsFor(restored) == blockIdsFor(before), "undo restores block order and IDs");
  expectTransactionResultInvariants(after, restored, undone, original);

  const auto redone = loaded.document->applyTransaction(moveBlockRange(heading, heading, beta, "after", undone.moveSeparators));
  const auto reordered = blocksFor(loaded.document);
  expectEqual(savedSourceFor(loaded.document), expected, "redo restores the exact padded separator");
  expect(blockIdsFor(reordered) == blockIdsFor(after), "redo restores moved block order and IDs");
  expectTransactionResultInvariants(restored, reordered, redone, expected);
  expect(redone.moveSeparators == moved.moveSeparators, "undo after redo will restore the same separator");
  expectDocumentInvariants(loaded.document);
}

void testMoveBlockRangeRoundTripsWithEditableEmptyRow() {
  LoadedDocument loaded("Prev\r\n# Heading\n\nAlpha\n\nCleared\n\n# Untouched\n");
  const auto blank = loaded.document->getBlockKey(3);
  loaded.document->applyTransaction(updateBlock(blank, ""));
  const auto before = blocksFor(loaded.document);
  const auto heading = before[1].id;
  const auto original = "Prev\r\n# Heading\n\nAlpha\n\n\n\n# Untouched\n";
  const auto expected = "Prev\r\n\r\nAlpha\n\n\n\n# Heading\n\n# Untouched\n";
  expectEqual(savedSourceFor(loaded.document), original, "clearing a row keeps its neighboring separators");
  const auto moved = loaded.document->applyTransaction(moveBlockRange(heading, heading, blank, "after"));
  const auto after = blocksFor(loaded.document);
  expectEqual(savedSourceFor(loaded.document), expected, "move pads only the new paragraph pair");
  expectEqual(after[2].id, blank, "moving a heading past an empty row keeps the empty row");
  expectEqual(after[2].markdown, "", "the empty row keeps its editable zero-length markdown");
  expectTransactionResultInvariants(before, after, moved, expected);
  expectDocumentInvariants(loaded.document);

  const auto undone = loaded.document->applyTransaction(moveBlockRange(heading, heading, before[0].id, "after", moved.moveSeparators));
  const auto restored = blocksFor(loaded.document);
  expectEqual(savedSourceFor(loaded.document), original, "undo restores mixed separators and the empty row");
  expect(blockIdsFor(restored) == blockIdsFor(before), "undo restores row identities including the empty row");
  expectTransactionResultInvariants(after, restored, undone, original);

  loaded.document->applyTransaction(moveBlockRange(heading, heading, blank, "after", undone.moveSeparators));
  expectEqual(savedSourceFor(loaded.document), expected, "redo restores the moved bytes with the empty row");
  expect(blockIdsFor(blocksFor(loaded.document)) == blockIdsFor(after), "redo preserves the moved row identities including the empty row");
  expectDocumentInvariants(loaded.document);
}

void testMoveBlockRangeMovesSingleBlockDown() {
  LoadedDocument loaded("First\n\nSecond\n\nThird\n");
  const auto before = blocksFor(loaded.document);
  const auto result = loaded.document->applyTransaction(moveBlockRange(before[1].id, before[1].id, before[2].id, "after"));
  const auto after = blocksFor(loaded.document);
  const std::string source = savedSourceFor(loaded.document);

  expectEqual(source, "First\n\nThird\n\nSecond\n", "move single block down source");
  expectEqual(after[1].id, before[2].id, "move down middle id");
  expectEqual(after[2].id, before[1].id, "move down last id");
  expectEqual(result.changedRange.deleteCount, 2, "move down changed range delete count");
  expectTransactionResultInvariants(before, after, result, source);
  expectDocumentInvariants(loaded.document);
}

void testMoveBlockRangeMovesMultipleBlocksAcrossTarget() {
  LoadedDocument loaded("One\n\nTwo\n\nThree\n\nFour\n\nFive\n");
  const auto before = blocksFor(loaded.document);
  const auto result = loaded.document->applyTransaction(moveBlockRange(before[1].id, before[2].id, before[4].id, "after"));
  const auto after = blocksFor(loaded.document);
  const std::string source = savedSourceFor(loaded.document);

  expectEqual(source, "One\n\nFour\n\nFive\n\nTwo\n\nThree\n", "move range after target source");
  expectEqual(after[1].id, before[3].id, "move range fills first changed slot");
  expectEqual(after[2].id, before[4].id, "move range fills second changed slot");
  expectEqual(after[3].id, before[1].id, "move range first moved id");
  expectEqual(after[4].id, before[2].id, "move range second moved id");
  expectTransactionResultInvariants(before, after, result, source);
  expectDocumentInvariants(loaded.document);
}

void testEditingEmptyItemKeepsListBlock() {
  const auto check = [](const std::string& original, const std::string& empty, const std::string& nested) {
    const std::string prefix = "# Before\n\n";
    const std::string suffix = "\n\nAfter the list.\n\n- Separate list\n";
    LoadedDocument loaded(prefix + original + suffix);
    const auto before = blocksFor(loaded.document);
    expectEqual(before.size(), 4, "fixture has one list between unchanged neighbors");
    for (const auto& markdown : {empty, nested, empty, original}) {
      const auto edit = loaded.document->applyTransaction(updateBlock(before[1].id, markdown));
      const auto after = blocksFor(loaded.document);
      expect(blockIdsFor(after) == blockIdsFor(before), "editing an empty sibling must keep the active list and its neighbors");
      expectEqual(edit.changedRange.blockIds.size(), 1, "the edit must only replace the active list");
      expectEqual(after[1].markdown, markdown, "the active list must keep all items and interior empty lines");
      expectEqual(savedSourceFor(loaded.document), prefix + markdown + suffix, "editing the list preserves source and separators");
    }
  };

  check("- First\n- Last", "- First\n\n- Last", "- First\n   - Inserted\n- Last");
  check("1. First\r\n2. Last", "1. First\r\n\r\n2. Last", "1. First\r\n   1. Inserted\r\n2. Last");
  check("- First\n  1. Child\n- Last", "- First\n\n  1. Child\n- Last",
        "- First\n   - Inserted\n  1. Child\n- Last");
}

void testSeparateListBlocksKeepLoadAndMoveBoundaries() {
  LoadedDocument mixed("- A\n\n* B\n");
  const auto lists = blocksFor(mixed.document);
  expectEqual(lists.size(), 2, "loading mixed bullet markers preserves both list blocks");
  expectEqual(lists[0].markdown, "- A", "first list retains its marker");
  expectEqual(lists[1].markdown, "* B", "second list retains its marker");
  mixed.document->applyTransaction(updateBlock(lists[0].id, "- A\n\n"));
  expect(blockIdsFor(blocksFor(mixed.document)) == blockIdsFor(lists), "a list edit cannot absorb a following list block");

  LoadedDocument moved("- A\n\n# Heading\n\n- B\n");
  const auto before = blocksFor(moved.document);
  const auto result = moved.document->applyTransaction(moveBlockRange(before[1].id, before[1].id, before[2].id, "after"));
  const auto after = blocksFor(moved.document);
  expect(blockIdsFor(after) == std::vector<std::string>{before[0].id, before[2].id, before[1].id},
         "moving the heading retains both independent list blocks");
  const auto expected = "- A\n\n- B\n\n# Heading\n";
  expectEqual(savedSourceFor(moved.document), expected, "heading move preserves the list separator");
  expectTransactionResultInvariants(before, after, result, expected);
}

void testEditingParagraphBesideEmptyListItem(bool paragraphFirst) {
  LoadedDocument loaded(paragraphFirst ? "Before.\n\n- A\n- B" : "- A\n- B\n\nAfter.");
  const auto original = blocksFor(loaded.document);
  expectEqual(original.size(), 2, "fixture has one list and one paragraph");
  const auto& list = original[paragraphFirst ? 1 : 0];
  const auto& paragraph = original[paragraphFirst ? 0 : 1];
  loaded.document->applyTransaction(updateBlock(list.id, "- A\n\n- B"));
  const auto before = blocksFor(loaded.document);
  expect(blockIdsFor(before) == blockIdsFor(original), "empty item must keep both block ids");

  const auto result = loaded.document->applyTransaction(updateBlock(paragraph.id, paragraphFirst ? "Longer before!" : "After!"));
  const auto after = blocksFor(loaded.document);
  expect(blockIdsFor(after) == blockIdsFor(original), "editing the paragraph must keep both original block ids");
  expect(result.changedRange.blockIds == std::vector<std::string>{paragraph.id}, "only the paragraph changed");
  const auto expected = paragraphFirst ? "Longer before!\n\n- A\n\n- B" : "- A\n\n- B\n\nAfter!";
  expectEqual(savedSourceFor(loaded.document), expected, "paragraph edit retains the empty item and both separators");
  expectTransactionResultInvariants(before, after, result, expected);
}

void testMoveListWithEmptyEditedItem() {
  LoadedDocument loaded("- A\n  1. Child\n- B\n\n# Heading\n");
  const auto original = blocksFor(loaded.document);
  loaded.document->applyTransaction(updateBlock(original[0].id, "- A\n\n  1. Child\n- B"));
  const auto before = blocksFor(loaded.document);
  const auto result = loaded.document->applyTransaction(moveBlockRange(before[0].id, before[0].id, before[1].id, "after"));
  const auto after = blocksFor(loaded.document);
  expect(blockIdsFor(after) == std::vector<std::string>{original[1].id, original[0].id}, "moving retains the edited list as one block");
  const auto expected = "# Heading\n\n- A\n\n  1. Child\n- B\n";
  expectEqual(savedSourceFor(loaded.document), expected, "moving the edited list preserves the empty line");
  expectTransactionResultInvariants(before, after, result, expected);
}

void testMoveBlockRangePreservesMixedBlockTypes() {
  LoadedDocument loaded("# Heading\n\n- One\n- Two\n\n```ts\nconst value = 1;\n```\n\n> Quote\n");
  const auto before = blocksFor(loaded.document);
  const auto result = loaded.document->applyTransaction(moveBlockRange(before[2].id, before[2].id, before[0].id, "before"));
  const auto after = blocksFor(loaded.document);
  const std::string source = savedSourceFor(loaded.document);

  expectEqual(after[0].id, before[2].id, "mixed move code id");
  expectEqual(after[0].type, "codeBlock", "mixed move code type");
  expectEqual(after[1].type, "heading", "mixed move heading type");
  expectEqual(after[2].type, "unorderedList", "mixed move list type");
  expectEqual(after[3].type, "quote", "mixed move quote type");
  expect(source.find("```ts\nconst value = 1;\n```\n\n# Heading") == 0, "mixed move source starts with code then heading");
  expectTransactionResultInvariants(before, after, result, source);
  expectDocumentInvariants(loaded.document);
}

std::string repeatedParagraphs(size_t count) {
  std::ostringstream source;
  for (size_t index = 0; index < count; index += 1) {
    if (index > 0) {
      source << "\n\n";
    }
    source << "Paragraph " << index;
  }
  source << "\n";
  return source.str();
}

void testLargeDocumentFarDownTransactions() {
  LoadedDocument loaded(repeatedParagraphs(180));
  expectDocumentInvariants(loaded.document);

  auto before = blocksFor(loaded.document);
  auto result = loaded.document->applyTransaction(updateBlock(before[140].id, "Far down\n\nInserted paragraph"));
  auto after = blocksFor(loaded.document);
  auto source = savedSourceFor(loaded.document);
  expectEqual(after[140].id, before[140].id, "far down edit preserves edited block id");
  expectEqual(after[142].id, before[141].id, "far down edit preserves following suffix id");
  expectTransactionResultInvariants(before, after, result, source);
  expectDocumentInvariants(loaded.document);

  before = blocksFor(loaded.document);
  result = loaded.document->applyTransaction(replaceBlockRange(before[135].id, before[145].id, "Replacement after scroll"));
  after = blocksFor(loaded.document);
  source = savedSourceFor(loaded.document);
  expectEqual(after[135].markdown, "Replacement after scroll", "far down range replacement markdown");
  expectTransactionResultInvariants(before, after, result, source);
  expectDocumentInvariants(loaded.document);

  before = blocksFor(loaded.document);
  result = loaded.document->applyTransaction(moveBlockRange(before[150].id, before[152].id, before[130].id, "before"));
  after = blocksFor(loaded.document);
  source = savedSourceFor(loaded.document);
  expectEqual(after[130].id, before[150].id, "far down move first moved id");
  expectEqual(after[131].id, before[151].id, "far down move second moved id");
  expectEqual(after[132].id, before[152].id, "far down move third moved id");
  expectTransactionResultInvariants(before, after, result, source);
  expectDocumentInvariants(loaded.document);
}

void testRepeatedLeadingSplitsKeepSuffixAddressable() {
  constexpr size_t initialBlockCount = 2048;
  constexpr size_t splitCount = 64;
  LoadedDocument loaded(repeatedParagraphs(initialBlockCount));
  const auto initialBlocks = blocksFor(loaded.document);
  const std::string tailBlockId = initialBlocks.back().id;

  for (size_t index = 0; index < splitCount; index += 1) {
    const std::string firstBlockId = loaded.document->getBlockKey(0);
    loaded.document->applyTransaction(splitBlock(firstBlockId, "Leading", "Inserted"));
  }

  expectEqual(
      static_cast<size_t>(loaded.document->getIndexForBlockId(tailBlockId)),
      initialBlockCount + splitCount - 1,
      "repeated leading splits keep suffix rank current");
  expectEqual(
      loaded.document->getBlockKey(initialBlockCount + splitCount - 1),
      tailBlockId,
      "repeated leading splits preserve suffix lookup");
  expectDocumentInvariants(loaded.document);
}

class DeterministicRandom {
public:
  explicit DeterministicRandom(uint32_t seed) : state_(seed) {}

  size_t nextIndex(size_t maxExclusive) {
    state_ = state_ * 1664525u + 1013904223u;
    return maxExclusive == 0 ? 0 : state_ % maxExclusive;
  }

private:
  uint32_t state_;
};

void testRandomizedTransactionSequence() {
  constexpr uint32_t seed = 0x7d3a49f1u;
  DeterministicRandom random(seed);
  LoadedDocument loaded(repeatedParagraphs(96));

  const std::vector<std::string> replacementMarkdown = {
      "Updated paragraph",
      "First paragraph\n\nSecond paragraph",
      "```ts\nconst value = 1;\n```",
      "| A | B |\n|---|---|\n| 1 | 2 |",
      "> Quote\n>\n> More quote",
      "- item one\n- item two",
      "1. ordered\n2. list",
      "## Heading",
  };

  for (size_t actionIndex = 0; actionIndex < 80; actionIndex += 1) {
    const auto before = blocksFor(loaded.document);
    expect(!before.empty(), "randomized document should keep at least one block");
    const auto action = random.nextIndex(4);
    const auto blockIndex = random.nextIndex(before.size());

    try {
      MarkdownTransactionResult result;
      if (action == 0 || before.size() < 3) {
        const auto& markdown = replacementMarkdown[random.nextIndex(replacementMarkdown.size())];
        result = loaded.document->applyTransaction(updateBlock(before[blockIndex].id, markdown));
      } else if (action == 1) {
        result = loaded.document->applyTransaction(splitBlock(before[blockIndex].id, "Split before", "Split after"));
      } else if (action == 2) {
        const auto secondOffset = random.nextIndex(5);
        const auto secondIndex = std::min(before.size() - 1, blockIndex + secondOffset);
        const auto rangeStart = std::min(blockIndex, secondIndex);
        const auto rangeEnd = std::max(blockIndex, secondIndex);
        result = loaded.document->applyTransaction(replaceBlockRange(before[rangeStart].id, before[rangeEnd].id, "Range replacement"));
      } else {
        const size_t rangeStart = std::min(blockIndex, before.size() - 2);
        const size_t maxRangeLength = std::min(static_cast<size_t>(3), before.size() - rangeStart - 1);
        const size_t rangeEnd = rangeStart + random.nextIndex(maxRangeLength);
        size_t targetIndex = random.nextIndex(before.size() - (rangeEnd - rangeStart + 1));
        if (targetIndex >= rangeStart) {
          targetIndex += rangeEnd - rangeStart + 1;
        }
        const std::string placement = random.nextIndex(2) == 0 ? "before" : "after";
        result = loaded.document->applyTransaction(moveBlockRange(before[rangeStart].id, before[rangeEnd].id, before[targetIndex].id, placement));
      }

      const auto after = blocksFor(loaded.document);
      const auto source = savedSourceFor(loaded.document);
      expectTransactionResultInvariants(before, after, result, source);
      expectDocumentInvariants(loaded.document);
    } catch (const std::exception& error) {
      std::ostringstream output;
      output << "random transaction sequence failed"
             << "\nseed: " << seed
             << "\naction index: " << actionIndex
             << "\nblock index: " << blockIndex
             << "\nerror: " << error.what()
             << "\nsource:\n" << savedSourceFor(loaded.document);
      throw std::runtime_error(output.str());
    }
  }
}

void testExternalFileConflicts() {
  LoadedDocument loaded("Original");
  auto document = loaded.document;
  const auto status = [&]() { return document->getFileStatus()->get(); };
  const auto writeDisk = [&](const std::string& text) { std::ofstream(loaded.file.path) << text; };
  const auto readDisk = [&]() {
    std::ifstream input(loaded.file.path);
    return std::string(std::istreambuf_iterator<char>(input), {});
  };
  const auto expectConflict = [&](bool saveAs) {
    bool rejected = false;
    try {
      if (saveAs) document->saveAs(loaded.file.path); else document->save(std::nullopt);
    } catch (const std::exception& error) {
      rejected = std::string(error.what()).find("MARKDOWN_FILE_CONFLICT:") != std::string::npos;
    }
    expect(rejected, "External changes must reject ordinary saves");
  };
  expectEqual(status(), "unchanged", "loaded baseline");
  chmod(loaded.file.path.c_str(), 0640);
  expectEqual(status(), "unchanged", "metadata-only changes");
  document->applyTransaction(updateBlock(document->getBlockKey(0), "Local"));
  expectEqual(status(), "unchanged", "local edits do not change baseline");
  writeDisk("External");
  expectEqual(status(), "changed", "in-place external write");
  expectConflict(false);
  expectConflict(true);
  expectEqual(readDisk(), "External", "failed saves preserve external contents");
  expectEqual(status(), "changed", "failed save preserves baseline");
  document->overwrite();
  expectEqual(readDisk(), "Local", "explicit overwrite");
  expectEqual(status(), "unchanged", "overwrite advances baseline");
  document->applyTransaction(updateBlock(document->getBlockKey(0), "Next"));
  document->save(std::nullopt);
  expectEqual(status(), "unchanged", "own save does not conflict");
  TempFile replacement("Replacement");
  std::rename(replacement.path.c_str(), loaded.file.path.c_str());
  expectEqual(status(), "changed", "atomic external replacement");
  TempFile copy;
  document->saveAs(copy.path);
  expectEqual(pathForRegisteredBlockId(document->getBlockKey(0)), copy.path, "Save As updates the image base path");
  expectEqual(readDisk(), "Replacement", "save separately preserves external version");
  expectEqual(status(), "unchanged", "save separately changes baseline and path");
  std::remove(copy.path.c_str());
  expectEqual(status(), "missing", "deleted file");
  bool rejected = false;
  try { document->save(std::nullopt); } catch (...) { rejected = true; }
  expect(rejected, "save must not silently recreate deleted file");
  document->overwrite();
  expectEqual(status(), "unchanged", "explicitly recreate deleted file");
}

void testSharedFileIdentityAndSaveCopy() {
  LoadedDocument original("Original");
  TempFile copy;
  TempFile alias;
  std::remove(alias.path.c_str());
  expect(symlink(original.file.path.c_str(), alias.path.c_str()) == 0, "create symbolic link");

  HybridMarkdownParser parser;
  const auto identity = parser.resolveFilePath(original.file.path);
  expectEqual(parser.resolveFilePath("file://" + alias.path), identity, "alias resolves to the original entry");
  expect(parser.resolveFilePath(copy.path) != identity, "different files retain their own identity");

  original.document->applyTransaction(updateBlock(original.document->getBlockKey(0), "Edited"));
  original.document->saveCopy(copy.path);
  auto separate = parser.loadMarkdownFile(copy.path, 1)->get().document;
  expectEqual(separate->getRenderBlockById(separate->getBlockKey(0)).markdown, "Edited", "copy contains local edits");
  expectEqual(original.document->getFileStatus()->get(), "unchanged", "copy keeps original baseline");
  expectEqual(pathForRegisteredBlockId(original.document->getBlockKey(0)), original.file.path, "copy retains original resource path");

  original.document->applyTransaction(updateBlock(original.document->getBlockKey(0), "Edited again"));
  original.document->save(std::nullopt);
  expectEqual(parser.resolveFilePath(original.file.path), identity, "atomic save preserves document identity");
  expectEqual(separate->getFileStatus()->get(), "unchanged", "saving the original does not alter the copy");
}

#if defined(__APPLE__)
void testFileIdentityGuardsRenameAndSave() {
  LoadedDocument loaded("Original");
  TempFile replacement("Original");
  TempFile destination;
  const auto readIdentity = [](const std::string& path, struct stat& info) {
    expect(lstat(path.c_str(), &info) == 0, "stat fixture");
    return std::to_string(info.st_dev) + ":" + std::to_string(info.st_ino) + ":" +
        std::to_string(info.st_birthtimespec.tv_sec) + ":" + std::to_string(info.st_birthtimespec.tv_nsec);
  };
  struct stat originalInfo, currentInfo;
  const auto original = readIdentity(loaded.file.path, originalInfo);
  const struct timespec times[] = {originalInfo.st_atimespec, originalInfo.st_mtimespec};
  expect(utimensat(AT_FDCWD, replacement.path.c_str(), times, 0) == 0, "copy source timestamps");
  expect(std::rename(replacement.path.c_str(), loaded.file.path.c_str()) == 0, "publish byte-identical replacement");
  const auto current = readIdentity(loaded.file.path, currentInfo);
  expect(current != original && currentInfo.st_size == originalInfo.st_size &&
      currentInfo.st_mtimespec.tv_sec == originalInfo.st_mtimespec.tv_sec &&
      currentInfo.st_mtimespec.tv_nsec == originalInfo.st_mtimespec.tv_nsec, "same bytes and mtime, different file identity");

  std::remove(destination.path.c_str());
  const auto expectStale = [&](const auto& mutate) {
    try {
      mutate();
    } catch (const std::exception& error) {
      expect(std::string(error.what()).find("file changed") != std::string::npos, error.what());
      return;
    }
    throw std::runtime_error("Stale identity unexpectedly accepted");
  };
  auto document = loaded.document;
  document->applyTransaction(updateBlock(document->getBlockKey(0), "Edited"));
  expectStale([&] { document->renameFile(destination.path, loaded.file.path, original); });
  expectStale([&] { document->save(original); });
  HybridMarkdownParser parser;
  expectStale([&] { parser.renameFile(loaded.file.path, destination.path, original); });
  expect(!std::filesystem::exists(destination.path), "stale Rename leaves destination absent");
  expectEqual(document->getFileStatus()->get(), "unchanged", "stale Save preserves the replacement's bytes");

  const auto published = document->save(current);
  expect(published.has_value() && *published != current, "Save returns the staging file's new identity");
  expectEqual(readIdentity(loaded.file.path, currentInfo), *published, "returned identity matches the published file");
  document->renameFile(destination.path, loaded.file.path, *published);
  expectEqual(readIdentity(destination.path, currentInfo), *published, "guarded Rename retains the saved object");
  std::ifstream input(destination.path);
  expectEqual(std::string(std::istreambuf_iterator<char>(input), {}), "Edited", "guarded Save publishes edited bytes");
  expect(chmod(destination.path.c_str(), 0) == 0, "make source unreadable");
  parser.renameFile(destination.path, loaded.file.path, *published);
  expectEqual(readIdentity(loaded.file.path, currentInfo), *published, "standalone rename preserves an unreadable source");
  expect(chmod(loaded.file.path.c_str(), 0600) == 0, "restore source permissions");
}

void testRenameFilePreservesBytesAndDocument() {
  LoadedDocument loaded("# Heading\n\nOriginal");
  TempFile destination("Other file");
  auto document = loaded.document;
  const auto blockId = document->getBlockKey(1);
  document->applyTransaction(updateBlock(blockId, "Local edit"));
  const auto read = [](const std::string& path) {
    std::ifstream input(path, std::ios::binary);
    return std::string(std::istreambuf_iterator<char>(input), {});
  };
  const auto rejects = [&](const std::string& message) {
    try {
      document->renameFile(destination.path, loaded.file.path, std::nullopt);
    } catch (const std::exception& error) {
      expect(std::string(error.what()).find(message) != std::string::npos, error.what());
      return;
    }
    throw std::runtime_error("Rename unexpectedly succeeded");
  };
  rejects("already");
  expectEqual(read(loaded.file.path), "# Heading\n\nOriginal", "duplicate keeps source bytes");
  expectEqual(read(destination.path), "Other file", "duplicate keeps destination bytes");
  document->save(std::nullopt);
  expectEqual(read(loaded.file.path), "# Heading\n\nLocal edit", "failed rename still saves at the source");

  std::remove(destination.path.c_str());
  expect(link(loaded.file.path.c_str(), destination.path.c_str()) == 0, "create a distinct hard link");
  rejects("already");
  std::remove(destination.path.c_str());
  document->applyTransaction(updateBlock(blockId, "Pending edit"));
  std::ofstream(loaded.file.path) << "External version";
  document->renameFile(destination.path, loaded.file.path, std::nullopt);
  expect(access(loaded.file.path.c_str(), F_OK) != 0, "old path is gone");
  expectEqual(read(destination.path), "External version", "rename moves existing disk bytes");
  expectEqual(pathForRegisteredBlockId(blockId), destination.path, "registered blocks keep their IDs and use the new path");
  expectEqual(document->getRenderBlockById(blockId).markdown, "Pending edit", "rename preserves dirty text");
  expectEqual(document->getFileStatus()->get(), "changed", "rename preserves the old disk baseline");
  document->overwrite();
  expectEqual(read(destination.path), "# Heading\n\nPending edit", "explicit conflict resolution uses renamed path");
  expect(access(loaded.file.path.c_str(), F_OK) != 0, "save does not recreate old path");
}

void testRenameFileRejectsOpenedSymlink() {
  LoadedDocument loaded("Original");
  TempFile alias;
  TempFile destination;
  std::remove(alias.path.c_str());
  std::remove(destination.path.c_str());
  expect(symlink(loaded.file.path.c_str(), alias.path.c_str()) == 0, "create an opened file alias");
  bool rejected = false;
  try {
    loaded.document->renameFile(destination.path, alias.path, std::nullopt);
  } catch (const std::exception& error) {
    rejected = std::string(error.what()).find("Open the original") != std::string::npos;
  }
  expect(rejected, "renaming an opened symlink rejects with guidance");
  expect(access(alias.path.c_str(), F_OK) == 0, "the link remains valid");
  expect(access(destination.path.c_str(), F_OK) != 0, "rename does not move the target");
  expectEqual(loaded.document->getFileStatus()->get(), "unchanged", "original stays at its source");
}

void testRenameFileCaseOnly() {
  TempFile file("Original");
  const auto upper = file.path + "-Note.md";
  const auto lower = file.path + "-note.md";
  expect(std::rename(file.path.c_str(), upper.c_str()) == 0, "create mixed-case file");
  file.path = upper;
  HybridMarkdownParser parser;
  auto document = parser.loadMarkdownFile(upper, 1)->get().document;
  if (!std::filesystem::exists(lower)) {
    TempFile occupied("Other file");
    expect(std::rename(occupied.path.c_str(), lower.c_str()) == 0, "create lowercase neighbor");
    occupied.path = lower;
    bool rejected = false;
    try {
      document->renameFile(lower, upper, std::nullopt);
    } catch (const std::exception& error) {
      rejected = std::string(error.what()).find("already") != std::string::npos;
    }
    expect(rejected, "distinct case-sensitive destination rejects");
    expectEqual(document->getFileStatus()->get(), "unchanged", "case-sensitive source is unchanged");
    std::ifstream input(lower);
    expectEqual(std::string(std::istreambuf_iterator<char>(input), {}), "Other file", "case-sensitive neighbor is unchanged");
  }
  document->renameFile(lower, upper, std::nullopt);
  file.path = lower;
  expectEqual(document->getFileStatus()->get(), "unchanged", "case-only rename preserves baseline");
  const auto path = std::filesystem::path(lower);
  bool found = false;
  for (const auto& entry : std::filesystem::directory_iterator(path.parent_path())) {
    if (entry.path().filename() == path.filename()) found = true;
  }
  expect(found, "directory entry uses the requested spelling");
}

void testRenameFileMissingSource() {
  LoadedDocument loaded("Original");
  TempFile destination;
  std::remove(destination.path.c_str());
  std::remove(loaded.file.path.c_str());
  bool rejected = false;
  try { loaded.document->renameFile(destination.path, loaded.file.path, std::nullopt); } catch (const std::exception&) { rejected = true; }
  expect(rejected, "a source deleted before commit must reject");
  expect(access(destination.path.c_str(), F_OK) != 0, "rename does not create a destination");
  expectEqual(pathForRegisteredBlockId(loaded.document->getBlockKey(0)), loaded.file.path, "failed rename keeps native path");
}
#endif

using TestFunction = void (*)();

struct TestCase {
  const char* name;
  TestFunction run;
};

} // namespace

int main() {
  const TestCase tests[] = {
      {"external file conflicts", testExternalFileConflicts},
#if defined(__APPLE__)
      {"file identity guards rename and save", testFileIdentityGuardsRenameAndSave},
      {"rename preserves disk bytes and document", testRenameFilePreservesBytesAndDocument},
      {"rename rejects a missing source", testRenameFileMissingSource},
      {"rename through a file symlink rejects", testRenameFileRejectsOpenedSymlink},
      {"rename preserves requested case", testRenameFileCaseOnly},
#endif
      {"shared file identity and Save As copy", testSharedFileIdentityAndSaveCopy},
      {"loads baseline blocks", testLoadsBaselineBlocks},
      {"empty documents remain editable", testEmptyDocumentsRemainEditable},
      {"save preserves temporary file neighbors", testSavePreservesTemporaryFileNeighbors},
      {"save preserves permissions", testSavePreservesPermissions},
      {"save preserves extended attributes", testSavePreservesExtendedAttributes},
      {"save rejects read-only destination", testSaveRejectsReadOnlyDestination},
      {"failed Save As and retry", testFailedSaveAsKeepsOriginalAndRetryRoundTrips},
      {"frontmatter", testFrontmatter},
      {"typing into blank source preserves whitespace", testTypingIntoBlankSourcePreservesWhitespace},
      {"mixed line ending edit preserves untouched bytes", testMixedLineEndingEditPreservesUntouchedBytes},
      {"save preserves document symlinks", testSavePreservesDocumentSymlinks},
      {"fence lengths and unclosed blocks", testFenceLengthsAndUnclosedBlocks},
      {"move with empty editable blocks", testMoveWithEmptyEditableBlocks},
      {"creates document from markdown string", testCreatesDocumentFromMarkdownString},
      {"update paragraph preserves id", testUpdateParagraphPreservesId},
      {"update paragraph to heading preserves id and changes type", testUpdateParagraphToHeadingPreservesIdAndTypeChanges},
      {"editable lines", testEditableLines},
      {"split block creates second block", testSplitBlockCreatesSecondBlock},
      {"typing after split preserves previous paragraph", testTypingAfterSplitPreservesPreviousParagraph},
      {"typing after multiple Enter preserves empty blocks", testTypingAfterMultipleEnterPreservesEmptyBlocks},
      {"typing in the first blank preserves the next row", testTypingInFirstOfTwoBlankRowsPreservesFollowingRow},
      {"opening a fence reparses past blank rows", testOpeningFenceReparsesPastBlankRows},
      {"whitespace in blank after unclosed fence is saved once", testWhitespaceInBlankAfterUnclosedFenceIsSavedOnce},
      {"joining two empty rows preserves neighbors", testJoinEmptyBlocksPreservesNeighbors},
      {"joining two empty rows preserves EOF", testJoinEmptyBlocksPreservesEof},
      {"joining two empty rows round-trips exact separator bytes", testJoinEmptyBlocksRestoresExactSeparator},
      {"split separator overrides require blank whitespace", testSplitSeparatorOverrideOnlyAcceptsBlankWhitespace},
      {"replace block text refuses neighbor changes", testReplaceBlockTextRefusesNeighborChanges},
      {"registered block reads during structural edits", testRegisteredBlockReadsDuringStructuralEdits},
      {"update block can become multiple paragraphs", testUpdateBlockCanBecomeMultipleParagraphs},
      {"update block uses parser for code block boundaries", testUpdateBlockUsesParserForCodeBlockBoundaries},
      {"update block uses parser for tables", testUpdateBlockUsesParserForTables},
      {"update block to empty preserves editable block", testUpdateBlockToEmptyPreservesEditableBlock},
      {"update block to whitespace only preserves editable block", testUpdateBlockToWhitespaceOnlyPreservesEditableBlock},
      {"deleting all blocks preserves an editable block and exact history", testDeletingAllBlocksPreservesEditableBlockAndExactHistory},
      {"replace block range uses parser for code block boundaries", testReplaceBlockRangeUsesParserForCodeBlockBoundaries},
      {"replace block range uses parser for tables", testReplaceBlockRangeUsesParserForTables},
      {"replace block range with whitespace only preserves editable block", testReplaceBlockRangeWithWhitespaceOnlyPreservesEditableBlock},
      {"delete to EOF with empty predecessor trims its separator", testDeleteToEofWithEmptyPredecessorTrimsItsSeparator},
      {"move block range moves single block up", testMoveBlockRangeMovesSingleBlockUp},
      {"move block range preserves separator bytes", testMoveBlockRangePreservesSeparatorBytes},
      {"move block range separates new paragraph neighbors", testMoveBlockRangeSeparatesNewParagraphNeighbors},
      {"move block range round-trips with an editable empty row", testMoveBlockRangeRoundTripsWithEditableEmptyRow},
      {"move block range moves single block down", testMoveBlockRangeMovesSingleBlockDown},
      {"move block range moves multiple blocks across target", testMoveBlockRangeMovesMultipleBlocksAcrossTarget},
      {"editing an empty item keeps its list block", testEditingEmptyItemKeepsListBlock},
      {"separate lists keep their load and move boundaries", testSeparateListBlocksKeepLoadAndMoveBoundaries},
      {"editing a following paragraph keeps its neighboring list", [] { testEditingParagraphBesideEmptyListItem(false); }},
      {"editing a preceding paragraph keeps its neighboring list", [] { testEditingParagraphBesideEmptyListItem(true); }},
      {"move retains a list with an empty edited item", testMoveListWithEmptyEditedItem},
      {"move block range preserves mixed block types", testMoveBlockRangePreservesMixedBlockTypes},
      {"large document far down transactions", testLargeDocumentFarDownTransactions},
      {"repeated leading splits keep suffix addressable", testRepeatedLeadingSplitsKeepSuffixAddressable},
      {"randomized transaction sequence", testRandomizedTransactionSequence},
  };

  for (const auto& test : tests) {
    try {
      test.run();
      std::cout << "PASS " << test.name << "\n";
    } catch (const std::exception& error) {
      std::cerr << "FAIL " << test.name << "\n" << error.what() << "\n";
      return 1;
    }
  }

  std::cout << "Ran " << std::size(tests) << " markdown parser transaction tests.\n";
  return 0;
}
