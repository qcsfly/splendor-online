# 声望宝石 · 联机版 —— 一键部署到 Railway / Render

零外部数据库依赖，纯 Node + WebSocket。免费额度够 2~4 人对战。

## ⚠️ 先知道一件事
免费版 **一段时间无人访问会自动休眠**，下次打开要等约 10~30 秒冷启动。
对战进行中不会断，只是隔很久再开第一下慢一点。介意的话用付费版或自己云服务器常驻。

---

## 方式一：Railway（推荐，最省事）

1. 打开 https://railway.app ，用 GitHub 登录
2. 先把本文件夹传到你的 GitHub（新建一个仓库，把这几个文件传上去）
3. Railway 里 **New Project → Deploy from GitHub repo** → 选这个仓库
4. Railway 自动识别 `railway.json` / `package.json`，开始构建
5. 构建完 → 点服务 → **Settings → Networking → Generate Domain**，得到一个 `xxx.up.railway.app` 网址
6. 你和朋友都打开这个网址 → 创建房间 / 输房间码加入 → 开玩

> 不想连 GitHub？Railway 也支持 **Deploy from template / 本地 CLI**：装 `@railway/cli`，在本文件夹执行 `railway up` 即可。

---

## 方式二：Render

1. 打开 https://render.com ，用 GitHub 登录
2. 代码同样先传 GitHub
3. **New → Web Service** → 选仓库
4. Render 会读到 `render.yaml`，也可手动填：
   - Build Command: `npm install`
   - Start Command: `node server.js`
   - 实例类型：**Free**
5. 创建后拿到 `xxx.onrender.com` 网址，大家打开即用

---

## 本地自己跑（不部署）

```
npm install
node server.js
```
浏览器开 `http://localhost:8080`；同 WiFi 的设备开 `http://<你电脑IP>:8080`。

---

## 文件说明
- `server.js`      服务器（规则引擎 + WebSocket 广播）
- `index.html`     前端页面
- `package.json`   依赖（仅 ws）与启动命令
- `railway.json`   Railway 部署配置
- `render.yaml`    Render 部署配置

## 常见问题
- **连不上 / 一直转圈**：确认部署成功、网址是 https（Railway/Render 默认 https，WebSocket 用 wss 自动适配）
- **进房间后别人看不到**：免费版冷启动中，等十几秒刷新
- **要 https 下混合内容**：页面会自动用 `wss://`，无需改代码
