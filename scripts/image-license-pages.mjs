// Standalone NamuMark pages. Keep each include usable without nested templates.
import { imageLicenseIndex as index, imageLicenses } from "../worker/src/image-licenses.js";

function card(item) {
  const categories = new Set(["이미지 라이선스 틀", item.category]);
  if (item.group === "퍼블릭 도메인") categories.add("퍼블릭 도메인 틀");
  const link = item.url ? "[[" + item.url + "|" + item.label + "]]" : item.label;
  return [
    Array.from(categories, name => "[[분류:" + name + "]]").join(""),
    '{{{#!wiki style="border: 1px solid #888; border-top: 5px solid ' + item.color + '; padding: 12px;"',
    '{{{#!wiki style="float: right; font-size: 24px; font-weight: bold; margin: 0 4px 8px 12px;"',
    item.badge + "}}}",
    "{{{+1 '''" + item.name + "'''}}}[br]" + link,
    "",
    item.terms,
    "",
    "[[틀:이미지 라이선스|다른 이용 조건 보기]]}}}"
  ].join("\n");
}

function directory() {
  const lines = [
    "[[분류:이미지 라이선스 틀]]",
    "원본에 적힌 라이선스의 이름과 버전, 국가를 확인한 뒤 해당 항목을 선택하세요. 파일의 출처 및 설명에는 저작자, 원본 주소와 수정 내역을 적어 주세요.",
    "",
    "파일 문서를 편집할 때는 첫 줄에 아래 예시처럼 틀을 넣습니다. 직접 올린 파일이라도 원본의 이용 조건을 모르면 [[틀:이미지 라이선스/라이선스 모름|라이선스 모름]]을 선택하세요.",
    "{{{[include(틀:이미지 라이선스/CC BY-SA 4.0)]}}}",
    "",
    "각 항목은 이용 조건을 요약한 안내입니다. 정확한 범위는 해당 라이선스 원문과 파일별 설명을 확인하세요."
  ];
  let group;
  for (const item of imageLicenses) {
    if (group !== item.group) {
      group = item.group;
      lines.push("", "== " + group + " ==");
    }
    lines.push(" * [[" + item.title + "|" + item.name + "]] · " + item.label);
  }
  return lines.join("\n");
}

export const licensePages = [
  ...imageLicenses.map(item => ({title:item.title, content:card(item)})),
  {title:index, content:directory()}
];

