// Standalone marketplace plugin — types inlined, no runtime deps on host internals.
// Build: npm run build  →  dist/index.js

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function register(api: any): (() => void) | void {
  if (!api.isActive()) return;

  api.themes.register({
    id: "navy-green",
    name: "Navy Green",
    uiFontFamily: "'Inter Variable', system-ui, sans-serif",
    uiFontSize: 14,
    terminalFontFamily: "'Source Code Pro', monospace",
    terminalFontSize: 15,
    ui: {
      bgTerminal: "#141729",
      bgStatusBar: "#1d2033",
      bgBase: "#1d2033",
      bgToolbar: "#141729",
      bgCard: "#282b3d",
      bgCardHover: "#32364a",
      bgCardAvatar: "#4a4e64",
      bgInput: "#32364a",
      bgInputHover: "#3e4257",
      bgElevated: "#282b3d",
      bgModal: "#1d2033",
      border: "#ffffff0f",
      borderHover: "#3e4257",
      textDim: "#9aa0b4",
      textMuted: "#a7acbe",
      textSecondary: "#bac4cc",
      textPrimary: "#f2f4f7",
      textBright: "#ffffff",
      accent: "#21b568",
      accentHover: "#34c97b",
      tabBg: "#141729",
      tabActiveBg: "#282b3d",
      tabActiveText: "#ffffff",
      tabActiveBorder: "#21b568",
      vaultTabBg: "#141729",
      vaultTabActiveBg: "#282b3d",
      statusConnected: "#21b568",
      statusError: "#f25e61",
      statusConnecting: "#f2c94c",
      statusWarning: "#f2994a",
      textNotice: "#7cbaf4",
    },
    terminal: {
      background: "#141729",
      foreground: "#21b568",
      cursor: "#21b568",
      selectionBackground: "#3e4257",
      black: "#343851",
      red: "#f24e50",
      green: "#00cc74",
      yellow: "#eca855",
      blue: "#4d9de0",
      magenta: "#b87fd4",
      cyan: "#3bc1d1",
      white: "#d5d8e2",
      brightBlack: "#8d91a5",
      brightRed: "#ff7375",
      brightGreen: "#3ed79d",
      brightYellow: "#fdc47d",
      brightBlue: "#7ab8f0",
      brightMagenta: "#d4a3ec",
      brightCyan: "#6ee0ec",
      brightWhite: "#ffffff",
    },
  });

  return () => {
    api.themes.unregister("navy-green");
  };
}
