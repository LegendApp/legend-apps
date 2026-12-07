import type * as React from "react";
import type { HostComponent, ViewProps } from "react-native";
import type { DirectEventHandler, Double } from "react-native/Libraries/Types/CodegenTypes";
import { codegenNativeCommands, codegenNativeComponent } from "react-native";

type EditorFrameEvent = Readonly<{
  blockId: string;
  height: Double;
  markdown: string;
  rowHeight: Double;
  width: Double;
  x: Double;
  y: Double;
}>;

export interface NativeProps extends ViewProps {
  activeBlockId?: string;
  activeBlockMarkdown?: string;
  markdownLayoutConfigJson?: string;
  textSelectionJson?: string;
  textSelectionRevision?: Double;
  selectAllPaintVersion?: Double;
  onPassageCapture?: DirectEventHandler<Readonly<{
    requestId: Double;
    blockId: string;
    markdown: string;
    renderedText: string;
    start: Double;
    end: Double;
  }>>;
  onPassageUnavailable?: DirectEventHandler<Readonly<{ requestId: Double }>>;
  onTextSelectionChange?: DirectEventHandler<Readonly<{ json: string; dragging: boolean; revision: Double; clearedSelectAllVersion: Double }>>;
  onTextSelectionReveal?: DirectEventHandler<Readonly<{ index: Double; upwards: boolean }>>;
  onTextSelectionVerticalCollapse?: DirectEventHandler<Readonly<{ blockId: string; upwards: boolean; preferredX: Double }>>;
  onTextSelectionAction?: DirectEventHandler<Readonly<{ action: string; text: string }>>;
  onBeginEditing?: DirectEventHandler<EditorFrameEvent>;
  onBackspaceAtStart?: DirectEventHandler<Readonly<{ blockId: string }>>;
  onDeleteAtEnd?: DirectEventHandler<Readonly<{ blockId: string }>>;
  onEnterPressed?: DirectEventHandler<Readonly<{
    afterMarkdown: string;
    blockId: string;
    beforeMarkdown: string;
  }>>;
  onPasteMarkdown?: DirectEventHandler<Readonly<{
    afterMarkdown: string;
    blockId: string;
    beforeMarkdown: string;
    text: string;
  }>>;
  onActiveBlockSynchronized?: DirectEventHandler<Readonly<{ blockId: string; before: string; after: string }>>;
  onEditorFrameChange?: DirectEventHandler<EditorFrameEvent>;
}

type ComponentType = HostComponent<NativeProps>;
interface NativeCommands {
  capturePassage: (viewRef: React.ElementRef<ComponentType>, requestId: Double) => void;
  showPassage: (viewRef: React.ElementRef<ComponentType>, json: string, jump: boolean, requestId: Double) => void;
  beginKeyboardHandoff: (viewRef: React.ElementRef<ComponentType>) => void;
  cancelKeyboardHandoff: (viewRef: React.ElementRef<ComponentType>) => void;
  completeKeyboardHandoff: (viewRef: React.ElementRef<ComponentType>, blockId: string) => void;
  setSelectionForMarkdownRange: (viewRef: React.ElementRef<ComponentType>, blockId: string, start: Double, end: Double) => void;
  setSelectionAfterMarkdown: (viewRef: React.ElementRef<ComponentType>, blockId: string, markdownPrefix: string) => void;
  synchronizeActiveBlock: (viewRef: React.ElementRef<ComponentType>, blockId: string, before: string, after: string) => void;
  focusTextSelection: (viewRef: React.ElementRef<ComponentType>, revision: Double) => void;
  writeSelectionClipboard: (viewRef: React.ElementRef<ComponentType>, markdown: string) => void;
  writeSelectAllClipboard: (viewRef: React.ElementRef<ComponentType>, version: Double, markdown: string) => void;
}
export const Commands = codegenNativeCommands<NativeCommands>({ supportedCommands: ["capturePassage", "showPassage", "beginKeyboardHandoff", "cancelKeyboardHandoff", "completeKeyboardHandoff", "writeSelectionClipboard", "writeSelectAllClipboard", "focusTextSelection", "setSelectionAfterMarkdown", "setSelectionForMarkdownRange", "synchronizeActiveBlock"] });
export default codegenNativeComponent<NativeProps>("MarkdownEditorHost") as ComponentType;
