// ==UserScript==
// @name         UESTC 评教助手（手动星级 + 分档评语）
// @namespace    https://github.com/FoxSuzuran
// @version      2.2.0
// @description  首页手动打星，后续自动完成教材与教师评价、分档评语，保留最终人工提交，支持 WebVPN。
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
    // 参考旧版的两段式组合设计，但按 1–5 星分别维护。
    // 第一段表达学生自己的总体感受，第二段表达感谢、期望或改进建议。
    // 不虚构出勤、作业批改、AI 使用等无法仅凭评分确定的具体事实。
    const COMMENT_HISTORY_KEY = "uestc_evaluator_v21_comment_history";
    const phrases = s => s.trim().split(/\s*\|\s*/).filter(Boolean);

    const perspectives = phrases(
        "就我个人的学习体验来说|从自己的听课感受来看|结合这学期的整体学习情况|对我而言|回顾整门课的学习过程|按我的实际感受|学完这门课之后|从这学期的总体体验来看|说一下我个人的感受|综合整个学期的学习经历来看"
    );

    const leadCore = {
        5: phrases("对这门课的整体体验很满意|这门课给我的总体印象很好|我很认可这门课程的整体教学效果"),
        4: phrases("对这门课的总体体验比较满意|这门课程整体给我的感受不错|我对课程整体教学评价较好"),
        3: phrases("这门课的整体体验比较一般|我对这门课程的总体评价是中等|这门课的整体表现尚可"),
        2: phrases("这门课的整体体验不太理想|我对这门课程的总体感受不太满意|课程教学效果与我的期待有一定差距"),
        1: phrases("对这门课的整体体验不满意|这门课程给我的总体感受较差|课程的整体教学效果与我的预期相差较大")
    };

    const leadExtra = {
        5: phrases(
            "这门课上下来感觉挺不错的|我整体比较喜欢这门课程|学完之后个人感觉挺有收获|个人对这门课的印象很深，也很满意|总体来说，这是一次很好的课程学习体验|这学期上这门课的感受挺好|我觉得这门课整体值得肯定|这门课给我的学习感受是比较积极的|对老师这门课的整体教学我很认可|总体来看，这门课的学习体验达到了我的期待"
        ),
        4: phrases(
            "这门课上下来总体还不错|个人觉得这门课整体挺好的|这学期的课程体验总的来说比较积极|总体而言，我对这门课还是满意的|这门课大体符合我的学习期待|课程整体表现比较好|对这门课的大部分学习体验，我是比较认可的|整体感受不错，但我觉得还可以更好|学完这门课之后，总体评价偏正面|个人觉得课程整体有值得肯定的地方"
        ),
        3: phrases(
            "这门课上下来我的感受比较普通|课程整体学习体验中规中矩|我个人觉得这门课还有不少完善空间|学完这门课之后，总体感受不算突出|这门课的学习体验有待进一步提高|综合来看课程整体表现尚可|我对这门课程的整体评价比较中性|这门课大体可以，但没有完全达到我的期待|总体来说，个人的课程体验一般|我认为这门课整体还有提升的余地"
        ),
        2: phrases(
            "这门课上完之后，个人感觉还不够理想|我对课程整体学习体验有些失望|整个学期下来，这门课的体验没有达到我的期待|课程整体表现与我的学习需求存在差距|个人觉得这门课仍有较多需要完善的地方|从实际体验而言，我对这门课不太满意|课程的整体学习感受比较不尽如人意|我认为这门课的学习体验需要明显改善|这门课程整体给我的感受偏负面|总体来说，我希望这门课能有比较大的改进"
        ),
        1: phrases(
            "这门课上完之后，个人整体感受不佳|我对本课程的整体学习体验比较失望|整个学期的学习感受与我的预期差距较大|我认为这门课的教学体验亟待改善|从学生角度来说，我对这门课程很难给出正面评价|这门课整体没有达到我对课程体验的基本期待|我个人对课程总体教学效果不满意|学完这门课程后，整体感受比较差|我希望教师重视学生对本课程的负面体验|总体而言，我认为这门课程还需要比较系统的改进"
        )
    };

    const keepAndThanks = phrases(
        "感谢老师这一学期的付出|希望以后还能保持这样的整体教学水平|期待今后的课程也能有这样不错的学习体验|希望这门课在今后的教学中继续发扬优点|谢谢老师这一学期的辛苦付出|祝老师后续教学顺利|希望老师继续保持对课程教学的投入|对本课程的整体体验表示肯定，也期待以后有更多学习机会|希望课程继续保持良好的教学效果|愿后续的同学也能有不错的学习体验|" +
        "谢谢这学期的教学，希望老师继续加油|希望未来的课程在现有基础上持续完善|期待这门课程继续办好|希望以后依然能保持这样的课程质量|也希望课程教学越来越好|希望接下来的教学继续关注学生的学习感受|感谢老师陪伴我们完成这一学期的学习|希望老师今后继续保持自己的教学风格|希望课程继续给学生带来积极的学习体验|也祝老师今后的教学工作顺利|" +
        "希望课程保留自身的特色，继续发展|感谢这一学期的课程教学|愿这门课程在今后的学期越办越好|希望今后的教学能延续目前的优点|希望课程继续围绕学生的学习需求开展|期待老师在后续教学中保持热情|希望后续课程继续保持高质量的整体体验|也希望这门课的教学经验能够继续传承|谢谢老师的教学，希望今后还有机会学习相关内容|希望老师保持教学热情，继续带来好的课程体验"
    );

    const improvements = phrases(
        "希望后续可以多通过典型例题帮助学生理解知识点|建议适当增加对重点和难点的总结|希望课程安排能更加贴合学生的实际学习进度|建议将比较抽象的知识与具体应用结合起来|希望能给学生留出更多思考和消化知识的时间|建议进一步完善课程资料，方便课后复习|希望教学内容的衔接能够更加自然|建议多关注基础不同的学生的学习需求|希望今后能进一步优化课程的知识结构|建议合理安排讲解与练习的比例|" +
        "希望课程能在必要时提供更多补充学习资源|建议加强对容易混淆的知识点的梳理|希望重要概念能够得到更充分的解释|建议多给学生一些自主实践和应用的机会|希望教学安排能够兼顾不同学生的接受速度|建议把阶段性知识总结融入课程学习过程|希望进一步加强课堂内容与课后学习的联系|建议适当丰富课程学习案例|希望多提供一些有代表性的练习题和学习参考|建议在课程设计中进一步关注学生的反馈|" +
        "希望能把一些难理解的问题讲得更加直观|建议加强课程内容之间的联系与过渡|希望学习任务和课程进度能更合理地协调|建议进一步明确每个阶段的学习目标|希望后续教学能帮助学生形成更清晰的知识体系|建议在课程中适当增加讨论和思考的机会|希望老师可以关注学生遇到的共性学习困难|建议进一步提升学习资料的可读性和实用性|希望课程中能留出适当的复习与总结时间|建议后续教学更加重视学生的理解程度和学习体验"
    );

    const tailExtra = {
        5: phrases(
            "希望老师保持现有的教学特色|希望今后还能有机会继续学习老师的其他课程|整体体验值得肯定，希望更多同学也能学有所获|感谢老师这一学期的教学与指导|期待这门课在现有基础上继续带来好的学习体验|希望后续教学仍然保持这样的水平与投入|感谢老师为课程教学所付出的时间和精力|希望保持课程目前的优点，让知识学习更有意义|总体体验让我愿意继续学习这方面的知识|也希望未来能有更多拓展本领域知识的机会|" +
            "希望老师继续把课程办得有特色、有质量|祝愿后续选修这门课的同学也能有好的体验|这次课程体验让我对后续相关学习有所期待|希望课程优秀的部分能够一直保留下来|感谢老师的教学，期待后续课程继续保持良好表现|希望未来还能接触到更多相关的课程内容|对这门课程的肯定来自我自己的整体学习体验|也期待老师在以后的教学中继续发挥自己的优势|希望今后课程的学习体验依然保持在较好的水平|祝老师工作顺利，也希望课程教学继续保持进步"
        ),
        4: phrases(
            "感谢老师这一学期的教学，希望以后可以在细节上继续完善|课程整体值得肯定，希望个别教学环节还能进一步优化|目前的课程体验比较好，如果进一步改进会更满意|希望保留课程原有的优点，同时关注学生不同的学习需求|整体表现不错，期待今后的教学有更多提升|感谢老师的付出，也希望课程学习体验越来越好|希望在保持现有水平的基础上继续优化课程安排|对总体教学持肯定态度，建议持续改进教学细节|希望老师继续发挥课程的优点，并采纳学生的合理建议|希望后续课程能提供更加完善的学习支持|" +
            "总体比较满意，期待下一次课程能够做得更精细|谢谢老师，希望今后的教学能进一步贴合学生需要|希望课程继续保持良好表现，同时完善细节|建议在现有的教学基础上适当增加学习指导|希望老师保持目前的教学投入，也给学生更多学习支持|课程总体不错，期待今后进一步提升学习效果|希望老师继续延续课程的优势，并改善有提升空间的环节|对课程整体持积极评价，希望今后能有更好的学习体验|希望后续教学能够在现有基础上做得更加细致|感谢这一学期的课程学习，希望教学质量持续提升"
        ),
        3: phrases(
            "希望后续能进一步改进课程设计和整体教学体验|建议老师多关注学生的实际学习感受|期待课程整体学习效果有所提升|希望未来的课程能够更好地帮助学生完成学习目标|建议针对学生的反馈逐步完善教学安排|我认为课程还有一定的提升空间，希望后续可以改进|希望课程在保持已有优点的同时完善不足|期待教师进一步优化课堂教学和学习支持|希望今后的课程能更加照顾学生的学习需求|建议多从学生实际理解情况出发调整教学方法|" +
            "希望课程能有更清晰、更适合学生的学习体验|期待老师在后续授课中做一些有针对性的调整|建议通过学生反馈了解课程需要改善的地方|希望课程安排能让学生更有效地完成学习任务|课程整体尚可，希望以后进一步提升教学体验|希望教学内容和授课方式能够进一步改进|期待这门课的后续教学表现更好|建议在后续教学中更多考虑不同学生的学习节奏|希望老师重视学生对于课程体验的真实意见|期待课程能够针对学习体验中的不足持续完善"
        ),
        2: phrases(
            "希望老师能够认真关注学生的反馈，并对课程进行改进|建议针对影响课程学习体验的环节作出调整|期待后续课程教学能够有比较明显的改善|希望今后的教学更重视学生实际遇到的困难|建议进一步优化课程组织与学习支持|希望教师能够了解学生的真实感受并积极改进|课程目前仍有较大的提升空间，希望得到重视|建议对课程设计和教学方式进行有针对性的完善|希望后续教学能更加结合学生的学习需要|期待教师根据学生的合理反馈调整课程安排|" +
            "希望课程能够在教学效果和学习体验方面得到改善|建议重视教学过程中的学生反馈，提升课程质量|希望老师进一步关注学生的学习目标和实际体验|期待在下一轮教学中看到更适合学生的课程安排|建议对目前课程学习体验进行认真梳理并改进|希望学校和教师重视学生反映的课程体验问题|建议结合实际学习情况，寻找更合适的教学方式|希望后续课程在学习支持方面做出实质性改善|希望学生提出的合理意见能够得到回应|期待未来学生能够获得更好的整体教学体验"
        ),
        1: phrases(
            "希望教师及相关教学管理部门认真对待学生的实际反馈|建议系统梳理课程教学安排，切实改善学习体验|希望课程教学能够得到有针对性的调整和完善|期待后续课程在教学质量方面有实质性的提升|建议充分了解学生的学习困难和真实需求，再改进课程设计|希望学生对课程的意见能够受到重视并得到实际回应|建议从课程目标、学习支持和教学安排等方面全面改进|希望老师能够认真反思教学体验中的问题|期待这门课的教学质量在后续能够有明显改善|建议对学生反馈中反映的共性问题进行认真处理|" +
            "希望课程教学更加关注学生是否真正理解和掌握知识|建议在下一轮教学前充分考虑学生的合理意见|希望教师能够根据实际学习体验及时调整教学方式|期待后续的学生能够获得更符合学习需要的课程体验|建议通过改进课程组织和教学设计来提升整体质量|希望课程管理方面能够积极关注教学反馈|建议针对课程体验中需要改善的方面制定具体改进措施|希望这门课程能够逐步改善学生的整体学习感受|期待教师认真听取学生意见，让课程教学回到学习需求本身|希望后续课程教学能够有切实而有效的改进"
        )
    };

    // 每档 40 个开头 × 50 个结尾 = 2,000 个真实不同的组合。
    // 只随机拼接学生总体感受和建议，不靠更换标点制造差异。
    const comments = Object.fromEntries(
        [1, 2, 3, 4, 5].map(star => {
            const leads = [
                ...leadExtra[star],
                ...perspectives.flatMap(p => leadCore[star].map(t => p + "，" + t))
            ];
            const tails = [
                ...tailExtra[star],
                ...(star === 5 ? keepAndThanks : improvements)
            ];
            return [star, [...new Set(leads.flatMap(a =>
                tails.map(b => a + "。" + b + "。")
            ))]];
        })
    );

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
        const history = GM_getValue(COMMENT_HISTORY_KEY, []);
        const used = new Set(Array.isArray(history) ? history : []);
        // 忽略空白和标点进行去重，跨页面及刷新保存历史。
        const available = (comments[star] || [])
            .filter(text => !used.has(normalize(text)));
        if (!available.length) return "";

        const draft = available[Math.floor(Math.random() * available.length)];
        used.add(normalize(draft));
        GM_setValue(COMMENT_HISTORY_KEY, [...used]);
        return draft;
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
        if (!draft) {
            setStatus("当前星级的评语库已用完，请自行填写，不再重复生成。");
            return false;
        }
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
        let filled = 0;
        for (const radios of radioGroups()) {
            if (radios.length !== 2 || radios.some(r => r.checked)) continue;

            // 从最小容器向外查找题目文字；支持同一个大表格里嵌套多道题。
            let scope = radios[0].parentElement || radios[0].closest("tr");
            while (scope && scope !== document.body) {
                if (radios.every(r => scope.contains(r))) {
                    const scoped = [...scope.querySelectorAll("input[type='radio']")].filter(usable);
                    if (scoped.length > 2) break;
                    const question = normalize(visibleText(scope));
                    if (scoped.length === 2 &&
                        /(ai|人工智能).*(内容|技术|辅助)|开发.*智能体|智能体.*开发/.test(question)) {
                        const positives = radios.filter(positiveOption);
                        if (positives.length === 1 && selectRadio(positives[0])) filled++;
                        break;
                    }
                }
                scope = scope.parentElement;
            }
        }
        return filled;
    }

    // 每次运行仅限当前标签页和正常的教务系统会话；不会在其他标签页自动启动。
    const RUN_KEY = "uestc_eval_v22_autorun";
    const WAIT_MS = 12000;
    const MAX_RUN_MS = 60 * 60 * 1000;
    const defaults = { textbook: "original", checks: "original", ai: "yes" };

    function getRun() {
        try {
            const run = JSON.parse(sessionStorage.getItem(RUN_KEY) || "null");
            if (!run || Date.now() - run.startedAt > MAX_RUN_MS) return null;
            return run;
        } catch {
            return null;
        }
    }

    function setRun(run) {
        try {
            sessionStorage.setItem(RUN_KEY, JSON.stringify(run));
            return true;
        } catch {
            setStatus("浏览器阻止了会话存储，无法安全地跨页面自动推进。");
            return false;
        }
    }

    function pauseRun(message) {
        const run = getRun();
        if (run) setRun({ ...run, active: false, pending: null, message });
        setStatus(message);
    }

    function recordsForRun() {
        const run = getRun();
        return Array.isArray(run?.records) ? run.records : readRecords();
    }

    function usable(el) {
        return !!el && el.isConnected && !el.disabled &&
            el.getAttribute("aria-disabled") !== "true" &&
            !el.closest("[hidden]") && el.getClientRects().length > 0;
    }

    function pageType() {
        const path = eamsPath();
        if (path === "/eams/evaluate!search.action") return "stars";
        if (path === "/eams/evaluate!textbookEvalIndex.action" ||
            path === "/eams/evaluate!finishAnswer.action") return "booklist";
        if (path === "/eams/evaluate!textbookEval.action") return "book";
        if (path === "/eams/evaluate!loadQtnaire.action") return "teacher";
        return path.includes("/eams/evaluate") ? "review" : "other";
    }

    function control(selector) {
        const matches = [...document.querySelectorAll(selector)].filter(usable);
        return matches.length === 1 ? matches[0] : null;
    }

    function textbookLinks() {
        return [...document.querySelectorAll("a[onclick]")].filter(el => {
            if (!usable(el) || !el.closest("tr")) return false;
            const text = normalize(visibleText(el));
            const action = el.getAttribute("onclick") || "";
            if (/已评价|已评教|查看结果|修改评价|详情/.test(text)) return false;
            return /textbookEval|evaTextbook(?:\.id|%2eid)/i.test(action) ||
                /^(评价|评教|评教材|教材评价|开始评价|去评价|未评价|未评教)$/.test(text);
        });
    }

    function radioGroups() {
        const groups = new Map();
        const radios = [...document.querySelectorAll("input[type='radio']")]
            .filter(el => usable(el) && !el.closest("#uestc-eval-helper-v2"));
        for (const radio of radios) {
            // 没有 name 的单选框不猜测所属题目，作为单独组处理。
            const key = radio.name || radio;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(radio);
        }
        return [...groups.values()];
    }

    function selectRadio(radio) {
        if (!radio.checked) radio.click();
        return radio.checked;
    }

    function fillTextbook(policy) {
        const groups = radioGroups();
        if (!groups.length) return "未识别教材评价选项，请检查页面。";
        for (const group of groups) {
            if (group.some(radio => radio.checked)) continue;
            if (policy !== "original") return "请完成教材单选题，再继续自动评教。";
            const targets = group.filter(radio => radio.value === "0");
            if (targets.length !== 1 || !selectRadio(targets[0])) {
                return "存在未识别的教材评价选项，请手动选择后继续。";
            }
        }
        return "";
    }

    function setTeacherStars(star) {
        const fields = firstPageStars();
        if (!fields.length) return false;
        for (const field of fields) {
            field.value = String(star);
            field.dispatchEvent(new Event("input", { bubbles: true }));
            field.dispatchEvent(new Event("change", { bubbles: true }));
        }
        return fields.every(field => Number(field.value) === star);
    }

    function fillTeacher(star, config, key = stepKey("teacher")) {
        if (!comments[star]) return "课程星级未识别，请在助手中选择正确课程或星级。";
        if (!setTeacherStars(star)) return "教师评分字段未识别，请手动核对。";

        if (config.checks === "original") {
            const checkboxes = [...document.querySelectorAll("input[type='checkbox']")]
                .filter(el => usable(el) && !el.closest("#uestc-eval-helper-v2"));
            for (const checkbox of checkboxes) {
                if (!checkbox.checked) checkbox.click();
                if (!checkbox.checked) return "有教师复选项未能填写，请手动检查后继续。";
            }
        }

        if (config.ai === "yes") prefillAI();
        if (radioGroups().some(group => !group.some(radio => radio.checked))) {
            return "还有无法自动确定的单选题，请按实际情况回答后继续。";
        }

        const field = document.querySelector("#evaText");
        if (!field) return "未找到教师评语输入框。";
        const value = "value" in field ? field.value : field.textContent;
        // 保留用户输入；若同一个控件跨课程复用，更新上一门由脚本生成的草稿，
        // 不把上一门的评语重复提交给另一门。重新选择档次亦会更新脚本草稿。
        const run = getRun();
        const previous = run?.lastDraft;
        const stale = previous && value === previous.text &&
            (previous.key !== key || previous.star !== star);
        if (!String(value || "").trim() || stale) {
            if (!writeDraft(star, !!stale)) return "评语未生成，请填写后继续。";
            const current = "value" in field ? field.value : field.textContent;
            if (run && !setRun({ ...run, lastDraft: { key, star, text: current } })) {
                return "无法保存当前草稿的运行状态，已停止自动推进。";
            }
        }
        return "";
    }

    // 不以已经填写的星级和评语为页面身份的一部分，避免把填表误判为翻页。
    function stepKey(mode) {
        const path = eamsPath() + location.search;
        if (mode === "teacher") {
            const ids = [...document.querySelectorAll("input[type='hidden']")]
                .filter(el => /(?:^|[._])id$|(?:course|lesson|teacher|qtnaire|evaluate|eva).*id/i.test(el.name || el.id || ""))
                .filter(el => !/token|csrf|starNum/i.test((el.name || "") + " " + (el.id || "")))
                .map(el => (el.name || el.id) + "=" + el.value).sort().join("|");
            return mode + "|" + path + "|" + normalize(teacherContext()) + "|" + ids;
        }
        if (mode === "booklist") {
            return mode + "|" + path + "|" + textbookLinks()
                .map(el => visibleText(el) + ":" + el.getAttribute("onclick")).join("|");
        }
        if (mode === "book") {
            const rows = [...document.querySelectorAll("tr")];
            return mode + "|" + path + "|" + normalize(rows.slice(0, 4).map(visibleText).join(" "));
        }
        return mode + "|" + path;
    }

    // 每个页面状态仅触发一次点击。等待真正的页面/课程变化，不重复点提交。
    function advanceOnce(target, key, message) {
        const run = getRun();
        if (!run?.active || run.pending || !usable(target)) return false;
        const pending = { key, at: Date.now() };
        if (!setRun({ ...run, pending, message })) return false;
        setStatus(message);
        try {
            target.click();
            return true;
        } catch {
            pauseRun("网页按钮触发失败，请手动检查。");
            return false;
        }
    }

    let panel, status, currentMode = "", currentTeacherKey = "", currentField;
    let courseSelect, starSelect, textbookSelect, checksSelect, aiSelect;
    let lastObservedKey = "", lastObservedAt = 0, missingFieldSince = 0;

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

    function select(parent, label, items) {
        const title = document.createElement("label");
        title.textContent = label;
        const el = document.createElement("select");
        for (const [value, text] of items) el.add(new Option(text, value));
        title.append(el);
        parent.append(title);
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

    GM_addStyle(
        "#uestc-eval-helper-v2 {position:fixed;top:12px;right:12px;width:300px;padding:12px;background:#fff;border:1px solid #b8c6df;border-radius:10px;box-shadow:0 5px 18px #0002;color:#243555;z-index:2147483647;font:14px/1.5 Arial,sans-serif;}" +
        "#uestc-eval-helper-v2 strong {display:block;margin-bottom:8px;}" +
        "#uestc-eval-helper-v2 .uestc-help-status {font-size:12px;margin:6px 0;}" +
        "#uestc-eval-helper-v2 label {display:block;font-size:12px;margin-top:6px;}" +
        "#uestc-eval-helper-v2 button,#uestc-eval-helper-v2 select {display:block;width:100%;box-sizing:border-box;margin-top:7px;padding:7px;border:1px solid #9cafd0;background:#f5f8ff;color:#243555;border-radius:6px;}" +
        "#uestc-eval-helper-v2 button {cursor:pointer;}"
    );

    function configFromPanel() {
        return {
            textbook: textbookSelect?.value || defaults.textbook,
            checks: checksSelect?.value || defaults.checks,
            ai: aiSelect?.value || defaults.ai
        };
    }

    function startRun() {
        if (!saveStars()) return false;
        const run = {
            active: true, startedAt: Date.now(), records: readRecords(),
            config: configFromPanel(), pending: null, override: null, message: ""
        };
        if (!setRun(run)) return false;
        setStatus("已保存首页星级，自动评教已开启。");
        return true;
    }

    function showFirstPage() {
        const p = makePanel("UESTC 评教助手 · v2.2.0");
        setStatus("请先逐门打星，再点击开始全自动评教。以下是后续问卷的默认规则，请按实际情况选择。");
        textbookSelect = select(p, "教材单选题", [
            ["original", "原版默认选项（值 0）"], ["manual", "保留已选项，不代填"]
        ]);
        checksSelect = select(p, "教师复选项", [
            ["original", "原版：全部勾选"], ["manual", "保留已选项，不代填"]
        ]);
        aiSelect = select(p, "AI 相关单选题", [
            ["yes", "预选「有／是」"], ["manual", "保留已选项，不代填"]
        ]);
        const existing = getRun();
        if (existing?.config) {
            textbookSelect.value = existing.config.textbook;
            checksSelect.value = existing.config.checks;
            aiSelect.value = existing.config.ai;
        }
        button(p, "保存星级并开始全自动", () => {
            if (!startRun()) return;
            const next = control("input[value='下一步'],button[value='下一步']");
            if (next) advanceOnce(next, stepKey("stars"), "星级已记录，正在进入教材评价。");
            else pauseRun("未找到首页下一步，请使用系统按钮。");
        });
        button(p, "暂停自动评教", () => pauseRun("已暂停，不会自动点击网页按钮。"));
        if (existing?.message && !existing.active) setStatus(existing.message);
    }

    // 使用教务系统原生「下一步」也会启动后续自动流程，星级始终由本人选择。
    document.addEventListener("click", e => {
        if (pageType() !== "stars") return;
        const target = e.target.closest("button,input[type='submit'],input[type='button'],a");
        if (!target || target.closest("#uestc-eval-helper-v2")) return;
        if (String(target.value || visibleText(target)).trim() !== "下一步") return;
        const run = getRun();
        // 助手自身已登记过点击，避免重新启动或清空待跳转状态。
        if (run?.active && run.pending) return;
        if (startRun()) {
            const started = getRun();
            setRun({ ...started, pending: { key: stepKey("stars"), at: Date.now() } });
        }
    }, true);

    function resumeRun(mode) {
        const old = getRun();
        const records = old?.records || readRecords();
        if (!records.length) return setStatus("请先返回首页保存课程星级。");
        let override = null;
        if (mode === "teacher") {
            const star = Number(starSelect?.isConnected ? starSelect.value : "");
            if (Number.isInteger(star) && comments[star]) {
                override = { key: stepKey("teacher"), star };
            }
        }
        if (setRun({
            ...old, active: true, startedAt: old?.startedAt || Date.now(),
            records, config: old?.config || { ...defaults },
            pending: null, override, message: ""
        })) {
            lastObservedAt = Date.now();
            setStatus("正在继续自动评教。");
        }
    }

    function commonButtons(p, mode) {
        button(p, "暂停自动评教", () => pauseRun("已暂停，可修改当前评价后再继续。"));
        button(p, "继续自动评教", () => resumeRun(mode));
    }

    function showTeacherPage(context) {
        const p = makePanel("UESTC 评教助手 · 教师评价");
        const records = recordsForRun();
        const detected = matchCourse(records, context);

        courseSelect = select(p, "对应课程", [
            ["", "未匹配课程：请手动选择"],
            ...records.map((r, i) => [String(i), r.label + " · " + r.star + "星"])
        ]);

        starSelect = select(p, "教师评分和评语档次", [
            ["", "请选择星级"],
            ...[5, 4, 3, 2, 1].map(i => [String(i), i + " 星"])
        ]);

        courseSelect.addEventListener("change", () => {
            const record = courseSelect.value !== "" ? records[Number(courseSelect.value)] : null;
            if (record) starSelect.value = String(record.star);
        });

        button(p, "仅生成当前档次评语", () => {
            const star = Number(starSelect.value);
            if (!comments[star]) return setStatus("请先选择对应星级。");
            if (writeDraft(star, true)) {
                const run = getRun();
                const field = document.querySelector("#evaText");
                const value = "value" in field ? field.value : field.textContent;
                if (run) setRun({ ...run, lastDraft: { key: stepKey("teacher"), star, text: value } });
            }
        });

        commonButtons(p, "teacher");

        if (detected >= 0) {
            courseSelect.value = String(detected);
            starSelect.value = String(records[detected].star);
            setStatus("已匹配课程，评分和评语将使用首页星级。");
        } else {
            setStatus("未能唯一匹配课程，请选定课程或星级后点击继续。");
        }

        const run = getRun();
        if (run?.message && !run.active) setStatus(run.message);
    }

    function showFlowPage(mode) {
        const p = makePanel("UESTC 评教助手 · " + (mode === "booklist" ? "教材列表" : "教材评价"));
        setStatus("自动模式会完成教材评价并进入教师评价。");
        commonButtons(p, mode);
        const run = getRun();
        if (run?.message && !run.active) setStatus(run.message);
    }

    function showReviewPage() {
        const p = makePanel("UESTC 评教助手 · 最终核对");
        setStatus("已停止自动推进。请核对结果并使用教务系统自己的确认/提交按钮。");
        button(p, "关闭助手", () => p.style.display = "none");
    }

    function runStep(mode, key, run) {
        if (mode === "stars") {
            // 首页只有用户主动点击开始才允许自动推进；不循环改动星级。
            return;
        }
        if (mode === "booklist") {
            const links = textbookLinks();
            if (links.length) {
                advanceOnce(links[0], key, "正在进入下一本教材评价。");
                return;
            }
            // 存在未知教材操作时不要跳过剩余教材。
            const unknown = [...document.querySelectorAll("tr a[onclick]")].filter(el =>
                usable(el) && !/已评价|已评教|查看结果|修改评价|详情/.test(normalize(visibleText(el)))
            );
            if (unknown.length) return pauseRun("教材列表还有未识别的操作，请检查后继续。");
            const next = control("input[value='提交，进入教师评教']");
            if (next) advanceOnce(next, key, "教材评价完成，正在进入教师评教。");
            else pauseRun("未找到进入教师评教的按钮。");
            return;
        }
        if (mode === "book") {
            const error = fillTextbook(run.config?.textbook || defaults.textbook);
            if (error) return pauseRun(error);
            const next = control("#sub");
            if (next) advanceOnce(next, key, "教材已填写，正在进入下一项。");
            else pauseRun("未找到教材评价确认按钮。");
            return;
        }
        if (mode === "teacher") {
            if (!document.querySelector("#evaText")) return;
            const records = recordsForRun();
            const detected = matchCourse(records, teacherContext());
            const star = run.override?.key === key ? run.override.star :
                detected >= 0 ? records[detected].star : null;
            if (!star) return pauseRun("未能唯一匹配课程，请在助手内选择星级并继续。");
            const error = fillTeacher(star, { ...defaults, ...run.config }, key);
            if (error) return pauseRun(error);
            const next = control("input[value='下一步']");
            if (next) {
                advanceOnce(next, key, star + " 星评价及评语已填写，正在进入下一门。");
            } else {
                // 原版可能在最后一门点击「确认」。这里交给本人最终核对和确认。
                pauseRun("当前教师评价已填写，未发现下一步。请核对后自行确认或提交。");
            }
        }
    }

    function handlePending(run, key) {
        if (!run?.pending) return false;
        if (run.pending.key === key) {
            if (Date.now() - run.pending.at >= WAIT_MS) {
                pauseRun("页面未在 12 秒内推进，可能需要确认或有校验错误。请检查后继续。");
            } else setStatus(run.message || "等待页面跳转…");
        } else {
            setRun({ ...run, pending: null, override: null, message: "" });
            lastObservedAt = Date.now();
        }
        return true;
    }

    function update() {
        try {
            const mode = pageType();
            const run = getRun();
            if (mode === "other") {
                if (run?.active) pauseRun("已离开评教页面，自动评教停止。");
                panel?.remove();
                panel = null;
                currentMode = "";
                currentTeacherKey = "";
                currentField = null;
                lastObservedKey = "";
                return;
            }

            const field = mode === "teacher" ? document.querySelector("#evaText") : null;
            // AJAX 切页时控件还没加载，给页面足够时间，超时后可人工恢复。
            if (mode === "teacher" && !field) {
                if (currentMode !== "teacher-wait" || !panel?.isConnected) {
                    currentMode = "teacher-wait";
                    missingFieldSince = Date.now();
                    const p = makePanel("UESTC 评教助手 · 教师评价");
                    setStatus("等待教师评价表单加载。");
                    commonButtons(p, "teacher");
                }
                if (run?.active && Date.now() - missingFieldSince >= WAIT_MS) {
                    pauseRun("教师评价表单未能加载，请检查页面后继续。");
                }
                return;
            }
            missingFieldSince = 0;
            const key = stepKey(mode);
            const teacherKey = mode === "teacher" ? key : "";
            const rebuild = currentMode !== mode || !panel?.isConnected ||
                (mode === "teacher" && (currentTeacherKey !== teacherKey || currentField !== field));
            if (rebuild) {
                currentMode = mode;
                currentTeacherKey = teacherKey;
                currentField = field;
                if (mode === "stars") showFirstPage();
                else if (mode === "teacher") showTeacherPage(teacherContext());
                else if (mode === "review") showReviewPage();
                else showFlowPage(mode);
            }

            if (mode === "review") {
                if (run?.active) pauseRun("已到结果或确认页面，请本人手动完成最终提交。");
                return;
            }
            if (!run?.active) return;

            if (key !== lastObservedKey) {
                lastObservedKey = key;
                lastObservedAt = Date.now();
            }

            if (handlePending(run, key)) return;

            if (Date.now() - lastObservedAt < 750) return;
            runStep(mode, key, run);
        } catch (error) {
            console.error("[UESTC Evaluator]", error);
            pauseRun("自动评教出现异常，已暂停；请检查当前页面后继续。");
        }
    }

    update();
    setInterval(update, 750);
})();
