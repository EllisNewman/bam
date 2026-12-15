# 天台点名簿 · 房间大厅与座签

[桌面大厅](screens/lobby.png) · [手机大厅](screens/mobile-lobby.png) · [手机座签](screens/mobile-seat.png)

## 浏览与建房

参考 [Capcom 对战大厅的条件搜索](https://game.capcom.com/manual/CFC/ja/switch/page/1/2) 和 [怪物猎人按大厅识别号进入的方式](https://game.capcom.com/manual/Multi-Platform/ja/ps5/page/13/4)。本作支持用房间名或 ID 搜索本机服务器的房间列表，选定后确认加入。

![桌面大厅](screens/lobby.png)

- 视口大于 850px 时，左栏常驻建房表单，右栏按行比较。建房卡使用[原创纸飞机插画](../../public/assets/roof/club.svg)和方格纸底。房间图章按 ID 映射，仅用于视觉区分。座位数同时用数字和短条呈现。
- 850px 及以下改成单栏，顶部黄色「建房」打开表单。590px 及以下每间房用两行显示，第一行房名、ID、时间及操作，第二行状态及人数。支持 2、3、4 人上限，单人可直接开始。
- 已保留本人的房间优先，其次是可加入房间，再列其他房间。同组按创建时间倒序。名称和 ID 搜索忽略大小写和首尾空格。筛选「可进入」包含可返回的房间。无匹配可一键清除条件。
- 每 10 秒、重连认证后、F5 或点刷新时请求列表。加入弹窗按 ID 读取最新列表，房间消失或已满会禁用确认。新建或切换房间前显示原桌退出影响。服务端最终决定能否进入。

<img src="screens/mobile-lobby.png" width="320" alt="手机房间列表">
<img src="screens/mobile-seat.png" width="320" alt="手机座签详情">

## 玩家详情

等待中的玩家卡、对局中的本人和其他玩家座签、终局成绩行的姓名区域均可点按。键盘 Tab 聚焦，Enter 或空格打开原生 dialog。关闭按钮、Esc 或点遮罩可关闭。对话框打开时游戏快捷键暂停，网络更新继续。

弹窗展示完整昵称、房主或成员身份、本人标识、在线状态、结算状态、公开得分、手牌数、电脑难度和该座位本局打出的牌。按出牌先后排列，保留相同牌面。离线和已结算可并存。无出牌时显示「尚未出牌」。姓名可换行，历史区域随弹窗滚动。弹窗不提供查看暗牌的入口。

## 组件与协议

- [Rooms](../../public/components/Rooms.js) 管理 Socket 和定时器。[ArtLobby](../../public/art/roof/Lobby.js) 接收 rooms、username、status、loading、refreshing、pending、error，发出 create、join、refresh、back、rename。[筛选模块](../../public/art/lobby.mjs) 不修改原数组。
- [PlayerDetails](../../public/art/roof/PlayerDetails.js) 通过 player 接收公开快照与 seat 序号，默认插槽提供可点击的外观。服务端按玩家对象记录出牌，独立于姓名与聊天记录。参见[协议](../../客户端通信接口.md#大厅与座签)。
- 渲染器入口为 [theme.js](../../public/art/theme.js)，样式在 [lobby.css](../../public/art/roof/lobby.css)、[details.css](../../public/art/roof/details.css)。本轮使用新服务端 `npm run start:server`。

## 验收

本机 Chromium 多会话验证桌面及 855、768、390、320px 宽度。检查多人房间、满房、已开局、搜索及确认、保留座位返回。手机模拟触控验证建房、加入、查看房主实际出牌、关闭详情和结算。等待页查 Bot 难度，终局重开详情。自动测试覆盖重复牌面、同名、变牌、断线、零分结算、Bot 和续局清空。尚未做手机真机测试。
