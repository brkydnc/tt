import type Browser from "webextension-polyfill";
import { Dictionary } from "@/api/types";
import { getExtensionApi } from "./extension";

export const DEFAULT_DICTIONARY = Dictionary.Turkish;

export interface ExtensionSettings {
  dictionary: Dictionary;
  disablePanel: boolean;
  disableContextMenu: boolean;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  dictionary: DEFAULT_DICTIONARY,
  disablePanel: false,
  disableContextMenu: false,
};

const LOCAL_STORAGE_PREFIX = "tureng_translate_";
const PENDING_POPUP_PHRASE_KEY = "pendingPopupPhrase";
const LAST_SELECTION_KEY = "lastSelection";

function isValidDictionary(value: unknown): value is Dictionary {
  return typeof value === "string" && (Object.values(Dictionary) as string[]).includes(value);
}

export async function getDictionary(): Promise<Dictionary> {
  const api = getExtensionApi();
  if (api?.storage?.local) {
    const result = await api.storage.local.get({ dictionary: DEFAULT_DICTIONARY });
    return isValidDictionary(result["dictionary"]) ? result["dictionary"] : DEFAULT_DICTIONARY;
  }

  try {
    const raw =
      localStorage.getItem(`${LOCAL_STORAGE_PREFIX}dictionary`) ??
      localStorage.getItem("dictionary");
    if (!raw) return DEFAULT_DICTIONARY;
    const parsed: unknown = JSON.parse(raw);
    return isValidDictionary(parsed) ? parsed : DEFAULT_DICTIONARY;
  } catch {
    return DEFAULT_DICTIONARY;
  }
}

export async function setDictionary(dictionary: Dictionary): Promise<void> {
  const api = getExtensionApi();
  if (api?.storage?.local) {
    await api.storage.local.set({ dictionary });
    return;
  }

  try {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}dictionary`, JSON.stringify(dictionary));
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export async function getSettings(): Promise<ExtensionSettings> {
  const api = getExtensionApi();
  if (api?.storage?.local) {
    const result = await api.storage.local.get({ ...DEFAULT_SETTINGS });
    return {
      dictionary: isValidDictionary(result["dictionary"])
        ? result["dictionary"]
        : DEFAULT_DICTIONARY,
      disablePanel: Boolean(result["disablePanel"]),
      disableContextMenu: Boolean(result["disableContextMenu"]),
    };
  }

  return {
    dictionary: await getDictionary(),
    disablePanel: false,
    disableContextMenu: false,
  };
}

export async function updateSettings(partial: Partial<ExtensionSettings>): Promise<void> {
  const api = getExtensionApi();
  if (api?.storage?.local) {
    await api.storage.local.set(partial);
  }
}

export function onSettingsChanged(
  callback: (changes: Partial<ExtensionSettings>) => void
): () => void {
  const api = getExtensionApi();
  if (!api?.storage?.onChanged) {
    return () => {};
  }

  const listener = (
    changes: Record<string, Browser.Storage.StorageChange>,
    areaName: string
  ) => {
    if (areaName !== "local") return;

    const updated: Partial<ExtensionSettings> = {};
    if ("dictionary" in changes && isValidDictionary(changes["dictionary"]?.newValue)) {
      updated.dictionary = changes["dictionary"]?.newValue;
    }
    if ("disablePanel" in changes) {
      updated.disablePanel = Boolean(changes["disablePanel"]?.newValue);
    }
    if ("disableContextMenu" in changes) {
      updated.disableContextMenu = Boolean(changes["disableContextMenu"]?.newValue);
    }

    if (Object.keys(updated).length > 0) {
      callback(updated);
    }
  };

  api.storage.onChanged.addListener(listener);
  return () => api.storage.onChanged.removeListener(listener);
}

export async function setPendingPopupPhrase(phrase: string): Promise<void> {
  const api = getExtensionApi();
  if (!api?.storage?.local) return;
  await api.storage.local.set({ [PENDING_POPUP_PHRASE_KEY]: phrase });
}

export async function consumePendingPopupPhrase(): Promise<string> {
  const api = getExtensionApi();
  if (!api?.storage?.local) return "";
  const result = await api.storage.local.get({ [PENDING_POPUP_PHRASE_KEY]: "" });
  const phrase =
    typeof result[PENDING_POPUP_PHRASE_KEY] === "string"
      ? result[PENDING_POPUP_PHRASE_KEY]
      : "";
  if (phrase) {
    await api.storage.local.remove(PENDING_POPUP_PHRASE_KEY);
  }
  return phrase;
}

export async function setLastSelection(selection: string): Promise<void> {
  const api = getExtensionApi();
  if (!api?.storage?.local) return;
  await api.storage.local.set({ [LAST_SELECTION_KEY]: selection });
}

export async function getLastSelection(): Promise<string> {
  const api = getExtensionApi();
  if (!api?.storage?.local) return "";
  const result = await api.storage.local.get({ [LAST_SELECTION_KEY]: "" });
  return typeof result[LAST_SELECTION_KEY] === "string" ? result[LAST_SELECTION_KEY] : "";
}
