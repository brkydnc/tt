import { CloudflareChallengeError } from "@/api/errors";
import { Tureng, TurengAPI } from "@/api/tureng";
import { SearchResultKind, Translation } from "@/api/types";
import { getExtensionApi } from "@/common/extension";
import { isPhraseWorthSearching, makeSearchPhrase } from "@/common/functions";
import { GetSelectionResponse } from "@/common/messages";
import { getDictionary, getSettings, onSettingsChanged } from "@/common/storage";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { Panel } from "./Panel";
import { Position } from "./position";
import { HOST_ID } from "..";

export type { Position } from "./position";

const MAX_SELECTION_LENGTH = 200;
const SELECTION_REGISTER_DELAY = 180;
const SELECTION_SEARCH_DELAY = 180;

type SelectionSnapshot = {
  startContainer: Node;
  startOffset: number;
  endContainer: Node;
  endOffset: number;
};

type SelectionContext = {
  id: number;
  phrase: string;
  position: Position;
};

type ButtonClosedPanelClosedState = {
  button: false;
  panel: false;
};

type ButtonOpenPanelClosedState = {
  translation: Translation;
  position: Position;
  button: true;
  panel: false;
};

type ButtonClosedPanelOpenState = {
  translation: Translation;
  position: Position;
  button: false;
  panel: true;
};

type ButtonAndPanelState =
  | ButtonClosedPanelClosedState
  | ButtonOpenPanelClosedState
  | ButtonClosedPanelOpenState;

const transitionToClosedState = (): ButtonClosedPanelClosedState => ({
  button: false,
  panel: false,
});
const transitionToButtonOpenState = (
  translation: Translation,
  position: Position
): ButtonOpenPanelClosedState => ({
  translation,
  position,
  button: true,
  panel: false,
});
const transitionToPanelOpenState = (
  translation: Translation,
  position: Position
): ButtonClosedPanelOpenState => ({
  translation,
  position,
  button: false,
  panel: true,
});

function getSelectionSnapshot(): SelectionSnapshot | null {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
    return null;
  }
  const range = selection.getRangeAt(0);
  return {
    startContainer: range.startContainer,
    startOffset: range.startOffset,
    endContainer: range.endContainer,
    endOffset: range.endOffset,
  };
}

function isSameSelectionSnapshot(
  a: SelectionSnapshot | null,
  b: SelectionSnapshot | null
): boolean {
  if (!a || !b) return false;
  return (
    a.startContainer === b.startContainer &&
    a.startOffset === b.startOffset &&
    a.endContainer === b.endContainer &&
    a.endOffset === b.endOffset
  );
}

// Returns a phrase if there is a valid non-collapsed selection worth searching.
function getSelectedPhraseWorthSearching(): string | null {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed || selection.type !== "Range") return null;
  const phrase = makeSearchPhrase(selection.toString());
  if (!isPhraseWorthSearching(phrase) || phrase.length > MAX_SELECTION_LENGTH) {
    return null;
  }
  return phrase;
}

function isEventInsideHost(event: Event): boolean {
  if (event.target instanceof Element && event.target.id === HOST_ID) {
    return true;
  }
  return event
    .composedPath()
    .some((node) => node instanceof Element && node.id === HOST_ID);
}

const tureng: TurengAPI = new Tureng();

