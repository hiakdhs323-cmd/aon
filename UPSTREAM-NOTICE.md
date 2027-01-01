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
