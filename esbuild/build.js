import AdmZip from "adm-zip";
import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  backgroundScriptOptions,
  CHROME_PACKAGE_NAME,
  contentScriptOptions,
  iconsDirectoryOptions,
  optionsPageOption,
  OUT_DIR,
  PACKAGE_NAME,
  popupPageOptions,
} from "./options.js";

function readBaseManifest() {
  return JSON.parse(fs.readFileSync("manifest.json", "utf8"));
}

// Writes a Chrome-ready MV3 manifest into build/ so the folder can be loaded
// unpacked directly in Chrome without warnings.
export const writeChromeManifest = () => {
  const manifest = readBaseManifest();
  delete manifest.browser_specific_settings;
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(OUT_DIR, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n"
  );
};

// Packages tt.xpi (Firefox MV3) and tt-chrome.zip (Chrome MV3).
export const zipBuildArtifacts = () => {
  const manifest = readBaseManifest();
  const firefoxManifest = {
    ...manifest,
    background: {
      scripts: [manifest.background.service_worker],
    },
  };

  const firefoxZip = new AdmZip();
  firefoxZip.addLocalFolder(
    OUT_DIR,
    ".",
    (filePath) => path.basename(filePath) !== "manifest.json"
  );
  firefoxZip.addFile(
    "manifest.json",
    Buffer.from(JSON.stringify(firefoxManifest, null, 2) + "\n", "utf8")
  );
  firefoxZip.writeZip(PACKAGE_NAME);

  const chromeZip = new AdmZip();
  chromeZip.addLocalFolder(OUT_DIR, ".");
  chromeZip.writeZip(CHROME_PACKAGE_NAME);
};

export const ALL = [
  backgroundScriptOptions,
  contentScriptOptions,
  optionsPageOption,
  popupPageOptions,
  iconsDirectoryOptions,
];

export const buildAll = async () => {
  const results = await Promise.all(ALL.map((opts) => esbuild.build(opts)));
  for (const result of results) {
    if (result.metafile) {
      const analysis = await esbuild.analyzeMetafile(result.metafile, { verbose: true });
      console.log(analysis);
    }
  }
  writeChromeManifest();
  zipBuildArtifacts();
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  buildAll().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
