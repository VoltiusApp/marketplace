// Standalone marketplace plugin, types inlined, no runtime deps on host internals.
// Build: npm run build  →  dist/index.js
//
// Every colour is taken from Termius 10.4.1: the UI tokens from its stylesheet
// (`.termius-dark-theme` and the navy/silver palette), the 16 ANSI colours from its
// "Termius Dark" terminal theme.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function register(api: any): (() => void) | void {
  if (!api.isActive()) return;

  api.themes.register({
    id: "signal-navy",
    name: "Signal Navy",
    uiFontFamily: "'Inter Variable', system-ui, sans-serif",
    uiFontSize: 14,
    terminalFontFamily: "'JetBrains Mono', monospace",
    terminalFontSize: 15,
    ui: {
      bgTerminal: "#141729",
      bgStatusBar: "#1d2033",
      bgBase: "#1d2033",
      bgToolbar: "#141729",
      bgCard: "#282b3d",
      bgCardHover: "#32364a",
      bgCardAvatar: "#5a5e73",
      bgInput: "#32364a",
      bgInputHover: "#3e4257",
      bgElevated: "#282b3d",
      bgModal: "#1d2033",
      border: "#141729",
      borderHover: "#3e4257",
      textDim: "#798c94",
      textMuted: "#8d91a5",
      textSecondary: "#a4b3ba",
      textPrimary: "#f7f9fa",
      textBright: "#ffffff",
      accent: "#00cc74",
      accentHover: "#21b568",
      tabBg: "#141729",
      tabActiveBg: "#282b3d",
      tabActiveText: "#ffffff",
      tabActiveBorder: "#00cc74",
      vaultTabBg: "#141729",
      vaultTabActiveBg: "#282b3d",
      statusConnected: "#00cc74",
      statusError: "#f25e61",
      statusConnecting: "#f2c94c",
      statusWarning: "#f2994a",
      textNotice: "#2091f6",
    },
    terminal: {
      background: "#141729",
      foreground: "#21b568",
      cursor: "#21b568",
      selectionBackground: "#3e4257",
      black: "#343851",
      red: "#f24e50",
      green: "#008463",
      yellow: "#eca855",
      blue: "#08639f",
      magenta: "#c13282",
      cyan: "#2091f6",
      white: "#e2e3e8",
      brightBlack: "#8d91a5",
      brightRed: "#ff7375",
      brightGreen: "#3ed7be",
      brightYellow: "#fdc47d",
      brightBlue: "#6ba0c3",
      brightMagenta: "#ff7dc5",
      brightCyan: "#44a7ff",
      brightWhite: "#ffffff",
    },
  });

  return () => {
    api.themes.unregister("signal-navy");
  };
}
