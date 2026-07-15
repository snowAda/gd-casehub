const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { requireAdmin, requirePartner } = require('../middleware/auth');
const { insertLog, getClientInfo } = require('../logHelper');

function parseChannels(raw) {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(Number) : [];
  } catch (e) {
    return [];
  }
}

function accountStatus(partner) {
  if (partner.disabled === 1) return 'disabled';
  if (partner.expiresAt && new Date(partner.expiresAt) < new Date()) return 'expired';
  return 'active';
}

// 管理员创建友商临时账号
router.post('/create', requireAdmin, (req, res) => {
  const { username, password, expiresAt, allowedChannels } = req.body;
  const db = req.app.get('db');

  if (!username || !password) {
    return res.status(400).json({ message: '用户名和密码必填' });
  }

  const channels = Array.isArray(allowedChannels) ? allowedChannels.map(Number).filter(Boolean) : [];
  if (channels.length === 0) {
    return res.status(400).json({ message: '至少授权一个渠道' });
  }

  db.get('SELECT * FROM users WHERE username = ?', [username], (err, existing) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (existing) {
      return res.status(400).json({ message: '用户名已存在' });
    }

    // 校验授权渠道均存在
    db.all(`SELECT id FROM channels WHERE id IN (${channels.map(() => '?').join(',')})`, channels, (err, rows) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      if (rows.length !== channels.length) {
        return res.status(400).json({ message: '存在无效的授权渠道' });
      }

      const hashedPassword = bcrypt.hashSync(password, 10);
      db.run(
        'INSERT INTO users (username, password, role, expiresAt, allowedChannels, createdBy) VALUES (?, ?, ?, ?, ?, ?)',
        [username, hashedPassword, 'partner', expiresAt || null, JSON.stringify(channels), req.user.id],
        function (err) {
          if (err) {
            console.error(err);
            return res.status(500).json({ message: '服务器错误' });
          }
          const { ip, userAgent } = getClientInfo(req);
          insertLog(db, {
            type: 'accountCreate',
            actorId: req.user.id,
            actorRole: 'admin',
            actorType: 'admin',
            detail: `管理员 ${req.user.username} 创建友商账号 ${username}`,
            ip,
            userAgent
          });
          res.json({ message: '友商账号创建成功', id: this.lastID });
        }
      );
    });
  });
});

// 管理员列出友商账号
router.get('/list', requireAdmin, (req, res) => {
  const db = req.app.get('db');
  db.all(
    `SELECT u.id, u.username, u.expiresAt, u.allowedChannels, u.createdBy, u.disabled, u.createdAt,
            a.username as createdByName
     FROM users u
     LEFT JOIN users a ON u.createdBy = a.id
     WHERE u.role = 'partner'
     ORDER BY u.createdAt DESC`,
    (err, partners) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      const result = partners.map((p) => ({
        id: p.id,
        username: p.username,
        expiresAt: p.expiresAt,
        allowedChannels: parseChannels(p.allowedChannels),
        createdBy: p.createdBy,
        createdByName: p.createdByName,
        disabled: p.disabled === 1,
        status: accountStatus(p),
        createdAt: p.createdAt
      }));
      res.json(result);
    }
  );
});

// 管理员删除友商账号
router.delete('/:id', requireAdmin, (req, res) => {
  const db = req.app.get('db');
  const id = req.params.id;

  db.get('SELECT * FROM users WHERE id = ?', [id], (err, partner) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (!partner || partner.role !== 'partner') {
      return res.status(404).json({ message: '友商账号不存在' });
    }

    db.run('DELETE FROM users WHERE id = ?', [id], (err) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      const { ip, userAgent } = getClientInfo(req);
      insertLog(db, {
        type: 'accountDelete',
        actorId: req.user.id,
        actorRole: 'admin',
        actorType: 'admin',
        detail: `管理员 ${req.user.username} 删除友商账号 ${partner.username}`,
        ip,
        userAgent
      });
      res.json({ message: '友商账号已删除' });
    });
  });
});

// 友商查看自身信息（含授权渠道名称）
router.get('/me', requirePartner, (req, res) => {
  const db = req.app.get('db');
  const channels = req.user.allowedChannels || [];
  db.all(
    `SELECT id, name FROM channels WHERE id IN (${channels.length ? channels.map(() => '?').join(',') : '0'})`,
    channels,
    (err, rows) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      res.json({
        id: req.user.id,
        username: req.user.username,
        expiresAt: req.user.expiresAt,
        allowedChannels: rows
      });
    }
  );
});

// 友商查看自己生成的分享码
router.get('/sharecodes', requirePartner, (req, res) => {
  const db = req.app.get('db');
  db.all(
    `SELECT sc.*, ch.name as channelName
     FROM share_codes sc
     LEFT JOIN channels ch ON sc.channelId = ch.id
     WHERE sc.createdBy = ?
     ORDER BY sc.createdAt DESC`,
    [req.user.id],
    (err, shareCodes) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      res.json(shareCodes);
    }
  );
});

// 友商查看某分享码的使用日志（仅限自己生成的码）
router.get('/logs', requirePartner, (req, res) => {
  const { shareCode } = req.query;
  const db = req.app.get('db');
  if (!shareCode) return res.json([]);
  db.get(
    'SELECT id FROM share_codes WHERE code = ? AND createdBy = ?',
    [shareCode, req.user.id],
    (err, row) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      if (!row) return res.status(403).json({ message: '无权限查看该分享码日志' });
      const query = `
        SELECT l.*, c.title as caseTitle, ch.name as channelName
        FROM logs l
        LEFT JOIN cases c ON l.caseId = c.id
        LEFT JOIN channels ch ON l.channelId = ch.id
        WHERE l.shareCode = ?
        ORDER BY l.createdAt DESC
      `;
      db.all(query, [shareCode], (e, logs) => {
        if (e) {
          console.error(e);
          return res.status(500).json({ message: '服务器错误' });
        }
        res.json(logs);
      });
    }
  );
});

module.exports = router;
