const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../middleware/auth');

// 记录日志（员工端匿名访问，操作人默认为 employee）
// detail 补全：页面访问标明具体案例或渠道，播放/下载标明案例
router.post('/record', (req, res) => {
  const { type, caseId, shareCode, channelId, ip, userAgent } = req.body;
  const db = req.app.get('db');

  const finalize = (detail) => {
    db.run(
      'INSERT INTO logs (type, caseId, shareCode, channelId, ip, userAgent, actorType, detail) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [type, caseId || null, shareCode, channelId || null, ip, userAgent, 'employee', detail || null],
      function (err) {
        if (err) {
          console.error(err);
          return res.status(500).json({ message: '服务器错误' });
        }
        res.json({ message: '日志记录成功' });
      }
    );
  };

  // 页面访问：区分案例详情页 / 渠道案例列表页
  if (type === 'pageView' && caseId) {
    db.get('SELECT title FROM cases WHERE id = ?', [caseId], (err, row) => {
      if (err) return finalize(null);
      finalize(`访问案例详情：${row ? row.title : '未知案例'}`);
    });
    return;
  }
  if (type === 'pageView' && channelId) {
    db.get('SELECT name FROM channels WHERE id = ?', [channelId], (err, row) => {
      if (err) return finalize(null);
      finalize(`访问渠道「${row ? row.name : channelId}」案例列表`);
    });
    return;
  }
  // 播放 / 下载：标明案例
  if ((type === 'videoPlay' || type === 'download') && caseId) {
    db.get('SELECT title FROM cases WHERE id = ?', [caseId], (err, row) => {
      if (err) return finalize(null);
      finalize(`${type === 'videoPlay' ? '播放案例' : '下载案例'}：${row ? row.title : '未知案例'}`);
    });
    return;
  }

  finalize(null);
});

// 获取日志列表（仅管理员）
router.get('/list', requireAdmin, (req, res) => {
  const { type, startDate, endDate, channelId, actorType } = req.query;
  const db = req.app.get('db');
  
  let query = `
    SELECT l.*,
           c.title as caseTitle,
           ch.name as channelName,
           u.username as actorUsername
    FROM logs l
    LEFT JOIN cases c ON l.caseId = c.id
    LEFT JOIN channels ch ON l.channelId = ch.id
    LEFT JOIN users u ON l.actorId = u.id
    WHERE 1=1
  `;
  
  const params = [];
  
  if (type) {
    query += ' AND l.type = ?';
    params.push(type);
  }
  
  if (startDate) {
    query += ' AND l.createdAt >= ?';
    params.push(startDate);
  }
  
  if (endDate) {
    query += ' AND l.createdAt <= ?';
    params.push(endDate);
  }
  
  if (channelId) {
    query += ' AND l.channelId = ?';
    params.push(channelId);
  }

  if (actorType) {
    query += ' AND l.actorType = ?';
    params.push(actorType);
  }

  query += ' ORDER BY l.createdAt DESC';
  
  db.all(query, params, (err, logs) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    res.json(logs);
  });
});

module.exports = router;
