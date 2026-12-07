import type { MarkdownDocumentCommands, MarkdownPassageReference } from "@legend-apps/markdown-document";
import { useValue } from "@legendapp/state/react";
import { Component, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { MarkdownEditProposals } from "./markdownEditProposals";
import { loadPersonalPluginPanel } from "./markdownPersonalPluginRuntime";
import { personalPlugins } from "./markdownPersonalPlugins";
import { useMarkdownWindowTheme } from "./markdownWindowTheme";

type OpenPanel = {
  id: string;
  digest: string;
  attempt: number;
  name: string;
  passage: MarkdownPassageReference;
  Panel: ReturnType<typeof loadPersonalPluginPanel>;
};

export function useMarkdownPersonalPluginPanel(
  commandsRef: RefObject<MarkdownDocumentCommands | null>,
  proposals: Pick<MarkdownEditProposals, "review" | "dismiss">,
  openEditReview: () => boolean,
  visible: boolean,
  documentPath: string | null,
  onError: (error: unknown) => void,
) {
  const [panel, setPanel] = useState<OpenPanel>();
  const current = useRef<OpenPanel | undefined>(undefined);
  const request = useRef(0);
  const active = useValue(() => !!panel && personalPlugins.available$.get() &&
    personalPlugins.plugins$.get().some(plugin => plugin.id === panel.id && plugin.enabled && plugin.revision.digest === panel.digest));

  const clearPanel = useCallback(() => {
    request.current += 1;
    const closing = current.current;
    current.current = undefined;
    if (closing) {
      try { personalPlugins.abandon(closing.id, closing.digest, closing.attempt); } catch (error) { onError(error); }
    }
  }, [onError]);

  const close = useCallback(() => {
    clearPanel();
    setPanel(undefined);
  }, [clearPanel]);

  useLayoutEffect(() => clearPanel, [clearPanel, documentPath, visible]);

  useLayoutEffect(() => {
    if (panel && (!visible || !active || current.current !== panel)) {
      current.current = undefined;
      setPanel(undefined);
    }
  }, [active, documentPath, panel, visible]);

  const open = useCallback((id: string) => {
    const commands = commandsRef.current;
    if (!visible || !commands || !personalPlugins.active(id)) return;
    try {
      close();
      const serial = request.current;
      commands.capturePassage(passage => {
        if (serial !== request.current) return;
        const plugin = personalPlugins.active(id);
        if (!plugin) return;
        if (!passage) {
          onError(new Error("Select text within one paragraph to open this plugin."));
          return;
        }
        const digest = plugin.revision.digest;
        let attempt: number | undefined;
        try {
          attempt = personalPlugins.begin(id, digest);
          if (attempt === undefined) return;
          const Panel = loadPersonalPluginPanel(plugin.revision);
          const next = { id, digest, attempt, name: plugin.revision.draft.name, passage, Panel };
          current.current = next;
          setPanel(next);
        } catch (error) {
          try {
            if (attempt !== undefined) personalPlugins.failed(id, digest, attempt, String(error));
          } catch (storageError) { onError(storageError); }
          onError(error);
        }
      });
    } catch (error) {
      onError(error);
    }
  }, [close, commandsRef, onError, visible]);

  function liveCommands(opened: OpenPanel) {
    return current.current === opened && personalPlugins.active(opened.id, opened.digest) ? commandsRef.current : null;
  }

  function render() {
    if (!panel || !active || !visible || current.current !== panel) return null;
    const { id, digest, attempt, passage } = panel;
    return (
      <PersonalPluginSidebar
        key={attempt}
        opened={panel}
        onClose={close}
        onMounted={() => {
          try { personalPlugins.mounted(id, digest, attempt); } catch (error) { onError(error); }
        }}
        onFailure={error => {
          try { personalPlugins.failed(id, digest, attempt, String(error)); } catch (storageError) { onError(storageError); }
          close();
          onError(error);
        }}
        revealSelection={() => {
          const commands = liveCommands(panel);
          if (!commands) return;
          void commands.showPassage(passage, "jump", status => {
            if (status !== "ready") onError(new Error("The original passage moved or changed."));
          }).catch(onError);
        }}
        proposeEdit={replacement => {
          if (!liveCommands(panel)) return;
          if (typeof replacement !== "string" || replacement.length > 32_000 || replacement === passage.quote) return;
          if (!openEditReview()) return;
          void proposals.review({ target: passage }, replacement).then(id => {
            if (id === undefined) return;
            if (!liveCommands(panel)) {
              proposals.dismiss(id);
              return;
            }
            close();
          }).catch(onError);
        }}
      />
    );
  }

  return { open, render, isOpen: !!panel && active && visible };
}

class PluginErrorBoundary extends Component<{ children: ReactNode; onError: (error: unknown) => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { this.props.onError(error); }
  render() { return this.state.failed ? null : this.props.children; }
}

function Mounted({ onMounted }: { onMounted: () => void }) {
  const initial = useRef(onMounted);
  useEffect(() => { initial.current(); }, []);
  return null;
}

function PersonalPluginSidebar({ opened, onClose, onMounted, onFailure, revealSelection, proposeEdit }: {
  opened: OpenPanel;
  onClose: () => void;
  onMounted: () => void;
  onFailure: (error: unknown) => void;
  revealSelection: () => void;
  proposeEdit: (replacement: string) => void;
}) {
  const { colors } = useMarkdownWindowTheme();
  const { Panel } = opened;
  return (
    <View style={[styles.sidebar, { backgroundColor: colors.surface, borderColor: colors.border }]} testID="personal-plugin-sidebar">
      <View style={styles.header}>
        <Text style={{ color: colors.foreground, flex: 1 }} numberOfLines={1}>{opened.name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close plugin sidebar" onPress={onClose}>
          <Text style={{ color: colors.foreground }}>Close</Text>
        </Pressable>
      </View>
      <PluginErrorBoundary onError={onFailure}>
        <Panel selectionText={opened.passage.quote} revealSelection={revealSelection} proposeEdit={proposeEdit} />
        <Mounted onMounted={onMounted} />
      </PluginErrorBoundary>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: { width: "34%", minWidth: 144, maxWidth: 320, borderLeftWidth: StyleSheet.hairlineWidth, padding: 12 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
});
