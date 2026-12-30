import EditorHelp from "./editor-help";

const tools = [
  ["bold", "bold", "굵게", "B"],
  ["italic", "italic", "기울임", "I"],
  ["strike", "strikethrough", "취소선"],
  ["link", "link-2", "링크", "K"],
  ["file", "file-image", "파일"],
  ["footnote", "superscript", "각주"],
  ["template", "braces", "틀"],
];
const extraTools = [
  ["image", "file-image", "파일 업로드"],
  ["underline", "underline", "밑줄"],
  ["heading", "heading", "문단 제목"],
  ["list", "list", "글머리 목록"],
  ["toc", "table-of-contents", "목차"],
  ["table", "table", "표 삽입"],
  ["code", "code", "코드 블록"],
  ["autocorrect", "spell-check", "오타 수정"],
];

const tabs = [
  ["write", "편집기", "editor-code-pane"],
  ["raw", "RAW 편집", "editor-code-pane"],
  ["preview", "미리보기", "editor-preview-pane"],
];

function Icon({ name }) {
  return <span className="aon-ui-icon" data-aon-icon={name} aria-hidden="true" />;
}

function EditorHeading() {
  return (
    <header className="editor-page-heading">
      <h1 className="editor-title-line">
        <span id="editor-heading" className="editor-mode-label">새 문서 작성</span>{" "}
        <span id="editor-breadcrumb" className="editor-breadcrumb-state" hidden>(편집)</span>
      </h1>
      <div className="editor-heading-actions editor-context-actions" role="group" aria-label="문서 작업">
        <button id="editor-backlinks-action" type="button"><Icon name="doc-anchor" />역링크</button>
        <button id="editor-move-action" type="button"><Icon name="doc-move" />이동</button>
        <button id="editor-delete-action" type="button"><Icon name="doc-trash" />삭제</button>
      </div>
    </header>
  );
}

function ToolButtons({items, showLabel}) {
  return items.map(([kind, icon, label, shortcut]) => {
    const action = kind === "image" || kind === "autocorrect";
    return (
      <button key={kind} type="button"
        id={action ? `editor-${kind}` : undefined}
        data-markup={action ? undefined : kind}
        aria-label={label}
        aria-keyshortcuts={shortcut ? `Control+${shortcut} Meta+${shortcut}` : undefined}
        title={shortcut ? `${label} (Ctrl+${shortcut})` : label}>
        {showLabel ? <span>{label}</span> : <Icon name={icon} />}
      </button>
    );
  });
}

