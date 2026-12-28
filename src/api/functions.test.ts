import { parseFromString } from "../common/dom";
import {
  CloudflareChallengeError,
  ElementNotFoundError,
  HttpError,
  IncompatibilityError,
} from "./errors";
import { buildTurengUrl, fetchDocument, scrapeDocument } from "./functions";
import { Accent, Dictionary, SearchResultKind } from "./types";

const TRANSLATION_HTML = `
<!DOCTYPE html>
<html>
<body>
  <div class="tureng-searchresults-content">
    <div class="tureng-voice">
      <audio>
        <source src="//audiocdn.tureng.co/en/us/test.mp3" type="audio/mpeg" />
      </audio>
      <div data-accent="ENTRENus"></div>
    </div>
    <div class="tureng-voice">
      <audio>
        <source src="https://audiocdn.tureng.co/en/uk/test.mp3" type="audio/mpeg" />
      </audio>
      <div data-accent="ENTRENuk"></div>
    </div>

    <h2>Meanings of <b>"test"</b> in Turkish English Dictionary</h2>
    <table>
      <tbody>
        <tr><th>#</th><th>Category</th><th>English</th><th>Turkish</th><th></th></tr>
        <tr>
          <td>1</td>
          <td>General</td>
          <td><a href="#">test</a><i>n.</i><span class="badge">US</span></td>
          <td><a href="#">deneme</a><i>i.</i></td>
          <td></td>
        </tr>
        <tr class="hidden-row">
          <td colspan="5">Ad row</td>
        </tr>
        <tr>
          <td>2</td>
          <td>Technical</td>
          <td><a href="#">test</a><i>v.</i></td>
          <td><a href="#">test etmek</a><i>f.</i><span class="badge">expr.</span></td>
          <td></td>
        </tr>
      </tbody>
    </table>

    <h2>Meanings of <b>"test"</b> with other terms</h2>
    <table>
      <tbody>
        <tr><th>#</th><th>Category</th><th>English</th><th>Turkish</th><th></th></tr>
        <tr>
          <td>1</td>
          <td>Idioms</td>
          <td><a href="#">acid test</a><i>n.</i></td>
          <td><a href="#">kesin sınav</a><i>i.</i></td>
          <td></td>
        </tr>
      </tbody>
    </table>
  </div>
</body>
</html>
`;

const SUGGESTION_HTML = `
<!DOCTYPE html>
<html>
<body>
  <div class="tureng-searchresults-content tureng-page-suggest">
    <h1>Maybe the correct one is</h1>
    <ul class="suggestion-list">
      <li><a href="#">test</a></li>
      <li><a href="#">text</a></li>
    </ul>
  </div>
</body>
</html>
`;

const NOT_FOUND_HTML = `
<!DOCTYPE html>
<html>
<body>
  <div class="tureng-searchresults-content tureng-page-suggest">
    <h1>Term not found</h1>
  </div>
</body>
</html>
`;

describe("buildTurengUrl", () => {
  it("encodes phrases safely for Tureng URLs", () => {
    expect(buildTurengUrl("acid test", Dictionary.Turkish)).toBe(
      "https://tureng.com/en/turkish-english/acid%20test"
    );
    expect(buildTurengUrl("yaklaşık", Dictionary.Turkish)).toBe(
      "https://tureng.com/en/turkish-english/yakla%C5%9F%C4%B1k"
    );
  });
});

