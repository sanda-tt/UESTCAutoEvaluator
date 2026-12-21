const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname,"UESTC_Evaluator_v2.user.js"),"utf8");
const originalPath = fs.existsSync(path.join(__dirname,"UESTCAutoEvaluator.js"))
    ? path.join(__dirname,"UESTCAutoEvaluator.js") : path.join(__dirname,"original.js");
const original = fs.readFileSync(originalPath,"utf8").replace(/\r\n/g,"\n");

// Assert unchanged original execution paths, not merely equivalent mock behaviour.
const middle = s => s.slice(s.indexOf("    if (textbookSelectPage1.includes(nowurl)"), s.indexOf("    if (teacherCommentPage.includes(nowurl)"));
assert.equal(middle(source),middle(original));
const windowDraw = s => s.slice(s.indexOf("function WindowDraw()"),s.indexOf("function StartEvaluate()"));
assert.equal(windowDraw(source),windowDraw(original).replace("nowurl = location.pathname;","nowurl = getEamsPath();"));
const teacher = s => s.slice(s.indexOf("    if (teacherCommentPage.includes(nowurl)"));
const expectedTeacher = teacher(original).split("\n").flatMap(line =>
    line.includes('document.querySelector("#evaText").textContent') ?
    ["        fillAIQuestions();","        if (!fillCourseComment(now_classname)) return;"] : [line]
).join("\n").replace(
    '        } catch {\n            document.querySelector("input[value=\'确认\']").click();\n        }',
    '        } catch {\n            // 原版末门教师问卷的确认：先退出轮询，再确认，避免回到首页开启下一轮。\n            const confirm = document.querySelector("input[value=\'确认\']");\n            if (confirm) {\n                StopEvaluate();\n                confirm.click();\n            }\n        }'
);
assert.equal(teacher(source), expectedTeacher);
assert.ok(source.includes("setInterval(StartEvaluate, 400)"));
assert.ok(source.includes("setInterval(WindowDraw, 5)"));

const memory = new Map();
const timers = [];
const cleared = [];
let fields=[], rows=[], links=[], radios=[], boxes=[], field=null, buttons={};
const location = {pathname:"/https/token/eams/evaluate!search.action"};
function button() { return { clicks:0,click(){this.clicks++;} }; }
function setPage(route, vpn=true) {
    location.pathname=(vpn?"/https/token":"")+"/eams/"+route;
    fields=[];rows=[];links=[];radios=[];boxes=[];field=null;buttons={};
}
function rating(name, code, star) {
    const cells=[name,code].map(textContent=>({textContent,querySelector(){return null}}));
    const row={textContent:name+" "+code,querySelectorAll(){return cells}};
    return {id:"starNum"+code,value:String(star),closest(){return row}};
}
function radiosPair(name, question) {
    const yes={name,checked:false,labels:[{textContent:"有"}],value:"1",closest(){return null},click(){this.checked=true;no.checked=false;}};
    const no={name,checked:false,labels:[{textContent:"无"}],value:"2",closest(){return null},click(){this.checked=true;yes.checked=false;}};
    const row={textContent:question+" 有 无",contains(){return true},querySelectorAll(){return [yes,no]}};
    yes.parentElement=row;no.parentElement=row;
    return [yes,no];
}
const document={
    body:{},
    querySelectorAll(s){
        if(s==="tr")return rows;
        if(s==="input[type='hidden']")return fields;
        if(s==="a[onclick]")return links;
        if(s==="input[type='radio']")return radios;
        if(s==="input[type='radio'][value='0']")return radios.filter(r=>r.value==="0");
        if(s==="input[type='checkbox']")return boxes;
        return [];
    },
    querySelector(s){return s==="#evaText"?field:buttons[s]||null;}
};
const sandbox={
    location,document,console:{log(){},warn(){}},unsafeWindow:{},
    window:{alert(){},prompt(){return null;}},
    GM_getValue:(k,d)=>memory.has(k)?memory.get(k):d,
    GM_setValue:(k,v)=>memory.set(k,v),
    setInterval(fn,delay){timers.push({fn,delay});return timers.length;},
    clearInterval(id){cleared.push(id)},GM_addStyle(){}
};
vm.createContext(sandbox);
vm.runInContext(source+"\n;globalThis.test = { StartEvaluate, AutoEvaluate, getEamsPath, comments, COMMENT_HISTORY_KEY, STORE_KEY };",sandbox);
const t=sandbox.test;
assert.equal(timers[0].delay,5);
fields=[rating("信号与系统","W0101750",5),rating("概率论与数理统计","D1100735",3)];
const next=button();
buttons["input[value='下一步']"]=next;
t.AutoEvaluate();
assert.equal(timers[1].delay,400);
t.AutoEvaluate();
assert.equal(timers.length,2,"重复点击开始不创建多个轮询");
timers[1].fn();
assert.equal(fields[0].value,"5");
assert.equal(fields[1].value,"3");
assert.equal(next.clicks,1);
assert.equal(memory.get(t.STORE_KEY)[1].star,3);