function Toolbar() {
  return (
    <div className="editor-toolbar-line">
      <div className="editor-tabs" role="tablist" aria-label="편집 화면" aria-owns="editor-tab-compare">
        {tabs.map(([mode, label, panel], index) => (
          <button
            key={mode} type="button" role="tab"
            id={`editor-tab-${mode}`}
            className={index === 0 ? "active" : undefined}
            aria-selected={index === 0}
            tabIndex={index === 0 ? 0 : -1}
            aria-controls={panel}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="editor-markup-toolbar" role="group" aria-label="나무마크 빠른 삽입">
        <ToolButtons items={tools} showLabel />
      </div>
    </div>
  );
}

function PublishPanel() {
  return (
    <section id="editor-publish" aria-labelledby="editor-publish-title">
      <h2 id="editor-publish-title">저장하기</h2>
      <div className="editor-field editor-summary-field">
        <label htmlFor="editor-summary">요약</label>
        <input id="editor-summary" maxLength={200} />
      </div>
      <div className="editor-terms-block">
        <label className="editor-public-ack">
          <input id="editor-public-ack" type="checkbox" required aria-describedby="editor-terms" />
          <span id="editor-terms">
            문서 편집을 저장하면 기여한 내용을 CC0으로 배포하고, 기여한 문서에 대한 하이퍼링크나 URL을 이용한 저작자 표시로 충분하다는 데 동의합니다. <strong>이 동의는 철회할 수 없습니다.</strong>
          </span>
        </label>
        <label id="request-sharing" className="editor-public-ack" hidden>
          <input id="request-publish" type="checkbox" />
          <span></span>
        </label>
        <p id="editor-ip-warning" className="editor-ip-warning" hidden></p>
        <p id="editor-login-note" className="editor-login-note" hidden></p>
        <p id="editor-spelling-note">맞춤법 봇이 수정한 줄에서 오류를 찾으면 원문 다음에 교정판을 남깁니다.</p>
      </div>
      <p id="editor-status" className="editor-status" role="status"></p>
      <div className="editor-actions">
        <p id="editor-save-note">저장하려면 기여 조건에 동의해 주세요.</p>
        <button id="editor-cancel" className="button" type="button">취소</button>
        <button id="editor-save" className="button button-primary" type="submit"
          disabled aria-describedby="editor-save-note">
          저장
        </button>
      </div>
    </section>
  );
}

export default function EditorPage() {
  return (
    <section id="editor-view" className="editor-view" hidden>
      <section className="editor-card">
        <form id="editor-form" noValidate>
          <EditorHeading />
          <div id="editor-request-notice" role="status" hidden>
            <strong>[알림]</strong> 이 문서를 직접 편집할 권한이 없어 편집 요청으로 이동했습니다.
            <br />
            <span id="editor-request-reason" />
          </div>
          <fieldset id="editor-fields" className="editor-fields">
            <div className="editor-field editor-title-field" hidden>
              <div id="editor-title-wrap" className="editor-title-inline">
                <label htmlFor="editor-title">문서 제목</label>
                <input
                  id="editor-title"
                  maxLength={120}
                  placeholder="제목을 입력해 주세요"
                  autoComplete="off"
                />
              </div>
              <p id="editor-title-help" className="editor-field-help" hidden>
                제목을 바꾸면 기존 제목으로 접속해도 새 문서로 연결됩니다.
              </p>
            </div>
            <div className="editor-field editor-main-field">
              <Toolbar />
              <div
                id="editor-workspace"
                className="editor-workspace"
                data-mode="write"
              >
                <section
                  id="editor-code-pane"
                  className="editor-code-pane"
                  role="tabpanel"
                  aria-label="나무마크 편집"
                >
                  <div id="editor-code-wrap" className="editor-code-wrap">
                    <pre
                      id="editor-line-numbers"
                      className="editor-line-numbers"
                      aria-hidden="true"
                    />
                    <pre
                      id="editor-highlight"
                      className="editor-highlight"
                      aria-hidden="true"
                    >
                      <code id="editor-highlight-code"></code>
                    </pre>
                    <textarea
                      id="editor-content"
                      spellCheck={false}
                      placeholder="나무마크로 내용을 작성해 주세요."
                      aria-label="문서 원문"
                      aria-keyshortcuts="Escape Control+S Meta+S"
                      aria-describedby="editor-keyboard-help"
                    />
                  </div>
                </section>
                <section
                  id="editor-preview-pane"
                  className="editor-preview-pane"
                  role="tabpanel"
                  aria-label="문서 미리보기"
                  hidden
                >
                  <div className="editor-preview-page" tabIndex={0} role="region" aria-label="편집한 문서 본문">
                    <section className="article editor-preview-document">
                      <h1 id="editor-preview-title"></h1>
                      <div id="editor-preview-categories" className="wiki-categories-host" aria-label="미리보기 분류" hidden />
                      <article
                        id="editor-preview"
                        className="namumark-content-host editor-preview"
                        hidden
                      ></article>
                    </section>
                  </div>
                </section>
                <section
                  id="editor-compare-pane"
                  role="tabpanel"
                  aria-labelledby="editor-tab-compare"
                  tabIndex={0}
                  hidden
                >
                  <div className="editor-preview-head">
                    <strong>변경 사항</strong>
                    <span>편집 전 원문과 현재 내용을 비교합니다.</span>
                  </div>
                  <div id="editor-comparison" />
                </section>
              </div>
              <div className="editor-counterbar editor-preview-bar">
                <div className="editor-preview-controls">
                  <button id="editor-preview-refresh" type="button" title="미리보기 새로고침">
                    <Icon name="refresh-cw" />새로고침
                  </button>
                  <span id="editor-preview-status" role="status" aria-live="polite" />
                </div>
              </div>
              <details id="editor-tools">
                <summary>추가 도구</summary>
                <div className="editor-counterbar">
                  <div className="editor-extra-tools" role="group" aria-label="추가 편집 도구">
                    <ToolButtons items={extraTools} />
                  </div>
                  <button id="editor-tab-compare" type="button" role="tab" tabIndex={-1}
                    aria-selected="false" aria-controls="editor-compare-pane">
                    <Icon name="git-compare" />비교
                  </button>
                  <button id="editor-help-toggle" className="button" type="button"
                    aria-haspopup="dialog" aria-controls="editor-help" aria-expanded="false">
                    <Icon name="book-open" />문법 도움말
                  </button>
                  <button id="editor-jump" type="button" aria-controls="editor-publish">
                    <Icon name="arrow-down-to-line" />저장으로 이동
                  </button>
                  <span
                    id="editor-draft-indicator"
                    className="editor-draft-indicator"
                    aria-live="polite"
                  >
                    초안 자동 저장
                  </span>
                  <span id="editor-counter" className="editor-counter">
                    0 / 200,000자
                  </span>
                </div>
              </details>
            </div>
          </fieldset>
          <PublishPanel />
          <EditorHelp />
        </form>
      </section>
    </section>
  );
}
