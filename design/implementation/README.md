# 天台点名簿 · Vue 美术 POC

本地分支 `art/poc`，沿用本地 Vue 3、浏览器 ES 模块、CSS 与 SVG。沿用现有房间及 Socket 协议，无新增运行依赖。设计源稿见 [主设计](../README.md)、[头像](../portraits.md) 和 [TA 方案](../TA.md)。本目录记录实际接入情况，离线原型仍独立保留。

## 运行和实机截图

使用 Node 22，在项目内运行 `npm run start:server`，打开 [首页](http://localhost:3000/) 或 [房间大厅](http://localhost:3000/rooms)。直接打开 design/index.html 只会进入静态样稿。

| 场景 | 桌面 | 手机竖屏 |
| --- | --- | --- |
| 首页 | 共用居中入口 | [320 × 680](screens/home.png) |
| 四人对局 | [1440 × 900](screens/desktop.png) | [390 × 844](screens/mobile.png) |
| 并列终局 | [刷新恢复](screens/desktop-results.png) | [整页](screens/mobile-results.png) |

截图来自本机 Chromium 连接测试服的不同场次。触摸与窗口尺寸由浏览器模拟。首页、大厅、手牌、动作栏和终局使用新外观。等待页保留原有布局。新增的房间浏览、建房和玩家详情见 [大厅与座签](lobby.md)。原设计的飞牌、镜头和粒子仍属备选。现有动效为选择抬起、牌面切换、头像与最新弃牌入场。系统减少动效时关闭这些动画。

## 模块边界

| 模块 | 输入 | 输出或职责 |
| --- | --- | --- |
| [Game](../../public/components/Game.js) | 房间事件、store 快照、组件意图 | 连接、阶段、权限、忙碌状态和命令参数。维护判定与错误历史，静默换序时清掉过时的行内提示。 |
| [HandTiles](../../public/components/HandTiles.js) | hand、selected、enabled、busy | 接收指针并捕获，移动 6px 后预览，固定 data-seat 为命中区。发 toggle(index) 或 sort(from,to)，参数全部从 0 起。 |
| [layout](../../public/art/layout.mjs) | 牌面、区间、座位 | previewNames 预测本人组合，segments 分行，finalGroups 严格消费终局闭区间，placeSeats 只旋转显示方向。均可独立测试。 |
| [ArtBoard](../../public/art/roof/Board.js) | room、roomId、players、round、river、notice、messages、hint、enabled、actions、joined | 默认插槽放 HandTiles，deck 插槽放 DeckPanel。仅发 leave、play、swap、change、judge、settle。只读消息与牌河滚动在本组件内处理。 |
| [NameLayer](../../public/art/roof/Badges.js) | cards 为当前可见副本，provisional 表示拖动或等待确认 | 绘制头像和范围线，pointer-events 为 none。只读，无输入事件。与 Results 复用 Portrait。 |
| [ArtResults](../../public/art/roof/Results.js) | rows、host、joined | rows 为原玩家字段加 seat、rank 和 groups，胜者看 isWinner。只发 again、leave。 |

### 更换外观

1. 换头像或座签时只改 [assets.js](../../public/art/roof/assets.js) 的 studentImage(id) / seatImage(seat)。前者接收学生数字 ID，返回图片 URL。缺图时显示姓名首字。当前 126 个学生使用原创程序绘制的示意图，脸型、发色、发饰仅用于验证辨认和定位。正式素材按 [头像规范](../portraits.md) 交付。背景和四个动物座签在 [assets/roof](../../public/assets/roof/)。
2. 换布局时在 public/art 下另建主题目录，更换 [theme.js](../../public/art/theme.js) 的对应导出和 [index.html](../../public/index.html) 的主题样式入口。保留上表插槽、事件与手牌命中属性。手牌与标注层共用列数、间距和预留高度。若修改 720px 断点，同时更新 Badges.js 的 matchMedia。首页与等待页样式在 entry.css，首页内容在 Home.js。
3. 名册或变牌规则改变后运行 `npm run art:catalog`，提交生成的 [catalog.mjs](../../public/art/catalog.mjs)。其数据只含姓名到 ID 的映射和可变字的下一形态。客户端只预览当前标准模式，正式得分使用服务器判定。扩展判定规则时须同步匹配实现或关闭预览。
4. Game 统一把索引转为协议规定的一基位置。变牌保留选择，第三次选不同牌改为单选。拖动、交换不生成成功文案。已有协议没有请求编号，当前以状态更新、错误或断线解除写入等待。未实现逐动作回执。不要在渲染层重发动作。

## 验证记录

- `npm test` 包含 [美术数据与布局测试](../../tests/art.test.cjs)，覆盖全名册与服务端判定一致性、最长匹配、同名重复、6＋5 跨行、终局区间、1–4 人坐席。类型检查使用 `node node_modules/typescript/bin/tsc --noEmit`。
- 已在 1440 × 900、768 × 900、390 × 844、320 × 680 验证房间内无水平溢出，操作栏在视口内。竖屏上家、对家、下家横排，桌面四边定位。更矮的窗口允许纵向滚动。
- 单人从首页读规则、进入大厅建房，变牌、Esc、Enter 出牌、空格判定、跨行拖动、结算并续局。四个独立会话准备开局，各自整理姓名并结算，检查肖像、并列、刷新恢复、房主续局。另测一名真人添加三名 Bot 的开局与行动。
- 未验证真机 Safari、弱网下的触控及 GPU 性能。后续回归沿用 [项目清单](../../public/README-Vue.md#对局回归清单)。
