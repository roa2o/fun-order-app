const db = require('./index');

async function initDatabase() {
  console.log('初始化数据库...');

  await db.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id SERIAL PRIMARY KEY,
      username VARCHAR(50) UNIQUE NOT NULL,
      password VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      name VARCHAR(50) NOT NULL,
      sort_order INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      title VARCHAR(100) NOT NULL,
      description TEXT,
      price VARCHAR(50),
      category_id INT REFERENCES categories(id),
      image_url TEXT,
      is_active BOOLEAN DEFAULT TRUE,
      sort_order INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const bcrypt = require('bcryptjs');
  const adminExists = await db.query('SELECT id FROM admins WHERE username = $1', ['admin']);
  if (adminExists.rows.length === 0) {
    const hashedPassword = await bcrypt.hash('admin123', 10);
    await db.query('INSERT INTO admins (username, password) VALUES ($1, $2)', ['admin', hashedPassword]);
    console.log('默认管理员已创建: admin / admin123');
  }

  const defaultCategories = [
    { name: '🎮 陪玩', sort: 1 },
    { name: '🎤 唱歌', sort: 2 },
    { name: '😂 整活', sort: 3 },
    { name: '✨ 才艺', sort: 4 },
    { name: '💬 陪聊', sort: 5 },
    { name: '🔥 热门', sort: 6 }
  ];

  for (const cat of defaultCategories) {
    const exists = await db.query('SELECT id FROM categories WHERE name = $1', [cat.name]);
    if (exists.rows.length === 0) {
      await db.query('INSERT INTO categories (name, sort_order) VALUES ($1, $2)', [cat.name, cat.sort]);
    }
  }
  console.log('数据库初始化完成！');
}

initDatabase().catch(console.error);
