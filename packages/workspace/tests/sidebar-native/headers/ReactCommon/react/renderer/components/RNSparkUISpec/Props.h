#pragma once
#include <memory>
#include <string>
namespace facebook::react {
struct Props { using Shared = std::shared_ptr<Props const>; virtual ~Props() = default; };
// Codegen defaults: empty strings, zero numbers, false booleans.
enum class SidebarListStyle { Sidebar, Plain, Inset };
struct SidebarProps : Props {
  SidebarListStyle listStyle = SidebarListStyle::Sidebar;
  std::string itemsJson, selectedIdsJson, collapsedIdsJson, contextMenuTargetId;
  bool allowsMultipleSelection = false, contextHighlightEnabled = true, fileDropEnabled = false;
  int selectionRevision = 0;
  double contentInsetTop = 0, defaultRowHeight = 0;
};
struct SidebarItemProps : Props {
  std::string itemId, parentId;
  bool selectable = false, autoHeight = false, group = false;
  int count = -1;
  double rowHeight = 0;
};
}
