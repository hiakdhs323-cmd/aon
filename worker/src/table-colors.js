// WASM reads table attributes before substituting @parameters@. Resolve only
// color operands here. Let WASM parse the rest of the original include call.
const colorNames = new Set((
  "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood " +
  "cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray " +
  "darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen " +
  "darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue " +
  "firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew " +
  "hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan " +
  "lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray " +
  "lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid " +
  "mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream " +
  "mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise " +
  "palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown " +
  "salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue " +
  "tan teal thistle tomato transparent turquoise violet wheat white whitesmoke yellow yellowgreen"
).split(" "));

function unquote(value) {
  return value.trim().replace(/^(["'])(.*)\1$/, "$2").trim();
}

function parameters(raw) {
  const values = new Map();
  // Use the first occurrence, as WASM does. A comma inside a value is escaped.
  const parts = raw.match(/(?:\\.|[^,\\])+/g) || [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const eq = part.indexOf("=");
    if (eq < 1) continue;
    const key = part.slice(0, eq).trim();
    let value = part.slice(eq + 1).replace(/\\(.)/g, "$1");
    // A quoted light/dark pair may also contain a literal comma.
    if (/^\s*["'][^"']+$/.test(value) && parts[i+1] && !parts[i+1].includes("=")) value += "," + parts[++i];
    if (!values.has(key)) values.set(key, value.length > 64 ? "" : unquote(value));
  }
  return values;
}

function colorOption(option, prefix, raw, values) {
  if (raw.length > 512) return option;
  const resolved = unquote(raw).replace(/(#?)@([^@=]+)(?:=([^@]*))?@/g,
    (_, hash, name, fallback = "") => {
      const value = values.get(name.trim()) || unquote(fallback);
      // <#@색@> accepts either an RGB suffix or a full hex color.
      return hash && !value.startsWith("#") ? hash + value : value;
    });
  const colors = resolved.split(",").map(value => value.trim().toLowerCase());
  // Only forms accepted by the table parser are permitted back into markup.
  if (colors.length > 2 || !colors.every(value =>
    /^#(?:[\da-f]{3}|[\da-f]{6})$/.test(value) || colorNames.has(value))) return option;
  // The renderer otherwise recolors single values automatically in dark mode.
  // AonWiki follows the authored value until an explicit dark variant is given.
  if (colors.length === 1) colors.push(colors[0]);
  return "<" + prefix.replace(/\s*=\s*$/, "=") + colors.join(",") + ">";
}

function resolveMarkup(text, values, include) {
  const tokens = /\\[\s\S]|\{\{\{|\}\}\}|^[ \t]*##|<!--|\[include\(|\|\|(?:<[^<>{}\r\n]+>)+/gim;
  let depth = 0, start = 0, output = "", match;
  while ((match = tokens.exec(text))) {
    const token = match[0];
    if (token === "{{{") {
      const header = text.slice(tokens.lastIndex, tokens.lastIndex + 12);
      if (depth || !/^(?:#!(?:wiki|folding|if)(?:\s|$)|#(?!\!)|[+-]\d)/i.test(header)) depth++;
      continue;
    }
    if (depth) {
      if (token === "}}}") depth--;
      continue;
    }
    if (token === "<!--" || token.endsWith("##")) {
      const close = token === "<!--" ? "-->" : "\n";
      const end = text.indexOf(close, tokens.lastIndex);
      if (end < 0) break;
      tokens.lastIndex = end + close.length;
      continue;
    }
    let replacement;
    if (token.startsWith("||")) {
      replacement = token.replace(/<((?:(?:table|row|col)\s*)?(?:bgcolor|color|bordercolor)\s*=\s*|(?=#))([^<>]+)>/gi,
        (option, prefix, raw) => colorOption(option, prefix, raw, values));
    } else if (token.toLowerCase() === "[include(") {
      const end = text.indexOf(")]", tokens.lastIndex);
      if (end < 0) break;
      const args = text.slice(tokens.lastIndex, end);
      tokens.lastIndex = end + 2;
      if (!include || /\[include\(/i.test(args)) continue;
      replacement = include(args, match.index);
    }
    if (replacement == null) continue;
    output += text.slice(start, match.index) + replacement;
    start = tokens.lastIndex;
  }
  return output + text.slice(start);
}

export function prepareTableColors(source, callbacks) {
  if (!source.includes("||") && !/\[include\(/i.test(source)) return {source, callbacks};
  // Per-call names keep repeated invocations independent. Aliases exist only
  // during this parse, never in the DB, API payload, or saved wiki source.
  const aliases = new Map();
  const reserved = new Set(source.match(/틀:AonTable\d+x*/g));
  let remaining = 1000000;
  const markup = resolveMarkup(source, new Map(), (args, index) => {
    const comma = args.indexOf(",");
    const name = (comma < 0 ? args : args.slice(0, comma)).trim();
    if (!name || remaining <= 0) return;
    const template = callbacks.getDocumentContent(name);
    if (!template || (remaining -= template.length) < 0 || !template.includes("||")) return;
    const suffix = comma < 0 ? "" : args.slice(comma);
    const resolved = resolveMarkup(template, parameters(suffix), null);
    if (resolved === template) return;
    let alias = "틀:AonTable" + index;
    while (reserved.has(alias) || callbacks.documentExists(alias)) alias += "x";
    aliases.set(alias, resolved);
    return "[include(" + alias + suffix + ")]";
  });
  if (!aliases.size) return {source:markup, callbacks};
  return {
    source:markup,
    callbacks:{
      ...callbacks,
      documentExists: name => aliases.has(name) || callbacks.documentExists(name),
      getDocumentContent: name => aliases.get(name) ?? callbacks.getDocumentContent(name)
    }
  };
}
