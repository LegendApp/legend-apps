require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "LegendListSynchronousScroll"
  s.version      = package["version"]
  s.summary      = "Synchronous scroll preparation for Legend List"
  s.homepage     = "https://github.com/LegendApp/legend-list"
  s.license      = { :type => "MIT", :file => "LICENSE" }
  s.author       = "Legend"
  s.source       = { :git => "https://github.com/LegendApp/legend-list.git", :tag => "list-synchronous-scroll-v#{s.version}" }
  s.osx.deployment_target = "14.0"
  s.osx.source_files = "macos/**/*.{h,mm}"
  install_modules_dependencies(s)
end
