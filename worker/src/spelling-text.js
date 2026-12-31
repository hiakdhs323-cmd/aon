// Walk the original source once. Unknown or unfinished markup is safer to leave
// alone than to repair by guessing where its prose starts.
export function mapPlainText(source, transform) {
  const text = String(source ?? "");
  const n = text.length;
  const parts = [];
  // A single apostrophe is legal in a URL, but doubled ones mark wiki emphasis.
  const address = /(?:[a-z][a-z\d+.-]{0,20}:\/\/|\/\/|www\.|mailto:)(?:[^\s<>{}\[\]|\x60"']|'(?!'))+|(?<![\p{L}\d_.+%-])[\p{L}\d_.+%-]+@(?:[\p{L}\d-]+\.)+[\p{L}]{2,}/iuy;
  const bareUrl = /(?<![\p{L}\d_.-])(?:(?:[\p{L}\d-]+\.)+[\p{L}]{2,}(?::\d+)?[/?#]|\/(?:w|image|files|media)\/)(?:[^\s<>{}\[\]|\x60"']|'(?!'))*/iuy;
  const comparison = /(?<=\d[ \t]*)<=?[ \t]*(?=[+-]?\d)|(?<=[a-z\d)][ \t])<=?[ \t](?=[a-z\d(])/iy;
  const mention = /(?<![\p{L}\d_.+%-])@[\p{L}\d_-]{1,20}(?=[ \t,.;:!?)\r\n]|$)/uy;
  const directive = /#(?:redirect|넘겨주기|리다이렉트)(?=\s|$)/iy;
  const tag = /<(\/?)(code|pre|nowiki|syntaxhighlight|source|script|style|math|textarea|kbd|samp|tt)(?=[\s/>])/ig;
  const syntax = /(?:'{2,}|__|~~|--|\^\^|,,|[|=*>\r\n\]]+|&(?:#\d+|#x[\da-f]+|[a-z]+);)/iy;
  const quotes = new Map([['"', '"'], ["'", "'"], ["“", "”"], ["‘", "’"], ["「", "」"], ["『", "』"]]);

  function delimited(i, open, close) {
    let depth = 1;
    i += open.length;
    while (i < n) {
      if (text[i] === "\\") i += 2;
      else if (open !== close && text.startsWith(open, i)) { depth++; i += open.length; }
      else if (text.startsWith(close, i)) {
        i += close.length;
        if (!--depth) return i;
      } else i++;
    }
    return n;
  }

  function fence(i) {
    const mark = text[i];
    let end = i + 1;
    while (text[end] === mark) end++;
    const size = end - i;
    while (end < n) {
      const start = text.indexOf(mark, end);
      if (start === -1) return n;
      end = start + 1;
      while (text[end] === mark) end++;
      if (end - start === size || (size >= 3 && end - start > size)) return end;
    }
    return n;
  }

  function tagEnd(i) {
    let quote;
    for (; i < n; i++) {
      if (quote) { if (text[i] === quote) quote = null; }
      else if (text[i] === '"' || text[i] === "'") quote = text[i];
      else if (text[i] === ">") return i + 1;
    }
    return n;
  }

  function angle(i) {
    if (text.startsWith("<!--", i)) {
      const end = text.indexOf("-->", i + 4);
      return end < 0 ? n : end + 3;
    }
    let end = tagEnd(i + 1);
    tag.lastIndex = 0;
    // Match only at the opening delimiter. Searching the rest of the page
    // for each table attribute would make long tables quadratic.
    const opening = tag.exec(text.slice(i, i + 18));
    if (!opening || opening.index || opening[1] || text[end - 2] === "/") return end;
    const name = opening[2].toLowerCase();
    let depth = 1;
    while (end < n) {
      tag.lastIndex = end;
      const next = tag.exec(text);
      if (!next) break;
      end = tagEnd(tag.lastIndex);
      if (next[2].toLowerCase() !== name || text[end - 2] === "/") continue;
      depth += next[1] ? -1 : 1;
      if (!depth) return end;
    }
    return n;
  }

  function protectedEnd(i) {
    const c = text[i];
    if (c === "\\") return Math.min(n, i + 2);
    if (c === "<") {
      comparison.lastIndex = i;
      return comparison.test(text) ? comparison.lastIndex : angle(i);
    }
    if (c === "\x60" || text.startsWith("~~~", i)) return fence(i);
    if (text.startsWith("{{{", i)) return delimited(i, "{{{", "}}}");
    if (text.startsWith("{{", i)) return delimited(i, "{{", "}}");
    if (brackets) return i;
    // Preserve quoted examples without suppressing unrelated text in the
    // same paragraph. Two or more apostrophes are wiki emphasis markers.
    if (quotes.has(c) && !(c === "'" && (text[i + 1] === "'" || /[a-z]/i.test(text[i - 1] || "")))) {
      const close = quotes.get(c);
      for (i++; i < n && text[i] !== "\n" && text[i] !== "\r"; i++) {
        if (text[i] === close) return i + 1;
        if (text[i] === "\\") i++;
      }
      return Math.min(i, n);
    }
    if (c === "@") {
      mention.lastIndex = i;
      if (mention.test(text)) {
        const end = mention.lastIndex;
        // Keep ambiguous unfinished inline parameters protected. A handle
        // on its own line or followed by prose need not hide later lines.
        if (!i || /[\r\n]/.test(text[i - 1]) || /[ \t,.;:!?)]/.test(text[end] || "")) {
          // Only scan to the next @ or line break, even on long documents.
          let j = end;
          while (j < n && !/[@\r\n]/.test(text[j])) j++;
          if (text[j] !== "@" || (/\s/.test(text[j - 1]) && /[\p{L}\d_-]/u.test(text[j + 1] || ""))) return end;
        }
      }
      return delimited(i, "@", "@");
    }
    if (c === "#") {
      directive.lastIndex = i;
      if (text.startsWith("##", i) || directive.test(text)) {
        while (i < n && text[i] !== "\n" && text[i] !== "\r") i++;
        return i;
      }
    }
    address.lastIndex = i;
    if (address.test(text)) return address.lastIndex;
    bareUrl.lastIndex = i;
    return bareUrl.test(text) ? bareUrl.lastIndex : i;
  }

  function prose(start, end) {
    if (end <= start) return;
    const value = text.slice(start, end);
    parts.push(/\S/.test(value) ? transform(value, start) : value);
  }

  let start = 0, brackets = 0;
  for (let i = 0; i < n;) {
    let end = protectedEnd(i);
    if (end === i) {
      if (text[i] === "[") { brackets++; end++; }
      else if (brackets) { if (text[i] === "]") brackets--; end++; }
      else {
        syntax.lastIndex = i;
        if (syntax.test(text)) end = syntax.lastIndex;
        else { i++; continue; }
      }
    }
    prose(start, i);
    parts.push(text.slice(i, end));
    i = start = end;
  }
  prose(start, n);
  return parts.join("");
}
