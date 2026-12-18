#pragma once
#include <memory>
#include <string>
#include <vector>
namespace facebook::react {
struct EventEmitter { using Shared = std::shared_ptr<EventEmitter const>; virtual ~EventEmitter() = default; };
// Records what the sidebar sends so the test can read it back.
struct SidebarEventEmitter : EventEmitter {
  struct OnSidebarLayout { double height, width; };
  struct OnSidebarRowLayout { double width; };
  struct OnSidebarSelectionChange { std::string id, idsJson; };
  struct OnSidebarExpandedChange { bool expanded; std::string id; };
  struct OnSidebarFileDrop { std::string id, pathsJson; bool duplicate; };
  void onSidebarFileDrop(OnSidebarFileDrop event) const {}
  struct OnSidebarDoubleClick { std::string id; };
  struct OnSidebarContextMenu { bool altKey, ctrlKey; std::string id; bool metaKey; double pageX, pageY; bool shiftKey; double x, y; };
  mutable std::vector<double> rowWidths;
  mutable std::vector<std::string> selections, expansions, doubleClicks, contextMenus;
  void onSidebarContextMenu(OnSidebarContextMenu event) const { contextMenus.push_back(event.id); }
  void onSidebarLayout(OnSidebarLayout event) const {}
  void onSidebarRowLayout(OnSidebarRowLayout event) const { rowWidths.push_back(event.width); }
  void onSidebarSelectionChange(OnSidebarSelectionChange event) const { selections.push_back(event.id + " " + event.idsJson); }
  void onSidebarExpandedChange(OnSidebarExpandedChange event) const { expansions.push_back((event.expanded ? "+" : "-") + event.id); }
  void onSidebarDoubleClick(OnSidebarDoubleClick event) const { doubleClicks.push_back(event.id); }
};
struct SidebarItemEventEmitter : EventEmitter {
  struct OnRightClick { bool altKey; double button; bool ctrlKey, metaKey; double pageX, pageY; bool shiftKey; double x, y; };
  struct OnSidebarItemLayout { double width; };
  mutable std::vector<double> widths;
  void onRightClick(OnRightClick event) const {}
  void onSidebarItemLayout(OnSidebarItemLayout event) const { widths.push_back(event.width); }
};
}
