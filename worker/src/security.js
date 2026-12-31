// The caller verifies the session, password and current factor, except when
// disabling OTP: that factor must be consumed in the same write as removal.
// Bearer tokens are scoped to the read-only profile below.
const initialized = new WeakSet();
const encoder = new TextEncoder();
const random = length => crypto.getRandomValues(new Uint8Array(length));
const hex = bytes => Array.from(bytes, n => n.toString(16).padStart(2, "0")).join("");
const digest = async text => new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
const error = (status, message) => ({status, data: {error: message}});
const stepMs = 30_000;
const enrollmentMs = 10 * 60_000;
const tokenMs = 90 * 86_400_000;

async function ensureSecurity(db) {
  if (initialized.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS account_otp (
    user_id TEXT PRIMARY KEY NOT NULL, sealed_secret TEXT NOT NULL,
    pending_until INTEGER NOT NULL, enabled INTEGER NOT NULL DEFAULT 0,
    last_step INTEGER NOT NULL DEFAULT -1, recovery_hashes TEXT NOT NULL DEFAULT '[]'
  )`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS account_tokens (
    user_id TEXT PRIMARY KEY NOT NULL, token_hash TEXT UNIQUE NOT NULL,
    prefix TEXT NOT NULL, expires_at TEXT NOT NULL
  )`).run();
  initialized.add(db);
}

export async function securityStatus({DB: db}, userId) {
  await ensureSecurity(db);
  const otp = await db.prepare("SELECT enabled FROM account_otp WHERE user_id = ?").bind(userId).first();
  const token = await db.prepare(`SELECT prefix, expires_at AS expiresAt FROM account_tokens
    WHERE user_id = ? AND expires_at > ?`).bind(userId, new Date(Date.now()).toISOString()).first();
  return {otpEnabled: otp?.enabled === 1, token: token || null};
}

// Include these statements in the same transaction as account deletion.
export async function clearSecurity({DB: db}, userId) {
  await ensureSecurity(db);
  return [
    db.prepare("DELETE FROM account_otp WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM account_tokens WHERE user_id = ?").bind(userId)
  ];
}

function base32(bytes) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let value = 0, bits = 0, result = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) result += alphabet[(value >>> (bits -= 5)) & 31];
  }
  if (bits) result += alphabet[(value << (5 - bits)) & 31];
  return result;
}

// The server key is a random secret kept outside SQLite. Authenticate the
// immutable user ID too, so copying ciphertext to another account cannot work.
async function encryptionKey(env) {
  const key = env.ACCOUNT_ENCRYPTION_KEY;
  if (typeof key !== "string" || key.trim().length < 32) return null;
  return crypto.subtle.importKey("raw", await digest("AonWiki/otp/v1/" + key), "AES-GCM", false, ["encrypt", "decrypt"]);
}
function params(iv, id) {
  return {name: "AES-GCM", iv, additionalData: encoder.encode("account_otp/" + id)};
}
async function seal(key, id, secret) {
  const iv = random(12);
  const encrypted = await crypto.subtle.encrypt(params(iv, id), key, secret);
  return btoa(String.fromCharCode(...iv, ...new Uint8Array(encrypted)));
}

// RFC 6238 with the authenticator defaults: SHA-1, 6 digits, 30 seconds.
async function matchingStep(env, id, sealed, code) {
  if (!/^\d{6}$/.test(code)) return -1;
  const key = await encryptionKey(env);
  if (!key) return -1;
  let secret;
  try {
    const data = Uint8Array.from(atob(sealed), c => c.charCodeAt(0));
    secret = await crypto.subtle.decrypt(params(data.slice(0, 12), id), key, data.slice(12));
  } catch {
    return -1;
  }
  const signingKey = await crypto.subtle.importKey("raw", secret, {name:"HMAC", hash:"SHA-1"}, false, ["sign"]);
  const current = Math.floor(Date.now() / stepMs);
  let match = -1;
  for (const step of [current - 1, current, current + 1]) {
    const counter = new DataView(new ArrayBuffer(8));
    counter.setBigUint64(0, BigInt(step));
    const mac = new DataView(await crypto.subtle.sign("HMAC", signingKey, counter));
    const value = mac.getUint32(mac.getUint8(mac.byteLength - 1) & 15) & 0x7fffffff;
    const expected = String(value % 1_000_000).padStart(6, "0");
    let diff = 0;
    for (let i = 0; i < 6; i++) diff |= expected.charCodeAt(i) ^ code.charCodeAt(i);
    if (!diff) match = step;
  }
  return match;
}

