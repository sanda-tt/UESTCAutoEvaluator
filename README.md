# UESTC 评教助手

成电教务系统评教用的用户脚本。新版由学生自己打星，脚本只辅助保存星级、填入可编辑的评语草稿和预选部分选项，不自动提交。

## 安装 v2.0.0

1. 在 Tampermonkey 新建脚本，复制 [UESTC_Evaluator_v2.user.js](./UESTC_Evaluator_v2.user.js) 的全部内容并保存。如果装过旧版，请先停用旧版，避免两个脚本同时运行。
2. 登录教务系统并进入学生评教。脚本匹配校内直连及学校 WebVPN 下对应的教务页面，仍需正常登录。
3. 按实际体验为各门课程打星，然后保存星级并进入下一步。脚本不改星级，也不改变学校对五星课程门数的限制。
4. 在教师评教页，脚本会尝试匹配课程并按星级填写草稿；匹配不明确时，可以手动选择课程或星级。提交前核对并改成符合实际体验的评语。
5. 对能识别、尚未作答的 AI 相关问题，脚本会预选「有」或「是」。请按课程实际情况核对、修改，最后由你手动提交。

## 评语分档示例

| 星级 | 草稿示例 |
| --- | --- |
| 5 星 | 整体教学体验很好，对这门课程比较满意，希望继续保持。 |
| 4 星 | 整体教学体验较好，希望进一步优化教学细节。 |
| 3 星 | 整体教学体验一般，希望进一步改善课程教学效果。 |
| 2 星 | 整体教学体验不太理想，希望针对存在的问题积极改进。 |
| 1 星 | 整体教学体验较差，希望认真听取学生的意见并作出改进。 |

已通过 JavaScript 语法检查；未在真实教务账号下验证页面匹配、选项识别或提交。

## 上游与致谢

- 上游：[FoxSuzuran/UESTCAutoEvaluator](https://github.com/FoxSuzuran/UESTCAutoEvaluator)，MIT 许可证。
- [原版脚本](./UESTCAutoEvaluator.js)保留供对照。原仓库注明主要逻辑来自光爹（kami），并感谢 [UESTC 评教（Greasy Fork）](https://greasyfork.org/zh-CN/scripts/468441) 和 [mrcaidev/uestc-student-grading](https://github.com/mrcaidev/uestc-student-grading)。
