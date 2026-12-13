const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const catalog = require("../../grammars/catalog.json");

const vendor = path.join(__dirname, "vendor/tree-sitter");
const directories = catalog.grammars.filter(grammar => grammar.testFixture)
  .map(grammar => path.join(vendor, grammar.name, "src"));
const licenses = directories.map(dir => path.join(dir, "../LICENSE"));
const sources = directories.flatMap(dir => ["parser.c", "scanner.c"]
  .map(file => path.join(dir, file)).filter(file => fs.existsSync(file)));

module.exports = function withDevGrammars(config, options) {
  const { withPodfile } = require(require.resolve("expo-desktop-config-plugins", {
    paths: [config._internal.projectRoot],
  }));
  return withPodfile(config, mod => {
    const hook = "post_install do |installer|\n";
    const start = "    # Begin Legend Code DEV grammars\n";
    const end = "    # End Legend Code DEV grammars\n";
    const contents = mod.modResults.contents.replace(/    # Begin Legend Code DEV grammars\n[\s\S]*?    # End Legend Code DEV grammars\n/g, "");
    if (!contents.includes(hook)) throw new Error("Podfile has no post_install hook");
    const rubyPaths = paths => JSON.stringify(paths).replace(/#\{/g, "\\#{");
    mod.modResults.contents = contents.replace(hook, () => `${hook}${start}    require 'shellwords'
    project = installer.pods_project
    syntax_parser = project.targets.find { |target| target.name == 'RNSyntaxParser' }
    raise 'Missing RNSyntaxParser pod target for Code DEV grammars' unless syntax_parser
    # CocoaPods stabilizes UUIDs before post_install. Use Xcodeproj's collision-checking allocator for late additions.
    project.define_singleton_method(:generate_available_uuid_list, Xcodeproj::Project.instance_method(:generate_available_uuid_list))
    grammar_group = project.main_group.find_subpath('Legend Code DEV Grammars', true)
    resources = project.targets.find { |target| target.name == 'RNSyntaxParser-RNSyntaxParserThemes' }
    ${rubyPaths(licenses)}.each do |license|
      notice = installer.sandbox.root + "LICENSE-tree-sitter-#{File.basename(File.dirname(license))}.txt"
      FileUtils.cp(license, notice)
      resources.resources_build_phase.add_file_reference(grammar_group.new_file(notice))
    end
    ${rubyPaths(sources)}.each do |source|
      file = grammar_group.files.find { |ref| ref.real_path.to_s == source } || grammar_group.new_file(source)
      build_file = syntax_parser.add_file_references([file]).first
      build_file.settings = { 'COMPILER_FLAGS' => "-I#{Shellwords.escape(File.dirname(source))}" }
    end
    syntax_parser.build_configurations.each do |configuration|
      settings = configuration.build_settings
      if configuration.name == '${options.configuration === "Release" ? "Release" : "Debug"}'
        key = 'GCC_PREPROCESSOR_DEFINITIONS'
        settings[key] = [*settings.fetch(key, '$(inherited)'), 'LEGEND_SYNTAX_DEV_GRAMMARS=1'].uniq
      else
        key = 'EXCLUDED_SOURCE_FILE_NAMES'
        settings[key] = [*settings.fetch(key, '$(inherited)'), 'parser.c', 'scanner.c'].uniq
      end
    end
${end}`);
    return mod;
  });
};

// Spark's native fingerprints omit vendor trees and app config plugin files.
module.exports.fingerprint = function fingerprint() {
  const hash = createHash("sha256");
  const files = [
    __filename, path.join(vendor, "Symbols.h"), path.join(vendor, "queries/Highlights.hpp"), ...licenses,
    ...directories.flatMap(dir => fs.readdirSync(dir, { recursive: true })
      .filter(file => /\.[ch]$/.test(file)).sort().map(file => path.join(dir, file))),
  ];
  for (const file of files) hash.update(path.relative(__dirname, file)).update(fs.readFileSync(file));
  return hash.digest("hex");
};
