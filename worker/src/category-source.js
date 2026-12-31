export function isNamuRedirect(source) {
  return /^\s*#(?:redirect|넘겨주기|리다이렉트)[ \t]+\S/i.test(source || "");
}

// Read only the owning document. Parser metadata may also include categories
// from templates. Skip literal blocks and include parameters before collecting.
export function extractNamuCategoryNames(source) {
  const text = String(source || "");
  const names = new Set();
  const tokens = /\\[\s\S]|\{\{\{|\}\}\}|^[ \t]*##|<!--|\[include\(|\)\]|\[\[(?:분류|category):([^[\]|#\r\n]+)(?:#[^[\]|\r\n]*)?(?:\|[^[\]\r\n]*)?\]\]/gim;
  let depth = 0, includes = 0, match;
  while ((match = tokens.exec(text))) {
    const token = match[0];
    if (token === "{{{") {
      // Wiki, folding and inline styles still contain active wiki markup.
      const header = text.slice(tokens.lastIndex, tokens.lastIndex + 12);
      if (depth || !/^(?:#!(?:wiki|folding|if)(?:\s|$)|#(?!\!)|[+-]\d|@#)/i.test(header)) depth++;
    } else if (depth) {
      if (token === "}}}") depth--;
    } else if (token.toLowerCase() === "[include(") {
      includes++;
    } else if (includes) {
      if (token === ")]") includes--;
    } else if (token === "<!--" || token.endsWith("##")) {
      const close = token === "<!--" ? "-->" : "\n";
      const end = text.indexOf(close, tokens.lastIndex);
      if (end < 0) break;
      tokens.lastIndex = end + close.length;
    } else if (match[1]) {
      const name = match[1].trim().replace(/^(?:(?:분류|category):\s*)+/i, "");
      if (name && !/[\x00-\x1f\x7f]/.test(name)) names.add(name);
    }
  }
  return [...names];
}
