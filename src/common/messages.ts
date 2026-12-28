import { Dictionary } from "@/api/types";

export interface FetchTurengHtmlMessage {
  type: "fetchTurengHtml";
  payload: {
    phrase: string;
    dictionary: Dictionary;
  };
}

export interface RegisterSelectionMessage {
  type: "registerSelection";
  payload: string;
}

export interface GetSelectionMessage {
  type: "getSelection";
}

export type RuntimeMessage =
  | FetchTurengHtmlMessage
  | RegisterSelectionMessage
  | GetSelectionMessage;

export type FetchTurengHtmlResponse =
  | {
      ok: true;
      html: string;
      url: string;
    }
  | {
      ok: false;
      error: "cloudflare" | "http" | "network";
      status?: number;
      url: string;
    };

export interface GetSelectionResponse {
  selection: string;
}
