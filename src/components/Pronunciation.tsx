import { Accent, Pronunciation as PronunciationProps } from "@api/types";
import au from "@assets/flags/au.png";
import ca from "@assets/flags/ca.png";
import de from "@assets/flags/de.png";
import es from "@assets/flags/es.png";
import fr from "@assets/flags/fr.png";
import mx from "@assets/flags/mx.png";
import uk from "@assets/flags/uk.png";
import us from "@assets/flags/us.png";
import styles from "@styles/Pronunciation.module.scss";
import React, { useRef } from "react";

export { Pronunciation as PronunciationProps } from "@api/types";

const accentFlags: Record<Accent, string> = {
  [Accent.AU]: au,
  [Accent.CA]: ca,
  [Accent.DE]: de,
  [Accent.ES]: es,
  [Accent.FR]: fr,
  [Accent.MX]: mx,
  [Accent.UK]: uk,
  [Accent.US]: us,
};

export interface PronunciationComponentProps extends PronunciationProps {
  variant?: "popup" | "content";
}

export function Pronunciation({
  accent,
  audioSrc,
  variant = "popup",
}: PronunciationComponentProps): JSX.Element {
  const audioRef = useRef<HTMLAudioElement>(null);

  const handleClick = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    void audio.play().catch(() => {
      // Ignore playback errors (e.g. strict page CSP media-src restrictions).
    });
  };

  const flagClass = variant === "content" ? styles.flagCompact : styles.flag;

  return (
    <div className={styles.container}>
      <img
        className={flagClass}
        src={accentFlags[accent]}
        alt={`${accent.toUpperCase()} pronunciation`}
        title={`Listen (${accent.toUpperCase()})`}
        onClick={handleClick}
      />
      <audio ref={audioRef} preload="none" src={audioSrc.toString()} />
    </div>
  );
}
