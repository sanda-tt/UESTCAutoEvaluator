// ==UserScript==
// @name         电子科技大学自动评教脚本
// @namespace    https://github.com/FoxSuzuran
// @version      2.4.2
// @description  首页手动打星，原版自动评教流程，按星级生成评语，自动选择 AI 题，支持 WebVPN。
// @author       Suzuran
// @match        https://eams.uestc.edu.cn/eams/*
// @match        https://webvpn.uestc.edu.cn/https/*/eams/*
// @icon         http://picgo.malossov.top/malpicbed/UESTCico.jpg
// @grant        GM_addStyle
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        unsafeWindow
// ==/UserScript==

var mainPage = "https://eams.uestc.edu.cn/eams/evaluate/*";
var tearcherStarPage = "https://eams.uestc.edu.cn/eams/evaluate!search.action";
var textbookSelectPage1 = "https://eams.uestc.edu.cn/eams/evaluate!textbookEvalIndex.action";
var textbookSelectPage2 = "https://eams.uestc.edu.cn/eams/evaluate!finishAnswer.action";
var textbookCommentPage = "https://eams.uestc.edu.cn/eams/evaluate!textbookEval.action?evaTextbook.id";
var teacherCommentPage = "https://eams.uestc.edu.cn/eams/evaluate!loadQtnaire.action";
var nowurl = getEamsPath();
var last_classname = "";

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

// 四项改动所需的辅助函数；不改变原版的教材处理和轮询。
const STORE_KEY = "uestc_evaluator_v2_course_stars";
const normalize = s => String(s || "").normalize("NFKC")
    .replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

function getEamsPath() {
    const path = location.pathname;
    const start = path.indexOf("/eams/");
    return start >= 0 ? path.slice(start) : path;
}

function saveManualStars() {
    const items = [...document.querySelectorAll("input[type='hidden']")]
        .filter(item => item.id.includes("starNum"));
    if (!items.length || items.some(item => !/^[1-5]$/.test(String(item.value)))) {
        return false;
    }

    const records = items.map((item, i) => {
        const row = item.closest("tr") || item.parentElement;
        const cells = row ? [...row.querySelectorAll("td,th")] : [];
        const labels = [...new Set(cells
            .filter(cell => !cell.querySelector("input"))
            .map(cell => (cell.textContent || "").replace(/\s+/g, " ").trim())
            .filter(label => {
                const n = normalize(label);
                return n.length >= 2 && !/^\d+$/.test(n) &&
                    !/^(课程名称|课程|教师姓名|教师|学分|星级|评价|操作|未评价|已评价|评教完成)$/.test(n);
            }))];
        return {
            label: (row?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 200) || "课程 " + (i + 1),
            labels,
            star: Number(item.value)
        };
    });

    GM_setValue(STORE_KEY, records);
    return true;
}

function matchCourseStar(records, classname) {
    const target = normalize(classname);
    if (!target || !Array.isArray(records)) return null;

    // 优先匹配课程代码、课程名称和姓名等唯一的表格单元格信息。
    const labels = records.map(r => [...new Set((r.labels || []).map(normalize))]);
    const counts = new Map();
    labels.forEach(row => row.forEach(label => counts.set(label, (counts.get(label) || 0) + 1)));

    const candidates = labels.flatMap((row, i) => {
        const matched = row.filter(label =>
            label.length >= 3 && counts.get(label) === 1 && target.includes(label));
        return matched.length ? [{ index: i, matched }] : [];
    });
    if (!candidates.length) return null;

    // 有唯一课程代码时优先，否则保留不同课程冲突时的人工确认。
    const codeMatches = candidates.filter(candidate =>
        candidate.matched.some(label => /^[a-z]\d{6,}$/.test(label)));
    const relevant = codeMatches.length ? codeMatches : candidates;
    const stars = [...new Set(relevant.map(candidate => records[candidate.index].star))];
    return stars.length === 1 && comments[stars[0]] ? stars[0] : null;
}

