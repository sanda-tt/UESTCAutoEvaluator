# UESTC 评教助手

直接基于 FoxSuzuran 的 1.0 原版修改，保留原版界面、400 ms 轮询、教材评价、教师问卷统一五星和复选框、下一步及确认逻辑，不再使用 v2.2/v2.3 的跨页状态机或暂停面板。

## v2.4.2：原版最小改动

只修改以下四项：

1. 首页星级由学生自己选择，脚本仅记录对应课程和星级。
2. 后续评语按该课程的首页星级生成，五档各有 2,000 条可组合草稿，合计 10,000 条；持久化记录已生成文本，避免重复抽取。
3. 教师问卷中的 AI 相关题识别「有／是」选项并填写。
4. 支持学校 WebVPN 代理路径及原教务系统直连。

## 使用方法

在 Tampermonkey 编辑原先安装的脚本，复制 [UESTC_Evaluator_v2.user.js](./UESTC_Evaluator_v2.user.js) 的完整代码并保存；不要同时启用多个版本。然后刷新教务系统。

- 首页：自己按真实课程体验打星，再点击原版左上角「开始评教」。
- 已在教材或教师评价页面：如果此前已保存首页星级，直接点击原版「开始评教」。
- 按原版逻辑自动处理后续页面；末门教师问卷点击「确认」前自动停止轮询，最终「提交」仍由你操作；流程回到首页时也不会开启下一轮，重复点击开始不会创建多个计时器。如发生整页刷新而原版轮询失效，可再次点击开始。
- 如无法唯一识别某门课程，直接使用四星评语，不再弹窗；请根据教学实际核对评语、教材及 AI 选项。
- 本版保留原版 `unsafeWindow.confirm` 的自动确认行为。

## 测试

```bash
node --check UESTC_Evaluator_v2.user.js
node test-comments.cjs
node test-automation.cjs
```

自动化测试逐字符比对原版教材分支、教师推进逻辑以及原版悬浮窗（仅替换 WebVPN 路径），并模拟手动打星、教材全部完成后进入教师评价、三道 AI 题、分档评语和最终提交未被点击。评语去重及 WebVPN 路径测试通过。未在实际登录的成电教务系统中验证。

## 上游与致谢

- 上游：[FoxSuzuran/UESTCAutoEvaluator](https://github.com/FoxSuzuran/UESTCAutoEvaluator)，MIT 许可证。
- [原版脚本](./UESTCAutoEvaluator.js)保留供对照。原仓库注明主要逻辑来自光爹（kami），并感谢 [UESTC 评教（Greasy Fork）](https://greasyfork.org/zh-CN/scripts/468441) 和 [mrcaidev/uestc-student-grading](https://github.com/mrcaidev/uestc-student-grading)。
