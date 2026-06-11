# 趣味单 - 电竞俱乐部趣味单H5应用

## 功能
- 🌟 **单子墙**：顾客直接打开浏览，支持分类筛选，瀑布流卡片展示
- ➕ **发布管理**：管理员登录后可发布、编辑、删除趣味单
- 📂 **分类管理**：可自定义分类标签
- 🖼️ **配图上传**：支持上传配图让单子更吸引人

## 部署到 Render

1. 把代码推到 GitHub 仓库
2. 在 Render 创建 Web Service，连接仓库
3. 设置环境变量：
   - `DATABASE_URL` = 你的 Neon PostgreSQL 连接字符串
   - `JWT_SECRET` = 自定义密钥（可选，有默认值）
4. Build Command: `npm install`
5. Start Command: `node db/init.js && node server.js`
6. 首次部署后数据库会自动初始化

## 默认管理员
- 用户名：admin
- 密码：admin123
- ⚠️ 首次登录后请立即修改密码

## 数据库
使用 Neon PostgreSQL，数据持久化存储，不会丢失。
