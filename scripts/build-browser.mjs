import { build } from "esbuild";
import { writeFile } from "node:fs/promises";

import { fas } from "@fortawesome/free-solid-svg-icons";

// One local mask per action, shared by the static shell and runtime controls.
const iconMap = {
  "circle-xmark": "faCircleXmark",
  // Original navigation and sidebar silhouettes on a 24-unit grid.
  "nav-work": { path: "M8 3h8q1 0 1 1v3h4q2 0 2 2v4h-5v-2h-2v2H8v-2H6v2H1V9q0-2 2-2h4V4q0-1 1-1Zm1 4h6V5H9ZM1 15h5v2h2v-2h8v2h2v-2h5v6H1Z" },
  "nav-caret": { path: "M1 6h22L12 18Z" },
  "nav-person": { path: "M12 4a3.6 3.6 0 1 1 0 7.2A3.6 3.6 0 0 1 12 4Zm-7.2 15v-1.5c0-3 4.3-4.6 7.2-4.6s7.2 1.6 7.2 4.6V19Z" },
  "nav-random": { path: "M15 1h8v8h-3V6L3 23l-2-2L18 4h-3ZM1 3l2-2 7 7-2 2Zm13 13 2-2 4 4v-3h3v8h-8v-3h3Z" },
  "nav-find": { path: "M10 1a9 9 0 1 1-5.4 16.2A9 9 0 0 1 10 1Zm0 2.7a6.3 6.3 0 1 0 0 12.6 6.3 6.3 0 0 0 0-12.6ZM15 17l2-2 7 7-2 2Z" },
  "nav-go": { path: "M0 10.5h18L13 5.5l2-2L23.5 12 15 20.5l-2-2 5-5H0Z" },
  "nav-board": { path: "M1 2h22v18h-5v-2h3V4H3v7H1ZM9 7a3.5 3.5 0 1 1 0 7 3.5 3.5 0 1 1 0-7Zm-7 15v-2c0-5.6 14-5.6 14 0v2Z" },
  "nav-upload": { path: "M10.5 17V6L7 9.5l-2-2L12 .5 19 7.5l-2 2L13.5 6v11ZM2 16h2.5v4h15v-4H22v5q0 1.5-1.5 1.5h-17Q2 22.5 2 21Z" },
  "nav-write": { path: "M4 1h9l6 6v4l-8 8v4H4a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2Zm9 19 7-7 3 3-7 7h-3Z" },
  "nav-no-filter": { path: "M2 1 23 22l-2 2-7-7v5l-4-2v-7L0 3ZM7 2h16l-8 8Z" },
  "nav-sprout": { path: "M11 23v-8C4 15 1 10 1 3c5 0 10 1 12 7 2-3 6-4 10-4 0 7-3 11-10 11v6Z" },
  "nav-tree": { path: "M12 0 4 12h3L1 20h9v4h4v-4h9l-6-8h3Z" },
  "nav-r": { path: "M3 1h12a6.6 6.6 0 0 1 1.8 13L22 23h-5l-5-9H7v9H3Zm4 4v5h8a2.5 2.5 0 1 0 0-5Z" },
  "nav-entry": { path: "M12 1h9q2 0 2 2v18q0 2-2 2h-9v-2.6h8.4V3.6H12ZM0 10.6h10l-4-4 2-2 7.4 7.4L8 19.4l-2-2 4-4H0Z" },
  "nav-clock-line": { path: "M12 0a12 12 0 1 1 0 24 12 12 0 1 1 0-24Zm0 2.4a9.6 9.6 0 1 0 0 19.2 9.6 9.6 0 1 0 0-19.2Zm-1 3h2v6l4.4 3.4-1.4 1.8-5-4Z" },
  "nav-next": { path: "M5 2.5 7.5 0 19.5 12 7.5 24 5 21.5 14.5 12Z" },
  // Reader actions, drawn on a 24px grid and displayed as 16px masks.
  "doc-star": { path: "M12 .55l3.34 7.94 8.66.75-6.55 5.68L19.4 23 12 18.54 4.6 23l1.95-8.08L0 9.24l8.66-.75L12 .55zm0 5.74L10.17 10.6l-5.03.45 3.8 3.18-1.13 4.8L12 16.47l4.19 2.56-1.13-4.8 3.8-3.18-5.03-.45z" },
  "doc-star-on": { path: "M12 .55l3.34 7.94 8.66.75-6.55 5.68L19.4 23 12 18.54 4.6 23l1.95-8.08L0 9.24l8.66-.75z" },
  "doc-edit": { path: "M2.2 2.6H14L11.7 5H2.4v16.6H19v-9.3l2.4-2.4v11.8A2.3 2.3 0 0 1 19.1 24H2.2A2.2 2.2 0 0 1 0 21.8V4.9A2.3 2.3 0 0 1 2.2 2.6ZM8 11.8 18.8 1a2.25 2.25 0 0 1 3.2 0l1 1a2.25 2.25 0 0 1 0 3.2L12.2 16H8z" },
  "doc-request": { path: "M9.5 1a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 1 1 0-9.2ZM0 21v-3.1c0-3 4.9-5.5 9.5-5.5 2.1 0 4.2.35 5.9 1.12l-2.1 2.04a13.3 13.3 0 0 0-3.8-.59c-3.65 0-7.05 1.76-7.05 3.12v.56h8V21zm12.8 1.7v-3.8l7.1-7.1a1.5 1.5 0 0 1 2.2 0l1.46 1.48a1.5 1.5 0 0 1 0 2.1l-7.2 7.32z" },
  "doc-talk": { path: "M0 2.4A2.4 2.4 0 0 1 2.4 0H16a2.4 2.4 0 0 1 2.4 2.4v9.1a2.4 2.4 0 0 1-2.4 2.4H4.5L0 18.4zm6.7 13.8H19a1.8 1.8 0 0 0 1.8-1.8V5.6h.8A2.4 2.4 0 0 1 24 8v16l-4.6-4.6H9.1a2.4 2.4 0 0 1-2.4-2.4z" },
  "doc-book": { path: "M6.5 0H20a1 1 0 0 1 1 1v15.9a1 1 0 0 1-.8.98c-1.1 1.2-1.1 2.8-.1 4 1.7.2 1.55 2.12-.1 2.12H6.5a4.65 4.65 0 0 1-4.7-4.7V4.7A4.65 4.65 0 0 1 6.5 0Zm0 17.6a2.05 2.05 0 0 0 0 4.1h10.72a6.47 6.47 0 0 1 0-4.1Z" },
  "doc-more": { path: "M12 0a2.9 2.9 0 1 1 0 5.8A2.9 2.9 0 1 1 12 0zm0 9.1a2.9 2.9 0 1 1 0 5.8 2.9 2.9 0 1 1 0-5.8zm0 9.1a2.9 2.9 0 1 1 0 5.8 2.9 2.9 0 1 1 0-5.8z" },
  "doc-raw": { path: "M0 8h5.2Q7 8 7 10v1.4q0 1.6-1.65 1.8L7.2 16H4.9l-2-3H2v3H0zm2 1.8v1.5h3V9.8zM7.7 16l2.5-8h2.9l2.5 8h-2.2l-.4-1.6h-2.8L9.8 16zm3-3.4h1.8l-.9-3.1zM15.4 8h2l.72 4.6.9-4.6h1.55l.87 4.6L22.1 8H24l-1.5 8h-1.95l-.8-4.1L19 16h-2z" },
  "doc-blame": { path: "M2 0h18a2 2 0 0 1 2 2v8l-2.3-1V2.3H2.3v18.9H10V24H2a2 2 0 0 1-2-2V2q0-2 2-2zm3 5h12v2.4H5zm0 5h8l-1.2 2.4H5zm0 5h5v2.4H5zm13-3.6a3.45 3.45 0 1 1 0 6.9 3.45 3.45 0 1 1 0-6.9zM12 24v-1.2c0-4.7 12-4.7 12 0V24z" },
  "doc-anchor": { path: "M10.8 7.6a3.9 3.9 0 1 1 2.4 0v2.1H17V12h-3.8v9.25a10.4 10.4 0 0 0 7.43-5.35H18l3.55-4.1L24 15a13.1 13.1 0 0 1-24 0l2.45-3.2L6 15.9H3.37a10.4 10.4 0 0 0 7.43 5.35V12H7V9.7h3.8zm1.2-2a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z" },
  "doc-move": { path: "M0 12a12 12 0 1 1 24 0 12 12 0 1 1-24 0zm6.5-1.15v2.3h7.1l-2.75 2.75 1.6 1.6 5.5-5.5-5.5-5.5-1.6 1.6 2.75 2.75z" },
  "doc-trash": { path: "M8 .7h8l1 1.6h5.5v2.4H21V21a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 21V4.7H1.5V2.3H7zm-2.5 4V21h13V4.7zM8.2 7h2.4v11.5H8.2zm5.2 0h2.4v11.5h-2.4z" },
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