function courseStar(classname) {
    const records = GM_getValue(STORE_KEY, []);
    // 无法匹配首页星级时直接使用四星档次，不弹窗。
    return matchCourseStar(records, classname) ?? 4;
}

let draftClass = "";
let currentDraft = "";

// 轮询时只为当前课程抽取一次，不会每 400 ms 重抽或浪费评语。
function fillCourseComment(classname) {
    const field = document.querySelector("#evaText");
    if (!field) return false;
    if (draftClass !== classname || !currentDraft) {
        const star = courseStar(classname);
        if (!star) return false;
        const draft = draftFor(star);
        if (!draft) return false;
        draftClass = classname;
        currentDraft = draft;
    }
    field.textContent = currentDraft;
    if ("value" in field) field.value = currentDraft;
    return true;
}

// 三个 AI 相关单选题：只选择实际标为「有」或「是」的选项。
function fillAIQuestions() {
    const groups = new Map();
    for (const input of document.querySelectorAll("input[type='radio']")) {
        if (!input.name || input.disabled) continue;
        if (!groups.has(input.name)) groups.set(input.name, []);
        groups.get(input.name).push(input);
    }

    const textOf = el => (el?.textContent || "").trim();
    const isPositive = input => [
        ...[...(input.labels || [])].map(textOf),
        textOf(input.closest("label")),
        input.nextSibling?.textContent,
        textOf(input.parentElement)
    ].some(text => /^(有|是|yes)$/.test(normalize(text)));

    for (const radios of groups.values()) {
        if (radios.length !== 2) continue;

        let scope = radios[0].parentElement || radios[0].closest("tr");
        while (scope && scope !== document.body) {
            if (radios.every(input => scope.contains(input))) {
                const all = scope.querySelectorAll("input[type='radio']");
                if (all.length > 2) break;
                const question = normalize(textOf(scope));
                if (all.length === 2 &&
                    /(ai|人工智能).*(内容|技术|辅助|教学|应用)|开发.*智能体|智能体.*开发/.test(question)) {
                    const positives = radios.filter(isPositive);
                    if (positives.length === 1 && !positives[0].checked) {
                        positives[0].click();
                    }
                    break;
                }
            }
            scope = scope.parentElement;
        }
    }
}

function randomNum(maxNum, minNum = 0) {
    if (maxNum < minNum) {
        let tmp = maxNum;
        maxNum = minNum;
        minNum = tmp;
    }
    return parseInt(Math.random() * (maxNum - minNum) + minNum, 10);
}

unsafeWindow.confirm = function confirm() {
    return true;
}

var evaluateTimer = null;
var hasLeftStarPage = false;

function StopEvaluate() {
    if (evaluateTimer !== null) clearInterval(evaluateTimer);
    evaluateTimer = null;
}

function AutoEvaluate() {
    if (evaluateTimer !== null) return;
    nowurl = getEamsPath();
    if (nowurl.includes("evaluate")) {
        // 首页保留用户手动打星，不再强制覆盖为五星或四星。
        if (tearcherStarPage.includes(getEamsPath()) && !saveManualStars()) {
            window.alert("请先在首页手动为所有课程打星，再点击开始评教。");
            return;
        }
        hasLeftStarPage = !tearcherStarPage.includes(nowurl);
        last_classname = "";
        evaluateTimer = setInterval(StartEvaluate, 400);
    }
}

var begin = setInterval(WindowDraw, 5);

