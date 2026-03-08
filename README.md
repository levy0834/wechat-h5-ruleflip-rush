# 老板说反着来（静态 H5 MVP）

一个适合微信群传播的反应挑战小游戏。

一句话：看指令点按钮，但老板会突然改口反着来，你的肌肉记忆会当场背刺你。

## 玩法说明
- 屏幕会持续给出指令：`点红`、`点蓝`、`别点`、`只点一次`、`连点两下`、`按住`、`松手`
- 默认按字面执行
- 当进入“反着来模式”时，规则会反转：
  - `点红 <-> 点蓝`
  - `别点 <-> 点一下`
  - `只点一次 <-> 连点两下`
  - `按住 <-> 松手`
- 任意错误或超时，本局立刻结束
- 结算页会生成随机挑战文案，可一键复制发群挑战

## 本地运行

### 方式 1：直接打开
直接双击 `index.html` 用浏览器打开。

### 方式 2：本地静态服务器（推荐）
```bash
cd /private/tmp/wechat-h5-ruleflip-rush-hQIGjB
python3 -m http.server 8000
```
然后访问：`http://localhost:8000`

## 部署方式
这是零依赖静态项目，可直接部署到任意静态托管平台：
- GitHub Pages
- Vercel Static
- Netlify
- 任意 Nginx 静态目录

只需上传以下文件：
- `index.html`
- `styles.css`
- `game.js`
- `README.md` / `DESIGN.md`（文档可选）

## 主要文件
- `index.html`：页面结构（开始 / 对局 / 结算）
- `styles.css`：移动端优先 UI、动效和反馈
- `game.js`：核心状态机、指令判定、反转机制、计分、称号、分享复制
- `DESIGN.md`：玩法与产品方案
- `AGENTS.md`：后续协作说明

## 可调参数
都集中在 `game.js` 顶部 `CONFIG`：
- `timeBaseMs` / `timeMinMs` / `timeDecayPerClearMs`：节奏速度
- `normalRoundsMin~Max` / `reverseRoundsMin~Max`：反转切换节奏
- `holdMs` / `releaseMinMs` / `tapMaxMs` / `doubleTapWindowMs`：手势判定
- `baseScore` / `reverseBonus` / `maxComboBonus`：得分权重

## 适配说明
- 移动端优先设计，适合微信内 H5 打开
- 不依赖外网资源、无 npm 安装步骤、无构建工具
