import { CloudflareChallengeError } from "@api/errors";
import { Tureng, TurengAPI } from "@api/tureng";
import { Dictionary, SearchResult, SearchResultKind } from "@api/types";
import { getExtensionApi } from "@/common/extension";
import { isPhraseWorthSearching, makeSearchPhrase } from "@/common/functions";
import {
  consumePendingPopupPhrase,
  DEFAULT_DICTIONARY,
  getDictionary,
  setDictionary as persistDictionary,
} from "@/common/storage";
import { SuggestionTable } from "@/components/SuggestionTable";
import { TranslationTable } from "@/components/TranslationTable";
import React, { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import styles from "../styles/Popup.module.scss";
import { SearchPanel } from "./SearchPanel";

const TYPING_DELAY = 250;

const tureng: TurengAPI = new Tureng();

type ErrorState =
  | { kind: "none" }
  | { kind: "cloudflare"; url: string }
  | { kind: "generic" };

export default function Popup(): JSX.Element {
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
  const [phrase, setPhrase] = useState("");
  const [dictionary, setDictionary] = useState<Dictionary>(DEFAULT_DICTIONARY);
  const [initialized, setInitialized] = useState(false);
  const [errorState, setErrorState] = useState<ErrorState>({ kind: "none" });
  const requestIdRef = useRef(0);
  const immediateSearchRef = useRef(false);

  const runSearch = useCallback(async (targetPhrase: string, targetDictionary: Dictionary) => {
    const searchPhrase = makeSearchPhrase(targetPhrase);
    if (!isPhraseWorthSearching(searchPhrase)) {
      requestIdRef.current += 1;
      setSearchResult(null);
      setErrorState({ kind: "none" });
      return;
    }

    requestIdRef.current += 1;
    const currentId = requestIdRef.current;
    setErrorState({ kind: "none" });

    try {
      const result = await tureng.search(searchPhrase, targetDictionary);
      if (requestIdRef.current !== currentId) return;
      setSearchResult(result);
    } catch (error) {
      if (requestIdRef.current !== currentId) return;
      if (error instanceof CloudflareChallengeError) {
        setErrorState({ kind: "cloudflare", url: error.url });
      } else {
        setErrorState({ kind: "generic" });
      }
      console.error(error);
    }
  }, []);

  // Load saved dictionary and any pending selection from translate_in_popup shortcut.
  useEffect(() => {
    let active = true;
    void Promise.all([getDictionary(), consumePendingPopupPhrase()])
      .then(([savedDictionary, pendingPhrase]) => {
        if (!active) return;
        setDictionary(savedDictionary);
        if (pendingPhrase) {
          immediateSearchRef.current = true;
          setPhrase(pendingPhrase);
        }
        setInitialized(true);
      })
      .catch((error) => {
        console.error(error);
        if (active) setInitialized(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleDictionaryChange = useCallback((nextDictionary: Dictionary) => {
    immediateSearchRef.current = true;
    setDictionary(nextDictionary);
    void persistDictionary(nextDictionary);
  }, []);

  useEffect(() => {
    if (!initialized) return;

    if (immediateSearchRef.current) {
      immediateSearchRef.current = false;
      void runSearch(phrase, dictionary);
      return;
    }

    const delay = setTimeout(() => {
      void runSearch(phrase, dictionary);
    }, TYPING_DELAY);

    return () => {
      clearTimeout(delay);
    };
  }, [phrase, dictionary, initialized, runSearch]);

  const handleOpenTureng = (url: string) => {
    const api = getExtensionApi();
    if (api?.tabs?.create) {
      void api.tabs.create({ url });
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className={styles.popup}>
      <SearchPanel
        phrase={phrase}
        setPhrase={setPhrase}
        dictionary={dictionary}
        setDictionary={handleDictionaryChange}
        pronunciations={
          searchResult?.kind === SearchResultKind.Translation
            ? searchResult.data.pronunciations
            : []
        }
      />

      {errorState.kind === "cloudflare" && (
        <Feedback>
          Cloudflare check required.{" "}
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => handleOpenTureng(errorState.url)}
          >
            Open Tureng to verify
          </button>{" "}
          then try again.
        </Feedback>
      )}

      {errorState.kind === "generic" && (
        <Feedback>Error: couldn't load translations.</Feedback>
      )}

      {errorState.kind === "none" && (
        <>
          {searchResult?.kind === SearchResultKind.Translation && (
            <TranslationTable variant="popup" {...searchResult.data} />
          )}
          {searchResult?.kind === SearchResultKind.Suggestion && (
            <>
              <Feedback>Maybe the correct one is:</Feedback>
              <SuggestionTable
                {...searchResult.data}
                setPhrase={(suggested) => {
                  immediateSearchRef.current = true;
                  setPhrase(suggested);
                }}
              />
            </>
          )}
          {searchResult?.kind === SearchResultKind.NotFound && (
            <Feedback>Phrase not found.</Feedback>
          )}
        </>
      )}
    </div>
  );
}

function Feedback(props: { children: ReactNode }): JSX.Element {
  return <h4 className={styles.feedback}>{props.children}</h4>;
}
