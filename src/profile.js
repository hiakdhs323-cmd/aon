/*!
 * Includes qrcode-generator 2.0.4, Copyright (c) 2009 Kazuhiko Arase.
 * Permission is hereby granted, free of charge, to any person obtaining a copy of
 * this software and associated documentation files (the "Software"), to deal in
 * the Software without restriction, including without limitation the rights to
 * use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
 * of the Software, and to permit persons to whom the Software is furnished to
 * do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
import qrcode from "qrcode-generator";

const size = 160;
let defaultAvatar;
function element(parent, tag, text = "", id = "") {
  const node = document.createElement(tag);
  if (id) node.id = "profile-" + id;
  node.textContent = text;
  parent?.append(node);
  return node;
}
function button(parent, title, id, action, style = "") {
  const control = element(parent, "button", title, id);
  control.type = "button";
  control.className = style;
  control.onclick = action;
  return control;
}
function square() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas;
}
function avatarNode(data) {
  if (data && data.length === 136536) {
    try {
      const bytes = Uint8ClampedArray.from(atob(data), c => c.charCodeAt(0));
      const canvas = square();
      canvas.getContext("2d").putImageData(new ImageData(bytes, size, size), 0, 0);
      return canvas;
    } catch { /* Fall back to the built-in avatar for malformed image data. */ }
  }
  const node = defaultAvatar.cloneNode(true);
  node.removeAttribute("id");
  node.removeAttribute("hidden");
  return node;
}
export function updateAvatar(data) {
  const previous = document.getElementById("account-avatar");
  defaultAvatar ||= previous.cloneNode(true);
  const next = avatarNode(data);
  next.id = previous.id;
  next.setAttribute("aria-hidden", "true");
  next.toggleAttribute("hidden", previous.hasAttribute("hidden"));
  previous.replaceWith(next);
}

// Only decoded pixels go to the private profile endpoint. Never upload the file,
// a path, an external image URL or its camera metadata.
async function cropAvatar(file, decode) {
  if (!file.size || file.size > 5 * 1024 * 1024) throw Error("5MB 이하의 사진을 선택해 주세요.");
  const header = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()));
  if (!header.startsWith("\x89PNG\r\n\x1a\n") && !header.startsWith("\xff\xd8\xff") &&
      !(header.startsWith("RIFF") && header.slice(8) === "WEBP")) {
    throw Error("PNG, JPG, WebP 사진을 선택해 주세요.");
  }
  const image = await decode(file);
  try {
    const {width, height, source} = image;
    const side = Math.min(width, height);
    if (!side || width * height > 50000000) throw Error("사진의 해상도를 낮춰 주세요.");
    const context = square().getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, size, size);
    const data = context.getImageData(0, 0, size, size).data;
    let bytes = "";
    for (let i = 0; i < data.length; i += 4096) bytes += String.fromCharCode(...data.subarray(i, i + 4096));
    return btoa(bytes);
  } finally { image.close(); }
}

function renderQr(parent, uri) {
  const qr = qrcode(0, "M");
  qr.addData(uri);
  qr.make();
  const n = qr.getModuleCount();
  const canvas = element(parent, "canvas", "", "qr");
  canvas.width = canvas.height = (n + 8) * 5;
  canvas.setAttribute("aria-label", "인증 앱 등록용 QR 코드");
  canvas.setAttribute("role", "img");
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "black";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (qr.isDark(y, x)) ctx.fillRect((x + 4) * 5, (y + 4) * 5, 5, 5);
  }
}

