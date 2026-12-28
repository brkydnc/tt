export class IncompatibilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IncompatibilityError";
  }
}

// Any breaking layout change visible to our extension must be handled
// immediately, by hand. So in order to recognize changes easily, this 
// exception should be thrown whenever a DOM element retrieval fails.
// 
// For example, a typical Tureng page contains a search input field, with an id
// of "searchTerm". Consider the layout has changed and `getElementById("searchTerm")`
// no longer returns a valid input field. At that moment, this error should be
// thrown.
export class ElementNotFoundError extends IncompatibilityError {
  constructor() {
    super("Element not found, DOM layout might have been changed.");
    this.name = "ElementNotFoundError";
  }
}

export class CloudflareChallengeError extends Error {
  public readonly url: string;

  constructor(url: string) {
    super("Tureng requested a Cloudflare security check.");
    this.name = "CloudflareChallengeError";
    this.url = url;
  }
}

export class HttpError extends Error {
  public readonly status: number;
  public readonly url: string;

  constructor(status: number, url: string) {
    super(`Tureng returned HTTP ${status}.`);
    this.name = "HttpError";
    this.status = status;
    this.url = url;
  }
}