describe("scrapeDocument", () => {
  it("extracts primary translations, other translations, badges, classes, and pronunciations", () => {
    const doc = parseFromString(TRANSLATION_HTML);
    const result = scrapeDocument("test", doc);

    expect(result.kind).toBe(SearchResultKind.Translation);
    if (result.kind !== SearchResultKind.Translation) return;

    expect(result.data.phrase).toBe("test");
    expect(result.data.primary).toEqual([
      {
        context: "General",
        original: { content: "test", class: "n.", badges: ["US"] },
        translated: { content: "deneme", class: "i.", badges: [] },
      },
      {
        context: "Technical",
        original: { content: "test", class: "v.", badges: [] },
        translated: { content: "test etmek", class: "f.", badges: ["expr."] },
      },
    ]);
    expect(result.data.other).toEqual([
      {
        context: "Idioms",
        original: { content: "acid test", class: "n.", badges: [] },
        translated: { content: "kesin sınav", class: "i.", badges: [] },
      },
    ]);
    expect(result.data.pronunciations).toEqual([
      {
        accent: Accent.US,
        audioSrc: new URL("https://audiocdn.tureng.co/en/us/test.mp3"),
      },
      {
        accent: Accent.UK,
        audioSrc: new URL("https://audiocdn.tureng.co/en/uk/test.mp3"),
      },
    ]);
  });

  it("handles the search term 'other' without misclassifying primary translations", () => {
    const html = `
      <div class="tureng-searchresults-content">
        <h2>Meanings of <b>"other"</b> in Turkish English Dictionary</h2>
        <table>
          <tbody>
            <tr><th>#</th><th>Category</th><th>English</th><th>Turkish</th><th></th></tr>
            <tr>
              <td>1</td>
              <td>General</td>
              <td><a href="#">other</a><i>adj.</i></td>
              <td><a href="#">diğer</a><i>s.</i></td>
              <td></td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
    const result = scrapeDocument("other", parseFromString(html));
    expect(result.kind).toBe(SearchResultKind.Translation);
    if (result.kind !== SearchResultKind.Translation) return;
    expect(result.data.primary).toHaveLength(1);
    expect(result.data.other).toHaveLength(0);
  });

  it("extracts suggestions when Tureng returns a suggestion page", () => {
    const result = scrapeDocument("tset", parseFromString(SUGGESTION_HTML));
    expect(result).toEqual({
      kind: SearchResultKind.Suggestion,
      data: { list: ["test", "text"] },
    });
  });

  it("returns NotFound when there are no translations or suggestions", () => {
    expect(scrapeDocument("asdfghjkl", parseFromString(NOT_FOUND_HTML))).toEqual({
      kind: SearchResultKind.NotFound,
    });
    expect(scrapeDocument("empty", parseFromString("<html><body></body></html>"))).toEqual({
      kind: SearchResultKind.NotFound,
    });
  });

  it("throws IncompatibilityError on unknown accent attributes", () => {
    const html = `
      <div class="tureng-searchresults-content">
        <div class="tureng-voice">
          <audio><source src="//audiocdn.tureng.co/en/xx/test.mp3" /></audio>
          <div data-accent="ENTRENxx"></div>
        </div>
      </div>
    `;
    expect(() => scrapeDocument("test", parseFromString(html))).toThrow(IncompatibilityError);
  });

  it("throws ElementNotFoundError on malformed translation tables", () => {
    const html = `
      <div class="tureng-searchresults-content">
        <table><tbody><tr><td></td></tr></tbody></table>
      </div>
    `;
    expect(() => scrapeDocument("test", parseFromString(html))).toThrow(ElementNotFoundError);
  });
});

describe("fetchDocument in extension context", () => {
  const originalChrome = (globalThis as { chrome?: unknown }).chrome;

  afterEach(() => {
    if (originalChrome === undefined) {
      delete (globalThis as { chrome?: unknown }).chrome;
    } else {
      (globalThis as { chrome?: unknown }).chrome = originalChrome;
    }
  });

  it("routes requests through runtime.sendMessage and parses HTML", async () => {
    const sendMessage = jest.fn().mockResolvedValue({
      ok: true,
      html: TRANSLATION_HTML,
      url: "https://tureng.com/en/turkish-english/test",
    });

    (globalThis as { chrome?: unknown }).chrome = {
      runtime: { id: "test-ext-id", sendMessage },
    };

    const doc = await fetchDocument("test", Dictionary.Turkish);
    expect(sendMessage).toHaveBeenCalledWith({
      type: "fetchTurengHtml",
      payload: { phrase: "test", dictionary: Dictionary.Turkish },
    });

    const result = scrapeDocument("test", doc);
    expect(result.kind).toBe(SearchResultKind.Translation);
  });

  it("throws CloudflareChallengeError when background reports a Cloudflare block", async () => {
    const url = "https://tureng.com/en/turkish-english/test";
    (globalThis as { chrome?: unknown }).chrome = {
      runtime: {
        id: "test-ext-id",
        sendMessage: jest.fn().mockResolvedValue({
          ok: false,
          error: "cloudflare",
          status: 403,
          url,
        }),
      },
    };

    await expect(fetchDocument("test", Dictionary.Turkish)).rejects.toThrow(
      CloudflareChallengeError
    );
  });

  it("throws HttpError when background reports an HTTP error", async () => {
    const url = "https://tureng.com/en/turkish-english/test";
    (globalThis as { chrome?: unknown }).chrome = {
      runtime: {
        id: "test-ext-id",
        sendMessage: jest.fn().mockResolvedValue({
          ok: false,
          error: "http",
          status: 500,
          url,
        }),
      },
    };

    await expect(fetchDocument("test", Dictionary.Turkish)).rejects.toThrow(HttpError);
  });
});

// Live network tests are opt-in because Tureng is protected by Cloudflare challenges in CI/Node.
const describeLive = process.env["LIVE_TESTS"] === "true" ? describe : describe.skip;

describeLive("live fetchDocument", () => {
  it("fetches and scrapes a live Tureng page", async () => {
    const doc = await fetchDocument("test", Dictionary.Turkish);
    const result = scrapeDocument("test", doc);
    expect(result.kind).toBe(SearchResultKind.Translation);
  });
});
