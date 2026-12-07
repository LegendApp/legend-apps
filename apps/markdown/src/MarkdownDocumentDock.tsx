import type { MarkdownDocumentCommands, MarkdownPassageStatus, MarkdownPassageTarget } from "@legend-apps/markdown-document";
import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

export function MarkdownDocumentDock({ children, compact, testID }: { children: ReactNode; compact: boolean; testID: string }) {
  return (
    <View
      className={compact ? "border-t border-border bg-surface" : "border-l border-border bg-surface"}
      style={compact ? styles.compact : styles.dock}
      testID={testID}
    >
      {children}
    </View>
  );
}

export function MarkdownDockButton({ children, open, onToggle }: { children: ReactNode; open: boolean; onToggle: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onToggle}>
      <Text className="text-foreground">{children}</Text>
    </Pressable>
  );
}

type PreviewSource = "hover" | "focus";
type PassageLink = { id: string; target: MarkdownPassageTarget; onStatus: (status: MarkdownPassageStatus) => void };

export function useMarkdownPassageLinks(active: boolean, commandsRef: RefObject<MarkdownDocumentCommands | null>, onError: (error: unknown) => void) {
  const preview = useRef<Partial<Record<PreviewSource, PassageLink>>>({});
  useLayoutEffect(() => {
    if (!active) return;
    return () => {
      preview.current = {};
      commandsRef.current?.clearPassage();
    };
  }, [active, commandsRef]);

  return useMemo(() => {
    const show = ({ target, onStatus }: PassageLink, mode: "preview" | "jump") => {
      if (active) commandsRef.current?.showPassage(target, mode, onStatus).catch(onError);
    };
    return {
      changePreview(id: string, source?: PreviewSource, link?: PassageLink) {
        if (!active) return;
        const current = preview.current;
        const previous = current.hover ?? current.focus;
        if (source && link) current[source] = link;
        else if (source) {
          if (current[source]?.id === id) delete current[source];
        } else {
          if (current.hover?.id === id) delete current.hover;
          if (current.focus?.id === id) delete current.focus;
        }
        const next = current.hover ?? current.focus;
        if (next?.id === previous?.id) return;
        if (next) show(next, "preview");
        else commandsRef.current?.clearPassage(true);
      },
      jump(link: PassageLink) {
        show(link, "jump");
      },
    };
  }, [active, commandsRef, onError]);
}

const statusText: Record<Exclude<MarkdownPassageStatus, "ready">, string> = {
  changed: "Passage changed",
  missing: "Passage removed",
  unavailable: "Passage unavailable",
};

export function MarkdownPassageLink({ links, target, quote, title, heading, fullQuote }: {
  links: ReturnType<typeof useMarkdownPassageLinks>;
  target: MarkdownPassageTarget;
  quote: string;
  title?: string;
  heading?: string;
  fullQuote?: boolean;
}) {
  const id = useId();
  const [status, setStatus] = useState<MarkdownPassageStatus>("ready");
  const link = { id, target, onStatus: setStatus };
  useLayoutEffect(() => () => links.changePreview(id), [id, links]);

  return (
    <View>
      <Pressable
        accessibilityLabel={`Jump to passage: ${quote}`}
        accessibilityRole="button"
        onBlur={() => links.changePreview(id, "focus")}
        onFocus={() => links.changePreview(id, "focus", link)}
        onHoverIn={() => links.changePreview(id, "hover", link)}
        onHoverOut={() => links.changePreview(id, "hover")}
        onPress={() => links.jump(link)}
        tooltip={quote}
      >
        {title ? <Text className="text-xs font-medium text-foreground" numberOfLines={1}>{title}</Text> : null}
        {heading ? <Text className="text-xs text-muted" numberOfLines={1}>{heading}</Text> : null}
        <Text className="text-primary" numberOfLines={fullQuote ? undefined : 3}>{quote}</Text>
      </Pressable>
      {status !== "ready" ? <Text className="text-muted">{statusText[status]}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  compact: { maxHeight: "46%" },
  dock: { width: 280 },
});
