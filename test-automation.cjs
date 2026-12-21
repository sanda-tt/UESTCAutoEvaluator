const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const source = fs.readFileSync(require("node:path").join(__dirname, "UESTC_Evaluator_v2.user.js"), "utf8")
    .replace(/    update\(\);\s*setInterval\(update, 400\);/, 
        "    globalThis.test = { startRun, getRun, setRun, pauseRun, pageType, stepKey, runStep, advanceOnce, handlePending, update, fillTextbook, fillTeacher, eamsPath, radioGroups };");
const saved = new Map();
const session = new Map();
const location = { pathname: "/https/vpn-token/eams/evaluate!search.action", search: "?language=zh" };
let now = 100000;
let fields = [], rows = [], links = [], radios = [], boxes = [], buttons = {}, field = null;
class El {
    constructor(props = {}) {
        Object.assign(this, { isConnected: true, disabled: false, checked: false, attrs: {}, clicks: 0, value: "", name: "", id: "" }, props);
    }
    getAttribute(k) { return this.attrs[k] || null; }
    getClientRects() { return [1]; }
    closest(s) {
        if (s === "tr") return this.row || null;
        if (s === "label") return this.labelElement || null;
        return null;
    }
    dispatchEvent() {}
    click() {
        this.clicks++;
        if (this.kind === "radio") {
            radios.filter(x => x.name === this.name).forEach(x => x.checked = false);
            this.checked = true;
        }
        if(this.kind === "checkbox") this.checked = !this.checked;
    }
}
const clock = class extends Date { static now() { return now; } };
function query(selector) {
    if (selector === "tr") return rows;
    if (selector === "input[type='hidden']") return fields;
    if (selector === "a[onclick]" || selector === "tr a[onclick]") return links;
    if (selector === "input[type='radio']") return radios;
    if (selector === "input[type='radio'][value='0']") return radios.filter(r => r.value === "0");
    if (selector === "input[type='checkbox']") return boxes;
    if (selector === "#evaText") return field ? [field] : [];
    return buttons[selector] ? [buttons[selector]] : [];
}
const document = { body:{}, addEventListener(){}, querySelectorAll: query, querySelector:s=>query(s)[0] || null };
function load() {
    const sandbox = {
        document, location, Date: clock, Event: class {}, GM_addStyle(){},
        GM_getValue:(k,fallback)=>saved.has(k)?saved.get(k):fallback,
        GM_setValue:(k,v)=>saved.set(k,v),
        sessionStorage:{getItem:k=>session.get(k)||null,setItem:(k,v)=>session.set(k,v)}
    };
    vm.createContext(sandbox);
    vm.runInContext(source,sandbox);
    return sandbox.test;
}
function courseRow(name,star) {
    const row = { innerText:name, querySelectorAll(){return [{innerText:name, querySelector(){return null}}]} };
    return new El({id:"starNum"+name, value:String(star), row});
}
function go(t,path,search="") {
    location.pathname="/https/vpn-token/eams/"+path;
    location.search=search;
    t = load(); // simulate full-page reload
    const run=t.getRun();
    fields=[]; rows=[]; links=[]; radios=[]; boxes=[]; buttons={}; field=null;
    if(run?.pending) t.handlePending(run, t.stepKey(t.pageType()));
    return t;
}
let t=load();
assert.equal(t.pageType(),"stars");
assert.equal(t.getRun(),null);
fields=[courseRow("信号与系统",5),courseRow("概率论与数理统计",3)];
assert.equal(t.startRun(),true);
assert.equal(t.getRun().records[1].star,3);
assert.equal(t.getRun().config.textbook,"original");
assert.equal(t.getRun().config.teacherStars,"original");
// Regression: other same-origin frames share sessionStorage and MUST NOT stop the run.
location.pathname="/https/vpn-token/eams/home.action";
const unrelated=load();
unrelated.update();
assert.equal(t.getRun().active,true);
location.pathname="/https/vpn-token/eams/evaluate.action";
load().update();
assert.equal(t.getRun().active,true);
location.pathname="/https/vpn-token/eams/evaluate!search.action";
const homeNext =new El();
assert.equal(t.advanceOnce(homeNext,t.stepKey("stars"),"next"),true);
assert.equal(t.advanceOnce(homeNext,t.stepKey("stars"),"next"),false);
assert.equal(homeNext.clicks,1);
const initial=t.getRun();
assert.equal(t.handlePending(initial,t.stepKey("stars")),true);
assert.equal(t.getRun().active,true);
now+=12000;
assert.equal(t.handlePending(t.getRun(),t.stepKey("stars")),true);
assert.equal(t.getRun().active,false);
assert.equal(homeNext.clicks,1);
t.setRun({...t.getRun(),active:true,pending:{key:t.stepKey("stars"),at:now}});
assert.equal(fields[1].value,"3");
t=go(t,"evaluate!textbookEvalIndex.action");
assert.equal(t.pageType(),"booklist");
const bookLink=new El({innerText:"教材名称",attrs:{onclick:"originalBookAction()"},row:{}});
links=[bookLink];
t.runStep("booklist",t.stepKey("booklist"),t.getRun());
assert.equal(bookLink.clicks,1);
t=go(t,"evaluate!textbookEval.action","?evaTextbook.id=7");
assert.equal(t.pageType(),"book");
const good=new El({kind:"radio",name:"q1",value:"0"});
const bad=new El({kind:"radio",name:"q1",value:"1"});
radios=[good,bad];
let textbookSubmit = new El();
buttons["#sub"]=textbookSubmit;
t.runStep("book",t.stepKey("book"),t.getRun());
assert.equal(good.checked,true);
assert.equal(textbookSubmit.clicks,1);
t=go(t,"evaluate!finishAnswer.action");
const bookDone=new El();
buttons["input[value='提交，进入教师评教']"]=bookDone;
t.runStep("booklist",t.stepKey("booklist"),t.getRun());
assert.equal(bookDone.clicks,1);
t=go(t,"evaluate!loadQtnaire.action");
rows=[{innerText:"教师评教"},{innerText:"概率论与数理统计"}];
fields=[new El({id:"starNumTeacher",value:"0"})];
boxes=[new El({kind:"checkbox"})];
field=new El({id:"evaText",value:""});
const yes=new El({kind:"radio",name:"ai1",value:"1",labelElement:{innerText:"有"}});
const no=new El({kind:"radio",name:"ai1",value:"0",labelElement:{innerText:"无"}});
const questionRow={innerText:"课程是否使用AI技术辅助 有 无",contains:()=>true,querySelectorAll:()=>[yes,no]};
yes.row=questionRow;no.row=questionRow;
radios=[yes,no];
let teacherNext=new El();
buttons["input[value='下一步']"]=teacherNext;
t.runStep("teacher",t.stepKey("teacher"),t.getRun());
assert.equal(fields[0].value,"5"); // original questionnaire rating; draft follows 3-star course
assert.ok(field.value.length>0);
assert.equal(boxes[0].checked,true);
assert.equal(yes.checked,true);
assert.equal(teacherNext.clicks,1);
const prevDraft=field.value;
const prevKey=t.stepKey("teacher");
rows=[{innerText:"教师评教"},{innerText:"信号与系统"}];
const changedKey=t.stepKey("teacher");
assert.notEqual(changedKey,prevKey);
assert.equal(t.handlePending(t.getRun(),changedKey),true);
assert.equal(t.fillTeacher(5,t.getRun().config,changedKey),"");
assert.notEqual(field.value,prevDraft);
assert.equal(fields[0].value,"5");
t=go(t,"evaluate!loadQtnaire.action");
rows=[{innerText:"教师评教"},{innerText:"未知课程"}];
fields=[new El({id:"starNumTeacher",value:"0"})];
field=new El({value:""});
teacherNext=new El();buttons["input[value='下一步']"]=teacherNext;
t.runStep("teacher",t.stepKey("teacher"),t.getRun());
assert.equal(t.getRun().active,false);
assert.equal(teacherNext.clicks,0);
t.setRun({...t.getRun(),active:true,override:{key:t.stepKey("teacher"),star:2}});
t.runStep("teacher",t.stepKey("teacher"),t.getRun());
assert.equal(fields[0].value,"5");
assert.equal(teacherNext.clicks,1);
t=go(t,"evaluate!loadQtnaire.action");
rows=[{innerText:"教师评教"},{innerText:"信号与系统"}];
fields=[new El({id:"starNumTeacher",value:"0"})];
field=new El({value:""});
let confirm=new El();buttons["input[value='确认']"]=confirm;
t.runStep("teacher",t.stepKey("teacher"),t.getRun());
assert.equal(fields[0].value,"5");
assert.ok(field.value.length>0);
assert.equal(confirm.clicks,1); // original teacher confirmation; never click final 提交
assert.equal(t.getRun().active,false);
console.log("PASS: manual homepage grades preserved; cross-page session; textbook automation; teacher tiers, checkbox/AI filling; pause when course unknown; original downstream selectors and confirmation; other frames do not pause; no duplicate clicks; timeout and stale-draft replacement verified.");
