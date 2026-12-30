// Default ACLs are evaluated when a namespace has no active override.
// "document" here means the ordinary 문서 namespace, never the individual page.
export const aclGroupLabels = Object.freeze({
  blocked: "차단된 사용자", warning: "경고", loginRequired: "로그인 허용 차단",
  warp: "WARP", requestBlocked: "편집 요청 차단"
});

export const permanent = (condition, action, value = "") => ({condition, value, action, expiresAt:null, fixed:true});
const allow = (condition, value) => permanent(condition, "allow", value);
const deny = condition => permanent(condition, "deny");
const inherit = condition => permanent(condition, "document");
const contributions = [
  deny("blocked"), deny("warning"), allow("member"),
  deny("loginRequired"), deny("warp"), allow("geoip", "KR")
];
const ordinary = {
  read: [allow("everyone")],
  edit: contributions,
  move: [allow("member")],
  delete: [allow("member")],
  create_thread: contributions,
  write_thread_comment: contributions,
  edit_request: [deny("requestBlocked"), deny("warning"), allow("member"), deny("blocked"), allow("everyone")],
  acl: [allow("admin")]
};
export const aclPermissions = Object.keys(ordinary);
const inherited = [inherit("everyone")];
const ownPage = [inherit("self"), inherit("admin")];
const established = [inherit("member15")];

export function defaultRules(ns, permission) {
  if (ns === "문서") return ordinary[permission];
  if (ns === "사용자" && permission === "edit") return ownPage;
  if (ns === "아온위키" && (permission === "move" || permission === "delete")) return established;
  return inherited;
}