export default function Content(): JSX.Element {
  const [state, setState] = useState<ButtonAndPanelState>(transitionToClosedState());
  const lastSelectionIdRef = useRef<number>(0);
  const disablePanelRef = useRef<boolean>(false);
  const prevSelectionRef = useRef<SelectionSnapshot | null>(null);

  // Sync disablePanel option from extension storage.
  useEffect(() => {
    void getSettings().then((settings) => {
      disablePanelRef.current = settings.disablePanel;
      if (settings.disablePanel) {
        setState(transitionToClosedState());
      }
    });

    return onSettingsChanged((changes) => {
      if (typeof changes.disablePanel === "boolean") {
        disablePanelRef.current = changes.disablePanel;
        if (changes.disablePanel) {
          setState(transitionToClosedState());
        }
      }
    });
  }, []);

  // Register text selection for the translate_in_popup keyboard shortcut and
  // answer direct selection queries from the background script.
  useEffect(() => {
    const api = getExtensionApi();
    if (!api?.runtime) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const handleSelectionChange = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const selected = makeSearchPhrase(document.getSelection()?.toString());
        if (!selected || selected.length > MAX_SELECTION_LENGTH) return;
        void Promise.resolve(
          api.runtime.sendMessage({
            type: "registerSelection",
            payload: selected,
          })
        ).catch(() => {});
      }, SELECTION_REGISTER_DELAY);
    };

    const handleRuntimeMessage = (
      rawMessage: unknown,
      _sender: unknown,
      sendResponse: (response: unknown) => void
    ): Promise<GetSelectionResponse> | undefined => {
      if (
        rawMessage &&
        typeof rawMessage === "object" &&
        (rawMessage as { type?: string }).type === "getSelection"
      ) {
        const selection = makeSearchPhrase(document.getSelection()?.toString());
        if (typeof (globalThis as { browser?: unknown }).browser !== "undefined") {
          return Promise.resolve({ selection });
        }
        sendResponse({ selection } satisfies GetSelectionResponse);
        return undefined;
      }
      return undefined;
    };

    document.addEventListener("selectionchange", handleSelectionChange);
    api.runtime.onMessage.addListener(handleRuntimeMessage);

    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("selectionchange", handleSelectionChange);
      api.runtime.onMessage.removeListener(handleRuntimeMessage);
    };
  }, []);

  const searchSelection = useCallback(async (context: SelectionContext) => {
    const dictionary = await getDictionary();
    const result = await tureng.search(context.phrase, dictionary);
    // If selection ids are not equal or the selection was cleared while fetching,
    // cancel showing the button.
    if (lastSelectionIdRef.current !== context.id) return;
    if (!getSelectedPhraseWorthSearching()) return;
    if (result.kind !== SearchResultKind.Translation) return;
    if (result.data.primary.length === 0 && result.data.other.length === 0) return;

    setState(transitionToButtonOpenState(result.data, context.position));
  }, []);

  useEffect(() => {
    let searchTimer: ReturnType<typeof setTimeout> | undefined;

    const clearPendingSearch = () => {
      if (searchTimer) {
        clearTimeout(searchTimer);
        searchTimer = undefined;
      }
    };

    const handleMouseDown = (event: MouseEvent) => {
      if (isEventInsideHost(event)) return;
      prevSelectionRef.current = getSelectionSnapshot();
    };

    const handleMouseUp = (event: MouseEvent) => {
      // Do not close or re-trigger if the click originated inside our shadow host.
      if (isEventInsideHost(event)) {
        return;
      }

      // Otherwise hide the panel and the button, and cancel any pending search.
      clearPendingSearch();
      lastSelectionIdRef.current += 1;
      setState(transitionToClosedState());

      if (disablePanelRef.current) return;

      const id = lastSelectionIdRef.current;
      const position = { x: event.clientX, y: event.clientY };
      const prevSnapshot = prevSelectionRef.current;

      // Read the selection inside the debounce callback so browsers have finished
      // collapsing any cleared selection (e.g. clicking inside or outside a previous selection).
      searchTimer = setTimeout(() => {
        searchTimer = undefined;
        if (lastSelectionIdRef.current !== id || disablePanelRef.current) return;

        const currentSnapshot = getSelectionSnapshot();
        if (!currentSnapshot || isSameSelectionSnapshot(prevSnapshot, currentSnapshot)) {
          return;
        }

        const phrase = getSelectedPhraseWorthSearching();
        if (!phrase) return;

        searchSelection({ id, phrase, position }).catch((error) => {
          if (error instanceof CloudflareChallengeError) {
            console.warn(
              "[Tureng Translate] Cloudflare verification required. Open Tureng in a tab:",
              error.url
            );
          } else {
            console.error("[Tureng Translate]", error);
          }
        });
      }, SELECTION_SEARCH_DELAY);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        clearPendingSearch();
        lastSelectionIdRef.current += 1;
        setState(transitionToClosedState());
      }
    };

    // Use capture phase for mouse events so SPAs (like x.com) calling
    // stopPropagation() cannot swallow selection events.
    document.addEventListener("mousedown", handleMouseDown, true);
    document.addEventListener("mouseup", handleMouseUp, true);
    document.addEventListener("keyup", handleKeyUp);
    return () => {
      clearPendingSearch();
      document.removeEventListener("mousedown", handleMouseDown, true);
      document.removeEventListener("mouseup", handleMouseUp, true);
      document.removeEventListener("keyup", handleKeyUp);
    };
  }, [searchSelection]);

  const handleButtonClick = useCallback(() => {
    setState((current) => {
      if (!current.button) return current;
      return transitionToPanelOpenState(current.translation, current.position);
    });
  }, []);

  return (
    <>
      {state.button && <Button onClick={handleButtonClick} position={state.position} />}
      {state.panel && <Panel translation={state.translation} position={state.position} />}
    </>
  );
}
