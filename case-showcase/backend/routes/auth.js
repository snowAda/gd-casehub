const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const config = require('../config');
const { insertLog, getClientInfo } = require('../logHelper');

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    expiresAt: user.expiresAt || null,
    allowedChannels: user.allowedChannels ? safeParseChannels(user.allowedChannels) : null
  };
}

function safeParseChannels(raw) {
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

// 登录
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  const db = req.app.get('db');

  db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }

    if (!user) {
      return res.status(400).json({ message: '用户名或密码错误' });
    }

    if (user.disabled === 1) {
      return res.status(403).json({ message: '该账号已被禁用' });
    }

    const isMatch = bcrypt.compareSync(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: '用户名或密码错误' });
    }

    // 友商临时账号有效期校验
    if (user.role === 'partner' && user.expiresAt && new Date(user.expiresAt) < new Date()) {
      return res.status(403).json({ message: '该临时账号已过期' });
    }

    const token = jwt.sign({ id: user.id }, config.jwtSecret, { expiresIn: '7d' });

    const { ip, userAgent } = getClientInfo(req);
    insertLog(db, {
      type: 'login',
      actorId: user.id,
      actorRole: user.role,
      actorType: user.role,
      detail: `账号 ${user.username} 登录`,
      ip,
      userAgent
    });

    res.json({ token, user: publicUser(user) });
  });
});

// 退出登录（仅记录日志，token 由前端清除）
router.post('/logout', (req, res) => {
  const db = req.app.get('db');
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  let userId = null;
  let role = null;
  if (token) {
    try {
      const payload = jwt.verify(token, config.jwtSecret);
      userId = payload.id;
      const u = db.get('SELECT role, username FROM users WHERE id = ?', [userId], (err, u) => {
        if (err || !u) return;
        const { ip, userAgent } = getClientInfo(req);
        insertLog(db, {
          type: 'logout',
          actorId: u.id,
          actorRole: u.role,
          actorType: u.role,
          detail: `账号 ${u.username} 退出登录`,
          ip,
          userAgent
        });
      });
    } catch (e) {
      // token 无效，忽略
    }
  }
  res.json({ message: '已退出登录' });
});

// 注册（仅用于初始化管理员账号）
router.post('/register', (req, res) => {
  const { username, password } = req.body;
  const db = req.app.get('db');

  db.get('SELECT * FROM users WHERE username = ?', [username], (err, existingUser) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }

    if (existingUser) {
      return res.status(400).json({ message: '用户名已存在' });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    db.run('INSERT INTO users (username, password, role) VALUES (?, ?, ?)', [username, hashedPassword, 'admin'], (err) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      res.json({ message: '注册成功' });
    });
  });
});

module.exports = router;
