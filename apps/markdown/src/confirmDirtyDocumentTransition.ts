import { Alert } from "react-native";

export type DirtyDocumentTransitionAction = "save" | "discard" | "cancel";

export type DirtyDocumentTransitionReason = "close" | "quit" | "delete";

type ConfirmDirtyDocumentTransitionOptions = {
  filename: string;
  reason: DirtyDocumentTransitionReason;
};

export function confirmDirtyDocumentTransition({
  filename,
  reason,
}: ConfirmDirtyDocumentTransitionOptions): Promise<DirtyDocumentTransitionAction> {
  const transition = reason === "quit" ? "quitting" : reason === "delete" ? "moving it to the Trash" : "closing";
  return new Promise((resolve) => {
    Alert.alert("Unsaved Changes", `Save changes to ${filename} before ${transition}?`, [
      {
        onPress: () => resolve("cancel"),
        style: "cancel",
        text: "Cancel",
      },
      {
        onPress: () => resolve("discard"),
        style: "destructive",
        text: "Discard",
      },
      {
        onPress: () => resolve("save"),
        text: "Save",
      },
    ]);
  });
}
