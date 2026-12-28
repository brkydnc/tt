# Tureng Translate
This is a simple translate extension. Under the hood, this is just a basic scraper for [Tureng](https://tureng.com) translation pages.

# Browser support
Features are handled using [webextension-polyfill](https://github.com/mozilla/webextension-polyfill) for Chrome and Opera.
| Feature                                 | Firefox | Chrome | Opera |
|----------------------------------------:|:-------:|:------:|:-----:|
| Open popup (shortcut)                   |✔️        |✔️       |✔️      |
| Translate in popup                      |✔️        |✔️       |✔️      |
| Translate selection in panel            |✔️        |✔️       |✔️      |
| Translate selection in popup (shortcut) |✔️        |✔️       |✔️      |
| Context menu                            |✔️        |✔️       |✔️      |

# Packaging & Usage
### Firefox
You can download it from [firefox addons](https://addons.mozilla.org/firefox/addon/tureng-translate/).
### Chrome & Opera
Download `tt-chrome.zip` from the latest GitHub Release (or build locally with `npm install && npm run build`), unzip it, turn on `Developer Mode` in `chrome://extensions`, and load the folder unpacked.

# Known bugs
* Chrome & Opera won't allow loading fonts.
* Some sites won't allow loading fonts. (CSP)

# Acknowledgements
I'd like to thank [oyavri](https://github.com/oyavri) for sharing his ideas, and [Tibrikci](https://github.com/Tibrikci) for designing the extension icon.
