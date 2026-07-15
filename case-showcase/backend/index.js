const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const config = require('./config');
const path = require('path');
const bcrypt = require('bcryptjs');

// 导入路由
const authRoutes = require('./routes/auth');
const caseRoutes = require('./routes/case');
const mediaRoutes = require('./routes/media');
const channelRoutes = require('./routes/channel');
const shareCodeRoutes = require('./routes/shareCode');
const logRoutes = require('./routes/log');
const partnerRoutes = require('./routes/partner');
const categoryRoutes = require('./routes/category');

// 防御式加列：SQLite 不支持 ADD COLUMN IF NOT EXISTS，先 PRAGMA 检查再 ALTER
function ensureColumns(db, table, columns, done) {
  db.all(`PRAGMA table_info(${table})`, (err, rows) => {
    if (err) {
      console.error('读取表结构失败:', table, err.message);
      return done && done();
    }
    const existing = new Set(rows.map((r) => r.name));
    let pending = columns.length;
    if (pending === 0) return done && done();
    columns.forEach((col) => {
      if (!existing.has(col.name)) {
        db.run(`ALTER TABLE ${table} ADD COLUMN ${col.name} ${col.def}`, (e) => {
          if (e) console.error('迁移列失败:', table, col.name, e.message);
          if (--pending === 0) done && done();
        });
      } else if (--pending === 0) {
        done && done();
      }
    });
  });
}

const app = express();

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (config.enableStaticServe) {
  app.use(config.uploadUrlPrefix, express.static(config.uploadPath));
  app.use(config.coverUrlPrefix, express.static(config.uploadPath));
  console.log(`静态文件服务已启用: ${config.uploadUrlPrefix} -> ${config.uploadPath}`);
  console.log(`静态文件服务已启用: ${config.coverUrlPrefix} -> ${config.uploadPath}`);
}

app.get('/api/config/public', (req, res) => {
  res.json({
    uploadPath: config.uploadPath,
    uploadUrlPrefix: config.uploadUrlPrefix,
    coverUrlPrefix: config.coverUrlPrefix,
    mediaBaseUrl: config.mediaBaseUrl,
    enableStaticServe: config.enableStaticServe
  });
});

