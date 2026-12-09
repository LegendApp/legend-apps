import { useEffect, useMemo } from "react";
import { useColorScheme } from "react-native";
import { WebView } from "react-native-webview";
import { render } from "pele";
import { uiColors, type UIColors } from "@legend-apps/design-system/tokens";

type MarkdownMermaidProps = {
  source: string;
  onError: (error: string) => void;
};

const allowDocument = ({ url }: { url: string }) => url === "about:blank";
const theme = (colors: UIColors) => `--pele-bg:${colors.surface};--pele-fg:${colors.foreground};--pele-muted:${colors.muted};`
  + `--pele-line:${colors.foreground};--pele-surface:${colors.surfaceMuted};--pele-surface-alt:${colors.background};`
  + `--pele-border:${colors.border};--pele-accent:${colors.primary};--pele-critical:${colors.danger}`;

function renderDiagram(source: string) {
  try {
    return render(source, { padding: 12 });
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

export function MarkdownMermaid({ source, onError }: MarkdownMermaidProps) {
  const dark = useColorScheme() === "dark";
  const diagram = useMemo(() => renderDiagram(source), [source]);
  const svg = "svg" in diagram ? diagram.svg : "";
  const document = useMemo(() => ({
    html: `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`
      + `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">`
      + `<style>html,body{margin:0;background:transparent}:root{${theme(dark ? uiColors.dark : uiColors.light)}}svg{display:block;width:100%}</style>`
      + `</head><body>${svg}</body></html>`,
  }), [svg, dark]);
  useEffect(() => {
    if ("error" in diagram) onError(diagram.error);
  }, [diagram]);
  if ("error" in diagram) return null;

  return (
    <WebView
      source={document}
      javaScriptEnabled={false}
      scrollEnabled={false}
      originWhitelist={["*"]}
      onShouldStartLoadWithRequest={allowDocument}
      onError={({ nativeEvent }) => onError(nativeEvent.description)}
      onContentProcessDidTerminate={() => onError("Diagram renderer stopped")}
      containerStyle={{ flex: 0, width: "100%", maxWidth: diagram.width, aspectRatio: diagram.width / diagram.height, alignSelf: "center" }}
      style={{ backgroundColor: "transparent" }}
    />
  );
}
