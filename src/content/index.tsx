import React from "react";
import { createRoot } from "react-dom/client";

import "scss-reset/total-reset.scss";

import { getExtensionApi } from "@/common/extension";
import Content from "./components/Content";
import { Showcase } from "./components/Showcase";

export const HOST_ID = "__tureng-translate-host__";
export const CONTAINER_ID = "__tureng-translate-container__";

async function applyStyles(shadow: ShadowRoot): Promise<void> {
  const api = getExtensionApi();
  const cssUrl =
    __SANDBOX__ || !api ? "/content/index.css" : api.runtime.getURL("content/index.css");

  try {
    const cssFile = await fetch(cssUrl);
    if (!cssFile.ok) throw new Error(`Failed to fetch stylesheet (${cssFile.status})`);
    const rawCss = await cssFile.text();
    const css =
      !__SANDBOX__ && api
        ? rawCss.replace(
            /url\((['"]?)\.\.\/assets\/fonts\/NotoSans\.ttf\1\)/g,
            `url("${api.runtime.getURL("assets/fonts/NotoSans.ttf")}")`
          )
        : rawCss;

    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    shadow.adoptedStyleSheets = [sheet];
  } catch (error) {
    // Fallback to a <link> tag inside Shadow DOM if fetch/adoptedStyleSheets fails.
    console.warn("[Tureng Translate] Falling back to <link> stylesheet:", error);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = cssUrl;
    shadow.appendChild(link);
  }
}

async function init() {
  const mountTarget = document.body ?? document.documentElement;
  if (!mountTarget || document.getElementById(HOST_ID)) return;

  const host = document.createElement("div");
  host.setAttribute("id", HOST_ID);
  mountTarget.appendChild(host);

  // Use a shadow dom to isolate the components and their styles
  // from the page that they are going to be injected into.
  const shadow = host.attachShadow({ mode: "open" });
  await applyStyles(shadow);

  const container = document.createElement("div");
  container.setAttribute("id", CONTAINER_ID);

  shadow.appendChild(container);

  const root = createRoot(container);

  if (__SANDBOX__) {
    root.render(
      <>
        <Showcase />
        <Content />
      </>
    );
  } else {
    root.render(<Content />);
  }
}

init().catch(console.error);
