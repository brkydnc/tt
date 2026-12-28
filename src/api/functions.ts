import {
  CloudflareChallengeError,
  ElementNotFoundError,
  HttpError,
  IncompatibilityError,
} from "./errors";
import {
  Accent,
  Dictionary,
  Pronunciation,
  SearchResult,
  SearchResultKind,
  TranslationEntry,
} from "./types";
import { parseFromString } from "../common/dom";
import { getExtensionApi } from "../common/extension";
import { FetchTurengHtmlResponse } from "../common/messages";

export function buildTurengUrl(phrase: string, dictionary: Dictionary): string {
  return `https://tureng.com/en/${dictionary}/${encodeURIComponent(phrase)}`;
}

// Fetches the document from the given dictionary and for the given phrase.
// Inside an extension context (content script or popup), requests are routed
// through the MV3 background service worker so cross-origin fetches succeed.
export async function fetchDocument(phrase: string, dictionary: Dictionary): Promise<Document> {
  const api = getExtensionApi();
  if (api?.runtime?.sendMessage) {
    const response = (await api.runtime.sendMessage({
      type: "fetchTurengHtml",
      payload: { phrase, dictionary },
    })) as FetchTurengHtmlResponse | undefined;

    if (!response) {
      throw new Error("No response from background service worker.");
    }

    if (!response.ok) {
      if (response.error === "cloudflare") {
        throw new CloudflareChallengeError(response.url);
      }
      if (response.error === "http" && typeof response.status === "number") {
        throw new HttpError(response.status, response.url);
      }
      throw new Error("Network error while fetching Tureng.");
    }

    return parseFromString(response.html);
  }

  const url = buildTurengUrl(phrase, dictionary);
  const res = await fetch(url);
  if (res.status === 403 || res.headers.get("cf-mitigated") === "challenge") {
    throw new CloudflareChallengeError(url);
  }
  if (!res.ok) {
    throw new HttpError(res.status, url);
  }
  const text = await res.text();
  if (text.includes("cf-browser-verification") || text.includes("challenges.cloudflare.com")) {
    throw new CloudflareChallengeError(url);
  }
  return parseFromString(text);
}

// Extracts the useful information from the given document.
export function scrapeDocument(phrase: string, doc: Document): SearchResult {
  // First of all, test if the page contains the "container of everything".
  const [searchResults] = doc.getElementsByClassName("tureng-searchresults-content");

  // If we don't have it, return not found.
  if (!searchResults) return { kind: SearchResultKind.NotFound };

  // Tureng does not insert "tureng-page-suggest" class to "the container of
  // everything" when there are some translations.
  const thereAreTranslations = !searchResults.classList.contains("tureng-page-suggest");

  // If we have translations, parse them.
  if (thereAreTranslations) {
    // Tureng puts translations inside `tbody` tags, we extract them.
    // Each `tbody` tag represents a list of translations, primary or
    // secondary. We separate them here.
    const [...tableBodies] = searchResults.getElementsByTagName("tbody");
    const [primary, other] = extractTranslations(tableBodies);

    const [...audioContainers] = searchResults.getElementsByClassName("tureng-voice");
    const pronunciations = createPronunciations(audioContainers);

    return {
      kind: SearchResultKind.Translation,
      data: {
        phrase,
        primary,
        other,
        pronunciations,
      },
    };
  }

  const [list] = searchResults.getElementsByClassName("suggestion-list");

  // Check if the page contains a suggestion list.
  if (list) {
    const [...listElements] = list.getElementsByTagName("li");
    const suggestions = listElements.map((li) => {
      const text = li.firstElementChild?.textContent?.trim();
      if (!text) throw new ElementNotFoundError();
      return text;
    });

    return { kind: SearchResultKind.Suggestion, data: { list: suggestions } };
  }

  return { kind: SearchResultKind.NotFound };
}

