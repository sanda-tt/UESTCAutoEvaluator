// ==UserScript==
// @name         UESTC 评教助手（手动星级 + 分档评语）
// @namespace    https://github.com/FoxSuzuran
// @version      2.0.0
// @description  手动选择课程星级，记录星级并按课程生成分档评语草稿，支持 WebVPN。
// @match        https://eams.uestc.edu.cn/eams/*
// @match        https://webvpn.uestc.edu.cn/https/*/eams/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addStyle
// @run-at       document-idle
// ==/UserScript==

(() => {
    "use strict";

    const STORE_KEY = "uestc_evaluator_v2_course_stars";
    // 已按你的要求启用 AI「有／是」预填；仍可在提交前修改。
    const PREFILL_AI_YES = true;
    const comments = {
        5: [
            "整体教学体验很好，对这门课程比较满意，希望继续保持。",
            "对本课程整体教学效果很满意，感谢老师的付出。",
            "课程整体体验优秀，希望保持现有的教学质量。"
        ],
        4: [
            "整体教学体验较好，希望进一步优化教学细节。",
            "总体比较满意，部分教学环节还有提升空间。",
            "课程整体评价良好，希望后续教学进一步完善。"
        ],
        3: [
            "整体教学体验一般，希望进一步改善课程教学效果。",
            "课程整体表现尚可，希望更加关注学生的学习体验。",
            "对本课程的整体评价为中等，建议进一步优化教学方式。"
        ],
        2: [
            "整体教学体验不太理想，希望针对存在的问题积极改进。",
            "对课程整体教学效果不太满意，期待后续有所改善。",
            "建议进一步优化教学安排，提升学生的学习体验。"
        ],
        1: [
            "整体教学体验较差，希望认真听取学生的意见并作出改进。",
            "对课程整体教学效果不满意，希望进一步改善教学质量。",
            "希望重视课程教学中存在的问题，采取有效措施改进。"
        ]
    };

    const normalize = s => String(s || "").normalize("NFKC")
        .replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

    function eamsPath() {
        const p = location.pathname;
        const index = p.indexOf("/eams/");
        return index >= 0 ? p.slice(index) : p;
    }

    function visibleText(el) {
        return (el?.innerText || el?.textContent || "").trim();
    }

    function readRecords() {
        const data = GM_getValue(STORE_KEY, []);
        return Array.isArray(data) ? data : [];
    }

    function firstPageStars() {
        return [...document.querySelectorAll("input[type='hidden']")]
            .filter(el => /starNum/i.test((el.id || "") + " " + (el.name || "")));
    }

    function saveStars() {
        const fields = firstPageStars();
        if (!fields.length) {
            setStatus("未识别到课程打星字段，请先进入课程打星首页。");
            return false;
        }

        const records = fields.map((el, i) => {
            const row = el.closest("tr") || el.parentElement;
            const cells = row ? [...row.querySelectorAll("td,th")] : [];
            // 记录课程行中的候选文本，避免依赖固定列位置。
            const rowText = visibleText(row).replace(/\s+/g, " ").trim();
            const labels = [...new Set(cells
                .filter(cell => !cell.querySelector("input"))
                .map(visibleText)
                .map(s => s.replace(/\s+/g, " ").trim())
                .filter(s => {
                    const n = normalize(s);
                    return n.length >= 2 &&
                        !/^\d+$/.test(n) &&
                        !/^(课程名称|课程|教师姓名|教师|学分|星级|评价|操作|未评价|已评价)$/.test(n);
                }))];

            return {
                label: rowText.slice(0, 200) || "课程 " + (i + 1),
                labels,
                star: Number(el.value)
            };
        });

        if (records.some(r => !Number.isInteger(r.star) || r.star < 1 || r.star > 5)) {
            setStatus("仍有课程未选 1–5 星；请全部手动评分后再保存。");
            return false;
        }

        GM_setValue(STORE_KEY, records);
        setStatus(`已保存 ${records.length} 门课；五星 ${records.filter(r => r.star === 5).length} 门。现在可点击系统的下一步。`);
        return true;
    }

    // 教师页优先读取原教务系统源码中使用的第二行。
    function teacherContext() {
        const rows = [...document.querySelectorAll("tr")];
        const primary = visibleText(rows[1]);
        if (primary) return primary;
        return rows.slice(0, 4).map(visibleText).join(" ");
    }

    function matchCourse(records, context) {
        const target = normalize(context);
        if (!target) return -1;

        // 仅使用在已保存记录中唯一的候选文本。
        // 若不同课程同时匹配，绝不按顺序猜测。
        const labels = records.map(r => [...new Set((r.labels || []).map(normalize))]);
        const counts = new Map();
        for (const row of labels) {
            for (const label of row) counts.set(label, (counts.get(label) || 0) + 1);
        }
        const matches = labels.flatMap((row, i) => row.some(label =>
            label.length >= 3 && counts.get(label) === 1 && target.includes(label)
        ) ? [i] : []);
        return matches.length === 1 ? matches[0] : -1;
    }

    function draftFor(star) {
        const options = comments[star];
        return options?.[Math.floor(Math.random() * options.length)] || "";
    }

    let lastGenerated = "";
    function writeDraft(star, replace = false) {
        const field = document.querySelector("#evaText");
        if (!field || !comments[star]) return false;

        const current = "value" in field ? field.value : field.textContent;
        if (!replace && current.trim() && current !== lastGenerated) {
            setStatus("已有评语，未覆盖；可点击「生成评语」主动替换。");
            return false;
        }

        const draft = draftFor(star);
        if ("value" in field) field.value = draft;
        else field.textContent = draft;
        lastGenerated = draft;

        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.dispatchEvent(new Event("change", { bubbles: true }));
        setStatus(`已生成 ${star} 星评语草稿，请核对后提交。`);
        return true;
    }

    // 识别真实选项标签，而非假定每组第一项一定是「有」。
    function positiveOption(input) {
        const texts = [
            ...[...(input.labels || [])].map(visibleText),
            visibleText(input.closest("label")),
            input.nextSibling?.textContent,
            visibleText(input.parentElement)
        ];
        return texts.some(t => /^(有|是|yes)$/i.test(normalize(t)));
    }

    function prefillAI() {
        const groups = new Map();
        document.querySelectorAll("input[type='radio']").forEach(radio => {
            if (!radio.name) return;
            if (!groups.has(radio.name)) groups.set(radio.name, []);
            groups.get(radio.name).push(radio);
        });

        let filled = 0;
        for (const radios of groups.values()) {
            if (radios.length !== 2 || radios.some(r => r.checked)) continue;

            // 只处理能明确识别为 AI 问题的独立题目容器。
            let scope = radios[0].closest("tr") || radios[0].parentElement;
            while (scope && scope !== document.body &&
                   !radios.every(r => scope.contains(r))) {
                scope = scope.parentElement;
            }
            if (!scope || scope === document.body ||
                scope.querySelectorAll("input[type='radio']").length !== 2) continue;

            const question = normalize(visibleText(scope));
            if (!/(ai|人工智能).*(内容|技术|辅助)|开发.*智能体|智能体.*开发/.test(question)) continue;

            const positives = radios.filter(positiveOption);
            if (positives.length === 1) {
                positives[0].click();
                if (positives[0].checked) filled++;
            }
        }
        return filled;
    }

    let panel, status, currentMode = "", currentTeacherKey = "", currentField;
    let courseSelect, starSelect;
    function setStatus(message) {
        if (status) status.textContent = message;
    }

    function button(parent, text, handler) {
        const el = document.createElement("button");
        el.type = "button";
        el.textContent = text;
        el.addEventListener("click", handler);
        parent.append(el);
        return el;
    }

    function makePanel(title) {
        panel?.remove();
        panel = document.createElement("div");
        panel.id = "uestc-eval-helper-v2";
        const h = document.createElement("strong");
        h.textContent = title;
        panel.append(h);
        status = document.createElement("div");
        status.className = "uestc-help-status";
        panel.append(status);
        document.body.append(panel);
        return panel;
    }

    GM_addStyle(`
        #uestc-eval-helper-v2 { position:fixed; top:12px; right:12px;
            width:300px; padding:12px; background:#fff; border:1px solid #b8c6df;
            border-radius:10px; box-shadow:0 5px 18px #0002; color:#243555;
            z-index:2147483647; font:14px/1.5 Arial,sans-serif; }
        #uestc-eval-helper-v2 strong { display:block; margin-bottom:8px; }
        #uestc-eval-helper-v2 .uestc-help-status {font-size:12px; margin:6px 0;}
        #uestc-eval-helper-v2 button, #uestc-eval-helper-v2 select {
            display:block; width:100%; box-sizing:border-box; margin-top:7px;
            padding:7px; border:1px solid #9cafd0; background:#f5f8ff;
            color:#243555; border-radius:6px; }
        #uestc-eval-helper-v2 button {cursor:pointer;}
    `);

    function showFirstPage() {
        const p = makePanel("UESTC 评教助手 · 手动星级");
        setStatus("先在原网页逐门评星，然后保存。脚本不会修改首页星级。");
        button(p, "保存我选好的星级", saveStars);
        button(p, "隐藏助手", () => panel.style.display = "none");
    }

    // 普通按钮点击和表单提交时都记录当前星级，支持原网页的下一步。
    document.addEventListener("click", e => {
        if (!eamsPath().includes("evaluate!search.action")) return;
        const target = e.target.closest("button,input[type='submit'],input[type='button'],a");
        if (!target) return;
        const text = String(target.value || visibleText(target)).trim();
        if (text.includes("下一步")) saveStars();
    }, true);

    document.addEventListener("submit", () => {
        if (eamsPath().includes("evaluate!search.action")) saveStars();
    }, true);

    function showTeacherPage(context) {
        const p = makePanel("UESTC 评教助手 · 分档评语");
        const records = readRecords();
        const detected = matchCourse(records, context);

        courseSelect = document.createElement("select");
        courseSelect.add(new Option("未匹配课程：请手动选择", ""));
        records.forEach((r, i) => {
            courseSelect.add(new Option(r.label + " · " + r.star + "星", String(i)));
        });
        p.append(courseSelect);

        starSelect = document.createElement("select");
        starSelect.add(new Option("请选择星级", ""));
        for (let i = 5; i >= 1; i--) starSelect.add(new Option(i + " 星评语", String(i)));
        p.append(starSelect);

        courseSelect.addEventListener("change", () => {
            if (courseSelect.value === "") return;
            const record = records[Number(courseSelect.value)];
            if (record) {
                starSelect.value = String(record.star);
                setStatus("已选定课程及星级，点击生成评语。");
            }
        });

        button(p, "生成评语（覆盖当前文字）", () => {
            const star = Number(starSelect.value);
            if (!comments[star]) return setStatus("请先选择课程或者星级。");
            writeDraft(star, true);
        });

        button(p, "补填 AI 问题（有／是）", () => {
            const count = prefillAI();
            setStatus(`已补填 ${count} 项；未识别的题目请手动回答。`);
        });

        if (PREFILL_AI_YES) prefillAI();

        if (detected >= 0) {
            courseSelect.value = String(detected);
            starSelect.value = String(records[detected].star);
            writeDraft(records[detected].star, false);
        } else {
            setStatus("未能唯一匹配当前课程。请选择课程或星级，再生成评语。");
        }
    }

    function update() {
        const path = eamsPath();
        if (!path.includes("evaluate")) {
            panel?.remove();
            panel = null;
            currentMode = "";
            currentTeacherKey = "";
            currentField = null;
            return;
        }

        if (path.includes("evaluate!search.action")) {
            if (currentMode !== "stars" || !panel?.isConnected) {
                currentMode = "stars";
                currentTeacherKey = "";
                showFirstPage();
            }
        } else if (path.includes("evaluate!loadQtnaire.action")) {
            const field = document.querySelector("#evaText");
            if (!field) return;
            const context = teacherContext();
            const key = normalize(context);

            if (currentMode !== "teacher" || !panel?.isConnected ||
                currentTeacherKey !== key || currentField !== field) {
                currentMode = "teacher";
                currentTeacherKey = key;
                currentField = field;
                showTeacherPage(context);
            }
        } else {
            panel?.remove();
            panel = null;
            currentMode = "";
            currentTeacherKey = "";
            currentField = null;
        }
    }

    update();
    setInterval(update, 750);
})();
