import { build } from "esbuild";
import { writeFile } from "node:fs/promises";

import { fas } from "@fortawesome/free-solid-svg-icons";

// One local mask per action, shared by the static shell and runtime controls.
const iconMap = {
  file: "faFile", anchor: "faAnchor", share: "faShare", board: "faChalkboardUser",
  "face-frown": "faFaceFrown", "face-tired": "faFaceTired", "filter-slash": "faFilterCircleXmark",
  "person-cane": "faPersonCane", seedling: "faSeedling", tree: "faTree", "user-slash": "faUserSlash",
  random: "faR", tag: "faTag", "chevron-left": "faChevronLeft", "chevron-up": "faChevronUp", "angle-down": "faChevronDown",
  archive: "faBoxArchive", "arrow-down-to-line": "faArrowDown", "arrow-right": "faArrowRight",
  "arrow-up-to-line": "faArrowUp", "badge-check": "faCircleCheck", bold: "faBold",
  "book-open": "faBookOpen", "book-open-text": "faBookOpenReader", braces: "faPuzzlePiece",
  "case-sensitive": "faFont", "chevron-down": "faCaretDown", "chevron-right": "faChevronRight",
  "circle-alert": "faCircleExclamation", "circle-user-round": "faCircleUser",
  "clipboard-list": "faClipboardList", clock: "faClock", dices: "faShuffle",
  "file-badge": "faFileContract", "file-code": "faFileCode", "file-image": "faImage",
  "file-pen-line": "faFilePen", "file-text": "faFileLines", folder: "faFolder",
  history: "faClockRotateLeft", house: "faHouse", info: "faCircleInfo", italic: "faItalic",
  "layout-grid": "faTableCellsLarge", "link-2": "faLink", "lock-keyhole": "faLock",
  "log-in": "faRightToBracket", "log-out": "faRightFromBracket",
  "messages-square": { path: "M3 1h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5l-5 4V4a3 3 0 0 1 3-3Zm16 6h2a3 3 0 0 1 3 3v14l-5-4H8a2 2 0 0 1-2-2v-1h9a4 4 0 0 0 4-4Z" },
  "pencil-line": "faPencil", plus: "faPlus", search: "faMagnifyingGlass", "search-x": "faBan",
  settings: "faGear", "shield-check": "faShieldHalved", "shield-lock": "faShield",
  shuffle: "faShuffle", "spell-check": "faSpellCheck", strikethrough: "faStrikethrough",
  superscript: "faSuperscript", toolbox: "faToolbox", "trash-2": "faTrashCan", upload: "faUpload",
  user: "faUser", x: "faXmark", "git-compare": "faCodeCompare", copy: "faCopy", eye: "faEye",
  "eye-off": "faEyeSlash", "rotate-ccw": "faRotateLeft", quote: "faQuoteRight", send: "faPaperPlane",
  heading: "faHeading", underline: "faUnderline", list: "faListUl", table: "faTable", code: "faCode",
  "refresh-cw": "faRotate", ellipsis: "faEllipsis", check: "faCheck", "table-of-contents": "faListOl",
  "user-plus": "faUserPlus", "user-minus": "faUserMinus", star: "faStar", unlock: "faLockOpen", save: "faFloppyDisk",
  "talk-return": { path: "M8 1 0 9l8 8 2.1-2.1L5.7 10.5H16a4.5 4.5 0 0 1 0 9H4v3h12a7.5 7.5 0 0 0 0-15H5.7l4.4-4.4Z" },
  "acl-edit": "faPenToSquare", "acl-history": "faBook", "acl-shield": { path: "M11 0 1 4v7c0 6.2 3.8 10.6 10 13l1.8-.8v-2.6L11 21.4C6 19.3 3.4 16 3.4 11V5.6L11 2.5l7.6 3.1V10H21V4ZM15 15v-1a3.5 3.5 0 0 1 7 0v1h1a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1Zm2 0h3v-1a1.5 1.5 0 0 0-3 0Z" },
  "request-edit": "faUserPen", "request-move": "faCircleRight",
  "talk-open": "faDoorOpen", "talk-closed": "faDoorClosed",
  "talk-paused": "faPause", "talk-menu": "faEllipsisVertical", "talk-reply": "faReply",
  "talk-file": "faFileLines", "talk-list": "faList", "talk-resume": "faPlay",
  "arrow-left": "faArrowLeft", "arrow-down": "faArrowDown", "arrow-up": "faArrowUp"
};
const iconNames = Object.keys(iconMap);
const icons = iconNames.map(name => {
  const icon = iconMap[name];
  const [width, height, , , path] = icon.path ? [24, 24, , , icon.path] : fas[icon]?.icon || [];
  if (!path) throw Error("Missing icon for " + name);
  const asset = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path d="${path}"/></svg>`;
  return [name, `url("data:image/svg+xml,${encodeURIComponent(asset)}")`];
});

await writeFile(
  new URL("../icons.css", import.meta.url),
  [
    "/*! Font Awesome Free 6.7.2 by Fonticons, Inc. https://fontawesome.com/ - Icons: CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ | Converted to CSS masks by scripts/build-browser.mjs */",
    ":root {",
    ...icons.map(([name, url]) => `  --aon-icon-${name}: ${url};`),
    "}",
    ...iconNames.map((name) => `[data-aon-icon="${name}"] { --aon-icon: var(--aon-icon-${name}); }`),
    "",
  ].join("\n"),
);

await build({
  entryPoints: ["app.js"],
  outfile: "app.bundle.js",
  bundle: true,
  minify: true,
  format: "esm",
  platform: "browser",
  target: ["es2020"],
  loader: { ".wasm": "dataurl" },
  legalComments: "eof",
  sourcemap: false,
  metafile: false,
  logLevel: "info",
});

console.log("Built app.bundle.js: Highlight.js, NamuMark WASM, and wiki interactions are bundled.");