async function recoveryHash(userId, code) {
  return hex(await digest("AonWiki/recovery/" + userId + "/" + code));
}

// null means OTP isn't enabled. A successful match yields the exact database
// precondition for consuming a one-time code, without writing anything yet.
async function matchOtp(env, userId, code) {
  const db = env.DB;
  await ensureSecurity(db);
  const row = await db.prepare(`SELECT sealed_secret, recovery_hashes, last_step FROM account_otp
    WHERE user_id = ? AND enabled = 1`).bind(userId).first();
  if (!row) return null;
  const value = typeof code === "string" ? code.trim() : "";
  if (/^(?:[A-Z2-7]{4}-?){3}[A-Z2-7]{4}$/i.test(value)) {
    const hash = await recoveryHash(userId, value.toUpperCase().replaceAll("-", ""));
    const remaining = JSON.parse(row.recovery_hashes);
    const index = remaining.indexOf(hash);
    if (index === -1) return false;
    remaining.splice(index, 1);
    return {set: "recovery_hashes = ?", value: JSON.stringify(remaining),
      condition: "recovery_hashes = ?", expected: [row.recovery_hashes]};
  }
  const step = await matchingStep(env, userId, row.sealed_secret, value);
  if (step < 0 || step <= row.last_step) return false;
  return {set: "last_step = ?", value: step,
    condition: "sealed_secret = ? AND last_step < ?", expected: [row.sealed_secret, step]};
}

export async function checkOtp(env, userId, code) {
  const proof = await matchOtp(env, userId, code);
  if (!proof) return proof === null;
  const used = await env.DB.prepare(`UPDATE account_otp SET ${proof.set}
    WHERE user_id = ? AND enabled = 1 AND ${proof.condition}`)
    .bind(proof.value, userId, ...proof.expected).run();
  return used.meta.changes === 1;
}

// Keep only the reauthenticated session. A stale challenge must have no side
// effects, and a failure revoking sessions must roll back the factor change.
async function changeOtp(db, user, sql, ...args) {
  if (!user.tokenHash) return false;
  const now = new Date(Date.now()).toISOString();
  const [result] = await db.batch([
    db.prepare(sql + ` AND EXISTS (SELECT 1 FROM sessions s
      WHERE s.user_id = account_otp.user_id AND s.token_hash = ?
        AND s.expires_at > ? AND s.absolute_expires_at > ?)`)
      .bind(...args, user.tokenHash, now, now),
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ? AND changes() = 1")
      .bind(user.id, user.tokenHash)
  ]);
  return result.meta.changes === 1;
}