// Extracts the primary and the secondary (other) translations.
export function extractTranslations(
  sections: HTMLTableSectionElement[]
): [TranslationEntry[], TranslationEntry[]] {
  const primary: TranslationEntry[] = [];
  const other: TranslationEntry[] = [];

  for (const section of sections) {
    const header = section.parentElement?.previousElementSibling;
    if (!header) throw new ElementNotFoundError();

    // Remove <b> (term) tag inside <h2> for collisions, for example, if the
    // search term is "other", then determining whether the page contains
    // other (secondary) translations will be confusing.
    if (!header.firstElementChild) throw new ElementNotFoundError();
    header.firstElementChild.remove();

    // Determine if the table contains "other" translations
    if (!header.textContent) throw new ElementNotFoundError();
    const isOther = header.textContent.toLowerCase().includes("other");

    const translations = ([...section.children] as HTMLTableRowElement[])
      .slice(1) // Remove column headers
      .filter((tr) => tr.childElementCount === 5) // Remove hidden rows
      .map(createTranslation);

    if (isOther) other.push(...translations);
    else primary.push(...translations);
  }

  return [primary, other];
}

export function createTranslation(rows: HTMLTableRowElement): TranslationEntry {
  const [contextElement, originalElement, translatedElement] = [...rows.children].slice(1, 4);

  if (!contextElement || !originalElement || !translatedElement) {
    throw new ElementNotFoundError();
  }

  const context = contextElement.textContent?.trim();
  const originalContent = originalElement.firstElementChild?.textContent?.trim();
  const translatedContent = translatedElement.firstElementChild?.textContent?.trim();

  if (!context || !originalContent || !translatedContent) {
    throw new ElementNotFoundError();
  }

  const originalClass = originalElement.getElementsByTagName("i").item(0)?.textContent?.trim();
  const translatedClass = translatedElement.getElementsByTagName("i").item(0)?.textContent?.trim();

  // TODO: "badge" class may be changed in the future, and this will still pass.
  // Write tests that check the badge class is still called "badge".
  const originalBadgeElements = originalElement.getElementsByClassName("badge");
  const originalBadges = [...originalBadgeElements].map((element) => {
    const text = element.textContent?.trim();
    if (!text) throw new ElementNotFoundError();
    return text;
  });

  const translatedBadgeElements = translatedElement.getElementsByClassName("badge");
  const translatedBadges = [...translatedBadgeElements].map((element) => {
    const text = element.textContent?.trim();
    if (!text) throw new ElementNotFoundError();
    return text;
  });

  return {
    context,
    original: {
      content: originalContent,
      class: originalClass,
      badges: originalBadges,
    },
    translated: {
      content: translatedContent,
      class: translatedClass,
      badges: translatedBadges,
    },
  };
}

export function createPronunciations(audioContainers: Element[]): Pronunciation[] {
  return audioContainers.map((container) => {
    const [audioElement, flagElement] = container.children;
    if (!audioElement || !flagElement) throw new ElementNotFoundError();
    const accent = getAccentFromFlagElement(flagElement);
    const audioSrc = getAudioURLFromAudioElement(audioElement);
    return { audioSrc, accent };
  });
}

function getAccentFromFlagElement(flagElement: Element): Accent {
  const dataAccent = flagElement.getAttribute("data-accent");

  if (!dataAccent) {
    throw new IncompatibilityError(`"data-accent" is not a valid attribute`);
  }

  const accentString = dataAccent.slice(6).toLowerCase();
  const accentIsValid = (Object.values(Accent) as string[]).includes(accentString);

  if (!accentIsValid) {
    throw new IncompatibilityError(`Data accent "${accentString}" is not valid`);
  }

  return accentString as Accent;
}

// An audio element has a <source> in it, which is the first element child.
//
// If an element has a `src` attribute without a protocol at the beginning,
// access to that attribute gives a URL which has "moz-extension" as the
// protocol at the beginning. To prevent this we use `getAttribute("src")` to
// get the URL without a protocol and then we append "https:" manually.
function getAudioURLFromAudioElement(audioElement: Element): URL {
  const url = audioElement.firstElementChild?.getAttribute("src");
  if (!url) throw new ElementNotFoundError();
  const normalized = url.startsWith("http://") || url.startsWith("https://")
    ? url
    : `https:${url}`;
  return new URL(normalized);
}