setPage("evaluate!textbookEvalIndex.action");
const book=button();links=[book];
t.StartEvaluate();assert.equal(book.clicks,1);
setPage("evaluate!finishAnswer.action");
const enterTeacher=button();buttons["input[value='提交，进入教师评教']"]=enterTeacher;
t.StartEvaluate();assert.equal(enterTeacher.clicks,1);
setPage("evaluate!textbookEval.action");
radios=[{value:"0",checked:false},{value:"1",checked:false}];
buttons["#sub"]=button();
t.StartEvaluate();
assert.equal(radios[0].checked,true);
assert.equal(radios[1].checked,false);
assert.equal(buttons["#sub"].clicks,1);

setPage("evaluate!loadQtnaire.action");
rows=[{textContent:"教师评价"},{textContent:"概率论与数理统计 D1100735"}];
fields=[{id:"starNum1",value:"0"}];boxes=[{checked:false}];field={textContent:"",value:""};
radios=[
    ...radiosPair("ai1","课程教学内容是否融入了 AI 相关内容"),
    ...radiosPair("ai2","课程教学过程是否使用AI技术辅助"),
    ...radiosPair("ai3","课程是否开发了智能体")
];
buttons["input[value='下一步']"]=button();
t.StartEvaluate();
assert.equal(fields[0].value,"5"); // exact original teacher questionnaire rating
assert.equal(boxes[0].checked,true);
assert.ok(t.comments[3].includes(field.value));
assert.ok(radios.filter((_,i)=>i%2===0).every(r=>r.checked));
assert.equal(buttons["input[value='下一步']"].clicks,1);
const firstDraft=field.value;
t.StartEvaluate();
assert.equal(field.value,firstDraft);
assert.equal(buttons["input[value='下一步']"].clicks,1);
assert.equal(memory.get(t.COMMENT_HISTORY_KEY).length,1);

setPage("evaluate!loadQtnaire.action",false);
rows=[{textContent:"教师评价"},{textContent:"信号与系统 W0101750"}];
fields=[{id:"starNum1",value:"0"}];field={textContent:"",value:""};
buttons["input[value='确认']"]=button();
buttons["input[value='提交']"]=button();
t.StartEvaluate();
assert.ok(t.comments[5].includes(field.value));
assert.notEqual(field.value,firstDraft);
assert.equal(buttons["input[value='确认']"].clicks,1);
assert.equal(buttons["input[value='提交']"].clicks,0);
assert.ok(cleared.includes(2),"末门确认前停止轮询");
setPage("evaluate!search.action");
fields=[rating("信号与系统","W0101750",5)];
buttons["input[value='下一步']"]=button();
t.StartEvaluate();
assert.equal(buttons["input[value='下一步']"].clicks,0,"完成后返回首页不会再启动新一轮");
// 另一种流程：未经过确认直接返回首页，也要停止。
setPage("evaluate!textbookEvalIndex.action");
buttons["input[value='提交，进入教师评教']"]=button();
t.AutoEvaluate();
t.StartEvaluate();
setPage("evaluate!search.action");
fields=[rating("信号与系统","W0101750",5)];
buttons["input[value='下一步']"]=button();
t.StartEvaluate();
assert.equal(buttons["input[value='下一步']"].clicks,0);
assert.ok(cleared.includes(3));
console.log("PASS: original WindowDraw, textbook branches and teacher progression unchanged; manual stars, real tiered comments, three AI answers, 400ms polling, WebVPN/direct and original final confirmation");
