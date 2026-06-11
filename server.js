const express = require('express');
const path = require('path');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'fun-order-secret-key-2026';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 图片上传配置
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('只支持图片文件'));
  }
});

// JWT验证中间件
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: '请先登录' });
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: '登录已过期' });
  }
}

// ====== 认证接口 ======
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const result = await db.query('SELECT * FROM admins WHERE username = $1', [username]);
    if (result.rows.length === 0) return res.status(400).json({ error: '用户名或密码错误' });
    const admin = result.rows[0];
    const valid = await bcrypt.compare(password, admin.password);
    if (!valid) return res.status(400).json({ error: '用户名或密码错误' });
    const token = jwt.sign({ id: admin.id, username: admin.username }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, username: admin.username });
  } catch (err) {
    res.status(500).json({ error: '登录失败' });
  }
});

app.post('/api/change-password', authMiddleware, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    const result = await db.query('SELECT * FROM admins WHERE id = $1', [req.admin.id]);
    const valid = await bcrypt.compare(oldPassword, result.rows[0].password);
    if (!valid) return res.status(400).json({ error: '原密码错误' });
    const hashed = await bcrypt.hash(newPassword, 10);
    await db.query('UPDATE admins SET password = $1 WHERE id = $2', [hashed, req.admin.id]);
    res.json({ message: '密码修改成功' });
  } catch (err) {
    res.status(500).json({ error: '修改失败' });
  }
});

// ====== 分类接口 ======
app.get('/api/categories', async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM categories ORDER BY sort_order');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: '获取分类失败' });
  }
});

app.post('/api/categories', authMiddleware, async (req, res) => {
  try {
    const { name, sort_order } = req.body;
    const result = await db.query('INSERT INTO categories (name, sort_order) VALUES ($1, $2) RETURNING *', [name, sort_order || 0]);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: '添加分类失败' });
  }
});

app.delete('/api/categories/:id', authMiddleware, async (req, res) => {
  try {
    await db.query('DELETE FROM categories WHERE id = $1', [req.params.id]);
    res.json({ message: '删除成功' });
  } catch (err) {
    res.status(500).json({ error: '删除失败' });
  }
});

// ====== 图片上传 ======
app.post('/api/upload', authMiddleware, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: '请选择图片' });
    // 将图片转为base64 data URL存储（简单方案，避免文件系统问题）
    const base64 = req.file.buffer.toString('base64');
    const dataUrl = `data:${req.file.mimetype};base64,${base64}`;
    // 如果图片太大，返回提示
    if (dataUrl.length > 500000) {
      return res.status(400).json({ error: '图片太大，请压缩后上传（建议500KB以内）' });
    }
    res.json({ url: dataUrl });
  } catch (err) {
    res.status(500).json({ error: '上传失败' });
  }
});

// ====== 趣味单接口 ======
// 公开：获取单子列表
app.get('/api/orders', async (req, res) => {
  try {
    const { category_id } = req.query;
    let query = `
      SELECT o.*, c.name as category_name 
      FROM orders o 
      LEFT JOIN categories c ON o.category_id = c.id 
      WHERE o.is_active = TRUE
    `;
    const params = [];
    if (category_id) {
      query += ' AND o.category_id = $1';
      params.push(category_id);
    }
    query += ' ORDER BY o.sort_order, o.created_at DESC';
    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: '获取列表失败' });
  }
});

// 公开：获取单个单子详情
app.get('/api/orders/:id', async (req, res) => {
  try {
    const result = await db.query(`
      SELECT o.*, c.name as category_name 
      FROM orders o 
      LEFT JOIN categories c ON o.category_id = c.id 
      WHERE o.id = $1
    `, [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: '未找到' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: '获取详情失败' });
  }
});

// 管理员：创建单子
app.post('/api/orders', authMiddleware, async (req, res) => {
  try {
    const { title, description, price, category_id, image_url, sort_order } = req.body;
    const result = await db.query(
      'INSERT INTO orders (title, description, price, category_id, image_url, sort_order) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [title, description, price, category_id, image_url, sort_order || 0]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: '创建失败' });
  }
});

// 管理员：更新单子
app.put('/api/orders/:id', authMiddleware, async (req, res) => {
  try {
    const { title, description, price, category_id, image_url, is_active, sort_order } = req.body;
    const result = await db.query(
      `UPDATE orders SET title=COALESCE($1,title), description=COALESCE($2,description), 
       price=COALESCE($3,price), category_id=COALESCE($4,category_id), 
       image_url=COALESCE($5,image_url), is_active=COALESCE($6,is_active),
       sort_order=COALESCE($7,sort_order), updated_at=NOW() 
       WHERE id=$8 RETURNING *`,
      [title, description, price, category_id, image_url, is_active, sort_order, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: '未找到' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: '更新失败' });
  }
});

// 管理员：删除单子
app.delete('/api/orders/:id', authMiddleware, async (req, res) => {
  try {
    await db.query('DELETE FROM orders WHERE id = $1', [req.params.id]);
    res.json({ message: '删除成功' });
  } catch (err) {
    res.status(500).json({ error: '删除失败' });
  }
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🎉 趣味单应用运行在 http://localhost:${PORT}`);
});
