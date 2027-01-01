const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const read = name => readFileSync(path.join(__dirname, "..", name), "utf8");

// Reproduce the original Git blob ID, including upstream CRLF line endings.
const notice = read("src/nbs-license.txt").replace(/\r\n/g, "\n");
const upstream = Buffer.from(notice.replace(/\n/g, "\r\n"));
const id = createHash("sha1").update("blob " + upstream.length + "\0").update(upstream).digest("hex");
assert.equal(id, "3c1cb8706a51026d91a21e04ff18457b260ade18", "NBS LICENSE changed");

// The two views share a bundled local notice even when GitHub is unreachable.
const bundle = read("app.bundle.js");
assert.ok(bundle.includes("Copyright qwert1566 all rights reserved."));
assert.ok(bundle.includes("https://github.com/qwert1566/thetree-skin-nbs"));
assert.ok(bundle.includes("/blob/f83b733d8cc59fa6efb3f14ca4bdae3b3cc95139/LICENSE"));
assert.ok(bundle.includes(notice) || bundle.includes(JSON.stringify(notice).slice(1, -1)),
  "The complete NBS MIT license must ship in the frontend bundle.");
console.log("NBS attribution and full MIT license verified.");
