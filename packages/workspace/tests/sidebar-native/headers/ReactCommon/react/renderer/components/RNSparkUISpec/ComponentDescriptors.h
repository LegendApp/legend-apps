#pragma once
namespace facebook::react {
struct SidebarComponentDescriptor {};
struct SidebarItemComponentDescriptor {};
using ComponentDescriptorProvider = int;
template <class T> int concreteComponentDescriptorProvider() { return 0; }
}
