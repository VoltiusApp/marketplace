import type { PluginAPI } from "@voltius/plugin-types";
import { messages } from "./i18n";
import { createKubePanel, createMobileKubeScreen } from "./KubePanel";

export default function register(api: PluginAPI): () => void {
  api.i18n.register(messages);
  const off = api.ui.registerRightPanelSection({
    id: "kubernetes",
    label: () => api.i18n.t("title"),
    icon: "lucide:ship-wheel",
    component: createKubePanel(api),
    order: 46,
  });
  const offMobile = api.ui.registerMobileScreen({
    id: "kubernetes",
    kind: "kubernetes",
    render: createMobileKubeScreen(api),
  });
  return () => {
    off();
    offMobile();
  };
}
