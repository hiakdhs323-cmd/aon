// No files, real users, API calls, or network access. Authenticate independently
// with node:crypto against the user's provisioning URI.
const assert = require("node:assert/strict");
const {DatabaseSync} = require("node:sqlite");
const {createHmac, randomBytes} = require("node:crypto");

function totp(secret, time) {
  const table = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret].map(c => table.indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g).map(chunk => parseInt(chunk, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(time / 30000)));
  const mac = createHmac("sha1", key).update(counter).digest();
  return String((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1000000).padStart(6, "0");
}

async function run() {
  const {handleSecurity, checkOtp, securityStatus, clearSecurity} = await import("../worker/src/security.js");
  const db = new DatabaseSync(":memory:");
  const clock = Date.now;
  let now = 1800000000000;
  Date.now = () => now;
  try {
    db.exec("CREATE TABLE users(id TEXT PRIMARY KEY, username TEXT); INSERT INTO users VALUES ('1','테스터'),('2','다른이')");
    db.exec(`CREATE TABLE sessions(token_hash TEXT PRIMARY KEY, user_id TEXT,
      expires_at TEXT DEFAULT '2099-01-01', absolute_expires_at TEXT DEFAULT '2099-01-01');
      INSERT INTO sessions(token_hash,user_id) VALUES ('current','1'),('other','1'),('unrelated','2')`);
    const sessions = () => db.prepare("SELECT token_hash FROM sessions ORDER BY token_hash")
      .all().map(row => row.token_hash);
    const allSessions = ["current","other","unrelated"];
    const retained = ["current","unrelated"];
    const failRevoke = () => db.exec(`CREATE TRIGGER fail_revoke BEFORE DELETE ON sessions
      BEGIN SELECT RAISE(ABORT, 'simulated revoke failure'); END`);
    function prepare(sql, values = []) {
      const stmt = db.prepare(sql);
      return {
        bind(...next) { return prepare(sql, next); },
        async first() { return stmt.get(...values) ?? null; },
        run() { return {success:true, meta:stmt.run(...values)}; }
      };
    }
    async function batch(queries) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const result = queries.map(query => query.run());
        db.exec("COMMIT");
        return result;
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    }
    const env = {DB:{prepare,batch}};
    const user = {id:"1",username:"테스터",tokenHash:"current"};
    const request = (endpoint, opts) => new Request("https://wiki.invalid/api/account/" + endpoint, opts);
    const change = (endpoint, body = {}) => handleSecurity(request(endpoint,{method:"POST"}),env,user,body);
    const info = () => securityStatus(env, user.id);
    const verify = code => checkOtp(env, user.id, code);
    const profile = token => handleSecurity(request("token/me", {headers:token ?
      {Authorization:"Bearer " + token} : {Cookie:"test=ignored"}}), env, null);

    assert.deepEqual(await info(), {otpEnabled:false,token:null});
    assert.equal((await change("otp/start")).status, 503);
    assert(await verify());
    env.ACCOUNT_ENCRYPTION_KEY = randomBytes(32).toString("hex");
    const stale = (await change("otp/start")).data;
    now += 600001;
    assert.equal((await change("otp/confirm",{code:totp(stale.secret,now)})).status,409);
    const {secret,uri} = (await change("otp/start")).data;
    assert(/^[A-Z2-7]{32}$/.test(secret));
    assert(new URL(uri).searchParams.get("secret") === secret);
    assert(!(await info()).otpEnabled);
    assert.equal((await change("otp/confirm",{code:"not valid"})).status,400);
    const code = totp(secret, now);
    assert.equal((await change("otp/disable",{otp:code})).status,409);
    user.tokenHash = "unrelated";
    assert.equal((await change("otp/confirm",{code})).status,409);
    user.tokenHash = "current";
    failRevoke();
    await assert.rejects(change("otp/confirm",{code}), /simulated revoke failure/);
    assert(!(await info()).otpEnabled);
    assert.deepEqual(sessions(), allSessions);
    db.exec("DROP TRIGGER fail_revoke");
    const confirmed = await change("otp/confirm",{code});
    assert.deepEqual(sessions(), retained);
    const codes = confirmed.data.recoveryCodes;
    assert.equal(new Set(codes).size,10);
    assert((await info()).otpEnabled);
    const saved = JSON.stringify(db.prepare("SELECT * FROM account_otp").get());
    assert(!saved.includes(secret) && codes.every(c => !saved.includes(c.replaceAll("-",""))));
    assert.equal((await change("otp/start")).status,409);
    assert.equal((await change("otp/confirm",{code})).status,409);
    assert.equal(await verify(), false);
    assert.equal(await verify(code), false);
    now += 90000;
    const next = totp(secret, now);
    assert(!await checkOtp({DB:env.DB}, user.id, next));
    assert(!await checkOtp({...env,ACCOUNT_ENCRYPTION_KEY:"x".repeat(64)}, user.id, next));
    db.exec("INSERT INTO account_otp SELECT '2',sealed_secret,pending_until,enabled,last_step,recovery_hashes FROM account_otp");
    assert(!await checkOtp(env,"2",next));
    assert(!await checkOtp(env,"2",codes[0]));
    const parallel = async value => (await Promise.all([verify(value),verify(value)])).filter(Boolean).length;
    assert.equal(await parallel(next), 1);
    assert.equal(await parallel(codes[0]), 1);
    assert(!await verify(codes[0]));
    assert(await verify(codes[1].toLowerCase().replaceAll("-", "")));
    now += 90000;
    assert(await verify(totp(secret, now - 30000)));
    assert(await verify(totp(secret, now + 30000)));
    assert(!await verify(totp(secret, now)));

    const first = (await change("token/issue")).data;
    assert(/^aon_[a-f0-9]{64}$/.test(first.token));
    assert.equal(Date.parse(first.expiresAt) - now, 90 * 86400000);
    const stored = db.prepare("SELECT * FROM account_tokens").get();
    assert(!JSON.stringify(stored).includes(first.token));
    assert.equal((await info()).token.prefix,first.token.slice(0,12));
    assert.equal((await profile(null)).status,401);
    assert.deepEqual((await profile(first.token)).data,{username:user.username});
    db.exec("UPDATE users SET username='새이름' WHERE id='1'");
    assert.equal((await profile(first.token)).data.username,"새이름");
    const second = (await change("token/issue")).data;
    assert.equal((await profile(first.token)).status,401);
    now = Date.parse(second.expiresAt);
    assert.equal((await profile(second.token)).status,401);
    assert.equal((await info()).token,null);
    const third = (await change("token/issue")).data;
    await change("token/revoke");
    assert.equal((await profile(third.token)).status,401);

    db.exec("INSERT INTO sessions(token_hash,user_id) VALUES ('other','1')");
    assert.equal((await change("otp/disable")).status,401);
    assert.equal((await change("otp/disable",{otp:codes[0]})).status,401);
    user.tokenHash = "stale";
    assert.equal((await change("otp/disable",{otp:codes[2]})).status,409);
    user.tokenHash = "current";
    const before = db.prepare("SELECT recovery_hashes FROM account_otp WHERE user_id='1'").get();
    failRevoke();
    await assert.rejects(change("otp/disable",{otp:codes[2]}), /simulated revoke failure/);
    assert((await info()).otpEnabled);
    assert.deepEqual(sessions(), allSessions);
    assert.deepEqual(db.prepare("SELECT recovery_hashes FROM account_otp WHERE user_id='1'").get(), before);
    db.exec("DROP TRIGGER fail_revoke");
    assert((await change("otp/disable",{otp:codes[2]})).data.ok);
    assert.deepEqual(sessions(), retained);
    assert(await verify());
    db.exec("INSERT INTO sessions(token_hash,user_id) VALUES ('other','1')");
    const again = (await change("otp/start")).data;
    const firstCode = totp(again.secret,now);
    assert((await change("otp/confirm",{code:firstCode})).data.recoveryCodes);
    db.exec("INSERT INTO sessions(token_hash,user_id) VALUES ('other','1')");
    assert.equal((await change("otp/disable",{otp:firstCode})).status,401);
    assert.deepEqual(sessions(), allSessions);
    now += 90000;
    assert((await change("otp/disable",{otp:totp(again.secret, now)})).data.ok);
    assert.deepEqual(sessions(), retained);
    await change("otp/start");
    await change("token/issue");
    for (const statement of await clearSecurity(env,user.id)) await statement.run();
    for (const table of ["account_otp","account_tokens"]) {
      assert(!db.prepare("SELECT 1 FROM "+table+" WHERE user_id='1'").get());
    }
    console.log("OTP enrollment, replay and recovery, user binding, token profile, expiry, rotation and deletion passed.");
  } finally {
    Date.now = clock;
    db.close();
  }
}
run().catch(err=>{console.error(err);process.exitCode=1;});