function WindowDraw() {
    nowurl = getEamsPath();
    if (nowurl.includes("evaluate")) {
        // 主题
        var style_btn = 'background:none; color:#9370DB; padding:4px 8px; margin:4px; border:2px solid #9370DB; border-radius:6px; cursor:pointer; text-align:center; text-decoration:none; display:inline-block; font-size:12px; box-shadow: 0 0 10px rgba(0, 0, 0, 0.2);';
        var style_win = 'z-index:998; padding:10px; background-color:#ffebef; box-shadow:0 0 15px rgba(0,0,0,0.3); border-radius:10px; position:fixed; left:10px; top:10px; border:1px solid #C71585; width:180px;';

        // 开始绘制
        var newDiv = document.createElement("div");
        newDiv.id = "controlWindow";
        newDiv.align = "left";
        document.body.appendChild(newDiv);
        GM_addStyle("#controlWindow{" + style_win + "}");

        var header = document.createElement("div");
        header.style.fontSize = "14px";
        header.style.marginBottom = "10px";
        header.style.color = "#C71585";
        header.style.textAlign = "center";
        header.innerHTML = "UESTC Evaluator";
        newDiv.appendChild(header);

        var btnContainer = document.createElement("div");
        btnContainer.style.display = "grid";
        btnContainer.style.gridTemplateColumns = "1fr 1fr";
        btnContainer.style.gap = "4px";
        btnContainer.style.justifyItems = "center";
        newDiv.appendChild(btnContainer);

        var close = document.createElement("button");
        close.id = "close";
        close.innerHTML = "关闭弹窗";
        close.addEventListener("click", function () { document.body.removeChild(document.getElementById("controlWindow")); }, false);
        close.style.cssText = style_btn;
        btnContainer.appendChild(close);

        var score = document.createElement("button");
        score.id = "score";
        score.innerHTML = "开始评教";
        score.addEventListener("click", AutoEvaluate);
        score.style.cssText = style_btn;
        btnContainer.appendChild(score);

        var star = document.createElement("button");
        star.id = "star";
        star.innerHTML = "联系作者";
        star.addEventListener("click", function () { window.open("https://github.com/FoxSuzuran", "_blank"); });
        star.style.cssText = style_btn;
        btnContainer.appendChild(star);

        var open = document.createElement("button");
        open.id = "open";
        open.innerHTML = "项目地址";
        open.addEventListener("click", function () { window.open("https://github.com/FoxSuzuran/UESTCAutoEvaluator", "_blank"); });
        open.style.cssText = style_btn;
        btnContainer.appendChild(open);

        clearInterval(begin);
    }
}

function StartEvaluate() {
    if (evaluateTimer === null) return;
    nowurl = getEamsPath();
    console.log(nowurl);

    // 评教已从首页进入后续阶段，再返回首页代表本轮结束。
    if (!tearcherStarPage.includes(nowurl)) hasLeftStarPage = true;
    else if (hasLeftStarPage) {
        StopEvaluate();
        return;
    }

    if (tearcherStarPage.includes(nowurl)) {
        // 仅记录首页手动星级，原版下一步调用保持不变。
        if (!saveManualStars()) return;
        document.querySelector("input[value='下一步']").click();
    }
    if (textbookSelectPage1.includes(nowurl) || textbookSelectPage2.includes(nowurl)) {
        var items = [...document.querySelectorAll("a[onclick]")];
        if (items.length != 0) {
            items[0].click();
        } else {
            document.querySelector("input[value='提交，进入教师评教']").click();
        }
    }
    if (textbookCommentPage.includes(nowurl)) {
        document
            .querySelectorAll("input[type='radio'][value='0']")
            .forEach(item => (item.checked = true));
        document.querySelector("#sub").click();
    }
    if (teacherCommentPage.includes(nowurl)) {
        var now_classname = document.querySelectorAll("tr")[1].textContent;
        [...document.querySelectorAll("input[type='hidden']")]
            .filter(item => item.id.includes("starNum"))
            .forEach(item => (item.value = "5"));
        document
            .querySelectorAll("input[type='checkbox']")
            .forEach(item => (item.checked = true));
        fillAIQuestions();
        if (!fillCourseComment(now_classname)) return;
        try {
            if (now_classname != last_classname) {
                console.log("click");
                document.querySelector("input[value='下一步']").click();
                last_classname = now_classname;
            }
        } catch {
            // 原版末门教师问卷的确认：先退出轮询，再确认，避免回到首页开启下一轮。
            const confirm = document.querySelector("input[value='确认']");
            if (confirm) {
                StopEvaluate();
                confirm.click();
            }
        }
    }
}
