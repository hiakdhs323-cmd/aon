import mathLicense from "./katex-mit.txt";
import fontLicense from "./katex-fonts-ofl.txt";
import editorLicense from "../editor-monaco/LICENSE.monaco.txt";

// Attribution applies to the named assets only. The document and uploaded
// files retain their own terms. Render license text literally, including URLs.
export function assetNotices() {
  const section = document.createElement("section");
  section.className = "asset-notice";
  const link = (name, href) => {
    const a = document.createElement("a");
    a.textContent = name;
    a.href = href;
    return a;
  };
  const by = () => link("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/deed.ko");
  function line(tag, ...content) {
    const node = document.createElement(tag);
    node.append(...content);
    section.append(node);
  }
  function license(name, text) {
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    const pre = document.createElement("pre");
    summary.textContent = name + " 전문";
    pre.lang = "en";
    pre.textContent = text;
    details.append(summary, pre);
    section.append(details);
  }

  line("h2", "아이콘과 글꼴 라이선스");
  line("h3", "화면 아이콘");
  line("p", link("Font Awesome Free 6.7.2", "https://github.com/FortAwesome/Font-Awesome/tree/6.7.2"),
    " · Fonticons, Inc. · ", by(),
    " · 아이콘의 SVG 경로를 CSS 마스크로 변환하고 화면에 맞게 색상과 크기를 조절했습니다. ",
    link("원본 이용 조건", "https://fontawesome.com/license/free"));
  line("p", link("Visual Studio Code Codicons", "https://github.com/microsoft/vscode-codicons"),
    " · Microsoft Corporation 및 기여자 · ", by(),
    " · Monaco 편집기용 아이콘 글꼴을 CSS에 내장했습니다. ",
    link("원본 이용 조건", "https://github.com/microsoft/vscode-codicons/blob/main/LICENSE"));
  license("Monaco Editor MIT 라이선스", editorLicense);

  line("h3", "본문과 수식 글꼴");
  line("p", "본문은 SUIT, Pretendard 등을, 편집기는 D2Coding, Consolas 등을 기기에 설치된 글꼴 중에서 사용합니다.");
  line("p", link("KaTeX 0.16.9", "https://github.com/KaTeX/KaTeX/tree/v0.16.9"),
    " · 수식 표시 프로그램에는 MIT 라이선스가 적용됩니다. 수식 글꼴은 Design Science, Inc.와 Khan Academy가 저작권을 보유하며 ",
    link("SIL Open Font License 1.1", "https://openfontlicense.org/open-font-license-official-text/"),
    "에 따라 사용합니다. 프로그램과 글꼴은 cdnjs에서 불러옵니다.");
  license("KaTeX 수식 글꼴 저작권 및 SIL OFL 1.1", fontLicense);
  license("KaTeX MIT 라이선스", mathLicense);

  line("h3", "파일의 이용 조건 표시");
  line("p", "파일에 붙는 CC 라이선스 버튼, CC0 및 퍼블릭 도메인 마크는 ",
    link("Creative Commons의 표장", "https://creativecommons.org/policies/#trademark"),
    "입니다. 각 파일에 표시된 이용 조건과 연결된 안내를 확인하세요.");
  line("p", link("공공누리", "https://www.kogl.or.kr/info/faqList.do?dataGroup=2&mstIdx=KOGL_005"),
    " 자료에는 원자료의 유형과 등록된 출처를 표시합니다. 원본 기관이 정한 이용 조건을 확인하세요.");
  return section;
}
