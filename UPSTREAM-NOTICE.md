# Renderer notice

AonWiki's active document renderer is **Namu_test-main**. The browser renderer and Cloudflare Worker SSR both use the same `Namu_test-main/namumark.js` + `Namu_test-main/namumark_bg.wasm` engine.

The historical openNAMU/namumark-clone integration is retained only in `PARSER-LICENSES.md` as provenance; it is not built, loaded, or executed by the current runtime.

AonWiki is an independent deployment wrapper and is not the official Namuwiki service.

## NBS skin

AonWiki used [NBS (NoBaseSkin)](https://github.com/qwert1566/thetree-skin-nbs) by qwert1566 as a design reference. The NBS attribution and [full MIT license](src/nbs-license.txt) are included in both license views and in the browser bundle. The notice covers NBS and is separate from the terms for wiki contributions, parser and other components.

Copyright qwert1566 all rights reserved.

[Upstream MIT license, revision f83b733](https://github.com/qwert1566/thetree-skin-nbs/blob/f83b733d8cc59fa6efb3f14ca4bdae3b3cc95139/LICENSE)

## Article CSS

Earlier versions imported a stylesheet attributed to the Namuwiki skin through the parser package. AonWiki now styles the parser's HTML with its own scoped reader and footnote rules. The playground uses those same styles. The parser itself is unchanged.

## Icons and fonts

Both license views include a separate credits panel built from [asset-notices.js](src/asset-notices.js). Only the named components carry the licenses below.

- [Font Awesome Free 6.7.2](https://github.com/FortAwesome/Font-Awesome/tree/6.7.2) by Fonticons, Inc. Selected solid SVG paths from the JavaScript package are converted to CSS masks, recolored and resized under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [the publisher's license](https://fontawesome.com/license/free). The string entries in the icon map in scripts/build-browser.mjs identify these icons. The entries with literal paths are separate.
- The packaged Monaco editor CSS embeds the [Codicons](https://github.com/microsoft/vscode-codicons) icon font by Microsoft Corporation and contributors as a data URI. The graphics use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The editor code carries the [Monaco MIT notice](editor-monaco/LICENSE.monaco.txt).
- [KaTeX 0.16.9](https://github.com/KaTeX/KaTeX/tree/v0.16.9) uses the [MIT license](src/katex-mit.txt). The separately licensed math fonts served by cdnjs use [SIL OFL 1.1](src/katex-fonts-ofl.txt), including the reserved names and copyright holders from the font files. General UI and editor font stacks select fonts installed on the visitor's device.
- [Creative Commons buttons and marks](https://creativecommons.org/policies/#trademark) identify the terms selected for individual files. The original links to each deed are retained. For [KOGL](https://www.kogl.or.kr/info/faqList.do?dataGroup=2&mstIdx=KOGL_005), the file view credits the registered source and links to the original terms without applying a public institution's badge.
