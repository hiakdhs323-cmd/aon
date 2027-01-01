// Keep the file panel, upload form, and wiki template sources on the same terms.
// A missing license never inherits the wiki's text license.
export const imageLicenseIndex = "틀:이미지 라이선스";
export const unknownImageLicense = "라이선스 모름";
export const imageLicenses = [];
const cc = "https://creativecommons.org/";
const names = {KR:"대한민국", JP:"일본", AU:"호주", US:"미국"};
function add(group, name, label, terms, options = {}) {
  imageLicenses.push({group, name, label, terms, badge:"©", color:"#626970",
    category:"이미지 라이선스 틀", title:imageLicenseIndex + "/" + name, ...options});
}
add("이용 제한", "제한적 이용", "허용된 범위에서만 사용하세요",
  "저작권자가 허락한 용도와 범위를 출처 및 설명에서 확인하세요. 다른 곳에 게시하거나 수정하려면 필요한 권한을 먼저 확인하세요.");

function commons(code, versions) {
  const nc = code.includes("NC"), sa = code.includes("SA"), nd = code.includes("ND");
  const label = ["저작자표시", nc && "비영리", sa && "동일조건변경허락", nd && "변경금지"].filter(Boolean).join("·");
  const sharing = nd ? "원본을 공유할 수 있습니다. 이 조건으로는 수정본을 배포할 수 없습니다."
                     : "원본과 수정본을 공유할 수 있습니다.";
  const terms = (nc ? "비영리 목적으로만 " : "상업적 목적을 포함해 ") + sharing +
    " 저작자와 출처, 라이선스 링크를 표시하고 변경한 부분을 밝히세요." +
    (sa ? " 수정본을 배포할 때는 같은 조건 또는 원문에서 허용하는 호환 조건을 적용하세요." : "");
  for (const version of versions) {
    const [number, country] = version.split(" ");
    const jurisdiction = country ? names[country] : number === "4.0" ? "국제" : "";
    const path = code.toLowerCase() + "/" + version.toLowerCase().replace(" ", "/");
    add("CC " + code, "CC " + code + " " + version, [label, number, jurisdiction].filter(Boolean).join(" "), terms,
      {badge:"CC", color:"#df861c", category:"CCL", url:cc + "licenses/" + path + "/deed.ko"});
  }
}
commons("BY", ["2.0","2.0 KR","2.1 JP","2.5","3.0","3.0 AU","3.0 US","4.0"]);
commons("BY-SA", ["4.0"]);
commons("BY-ND", ["4.0"]);
commons("BY-NC", ["2.0","2.0 KR","2.5","3.0","4.0"]);
commons("BY-NC-SA", ["2.0","2.0 KR","2.1 JP","2.5","3.0","4.0"]);
commons("BY-NC-ND", ["4.0"]);

const domain = "퍼블릭 도메인";
for (const name of ["CC-0", "CC0"]) {
  add(domain, name, "CC0 1.0 공통",
    "권리자가 법이 허용하는 범위에서 저작권과 관련 권리를 포기했습니다. 상업적 이용과 수정이 가능합니다. 초상권과 상표권 등은 별도로 확인하세요.",
    {badge:"0", color:"#8956b3", category:"CCL", url:cc + "publicdomain/zero/1.0/deed.ko"});
}
add(domain, "PD-textlogo", "글자와 단순한 도형으로 구성된 로고",
  "저작권 보호에 필요한 창작성이 없는 단순한 로고로 표시된 파일입니다. 국가에 따라 판단이 다를 수 있으며 상표권 등 다른 권리가 적용될 수 있습니다.",
  {badge:"PD", color:"#8956b3", category:"퍼블릭 도메인 틀", url:"https://commons.wikimedia.org/wiki/Template:PD-textlogo"});
add(domain, domain, "퍼블릭 도메인으로 표시된 자료",
  "원본의 공개 근거와 사용하려는 국가에서의 저작권 보호 여부를 확인하세요. 초상권이나 상표권에 따른 제한이 남아 있을 수 있습니다.",
  {badge:"PD", color:"#8956b3", category:"퍼블릭 도메인 틀", url:cc + "publicdomain/mark/1.0/deed.ko"});

const publicTypes = [
  ["자유이용", "출처 표시 의무 없이 상업적으로 이용하거나 수정할 수 있습니다. 저작인격권을 존중해 주세요."],
  ["출처표시", "출처를 표시하면 상업적 이용과 수정이 가능합니다."],
  ["출처표시·상업적 이용금지", "출처를 표시하고 비영리 목적으로만 이용하세요. 수정할 수 있습니다."],
  ["출처표시·변경금지", "출처를 표시하고 내용과 형식을 바꾸지 않고 사용하세요. 상업적 이용도 가능합니다."],
  ["출처표시·상업적 이용금지·변경금지", "출처를 표시하고 비영리 목적으로만 사용하세요. 내용과 형식을 바꿀 수 없습니다."]
];
publicTypes.forEach(([label, terms], type) => {
  add("공공누리", "공공누리 제" + type + "유형", label, terms,
    {badge:"공공", category:"공공누리", color:"#00ac92", url:"https://www.kogl.or.kr/info/licenseType" + type + ".do"});
});
add("기타", "기타 (출처 및 설명 참고)", "개별 이용 조건",
  "파일의 출처 및 설명에서 저작자, 허용된 이용 범위와 별도 조건을 확인하세요. 조건이 명확하지 않으면 권리자에게 문의하세요.");
add("기타", unknownImageLicense, "이용 조건을 확인해 주세요",
  "이 파일의 이용 조건이 확인되지 않았습니다. 재사용하기 전에 원본 출처와 권리자의 허락 여부를 확인하세요. 아온위키 문서와 이미지의 이용 조건은 다를 수 있습니다.",
  {badge:"?", color:"#41464b"});

export function imageLicense(name) {
  const key = String(name || "").trim() || unknownImageLicense;
  return imageLicenses.find(item => item.name === key);
}

