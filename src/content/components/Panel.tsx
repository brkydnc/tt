import { Translation } from "@/api/types";
import { Pronunciation } from "@/components/Pronunciation";
import { TranslationTable } from "@/components/TranslationTable";
import React, { useLayoutEffect, useRef, useState } from "react";
import { Position, reposition } from "./position";
import styles from "../styles/styles.module.scss";

export interface PanelProps {
  translation: Translation;
  position: Position;
}

const DEFAULT_PANEL_WIDTH = 280;
const DEFAULT_PANEL_HEIGHT = 220;

export function Panel({ translation, position }: PanelProps): JSX.Element {
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<Position>(() =>
    reposition(position.x, position.y, DEFAULT_PANEL_WIDTH, DEFAULT_PANEL_HEIGHT)
  );

  useLayoutEffect(() => {
    const el = panelRef.current;
    if (!el) return;

    const width = el.offsetWidth || DEFAULT_PANEL_WIDTH;
    const height = el.offsetHeight || DEFAULT_PANEL_HEIGHT;
    setCoords(reposition(position.x, position.y, width, height));
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
      bodyRef.current.scrollLeft = 0;
    }
  }, [position.x, position.y, translation]);

  return (
    <div
      ref={panelRef}
      className={styles.panel}
      style={{ left: `${coords.x}px`, top: `${coords.y}px` }}
    >
      <div className={styles.panelHeader}>
        <div className={styles.panelTitle}>{translation.phrase}</div>
        {translation.pronunciations.length > 0 && (
          <div className={styles.pronunciationContainer}>
            {translation.pronunciations.map((pronunciation, index) => (
              <Pronunciation
                key={`${pronunciation.accent}-${index}`}
                variant="content"
                {...pronunciation}
              />
            ))}
          </div>
        )}
      </div>
      <div ref={bodyRef} className={styles.panelBody}>
        <TranslationTable variant="content" {...translation} />
      </div>
    </div>
  );
}
