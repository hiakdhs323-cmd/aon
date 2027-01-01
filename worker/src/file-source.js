// The uploaded bytes and original metadata never change in a description edit.
// An unsaved starter is only used for files without an authored description.
const unknown = "라이선스 모름";
const hint = "(가능한 경우 남겨주세요)";
const licenseName = /^[^\[\]{}|\\,\r\n<>]{1,100}$/u;
const categoryName = /^[^\[\]{}|\\#\r\n<>]{1,114}$/u;

export function initialFileSource(image) {
  const license = String(image.license || "").trim();
  const category = String(image.categoryTitle || image.category || "").replace(/^파일\//, "").trim();
  // Upload fields were plain text. Don't let markup or line breaks in an
  // imported attribution create a second include, redirect or classification.
  const source = String(image.source || "").trim().replace(/\r\n?/g, "\n")
    .replace(/[\\\[\]{}]/g, "\\$&").replace(/\n/g, "\n출처: ");
  return [
    "[include(틀:이미지 라이선스/" + (licenseName.test(license) ? license : unknown) + ")]",
    "[[분류:파일/" + (categoryName.test(category) ? category : "미분류") + "]]",
    "출처: " + (source || hint)
  ].join("\n");
}

// Only consume dedicated header lines. Leave ordinary includes, formatted
// sources, examples in code blocks and the body to the existing wiki parser.
export function parseFileSource(content) {
  const lines = String(content ?? "").replace(/\r\n?/g, "\n").split("\n");
  const body = [], sources = [];
  let license = "", header = true, sawLicense = false;
  for (const line of lines) {
    if (header) {
      const text = line.trim();
      const include = !sawLicense && /^\[include\(\s*틀:이미지 라이선스\/(.{1,100})\)\]$/i.exec(text);
      if (include && licenseName.test(include[1])) {
        sawLicense = true;
        license = include[1].trim();
        continue;
      }
      const source = /^출처\s*[:：]\s*(.*)$/u.exec(text);
      if (source && !/(?<!\\)\[\[|(?<!\\)\[include\(|(?<!\\)\{\{\{|''|~~|--[^-]+--/i.test(source[1])) {
        sources.push(source[1].replace(/\\([\\\[\]{}])/g, "$1"));
        continue;
      }
      if (text && !/^(?:\[\[(?:분류|category):[^\[\]]+\]\]\s*)+$/i.test(text)) header = false;
    }
    body.push(line);
  }
  const source = sources.join("\n");
  return {body:body.join("\n"), license:license === unknown ? "" : license, source:source === hint ? "" : source};
}
