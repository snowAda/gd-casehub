const jwt = require('jsonwebtoken');
const config = require('../config');

// 从请求中取 JWT，验签后查库挂 req.user
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: '未登录或登录已过期' });
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch (e) {
    return res.status(401).json({ message: '登录状态无效，请重新登录' });
  }

  const db = req.app.get('db');
  db.get(
    'SELECT id, username, role, expiresAt, allowedChannels, disabled FROM users WHERE id = ?',
    [payload.id],
    (err, user) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      if (!user) {
        return res.status(401).json({ message: '账号不存在' });
      }
      if (user.disabled === 1) {
        return res.status(403).json({ message: '该账号已被禁用' });
      }
      if (user.role === 'partner' && user.expiresAt && new Date(user.expiresAt) < new Date()) {
        return res.status(403).json({ message: '该临时账号已过期' });
      }

      let allowedChannels = null;
      if (user.allowedChannels) {
        try {
          allowedChannels = JSON.parse(user.allowedChannels);
        } catch (e) {
          allowedChannels = null;
        }
      }

      req.user = {
        id: user.id,
        username: user.username,
        role: user.role,
        expiresAt: user.expiresAt,
        allowedChannels
      };
      next();
    }
  );
}

function requireAuth(req, res, next) {
  authenticate(req, res, next);
}

function requireAdmin(req, res, next) {
  authenticate(req, res, (err) => {
    if (err) return next(err);
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: '需要管理员权限' });
    }
    next();
  });
}

function requirePartner(req, res, next) {
  authenticate(req, res, (err) => {
    if (err) return next(err);
    if (req.user.role !== 'partner') {
      return res.status(403).json({ message: '需要友商账号权限' });
    }
    next();
  });
}

module.exports = { requireAuth, requireAdmin, requirePartner };