// 连接SQLite数据库
const db = new sqlite3.Database(config.databasePath, (err) => {
  if (err) {
    console.error('数据库连接失败:', err);
    process.exit(1);
  }
  console.log('数据库连接成功');
  
  // 创建表
  db.serialize(() => {
    // 用户表
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        password TEXT,
        role TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // 视频表
    db.run(`
      CREATE TABLE IF NOT EXISTS videos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        description TEXT,
        url TEXT,
        cover TEXT,
        size INTEGER,
        duration INTEGER,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // 案例表
    db.run(`
      CREATE TABLE IF NOT EXISTS cases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT,
        description TEXT,
        videoId INTEGER,
        category TEXT,
        viewCount INTEGER DEFAULT 0,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (videoId) REFERENCES videos(id)
      )
    `);
    
    // 渠道表
    db.run(`
      CREATE TABLE IF NOT EXISTS channels (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        description TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // 渠道案例关联表
    db.run(`
      CREATE TABLE IF NOT EXISTS channel_cases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        channelId INTEGER,
        caseId INTEGER,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (channelId) REFERENCES channels(id),
        FOREIGN KEY (caseId) REFERENCES cases(id),
        UNIQUE(channelId, caseId)
      )
    `);

    // 案例媒体表（视频/图片，有序）
    db.run(`
      CREATE TABLE IF NOT EXISTS case_media (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        caseId INTEGER,
        type TEXT,
        url TEXT,
        cover TEXT,
        name TEXT,
        description TEXT,
        sortOrder INTEGER,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (caseId) REFERENCES cases(id)
      )
    `);
    
    // 分享码表
    db.run(`
      CREATE TABLE IF NOT EXISTS share_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT UNIQUE,
        channelId INTEGER,
        validUntil DATETIME,
        maxUses INTEGER,
        usedCount INTEGER DEFAULT 0,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (channelId) REFERENCES channels(id)
      )
    `);
    
    // 日志表
    db.run(`
      CREATE TABLE IF NOT EXISTS logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT,
        caseId INTEGER,
        shareCode TEXT,
        channelId INTEGER,
        ip TEXT,
        userAgent TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (caseId) REFERENCES cases(id),
        FOREIGN KEY (channelId) REFERENCES channels(id)
      )
    `);

    // 案例分类字典表
    db.run(`
      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE,
        description TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 插入默认管理员用户
    db.get('SELECT * FROM users WHERE username = ?', ['admin'], (err, row) => {
      if (!row) {
        const hashedPassword = bcrypt.hashSync('Gdtech@2026', 10);
        db.run('INSERT INTO users (username, password, role) VALUES (?, ?, ?)', ['admin', hashedPassword, 'admin']);
      }
    });

    // 角色/账号体系迁移：友商临时账户 + 行为日志操作人
    ensureColumns(db, 'users', [
      { name: 'expiresAt', def: 'DATETIME' },
      { name: 'allowedChannels', def: 'TEXT' },
      { name: 'createdBy', def: 'INTEGER' },
      { name: 'disabled', def: 'INTEGER DEFAULT 0' },
    ]);
    ensureColumns(db, 'cases', [
      { name: 'categoryId', def: 'INTEGER' },
    ]);
    ensureColumns(db, 'channels', [
      { name: 'categoryIds', def: 'TEXT' },
    ]);
    ensureColumns(db, 'share_codes', [
      { name: 'createdBy', def: 'INTEGER' },
      { name: 'createdByRole', def: 'TEXT' },
    ]);
    ensureColumns(db, 'logs', [
      { name: 'actorId', def: 'INTEGER' },
      { name: 'actorRole', def: 'TEXT' },
      { name: 'actorType', def: 'TEXT' },
      { name: 'detail', def: 'TEXT' },
    ]);
  });
});

// 将数据库对象传递给路由
app.set('db', db);

// 统计数据API
app.get('/api/stats', (req, res) => {
  const db = req.app.get('db');
  
  db.get("SELECT COUNT(*) as count FROM case_media WHERE type = 'video'", (err, videoRow) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    
    db.get('SELECT COUNT(*) as count FROM cases', (err, caseRow) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      
      db.get('SELECT COUNT(*) as count FROM channels', (err, channelRow) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ message: '服务器错误' });
        }
        
        db.get('SELECT COUNT(*) as count FROM share_codes', (err, shareCodeRow) => {
          if (err) {
            console.error(err);
            return res.status(500).json({ message: '服务器错误' });
          }
          
          db.get('SELECT COUNT(*) as count FROM logs', (err, logRow) => {
            if (err) {
              console.error(err);
              return res.status(500).json({ message: '服务器错误' });
            }

            db.get('SELECT COUNT(*) as count FROM categories', (err, categoryRow) => {
              if (err) {
                console.error(err);
                return res.status(500).json({ message: '服务器错误' });
              }

              db.get("SELECT COUNT(*) as count FROM users WHERE role = 'partner'", (err, partnerRow) => {
              if (err) {
                console.error(err);
                return res.status(500).json({ message: '服务器错误' });
              }

              const now = new Date().toISOString();
              db.get(
                "SELECT COUNT(*) as count FROM users WHERE role = 'partner' AND (disabled IS NULL OR disabled = 0) AND (expiresAt IS NULL OR expiresAt > ?)",
                [now],
                (err, partnerActiveRow) => {
                  if (err) {
                    console.error(err);
                    return res.status(500).json({ message: '服务器错误' });
                  }

                  res.json({
                    videoCount: videoRow.count,
                    caseCount: caseRow.count,
                    channelCount: channelRow.count,
                    categoryCount: categoryRow ? categoryRow.count : 0,
                    shareCodeCount: shareCodeRow.count,
                    logCount: logRow.count,
                    partnerCount: partnerRow.count,
                    partnerActiveCount: partnerActiveRow.count
                  });
                }
              );
            });
            });
          });
        });
      });
    });
  });
});

// 路由
app.use('/api/auth', authRoutes);
app.use('/api/case', caseRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/channel', channelRoutes);
app.use('/api/shareCode', shareCodeRoutes);
app.use('/api/log', logRoutes);
app.use('/api/partner', partnerRoutes);
app.use('/api/category', categoryRoutes);

// 启动服务器
app.listen(config.port, () => {
  console.log(`服务器运行在 http://localhost:${config.port}`);
});