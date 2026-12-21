const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const source = fs.readFileSync(require("node:path").join(__dirname, "UESTC_Evaluator_v2.user.js"), "utf8")
    .replace(/    update\(\);\s*setInterval\(update, 750\);/, '    globalThis.test = { comments, draftFor, normalize, COMMENT_HISTORY_KEY, eamsPath, matchCourse, writeDraft };');
const memory = new Map();
const field = { value: "", dispatchEvent() {} };
function load() {
    const sandbox = {
        document: { addEventListener() {}, querySelector() { return field; } },
        location: { pathname: "/https/token/eams/evaluate!loadQtnaire.action" },
        GM_addStyle() {},
        GM_getValue: (key, fallback) => memory.has(key) ? memory.get(key) : fallback,
        GM_setValue: (key, value) => memory.set(key, value),
        Event: class {}
    };
    vm.createContext(sandbox);
    vm.runInContext(source, sandbox);
    return sandbox.test;
}
let t = load();
const all = [];
for (const star of [1, 2, 3, 4, 5]) {
    assert.equal(t.comments[star].length, 2000, "库大小: " + star);
    const normalized = t.comments[star].map(t.normalize);
    assert.equal(new Set(normalized).size, 2000, "档内去重: " + star);
    all.push(...normalized);
}
assert.equal(new Set(all).size, 10000, "所有星级合并后去重");
assert.equal(t.eamsPath(), "/eams/evaluate!loadQtnaire.action");
assert.equal(t.matchCourse([{labels:["信号与系统"],star:5},{labels:["概率论"],star:3}],"教师评教 信号与系统"),0);
const generated = new Set();
for (let i = 0; i < 100; i++) {
    for (const star of [1,2,3,4,5]) {
        const draft = t.draftFor(star);
        assert.ok(draft);
        const key = t.normalize(draft);
        assert.ok(!generated.has(key), "重复抽取");
        generated.add(key);
    }
    if (i === 49) t = load();
}
assert.equal(generated.size, 500);
assert.equal(memory.get(t.COMMENT_HISTORY_KEY).length, 500);
field.value = "我的真实课程评语";
assert.equal(t.writeDraft(3), false);
assert.equal(field.value, "我的真实课程评语");
assert.equal(t.writeDraft(3,true), true);
assert.notEqual(field.value, "我的真实课程评语");

memory.set(t.COMMENT_HISTORY_KEY, all);
assert.equal(t.draftFor(5), "");
field.value = "保留这条评语";
assert.equal(t.writeDraft(5,true), false);
assert.equal(field.value, "保留这条评语");
console.log("PASS: 5 × 2000 = 10000 normalized unique comments; 500 unique generations over reload; exhausted pool preserves input; course matching and WebVPN verified.");