export async function mountProfile(form, status, {api, account, role, field, decode, open, refresh, retry, apiOrigin}) {
  const live = () => form.isConnected;
  form.onsubmit = e => e.preventDefault();
  const initialMessage = status.textContent;
  form.append(status);
  const notice = (text, ok = false) => {
    status.classList.toggle("member-success", ok);
    status.textContent = text;
  };
  async function post(action, body) {
    if (!live()) throw Error("계정을 다시 확인해 주세요.");
    return api("/api/account/" + action, {method: "POST", body: JSON.stringify({...body, username: account})});
  }
  let profile;
  try {
    notice("계정 정보를 불러오는 중…");
    profile = await api("/api/account/profile");
    if (!live()) return;
    if (profile.username !== account) throw Error("로그인한 계정이 변경되었습니다.");
  } catch (error) {
    notice(error.message);
    button(form, "다시 시도", "retry", retry);
    return;
  }
  notice("");
  const layout = element(form, "div", "", "layout");
  const photo = element(layout, "div", "", "portrait");
  const fields = element(layout, "div", "", "fields");
  const footer = element(form, "div", "", "footer");
  footer.append(status);
  const save = element(footer, "button", "저장", "save");
  save.type = "submit";
  let draft = profile.avatar || "";
  const picture = button(photo, "", "picture", () => picker.click());
  picture.setAttribute("aria-label", "프로필 사진 선택");
  const picker = element(photo, "input", "", "photo");
  picker.type = "file";
  picker.accept = "image/png,image/jpeg,image/webp";
  picker.hidden = true;
  button(photo, "프로필 사진 변경", "choose", () => picker.click(), "profile-link");
  const reset = button(photo, "기본 사진으로", "reset", () => preview(""), "profile-link");
  const hint = element(photo, "small", "JPG, PNG, WebP · 최대 5MB");
  function preview(value) {
    draft = value;
    picture.replaceChildren(avatarNode(value));
    reset.hidden = !value;
    hint.textContent = draft !== profile.avatar ? "저장을 누르면 적용됩니다." : "JPG, PNG, WebP · 최대 5MB";
    notice("");
  }
  preview(draft);
  if (initialMessage) notice(initialMessage, true);
  function busy(value) {
    for (const c of form.querySelectorAll("button, select, input")) c.disabled = value;
  }
  picker.onchange = async () => {
    const file = picker.files[0];
    if (!file) return;
    picker.value = "";
    busy(true);
    try { preview(await cropAvatar(file, decode)); }
    catch (e) { hint.textContent = e.name === "Error" ? e.message : "사진을 읽을 수 없습니다."; }
    finally { busy(false); }
  };
  function row(label) {
    const group = element(fields, "div");
    group.className = "profile-row";
    element(group, "strong", label);
    return group;
  }
  function edit(group, id, title, action, style) {
    const control = button(group, title, id, () => dialog(action), style);
    control.setAttribute("aria-haspopup", "dialog");
    control.setAttribute("aria-label", group.firstChild.textContent + " " + title);
    return control;
  }
  const name = row("사용자 이름");
  const rename = edit(name, "rename", "변경", "rename", "profile-link");
  element(name, "div", account, "name");
  const email = row("Email");
  edit(email, "email", "변경", "profile", "profile-link");
  const address = element(email, "div", profile.email || "등록하지 않음", "address");
  button(row("비밀번호"), "변경", "password", () => open("password")).setAttribute("aria-label", "비밀번호 변경");
  element(row("권한"), "div", role);
  const skin = element(row("스킨"), "select", "", "skin");
  skin.setAttribute("aria-label", "스킨");
  for (const [value, title] of [["system", "기본 스킨"], ["light", "라이트"], ["dark", "다크"]]) {
    element(skin, "option", title).value = value;
  }
  skin.value = document.querySelector('#theme-picker input:checked')?.value || "system";
  const otpRow = row("일회용 비밀번호 (OTP)");
  const apiRow = row("API Token");
  const remove = edit(row("계정"), "delete", "계정 삭제", "delete", "profile-danger");
  if (profile.isOwner || account === "아온") {
    rename.hidden = remove.hidden = true;
    element(remove.parentNode, "small", "사이트 소유자 계정은 이름 변경과 삭제가 제한됩니다.");
  }
  function syncSecurity() {
    const otp = profile.otpEnabled;
    otpRow.replaceChildren(otpRow.firstChild);
    apiRow.replaceChildren(apiRow.firstChild);
    edit(otpRow, "otp", otp ? "비활성화" : "활성화", otp ? "otp/disable" : "otp/start");
    if (otp) element(otpRow, "small", "사용 중");
    if (profile.token) {
      element(apiRow, "small", profile.token.prefix + "… · " + new Date(profile.token.expiresAt).toLocaleDateString("ko-KR") + " 만료");
      edit(apiRow, "revoke", "폐기", "token/revoke");
    }
    edit(apiRow, "token", profile.token ? "재발급" : "발급", "token/issue");
  }
  syncSecurity();
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    busy(true);
    try {
      if (draft !== profile.avatar) {
        await post("profile", {avatar: draft});
        if (!live()) return;
        profile.avatar = draft;
        preview(draft);
        updateAvatar(draft);
        await refresh("avatar");
      }
      if (!live()) return;
      document.querySelector('#theme-picker input[value="' + skin.value + '"]')?.click();
      notice("저장했습니다.", true);
    } catch (e) { notice(e.message); }
    finally { busy(false); }
  };

  function dialog(action) {
    const copy = {
      rename: ["사용자 이름 변경", "기여 내역과 사용자 문서도 새 이름으로 옮겨집니다. 이전 이름은 다시 쓸 수 없습니다.", "변경"],
      profile: ["이메일 변경", "본인에게만 보이는 연락처입니다. 비우면 삭제됩니다. 비밀번호 재설정에는 사용되지 않습니다.", "저장"],
      "otp/start": ["일회용 비밀번호 설정", "본인 확인 후 인증 앱을 연결합니다. 등록을 마치면 다른 기기에서는 다시 로그인해야 합니다.", "계속"],
      "otp/disable": ["일회용 비밀번호 해제", "인증 앱과 복구 코드가 모두 해제됩니다. 다른 기기에서는 다시 로그인해야 합니다.", "비활성화"],
      "token/issue": ["API Token 발급", "이 토큰은 90일 동안 내 사용자 이름만 조회할 수 있습니다. 새로 발급하면 이전 토큰은 폐기됩니다.", "발급"],
      "token/revoke": ["API Token 폐기", "이 토큰을 사용하는 앱의 접근이 즉시 중단됩니다.", "폐기"],
      delete: ["계정 삭제", "계정과 프로필, 문서함, 로그인 정보가 삭제됩니다. 작성한 문서와 공개 기여 기록은 남습니다. 삭제 후 복구하거나 같은 이름으로 가입할 수 없습니다.", "계정 삭제"]
    }[action];
    notice("");
    const modal = element(form.parentNode, "dialog", "", "dialog");
    modal.setAttribute("aria-labelledby", "profile-title");
    const heading = element(modal, "h2", copy[0], "title");
    const body = element(modal, "form");
    body.method = "dialog";
    const content = element(body, "div");
    const message = element(body, "p", "", "error");
    message.setAttribute("role", "alert");
    const actions = element(body, "div", "", "actions");
    const cancel = button(actions, "취소", "cancel", () => modal.close());
    const confirm = element(actions, "button", copy[2], "confirm");
    confirm.className = action === "delete" || action === "token/revoke" ? "profile-danger" : "profile-primary";
    confirm.type = "submit";
    element(content, "p", copy[1]);
    const input = (id, label, options) => field(content, "profile-" + id, label, options);
    const newName = action === "rename" && input("newUsername", "새 사용자 이름", {min:2, limit:20, help:"한글, 영문, 숫자, 밑줄과 붙임표를 사용할 수 있습니다."});
    const emailField = action === "profile" && input("newEmail", "이메일 주소", {type:"email", value:profile.email, optional:true, limit:254});
    const check = action === "delete" && input("confirmUsername", "확인을 위해 ‘" + account + "’ 입력", {limit:40});
    const password = input("current", "현재 비밀번호", {type:"password", autocomplete:"current-password", limit:200});
    const otp = profile.otpEnabled && input("code", "인증 앱 코드 또는 복구 코드", {autocomplete:"one-time-code", limit:24, help:"이미 사용한 코드는 다음 코드로 바뀔 때까지 기다려 주세요."});
    let enrollment;
    let done = false;
    let pending = false;
    function showSecret(title, id, value, help) {
      done = true;
      heading.textContent = title;
      content.replaceChildren();
      element(content, "p", help);
      element(content, "pre", value, id);
      const copy = button(content, "복사", "copy", async () => {
        try {
          await navigator.clipboard.writeText(value);
          copy.textContent = "복사했습니다";
        } catch { message.textContent = "내용을 선택해 직접 복사해 주세요."; }
      });
      cancel.textContent = "닫기";
      confirm.hidden = true;
    }
    modal.oncancel = event => { if (pending) event.preventDefault(); };
    modal.onclose = () => {
      password.value = "";
      modal.replaceChildren();
      modal.remove();
    };
    body.onsubmit = async event => {
      event.preventDefault();
      if (done || pending || !live()) return;
      if (check && check.value !== account) {
        message.textContent = "사용자 이름을 정확히 입력해 주세요.";
        check.focus();
        return;
      }
      pending = cancel.disabled = confirm.disabled = true;
      message.textContent = "";
      try {
        const payload = {password:password.value, otp:otp ? otp.value.trim() : ""};
        if (newName) payload.newUsername = newName.value.trim();
        if (emailField) payload.email = emailField.value.trim();
        if (check) payload.confirmUsername = check.value;
        if (enrollment) payload.code = enrollment.value.trim();
        const result = await post(action, payload);
        if (!live() || !modal.open) return;
        if (action === "otp/start") {
          content.replaceChildren();
          element(content, "p", "인증 앱으로 QR 코드를 스캔하거나 아래 설정 키를 입력하세요. 10분 안에 인증을 마쳐 주세요.");
          renderQr(content, result.uri);
          element(content, "pre", result.secret, "secret");
          enrollment = input("enroll", "인증 앱의 6자리 코드", {autocomplete:"one-time-code", min:6, limit:6});
          enrollment.inputMode = "numeric";
          enrollment.pattern = "[0-9]{6}";
          action = "otp/confirm";
          confirm.textContent = "활성화";
          enrollment.focus();
          return;
        }
        password.value = "";
        if (action === "otp/confirm") {
          profile.otpEnabled = true;
          syncSecurity();
          showSecret("OTP 활성화 완료", "codes", result.recoveryCodes.join("\n"), "복구 코드를 안전한 곳에 보관하세요. 각 코드는 한 번만 사용할 수 있으며 이 화면을 닫으면 다시 볼 수 없습니다.");
        } else if (action === "token/issue") {
          profile.token = {prefix:result.token.slice(0, 12), expiresAt:result.expiresAt};
          syncSecurity();
          showSecret("API Token 발급 완료", "apiKey", result.token, "이 화면에서 한 번만 표시됩니다. 다른 사람과 공유하지 마세요.");
          element(content, "pre", "GET " + apiOrigin + "/api/account/token/me\nAuthorization: Bearer <토큰>");
        } else {
          modal.close();
          if (action === "profile") {
            profile.email = result.email;
            address.textContent = result.email || "등록하지 않음";
            notice("이메일을 저장했습니다.", true);
          }
          if (action === "rename" || action === "delete") {
            await refresh(action, result.username);
            return;
          }
          if (action === "otp/disable") {
            profile.otpEnabled = false;
            notice("일회용 비밀번호를 해제했습니다.", true);
          }
          if (action === "token/revoke") {
            profile.token = null;
            notice("API 토큰을 폐기했습니다.", true);
          }
          syncSecurity();
        }
      } catch (error) {
        message.textContent = error.message;
        if (otp && error.otpRequired) { otp.value = ""; otp.focus(); }
        if (enrollment) { enrollment.value = ""; enrollment.focus(); }
      } finally {
        pending = cancel.disabled = confirm.disabled = false;
        if (done) cancel.focus();
      }
    };
    modal.showModal();
  }
}
