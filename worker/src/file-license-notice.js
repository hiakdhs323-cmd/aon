import { imageLicense, unknownImageLicense } from "./image-licenses.js";
import { licenseMarks } from "./license-marks.js";

// A license notice is part of the file view. It must not depend on an
// editable wiki page or use the current file's terms for an older revision.
const escape = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const link = (url, body) => '<a class="media-deed" target="_blank" rel="noopener noreferrer" href="' + escape(url) + '">' + body + '</a>';
const row = (term, text) => '<strong>' + term + '</strong> · ' + text;
const paragraph = (...lines) => '<p>' + lines.filter(Boolean).join('<br>') + '</p>';

function commons(item) {
  const code = item.group.slice(3);
  const nc = code.includes("NC"), nd = code.includes("ND"), sa = code.includes("SA");
  const terms = link(item.url, "크리에이티브 커먼즈 " + escape(item.label));
  return {
    key:code.toLowerCase(), width:100, color:"#ffa500",
    heading:"이 이미지는 " + terms + " 조건으로 배포됩니다.",
    content:paragraph(escape(item.name) + "에서 허용하는 이용 범위입니다.") +
      paragraph(row("공유", nc ? "비영리 목적으로 복제하고 배포할 수 있습니다." : "상업적 목적을 포함해 복제하고 배포할 수 있습니다."),
        !nd && row("변경", "이미지를 수정하거나 다른 창작물에 활용할 수 있습니다.")) +
      paragraph("이미지를 공유할 때 다음 조건을 지켜 주세요.") +
      paragraph(row("저작자표시", "저작자와 원본 출처, 라이선스 링크를 표시하고 수정한 부분을 밝혀 주세요."),
        nc && row("비영리", "상업적인 용도로는 사용할 수 없습니다."),
        nd && row("변경금지", "수정하거나 가공한 결과물은 이 조건으로 배포할 수 없습니다."),
        sa && row("동일조건변경허락", "수정본을 배포할 때는 같은 조건이나 원문에서 허용하는 호환 조건을 적용하세요.")) +
      paragraph(row("추가 제한 금지", "다른 이용자에게 이 라이선스가 허용한 사용을 막는 법적·기술적 제한을 부과할 수 없습니다."))
  };
}

// A reuser credits the source. Only the issuing institution applies KOGL marks.
// https://www.kogl.or.kr/info/faqList.do?dataGroup=2&mstIdx=KOGL_005 (FAQ 8)
function government(item) {
  const type = Number(item.name.match(/\d/)[0]);
  const commercial = [0,1,3].includes(type);
  const changes = type < 3;
  return {
    color:"#00ac92",
    heading:"원자료 이용 조건 · " + link(item.url, escape(item.name)),
    content:paragraph(escape(item.label)) +
      paragraph(row("공유", "원본을 복제하거나 온·오프라인으로 배포할 수 있습니다."),
        commercial && row("영리적 이용", "상업적인 용도로도 사용할 수 있습니다."),
        changes && row("변경", "수정하거나 가공한 자료를 공유할 수 있습니다.")) +
      (type ? paragraph(row("출처 표시", "제공 기관 또는 원저작자와 원본 자료명을 밝혀 주세요. 온라인에서 원본으로 연결할 수 있으면 링크도 함께 표시하세요."),
        !commercial && row("상업적 이용금지", "영리 목적의 이용은 허용되지 않습니다."),
        !changes && row("변경금지", "내용과 형식을 바꾸지 말고 원본 그대로 사용하세요."))
        : paragraph("출처 표시 의무는 없습니다. 저작인격권은 존중해 주세요."))
  };
}

function notice(name) {
  const item = imageLicense(name);
  if (item?.group.startsWith("CC BY")) return commons(item);
  if (item?.group === "공공누리") return government(item);
  if (item?.group === "퍼블릭 도메인") {
    const zero = item.name === "CC0" || item.name === "CC-0";
    const logo = item.name === "PD-textlogo";
    return {
      // PD-textlogo is a Wikimedia template, not a CC Public Domain Mark.
      key:logo ? null : zero ? "cc-zero" : "publicdomain",
      width:100, color:"#800080",
      heading:logo ? "단순한 글자·도형 로고 · " + link(item.url, escape(item.name))
        : "이 이미지에는 " + link(item.url, escape(item.name)) + " 표시가 있습니다.",
      content:paragraph(escape(item.terms)) +
        paragraph(row("출처 확인", "원본 자료에서 공개 근거와 이미지에 적용되는 조건을 확인해 주세요."))
    };
  }
  const unknown = !name || name === unknownImageLicense;
  const restricted = name === "제한적 이용";
  const source = "다시 사용할 때는 아온위키 대신 <strong>원래 저작자와 출처</strong>를 밝혀 주세요.";
  return {
    key:"copyright", width:100, color:"#333",
    heading:unknown ? "이 이미지의 <strong>라이선스가 확인되지 않았습니다.</strong>" :
      restricted ? "이 파일은 아온위키에서 <strong>제한된 범위</strong>로 사용합니다." :
        "이 이미지의 이용 조건은 <strong>" + escape(name) + "</strong>입니다.",
    content:paragraph(unknown ? "이 이미지에 아온위키의 문서 라이선스가 자동으로 적용되지는 않습니다. 이용하기 전에 원본의 저작권과 허락 범위를 확인해 주세요."
      : restricted ? "원저작자에게 권리가 있는 자료입니다. 아온위키에 게시되어 있어도 다른 곳에서 자유롭게 사용할 수 있는 것은 아닙니다."
      : "출처 및 설명에 적힌 이용 조건을 확인하세요. 명시되지 않은 용도로 사용하려면 권리자에게 먼저 문의하세요.") +
      paragraph("※ 이미지를 이용할 때 확인해 주세요.",
        restricted && "1. 권리자가 허용한 이용 목적과 범위를 확인하세요.",
        restricted && "2. 별도 허락이 필요한 경우 사용 전에 권리자에게 문의하세요.",
        (restricted ? "3. " : "1. ") + source)
  };
}
// Return plain text only. The view escapes it or uses a text node.
export function fileAttribution(source, license) {
  const original = String(source ?? "").trim();
  const item = imageLicense(license);
  const hint = "(가능한 경우 남겨주세요)";
  if (item?.group !== "공공누리") return original || hint;
  if (original && original !== hint) return original;
  return item.name === "공공누리 제0유형" ? "미기재"
    : "미기재 · 재사용 전에 제공 기관 또는 원저작자와 원본 자료를 확인해 주세요.";
}

export function fileLicenseNotice(value) {
  const name = String(value || "").trim();
  const {key, width, color, heading, content} = notice(name);
  const image = key ? '<img class="media-license-mark" width="' + width + '" src="' + licenseMarks[key] +
    '" alt="' + escape(name || unknownImageLicense) + '">' : "";
  return '<aside class="media-license" aria-label="파일 이용 조건" style="border-top-color:' + color + '">' +
    image + '<p class="media-license-heading">' + heading + '</p>' + content + '</aside>';
}
