const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const source = fs.readFileSync(require("node:path").join(__dirname, "UESTC_Evaluator_v2.user.js"), "utf8");
const memory = new Map();
function load() {
    const sandbox = {
        location: { pathname: "/https/token/eams/evaluate!loadQtnaire.action" },
        unsafeWindow: {},
        setInterval() { return 1; }, clearInterval() {},
        GM_getValue: (k, d) => memory.has(k) ? memory.get(k) : d,
        GM_setValue: (k, v) => memory.set(k, v)
    };
    vm.createContext(sandbox);
    vm.runInContext(source + "\n;globalThis.test = { comments, draftFor, normalize, COMMENT_HISTORY_KEY, getEamsPath, matchCourseStar, courseStar, STORE_KEY };", sandbox);
    return sandbox.test;
}

let t = load();
const all = [];
for (const star of [1, 2, 3, 4, 5]) {
    assert.equal(t.comments[star].length, 2000);
    const normalized = t.comments[star].map(t.normalize);
    assert.equal(new Set(normalized).size, 2000);
    all.push(...normalized);
}
assert.equal(new Set(all).size, 10000);
assert.equal(t.getEamsPath(), "/eams/evaluate!loadQtnaire.action");
const records = [
    { labels: ["信号与系统", "W0101750"], star: 5 },
    { labels: ["概率论与数理统计", "D1100735"], star: 3 }
];
assert.equal(t.matchCourseStar(records,"教师评教 概率论与数理统计 D1100735"),3);
assert.equal(t.matchCourseStar(records,"未知课程"),null);
memory.set(t.STORE_KEY, records);
assert.equal(t.courseStar("未知课程"),4);
assert.equal(t.courseStar("概率论与数理统计 D1100735"),3);
assert.equal(t.matchCourseStar(records,"信号与系统 概率论与数理统计"),null);

const generated = new Set();
for (let i = 0; i < 100; i++) {
    for (const star of [1,2,3,4,5]) {
        const draft = t.draftFor(star);
        assert.ok(t.comments[star].includes(draft));
        const key = t.normalize(draft);
        assert.ok(!generated.has(key));
        generated.add(key);
    }
    if (i === 49) t = load(); // simulated reload
}
assert.equal(generated.size, 500);
memory.set(t.COMMENT_HISTORY_KEY, all);
assert.equal(t.draftFor(5), "");
console.log("PASS: 10,000 different comments, 500 unique selections across reload, exhausted pool, course matching and WebVPN");
