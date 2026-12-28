import { sassPlugin, postcssModules } from "esbuild-sass-plugin";

import path from "node:path";

export const PACKAGE_NAME = "tt.xpi";
export const CHROME_PACKAGE_NAME = "tt-chrome.zip";
export const OUT_DIR = "build";
export const DEBUG = process.env.DEBUG === "true";
export const SANDBOX = process.env.SANDBOX === "true";

const esbuildSassPluginImportMappings = {
  "@styles/": "./src/styles/",
  "@assets/": "./src/assets/",
};

// Resolve import aliases in SCSS files.
const esbuildSassPluginImportMapper = (importPath) => {
  for (const [k, v] of Object.entries(esbuildSassPluginImportMappings)) {
    importPath = importPath.replace(k, path.resolve(process.cwd(), v) + "/");
  }

  return importPath;
};

const esbuildSassPluginOptionsForScssModules = {
  transform: postcssModules({}),
  importMapper: esbuildSassPluginImportMapper,
};

const commonOptions = {
  outdir: OUT_DIR,
  write: true,
  bundle: true,
  sourcemap: true,
  minify: true,
  treeShaking: true,
  metafile: true,
  assetNames: "[dir]/[name]",
  outbase: "src",
  define: {
    __DEBUG__: DEBUG ? "true" : "false",
    __SANDBOX__: SANDBOX ? "true" : "false",
  },
  plugins: [sassPlugin(esbuildSassPluginOptionsForScssModules)],
  loader: {
    ".html": "copy",
    ".ttf": "file",
    ".png": "dataurl",
  },
};

export const backgroundScriptOptions = {
  ...commonOptions,
  format: "iife",
  entryNames: "background/[name]",
  entryPoints: ["src/background/background.ts"],
};

export const contentScriptOptions = {
  ...commonOptions,
  entryNames: "content/[name]",
  entryPoints: SANDBOX
    ? ["src/content/index.tsx", "src/content/index.html"]
    : ["src/content/index.tsx"],
};

export const popupPageOptions = {
  ...commonOptions,
  entryNames: "popup/[name]",
  entryPoints: ["src/popup/index.tsx", "src/popup/index.html"],
};

export const optionsPageOption = {
  ...commonOptions,
  plugins: [],
  loader: {
    ".html": "copy",
    ".css": "copy",
  },
  entryNames: "options/[name]",
  entryPoints: [
    "src/options/options.ts",
    "src/options/options.html",
    "src/options/options.css",
  ],
};

// Icons are referenced directly by manifest.json, so copy them as static files.
export const iconsDirectoryOptions = {
  ...commonOptions,
  entryNames: "assets/icons/[name]",
  entryPoints: ["src/assets/icons/*"],
  loader: {
    ".png": "copy",
  },
};
