# ブルアカまーじゃん！

使用片假名麻将牌，目标为凑出《碧蓝档案》中出场学生们名字的游戏。

---

# 游戏项目说明

## 项目架构

项目采用模块化的分层架构，将单一的server拆分为以下结构：

### 📁 项目结构

```
src/
├── server.ts                    # 🚀 服务器启动入口
├── app.ts                      # ⚙️ Express应用配置
├── managers/                   # 📋 管理器层
│   ├── UserSessionManager.ts  # 用户会话管理
│   ├── GameManager.ts         # 游戏房间管理器
│   └── GameRoom.ts           # 游戏房间（网络层）
├── bots/                      # 可替换的回合策略和执行器
├── scoring/                   # 计分及胜者判定
├── rule/                      # 牌面、回合和计分规则
├── game/                      # 🎮 游戏核心逻辑层
│   ├── GameCore.ts           # 游戏核心逻辑
│   ├── DeckSummary.ts        # 按玩家视角推算牌堆候选
│   ├── GameInitializer.ts    # 游戏初始化逻辑
│   └── GameActionHandler.ts  # 游戏动作处理器
├── handlers/                  # 🔧 处理器层
│   ├── socketHandlers.ts     # Socket事件处理
│   └── httpHandlers.ts       # HTTP路由处理
├── types/                     # 📝 类型定义
│   └── index.ts              # 基本类型定义
└── data/                     # 📊 数据文件
    └── students.ts           # 学生数据（保持不变）
```

### 🏗️ 架构设计原则

#### 1. **分离关注点**
- **网络层**（`GameRoom`）：处理Socket连接、消息广播、玩家连接管理
- **游戏逻辑层**（`GameCore`）：处理纯游戏规则、状态管理、回合逻辑
- **业务逻辑层**（`Managers`）：处理用户会话、房间管理等业务逻辑

#### 2. **依赖关系**
```
handlers/ → managers/ → game/
   ↓           ↓         ↓
Socket     GameRoom   GameCore
Events   (网络层)   (游戏逻辑)
```

#### 3. **核心类说明**

**`GameCore`**（游戏核心）：
- 纯游戏逻辑，与网络层无关
- 可以独立测试和复用
- 处理游戏规则、状态变更、回合管理

**`GameRoom`**（游戏房间）：
- 网络层职责：Socket管理、消息广播
- 组合 `GameCore` 来处理游戏逻辑
- 处理玩家连接、断线重连、房间生命周期

**`UserSessionManager`**（用户会话管理）：
- 管理用户会话和Socket绑定
- 处理用户认证、重连等

**`GameManager`**（游戏管理器）：
- 管理所有游戏房间
- 提供房间列表、创建/删除房间等功能

### 🚀 运行方式

#### 开发环境调试

使用VSCode调试配置：

1. **新架构调试**：`Debug Server (New Architecture)`
   - 启动文件：`src/server.ts`
   - 支持热重载和断点调试

2. **旧版本调试**：`Debug Web Server (Legacy)`
   - 启动文件：`src/web-server.ts`
   - 保留原有调试方式

#### 命令行运行

使用 Node.js 22，在项目根目录运行。新 Web 功能使用 `src/server.ts`。`npm start` 是命令行版本，`npm run start:web` 是旧服务端。

```bash
# 使用新架构
npm run start:server
# 开发热重载
npm run dev:server
```

在服务终端按 Ctrl+C 停止。端口示例仅用于启动，不表示已有服务运行。本机默认使用 `http://localhost:3000/rooms`。如端口已占用，macOS 或 Linux 可用 `HOST=0.0.0.0 PORT=43129 npm run start:server` 在局域网启动，其他设备访问 `http://主机局域网IP:43129/rooms`。所有玩家需连接同一实例，重启会清空内存中的对局。仅本机使用时可指定 `HOST=127.0.0.1`。

### 对局操作

在大厅建房，可独自开局、配置 Bot 或等好友准备。首页提供大厅入口和玩法说明。美术分支见 [Vue 美术 POC 实现与验收](design/implementation/README.md)。对局中可拖拽插入手牌或点选两张交换、点击牌堆查看剩余候选、查看全员出牌和本人的判定预览。终局按分数降序展示最终手牌和实际计分区间。具体见 [规则](Rules.md) 与 [界面说明](public/README-Vue.md)。

### 验证与维护

```bash
node node_modules/typescript/bin/tsc --noEmit
npm test
```

自动化测试覆盖回合与排序、牌堆估算、结算与重连、Bot 决策和等待时间。测试使用内存房间，浏览器交互需另行验证。具体步骤见 [前端验收清单](public/README-Vue.md#对局回归清单)。

### 📋 TODO

- [x] 添加游戏规则与房间生命周期测试（Node.js 22，运行 `npm test`）
- [x] [客户端通信接口](客户端通信接口.md) 和 [服务端通信接口](服务端通信接口.md)
- [ ] 优化错误处理
- [ ] 添加日志系统




### 模式扩展

新架构通过 `src/scoring/GameMode.ts` 的 GameMode 注入计分规则 scoring 和胜者选择函数 winnerIndices。创建 GameRoom 时可传入模式，续局沿用同一模式。预览和结算共用计分规则，胜者按座位索引返回。默认按最高分并列获胜。

### 人机对局

运行 `npm run start:server` 后打开 http://localhost:3000/rooms 创建房间。房主在等待页点击「＋ 添加 Bot」，选择每个电脑玩家的难度。只有一名真人时可直接开始，有其他真人时需要他们准备。房间最多四个座位，Bot 占用普通座位，默认 3 级。Bot 从学生名单随机取名并追加 `[BOT]`，同房添加时避免重名。每回合等待 1～3 秒再行动。

| 难度 | 决策方式 |
| --- | --- |
| 1 入门 | 随机出牌 |
| 2 简单 | 保留当前已匹配的姓名 |
| 3 普通 | 尝试交换牌序，提高一次得分 |
| 4 困难 | 交换时也考虑变牌 |
| 5 专家 | 允许连续规划多组姓名，逐步提高得分 |

默认策略在没有未结算对手、没有可舍弃的牌、牌堆剩余不超过一张或预览达到 150 分时结算。高等级使用启发式搜索，不保证最优解。

实现 `src/bots/BotStrategy.ts` 的 `plan(view)` 并作为 GameRoom 第五个构造参数注入，即可替换默认的 NameBot。策略同步返回单回合操作数组，索引从 1 开始，交换使用两个字符串，插入排序使用数字位置 from 和 to。输入仅含自己手牌的副本、公开的回合信息、难度及模拟计分函数。操作通过与真人相同的服务端校验。每回合最多尝试 40 个动作，遇到非法操作、异常或没有结束动作时尝试结算。
