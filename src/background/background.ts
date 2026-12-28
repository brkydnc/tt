import browser from "webextension-polyfill";
import { Dictionary } from "@/api/types";
import {
  FetchTurengHtmlResponse,
  GetSelectionResponse,
  RuntimeMessage,
} from "@/common/messages";
import {
  getDictionary,
  getLastSelection,
  getSettings,
  setLastSelection,
  setPendingPopupPhrase,
} from "@/common/storage";

const CONTEXT_MENU_ID = "open-tureng-page";

function buildTurengUrl(phrase: string, dictionary: Dictionary): string {
  return `https://tureng.com/en/${dictionary}/${encodeURIComponent(phrase)}`;
}

async function syncContextMenu(disableContextMenu?: boolean): Promise<void> {
  if (!browser.contextMenus) return;

  const shouldDisable =
    typeof disableContextMenu === "boolean"
      ? disableContextMenu
      : (await getSettings()).disableContextMenu;

  try {
    await browser.contextMenus.remove(CONTEXT_MENU_ID);
  } catch {
    // Menu item may not exist yet.
  }

  if (shouldDisable) return;

  try {
    browser.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: "Open Tureng page in new tab",
      type: "normal",
      contexts: ["selection"],
    });
  } catch (error) {
    console.error("Failed to create context menu:", error);
  }
}

async function fetchTurengHtml(
  phrase: string,
  dictionary: Dictionary
): Promise<FetchTurengHtmlResponse> {
  const url = buildTurengUrl(phrase, dictionary);

  try {
    const response = await fetch(url, {
      credentials: "include",
      headers: {
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });

    if (response.status === 403 || response.headers.get("cf-mitigated") === "challenge") {
      return { ok: false, error: "cloudflare", status: response.status, url };
    }

    if (!response.ok) {
      return { ok: false, error: "http", status: response.status, url };
    }

    const html = await response.text();
    if (
      html.includes("cf-browser-verification") ||
      html.includes("challenges.cloudflare.com")
    ) {
      return { ok: false, error: "cloudflare", status: response.status, url };
    }

    return { ok: true, html, url };
  } catch {
    return { ok: false, error: "network", url };
  }
}

async function getActiveTabSelection(): Promise<string> {
  try {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    const activeTabId = tabs[0]?.id;
    if (typeof activeTabId === "number") {
      const response = (await browser.tabs.sendMessage(activeTabId, {
        type: "getSelection",
      })) as GetSelectionResponse | undefined;
      if (response?.selection) {
        return response.selection;
      }
    }
  } catch {
    // Content script may not be injected on restricted pages (e.g. chrome://).
  }

  return getLastSelection();
}

browser.runtime.onInstalled.addListener(() => {
  void syncContextMenu();
});

browser.runtime.onStartup.addListener(() => {
  void syncContextMenu();
});

browser.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local" || !("disableContextMenu" in changes)) return;
  void syncContextMenu(Boolean(changes["disableContextMenu"]?.newValue));
});

browser.contextMenus?.onClicked.addListener((info) => {
  if (info.menuItemId !== CONTEXT_MENU_ID) return;
  const selection = info.selectionText?.trim();
  if (!selection) return;

  void getDictionary().then((dictionary) => {
    const url = buildTurengUrl(selection, dictionary);
    return browser.tabs.create({ url });
  });
});

browser.commands?.onCommand.addListener((command) => {
  if (command !== "translate_in_popup") return;

  void (async () => {
    const selection = (await getActiveTabSelection()).trim();
    if (!selection) return;

    await setPendingPopupPhrase(selection);

    try {
      await browser.action.openPopup();
    } catch (error) {
      console.warn("Unable to open popup programmatically:", error);
    }
  })();
});

browser.runtime.onMessage.addListener((rawMessage: unknown) => {
  if (!rawMessage || typeof rawMessage !== "object" || !("type" in rawMessage)) {
    return undefined;
  }

  const message = rawMessage as RuntimeMessage;

  switch (message.type) {
    case "fetchTurengHtml":
      return fetchTurengHtml(message.payload.phrase, message.payload.dictionary);

    case "registerSelection":
      return setLastSelection(message.payload).then(() => ({ ok: true }));

    default:
      return undefined;
  }
});
