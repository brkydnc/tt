import React, { useEffect, useRef } from "react";
import { Dictionary } from "@/api/types";
import { Pronunciation, PronunciationProps } from "@/components/Pronunciation";

import styles from "../styles/SearchPanel.module.scss";

export interface SearchInputProps {
  phrase: string;
  setPhrase: (value: string) => void;
  dictionary: Dictionary;
  setDictionary: (dictionary: Dictionary) => void;
  pronunciations: PronunciationProps[];
}

export function SearchPanel(props: SearchInputProps): JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className={styles.container}>
      <input
        ref={inputRef}
        className={styles.input}
        autoComplete="off"
        placeholder="Translate..."
        value={props.phrase}
        onChange={(e) => props.setPhrase(e.target.value)}
      />

      {props.pronunciations.length > 0 && (
        <div className={styles.pronunciationContainer}>
          {props.pronunciations.map((pronunciation, index) => (
            <Pronunciation
              key={`${pronunciation.accent}-${index}`}
              variant="popup"
              {...pronunciation}
            />
          ))}
        </div>
      )}

      <select
        className={styles.dictionary}
        aria-label="Dictionary"
        value={props.dictionary}
        onChange={(e) => props.setDictionary(e.target.value as Dictionary)}
      >
        <option value={Dictionary.Turkish}>EN-TR</option>
        <option value={Dictionary.German}>EN-DE</option>
        <option value={Dictionary.Spanish}>EN-ES</option>
        <option value={Dictionary.French}>EN-FR</option>
      </select>
    </div>
  );
}