export async function handleSecurity(request, env, user, body = {}) {
  const db = env.DB;
  const path = new URL(request.url).pathname;
  await ensureSecurity(db);
  if (request.method === "GET" && path === "/api/account/token/me") {
    const bearer = /^Bearer (aon_[0-9a-f]{64})$/.exec(request.headers.get("Authorization") || "");
    const profile = bearer && await db.prepare(`SELECT users.username FROM account_tokens t
      JOIN users ON users.id = t.user_id WHERE t.token_hash = ? AND t.expires_at > ?`)
      .bind(hex(await digest(bearer[1])), new Date(Date.now()).toISOString()).first();
    return profile ? {data: {username: profile.username}} : error(401, "유효한 API 토큰이 필요합니다.");
  }
  if (request.method !== "POST" || !user?.id) return error(403, "본인 확인이 필요합니다.");
  const id = user.id;
  if (path === "/api/account/otp/start") {
    const key = await encryptionKey(env);
    if (!key) return error(503, "OTP 등록을 사용할 수 없습니다.");
    const bytes = random(20);
    const sealed = await seal(key, id, bytes);
    const started = await db.prepare(`INSERT INTO account_otp (user_id, sealed_secret, pending_until)
      SELECT id, ?, ? FROM users WHERE id = ?
      ON CONFLICT(user_id) DO UPDATE SET sealed_secret = excluded.sealed_secret,
        pending_until = excluded.pending_until WHERE enabled = 0`)
      .bind(sealed, Date.now() + enrollmentMs, id).run();
    if (!started.meta.changes) return error(409, "이미 등록된 OTP를 먼저 해제하세요.");
    const secret = base32(bytes);
    const uri = "otpauth://totp/AonWiki:" + encodeURIComponent(user.username) +
      "?secret=" + secret + "&issuer=AonWiki&algorithm=SHA1&digits=6&period=30";
    return {data: {secret, uri}};
  }
  if (path === "/api/account/otp/confirm") {
    const expired = () => error(409, "OTP 등록을 처음부터 다시 진행하세요.");
    const pending = await db.prepare(`SELECT sealed_secret FROM account_otp
      WHERE user_id = ? AND enabled = 0 AND pending_until > ?`).bind(id, Date.now()).first();
    if (!pending) return expired();
    const step = await matchingStep(env, id, pending.sealed_secret, String(body.code || "").trim());
    if (step < 0) return error(400, "인증 앱에서 현재 코드를 확인하세요.");
    const codes = Array.from({length: 10}, () => base32(random(10)));
    const hashes = await Promise.all(codes.map(code => recoveryHash(id, code)));
    const confirmed = await changeOtp(db, user, `UPDATE account_otp SET enabled = 1, last_step = ?,
      recovery_hashes = ?, pending_until = 0 WHERE user_id = ? AND enabled = 0
      AND sealed_secret = ? AND pending_until > ?`,
      step, JSON.stringify(hashes), id, pending.sealed_secret, Date.now());
    if (!confirmed) return expired();
    return {data: {recoveryCodes: codes.map(code => code.match(/.{4}/g).join("-"))}};
  }
  if (path === "/api/account/otp/disable") {
    const proof = await matchOtp(env, id, body.otp);
    if (proof === null) return error(409, "등록된 OTP가 없습니다.");
    if (!proof) return {status:401, data:{otpRequired:true, error:"인증 앱 코드 또는 복구 코드를 입력해 주세요."}};
    const disabled = await changeOtp(db, user,
      `DELETE FROM account_otp WHERE user_id = ? AND enabled = 1 AND ${proof.condition}`, id, ...proof.expected);
    if (!disabled) return error(409, "인증 정보가 변경되었습니다. 다시 확인하세요.");
    return {data: {ok:true}};
  }
  if (path === "/api/account/token/issue") {
    const token = "aon_" + hex(random(32));
    const expiresAt = new Date(Date.now() + tokenMs).toISOString();
    const saved = await db.prepare(`INSERT INTO account_tokens (user_id, token_hash, prefix, expires_at)
      SELECT id, ?, ?, ? FROM users WHERE id = ?
      ON CONFLICT(user_id) DO UPDATE SET token_hash = excluded.token_hash,
        prefix = excluded.prefix, expires_at = excluded.expires_at`)
      .bind(hex(await digest(token)), token.slice(0, 12), expiresAt, id).run();
    if (!saved.meta.changes) return error(403, "본인 확인이 필요합니다.");
    return {data: {token, expiresAt}};
  }
  if (path === "/api/account/token/revoke") {
    await db.prepare("DELETE FROM account_tokens WHERE user_id = ?").bind(id).run();
    return {data: {ok:true}};
  }
  return error(404, "요청한 기능을 찾을 수 없습니다.");
}
