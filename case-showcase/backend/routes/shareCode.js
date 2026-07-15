const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { insertLog, getClientInfo } = require('../logHelper');

// 生成分享码
router.post('/generate', requireAuth, (req, res) => {
  const { channelId, validUntil, maxUses } = req.body;
  const db = req.app.get('db');

  const cid = Number(channelId);
  if (!cid) {
    return res.status(400).json({ message: '请选择关联渠道' });
  }

  // 友商仅能给自己被授权的渠道生成分享码
  if (req.user.role === 'partner') {
    const allowed = req.user.allowedChannels || [];
    if (!allowed.includes(cid)) {
      return res.status(403).json({ message: '无权限为该渠道生成分享码' });
    }
  }

  // 友商账号有效期约束：分享码有效期不得超过友商账号自身有效期
  if (req.user.role === 'partner' && req.user.expiresAt) {
    const accountExpire = new Date(req.user.expiresAt);
    if (!validUntil || new Date(validUntil) > accountExpire) {
      const pad = (n) => String(n).padStart(2, '0');
      const limit = `${accountExpire.getFullYear()}-${pad(accountExpire.getMonth() + 1)}-${pad(accountExpire.getDate())} ${pad(accountExpire.getHours())}:${pad(accountExpire.getMinutes())}:${pad(accountExpire.getSeconds())}`;
      return res.status(400).json({
        message: `分享码有效期不能超过友商账号有效期（${limit}）`
      });
    }
  }

  // 生成随机分享码
  const code = Math.random().toString(36).substring(2, 10).toUpperCase();

  db.run(
    'INSERT INTO share_codes (code, channelId, validUntil, maxUses, usedCount, createdBy, createdByRole) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [code, cid, validUntil, maxUses, 0, req.user.id, req.user.role],
    function (err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }

      const { ip, userAgent } = getClientInfo(req);
      insertLog(db, {
        type: 'shareCodeGenerate',
        actorId: req.user.id,
        actorRole: req.user.role,
        actorType: req.user.role,
        shareCode: code,
        channelId: cid,
        detail: `${req.user.role === 'partner' ? '友商' : '管理员'} ${req.user.username} 生成分享码`,
        ip,
        userAgent
      });

      db.get(
        `SELECT sc.*, ch.name as channelName
         FROM share_codes sc
         LEFT JOIN channels ch ON sc.channelId = ch.id
         WHERE sc.id = ?`,
        [this.lastID],
        (err, shareCode) => {
          if (err) {
            console.error(err);
            return res.status(500).json({ message: '服务器错误' });
          }
          res.json({ message: '分享码生成成功', shareCode });
        }
      );
    }
  );
});

// 获取分享码列表（管理员全量，友商仅本人）
router.get('/list', requireAuth, (req, res) => {
  const db = req.app.get('db');

  let sql = `
    SELECT sc.*, ch.name as channelName
    FROM share_codes sc
    LEFT JOIN channels ch ON sc.channelId = ch.id
  `;
  const params = [];
  if (req.user.role === 'partner') {
    sql += ' WHERE sc.createdBy = ?';
    params.push(req.user.id);
  }
  sql += ' ORDER BY sc.createdAt DESC';

  db.all(sql, params, (err, shareCodes) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    res.json(shareCodes);
  });
});

// 验证分享码（员工匿名访问，保持开放）
router.post('/verify', (req, res) => {
  const { code } = req.body;
  const db = req.app.get('db');

  db.get('SELECT * FROM share_codes WHERE code = ?', [code], (err, shareCode) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }

    if (!shareCode) {
      return res.status(400).json({ message: '分享码不存在' });
    }
    if (new Date(shareCode.validUntil) < new Date()) {
      return res.status(400).json({ message: '分享码已过期' });
    }
    if (shareCode.usedCount >= shareCode.maxUses) {
      return res.status(400).json({ message: '分享码已达到最大使用次数' });
    }

    // 增加使用次数
    db.run('UPDATE share_codes SET usedCount = usedCount + 1 WHERE id = ?', [shareCode.id], (err) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }

      const { ip, userAgent } = getClientInfo(req);
      insertLog(db, {
        type: 'shareCodeVerify',
        actorId: null,
        actorRole: null,
        actorType: 'employee',
        shareCode: shareCode.code,
        channelId: shareCode.channelId,
        detail: '员工通过分享码访问',
        ip,
        userAgent
      });

      db.get(
        `SELECT sc.*, ch.name as channelName
         FROM share_codes sc
         LEFT JOIN channels ch ON sc.channelId = ch.id
         WHERE sc.id = ?`,
        [shareCode.id],
        (err, updatedShareCode) => {
          if (err) {
            console.error(err);
            return res.status(500).json({ message: '服务器错误' });
          }
          res.json({ message: '分享码验证成功', shareCode: updatedShareCode });
        }
      );
    });
  });
});

// 删除分享码（管理员删任意，友商仅删本人）
router.delete('/:id', requireAuth, (req, res) => {
  const db = req.app.get('db');

  db.get('SELECT * FROM share_codes WHERE id = ?', [req.params.id], (err, shareCode) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (!shareCode) {
      return res.status(404).json({ message: '分享码不存在' });
    }
    if (req.user.role === 'partner' && shareCode.createdBy !== req.user.id) {
      return res.status(403).json({ message: '无权限删除该分享码' });
    }

    db.run('DELETE FROM share_codes WHERE id = ?', [req.params.id], (err) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      res.json({ message: '分享码删除成功' });
    });
  });
});

module.exports = router;
