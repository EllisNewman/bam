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
├── game/                      # 🎮 游戏核心逻辑层
│   ├── GameCore.ts           # 游戏核心逻辑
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

```bash
# 使用新架构
npm run start:server
# 开发热重载
npm run dev:server

# 使用旧版本（仍可用）
npx ts-node src/web-server.ts
```

### 📋 TODO

- [x] 添加游戏规则与房间生命周期测试（Node.js 22，运行 `npm test`）
- [ ] 添加API文档
- [ ] 优化错误处理
- [ ] 添加日志系统




### 模式扩展

新架构通过 `src/scoring/GameMode.ts` 的 GameMode 注入计分规则 scoring 和胜者选择函数 winnerIndices。创建 GameRoom 时可传入模式，续局沿用同一模式。预览和结算共用计分规则，胜者按座位索引返回。默认按最高分并列获胜。

### 人机对局

运行 `npm run start:server` 后打开 http://localhost:3000/rooms 创建房间。房主在等待页点击「＋ 添加 Bot」，选择每个电脑玩家的难度。只有一名真人时可直接开始，有其他真人时需要他们准备。房间最多四个座位，Bot 占用普通座位，默认 3 级。

| 难度 | 决策方式 |
| --- | --- |
| 1 入门 | 随机出牌 |
| 2 简单 | 保留当前已匹配的姓名 |
| 3 普通 | 尝试交换牌序，提高一次得分 |
| 4 困难 | 交换时也考虑变牌 |
| 5 专家 | 允许连续规划多组姓名，逐步提高得分 |

默认策略在没有未结算对手、没有可舍弃的牌、牌堆剩余不超过一张或预览达到 150 分时结算。高等级使用启发式搜索，不保证最优解。

实现 `src/bots/BotStrategy.ts` 的 `plan(view)` 并作为 GameRoom 第五个构造参数注入，即可替换默认的 NameBot。策略同步返回单回合操作数组，索引从 1 开始，交换使用两个字符串。输入仅含自己手牌的副本、公开的回合信息、难度及模拟计分函数。操作通过与真人相同的服务端校验。每回合最多尝试 40 个动作，遇到非法操作、异常或没有结束动作时尝试结算。
