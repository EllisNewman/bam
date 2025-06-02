# ブルアカまーじゃん！

使用片假名麻将牌，目标为凑出《碧蓝档案》中出场学生们名字的游戏。

---

# 游戏项目重构说明

## 项目架构

经过重构，项目现在采用模块化的分层架构，将原来单一的 `web-server.ts` 文件拆分为以下结构：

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
npx ts-node src/server.ts

# 使用旧版本（仍可用）
npx ts-node src/web-server.ts
```

### ✨ 重构优势

1. **可维护性**：代码结构清晰，职责明确
2. **可测试性**：游戏逻辑可以独立测试
3. **可扩展性**：添加新功能更容易
4. **复用性**：`GameCore` 可用于其他客户端
5. **团队协作**：不同开发者可专注不同模块

### 🔄 向后兼容

- 原 `web-server.ts` 文件保持不变，可继续使用
- 新旧两套调试配置并存
- 客户端无需任何修改

### 📋 TODO

- [ ] 添加单元测试
- [ ] 添加API文档
- [ ] 优化错误处理
- [ ] 添加日志系统


