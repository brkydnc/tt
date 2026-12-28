import React from "react";
import iconUrl from "@assets/icons/tt-32.png";
import { Position, reposition } from "./position";
import styles from "../styles/styles.module.scss";

export interface ButtonProps {
  position: Position;
  onClick: () => void;
}

const BUTTON_SIZE = 22;

export function Button({ position, onClick }: ButtonProps): JSX.Element {
  const { x, y } = reposition(position.x, position.y, BUTTON_SIZE, BUTTON_SIZE);

  return (
    <button
      type="button"
      aria-label="Show Tureng translation"
      className={styles.button}
      style={{ left: `${x}px`, top: `${y}px` }}
      onMouseDown={(e) => {
        e.preventDefault();
      }}
      onClick={onClick}
    >
      <img src={iconUrl} alt="Tureng Translate" className={styles.buttonIcon} />
    </button>
  );
}
