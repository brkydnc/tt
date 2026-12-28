import React from "react";
import { Phrase as PhraseProps, Translation } from "@api/types";

import styles from "@styles/TranslationTable.module.scss";

export interface TranslationTableProps extends Translation {
  variant: "popup" | "content";
}

export function TranslationTable(props: TranslationTableProps): JSX.Element {
  const entries =
    props.variant === "content"
      ? props.primary.length > 0
        ? props.primary
        : props.other
      : [...props.primary, ...props.other];

  const tableClass =
    props.variant === "content" ? `${styles.table} ${styles.contentTable}` : styles.table;

  return (
    <table className={tableClass}>
      <tbody>
        {entries.map((entry, index) => (
          <tr key={index} className={styles.row}>
            <td className={styles.cell}>{entry.context}</td>
            {props.variant === "popup" && <Phrase {...entry.original} />}
            <Phrase {...entry.translated} />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Phrase(props: PhraseProps): JSX.Element {
  return (
    <td className={styles.cell}>
      <span>{props.content}</span>
      {props.class && <i className={styles.wordClass}>{props.class}</i>}
      {props.badges.map((b, idx) => (
        <span key={`${b}-${idx}`} className={styles.badge}>
          {b}
        </span>
      ))}
    </td>
  );
}
