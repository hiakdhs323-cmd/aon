import { ensureBlocks } from "./blocks.js";

// The existing owner was provisioned before the bootstrap endpoint. Merely
// registering this username never grants any privileges.
export const OWNER_NAME = "아온";

function reject(status, message) {
  throw Object.assign(new Error(message), { status });
}

export async function adminRoles(env, actor, change) {
  if (!actor?.canManageAdmins) reject(403, "사이트 소유자만 관리자 권한을 관리할 수 있습니다.");
  const db = env.DB;
  await db.prepare(`CREATE TABLE IF NOT EXISTS wiki_admin_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    action TEXT NOT NULL CHECK(action IN ('grant', 'revoke')),
    actor TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`).run();

  if (!change) {
    const admins = await db.prepare(`SELECT u.username, a.granted_at AS grantedAt, a.granted_by AS grantedBy
      FROM wiki_admins a JOIN users u ON u.id = a.user_id
      ORDER BY u.username = ? DESC, a.granted_at DESC, u.username`).bind(OWNER_NAME).all();
    const history = await db.prepare(`SELECT username, action, actor, created_at AS createdAt
      FROM wiki_admin_history ORDER BY id DESC LIMIT 50`).all();
    return {
      admins: admins.results.map(admin => ({
        ...admin, canRevoke: admin.username !== OWNER_NAME && admin.username !== actor.username
      })),
      history: history.results
    };
  }

  const {action} = change;
  const name = typeof change.username === "string" ? change.username.trim() : "";
  if (!["grant", "revoke"].includes(action)) reject(400, "권한 변경 작업을 확인하세요.");
  if (!/^[A-Za-z0-9가-힣_-]{2,20}$/.test(name)) reject(400, "가입한 회원의 계정 이름을 입력하세요.");
  const target = await db.prepare("SELECT id, username FROM users WHERE username = ? COLLATE NOCASE").bind(name).first();
  if (!target) reject(404, "해당 이름으로 가입한 회원이 없습니다.");
  if (target.username === OWNER_NAME || target.username === actor.username) {
    reject(403, "소유자나 자신의 권한은 변경할 수 없습니다.");
  }

  const now = new Date().toISOString();
  const grant = action === "grant";
  if (grant) await ensureBlocks(env);
  // Keep the eligibility check in the write, and only record a real transition.
  // D1 rolls back both changes together if logging fails.
  const mutation = grant
    ? db.prepare(`INSERT INTO wiki_admins (user_id, granted_at, granted_by)
        SELECT ?, ?, ? WHERE NOT EXISTS (
          SELECT 1 FROM wiki_blocks WHERE target_type = 'user' AND target = ?
          AND unblocked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)
        ) ON CONFLICT(user_id) DO NOTHING`)
      .bind(target.id, now, actor.username, target.username, now)
    : db.prepare("DELETE FROM wiki_admins WHERE user_id = ?").bind(target.id);
  const [result] = await db.batch([
    mutation,
    db.prepare(`INSERT INTO wiki_admin_history (user_id, username, action, actor, created_at)
      SELECT ?, ?, ?, ?, ? WHERE changes() = 1`)
      .bind(target.id, target.username, action, actor.username, now)
  ]);
  if (!result.meta.changes) {
    if (!grant) reject(409, "이미 일반 회원인 계정입니다.");
    const existing = await db.prepare("SELECT 1 FROM wiki_admins WHERE user_id = ?").bind(target.id).first();
    reject(409, existing ? "이미 관리자인 계정입니다." : "차단된 회원에게는 관리자 권한을 부여할 수 없습니다.");
  }
  return { ok: true, username: target.username, action };
}
