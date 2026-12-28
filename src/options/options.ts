import { getSettings, updateSettings } from "@/common/storage";

const disablePanel = document.getElementById("disable-panel") as HTMLInputElement | null;
const disableContextMenu = document.getElementById(
  "disable-context-menu"
) as HTMLInputElement | null;

disablePanel?.addEventListener("change", () => {
  void updateSettings({ disablePanel: disablePanel.checked });
});

disableContextMenu?.addEventListener("change", () => {
  void updateSettings({ disableContextMenu: disableContextMenu.checked });
});

void getSettings().then((settings) => {
  if (disablePanel) disablePanel.checked = settings.disablePanel;
  if (disableContextMenu) disableContextMenu.checked = settings.disableContextMenu;
});
