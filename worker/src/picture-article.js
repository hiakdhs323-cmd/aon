// Both WASM render paths must resolve nested file links before HTML parsing:
// a browser closes the outer anchor as soon as it sees another opening <a>.
const escapeAttr = value => String(value).replace(/&/g,"&amp;").replace(/"/g,"&quot;")
  .replace(/</g,"&lt;").replace(/>/g,"&gt;");
const decodeText = value => String(value).replace(/&quot;/gi,'"').replace(/&#(?:39|x27);/gi,"'")
  .replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&amp;/gi,"&");
function decode(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

// Must stay byte-for-byte compatible with the hash emitted by NamuMark's [[파일:...]] renderer.
export function imageFileHash(value) {
  let hash = 2166136261;
  const input = String(value || "");
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const parts = [];
  for (let i = 0; i < 7; i++) {
    const mixed = Math.imul(hash ^ (2654435769 * (i + 1)), 2246822507);
    parts.push((mixed >>> 0).toString(16).padStart(8, "0"));
  }
  return parts.join("").slice(0, 56);
}
function imageId(lookup, name) {
  const key = lookup("name:" + name.toLocaleLowerCase());
  if (key) return key;
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot+1).toLowerCase() : "jpg";
  return lookup(imageFileHash(base) + "." + extension);
}

function fileOptions(raw = "") {
  const options = Object.create(null);
  for (const pair of raw.split(/[&|](?=\s*(?:width|height|align|링크|link|alt|theme|border-radius|bgcolor)\s*=)/i)) {
    const eq = pair.indexOf("=");
    if (eq > 0) options[pair.slice(0, eq).trim().toLowerCase()] = pair.slice(eq + 1).trim();
  }
  return options;
}

// WASM emits the filename as alt even if the writer supplied alt=, and omits
// link=. Associate options by filename and occurrence, skipping literal code.
function pictureSpecs(source) {
  const byName = new Map();
  const tokens = /\\[\s\S]|\{\{\{|\}\}\}|^[ \t]*##|<!--|\[\[(:?)(?:파일|file):([^\[\]|\r\n]+)(?:\|([^\[\]\r\n]*))?\]\]/gim;
  let depth = 0, match;
  while ((match = tokens.exec(source))) {
    const [token, colon, filename, raw] = match;
    if (token === "{{{") {
      if (depth || !/^(?:#!(?:wiki|folding|if)(?:\s|$)|#(?!\!)|[+-]\d|@#)/i.test(source.slice(tokens.lastIndex,tokens.lastIndex+12))) depth++;
    } else if (depth) {
      if (token === "}}}") depth--;
    } else if (token === "<!--" || token.endsWith("##")) {
      const end = token === "<!--" ? "-->" : "\n";
      const at = source.indexOf(end, tokens.lastIndex);
      if (at < 0) break;
      tokens.lastIndex = at + end.length;
    } else if (filename) {
      const key = filename.trim().toLowerCase();
      if (!byName.has(key)) byName.set(key, {items:[], next:0});
      byName.get(key).items.push({literal:!!colon, options:fileOptions(raw)});
    }
  }
  return name => {
    const group = byName.get(name.toLowerCase());
    return group?.items[group.next++];
  };
}

function size(value = "") {
  const match = /^(\d+(?:\.\d+)?)(%|px)?$/i.exec(value);
  return match && Number(match[1]) > 0 ? match[1] + (match[2] || "px") : "";
}

function linkPicture(img, destination) {
  if (!destination || /[\u0000-\u001f\\]/.test(destination) || destination.startsWith("//")) return img;
  if (/^https?:\/\//i.test(destination)) {
    return '<a class="wiki-link-external wiki-link-external-image" target="_blank" rel="noopener noreferrer" href="' +
      escapeAttr(destination) + '">' + img + '</a>';
  }
  if (/^[a-z][a-z\d+.-]*:/i.test(destination)) return img;
  const parts = destination.split("#");
  const page = parts.shift();
  const href = (page ? "/w/" + encodeURIComponent(page) : "") +
    (parts.length ? "#" + encodeURIComponent(parts.join("#")) : "");
  return '<a class="wiki-link-internal" href="' + escapeAttr(href) + '">' + img + '</a>';
}

export function renderPictures(html, source, imageMap, mediaPath) {
  if (!/<img\b|\btitle=["'](?:파일|file):/i.test(html)) return html;
  const lookup = key => imageMap instanceof Map ? imageMap.get(key) : imageMap?.[key];
  const nextSpec = pictureSpecs(source);
  let linked = 0;
  const tags = /<a\b[^>]*?\stitle=["'](?:파일|file):([^"']+)["'][^>]*>([^<]*)<\/a\s*>|<a\b[^>]*>|<\/a\s*>|<img\b[^>]*>/gi;
  return html.replace(tags, (tag, title, label, offset) => {
    if (!title && /^<a\b/i.test(tag)) { linked++; return tag; }
    if (/^<\/a/i.test(tag)) { linked = Math.max(0, linked - 1); return tag; }
    const path = title ? "" : tag.match(/\ssrc="(\/(?:image|files)\/[^"]+)"/i)?.[1];
    if (!title && !path) return tag;
    const cache = path.match(/^\/image\/([a-f0-9]{56}\.[a-z0-9]+)\.cache_v\d+(?:[?#].*)?$/i);
    if (cache) {
      const id = lookup(cache[1].toLowerCase());
      return id ? tag.replace(path, () => escapeAttr(mediaPath(id))) : tag;
    }
    if (!title && !path.startsWith("/files/")) return tag;
    const name = title ? decodeText(title).trim() : decode(path.slice(7).split(/[?#]/,1)[0]);
    const spec = nextSpec(name);
    if (spec?.literal) return tag; // [[:파일:...]] is an ordinary document link.
    const id = imageId(lookup, name);
    if (title && (!/\bwiki-link-internal\b/.test(tag) || (!id && !linked))) return tag;
    const options = spec?.options || fileOptions(decodeText(label || ""));
    const src = id ? escapeAttr(mediaPath(id)) : "/files/" + encodeURIComponent(name);
    const alt = escapeAttr(options.alt ?? name);
    // Retain WASM attributes such as theme classes and rounded corners.
    let img = title ? '<img class="wiki-image" src="' + src + '" alt="' + alt + '">' :
      tag.replace(/\ssrc="[^"]*"/i, () => ' src="' + src + '"')
         .replace(/\salt="[^"]*"/i, () => ' alt="' + alt + '"');
    const sizes = new Map();
    for (const axis of ["width", "height"]) {
      const value = size(options[axis]);
      if (value) sizes.set(axis, axis + ":" + value);
    }
    if (sizes.size) {
      const existing = img.match(/\sstyle="([^"]*)"/i)?.[1] || "";
      const retained = existing.split(";").filter(entry => entry.trim() &&
        !sizes.has(entry.split(":",1)[0].trim().toLowerCase()));
      const style = [...retained, ...sizes.values()].join(";");
      img = img.replace(/\sstyle="[^"]*"/i, "").replace(/>$/, () => ' style="' + style + '">');
    }
    if (!linked) {
      const linkedImage = linkPicture(img, options.link || options["링크"]);
      img = linkedImage === img && id
        ? '<a href="' + src + '" target="_blank" rel="nofollow noopener noreferrer">' + img + '</a>'
        : linkedImage;
    }
    const align = options.align?.toLowerCase();
    if (/^(?:left|center|right)$/.test(align) &&
        (title || !html.slice(Math.max(0, offset - 80), offset).endsWith('<div style="text-align:' + align + ';">'))) {
      img = '<span style="display:block;text-align:' + align + '">' + img + '</span>';
    }
    return img;
  });
}
