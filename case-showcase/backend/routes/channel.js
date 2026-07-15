const express = require('express');
const router = express.Router();
const { signUrl } = require('../s3');
const { requireAdmin } = require('../middleware/auth');

// 把 case_media 挂到 cases 上（按 sortOrder），附 cover 便捷字段，URL 转预签名
function attachMedia(db, cases) {
  const list = Array.isArray(cases) ? cases : [cases];
  if (!list.length) return Promise.resolve(cases);
  const ids = list.map(c => c.id);
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT * FROM case_media WHERE caseId IN (${ids.map(() => '?').join(',')}) ORDER BY caseId, sortOrder ASC`,
      ids,
      (err, rows) => {
        if (err) return reject(err);
        const byCase = {};
        for (const r of rows) (byCase[r.caseId] = byCase[r.caseId] || []).push(r);
        for (const c of list) {
          const media = (byCase[c.id] || []).map(m => ({
            ...m,
            url: signUrl(m.url),
            cover: m.cover ? signUrl(m.cover) : ''
          }));
          c.media = media;
          const firstImage = media.find(m => m.type === 'image');
          const firstVideo = media.find(m => m.type === 'video');
          c.cover = (firstImage && firstImage.url) || (firstVideo && firstVideo.cover) || (firstVideo && firstVideo.url) || '';
        }
        resolve(Array.isArray(cases) ? list : list[0]);
      }
    );
  });
}

function parseIds(raw) {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.map(Number).filter(Boolean) : [];
  } catch (e) {
    return [];
  }
}

// 新增渠道（按分类，不再逐个关联案例）
router.post('/add', requireAdmin, (req, res) => {
  const { name, description, categoryIds } = req.body;
  const db = req.app.get('db');
  const ids = Array.isArray(categoryIds) ? categoryIds.map(Number).filter(Boolean) : [];

  db.run('INSERT INTO channels (name, description, categoryIds) VALUES (?, ?, ?)',
    [name, description, JSON.stringify(ids)],
    function (err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      const channelId = this.lastID;
      db.get('SELECT * FROM channels WHERE id = ?', [channelId], (err, channel) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ message: '服务器错误' });
        }
        res.json({ message: '渠道新增成功', channel });
      });
    }
  );
});

// 获取渠道列表（含分类与案例数）
router.get('/list', (req, res) => {
  const db = req.app.get('db');

  db.all(`SELECT c.* FROM channels c ORDER BY c.createdAt DESC`, (err, channels) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }

    const enrich = (index) => {
      if (index >= channels.length) {
        res.json(channels);
        return;
      }
      const channel = channels[index];
      const ids = parseIds(channel.categoryIds);
      channel.categoryIds = ids;

      if (!ids.length) {
        channel.caseCount = 0;
        channel.categoryNames = [];
        enrich(index + 1);
        return;
      }

      db.all(
        `SELECT COUNT(*) as count FROM cases WHERE categoryId IN (${ids.map(() => '?').join(',')})`,
        ids,
        (err, row) => {
          if (err) {
            console.error(err);
            return res.status(500).json({ message: '服务器错误' });
          }
          channel.caseCount = row[0].count;

          db.all(`SELECT id, name FROM categories WHERE id IN (${ids.map(() => '?').join(',')})`, ids, (err, cats) => {
            if (err) {
              console.error(err);
              return res.status(500).json({ message: '服务器错误' });
            }
            const byId = {};
            cats.forEach(c => { byId[c.id] = c.name; });
            channel.categoryNames = ids.map(id => byId[id]).filter(Boolean);
            enrich(index + 1);
          });
        }
      );
    };

    enrich(0);
  });
});

// 获取单个渠道（含分类信息）
router.get('/:id', (req, res) => {
  const db = req.app.get('db');

  db.get('SELECT * FROM channels WHERE id = ?', [req.params.id], (err, channel) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (!channel) {
      return res.status(404).json({ message: '渠道不存在' });
    }

    const ids = parseIds(channel.categoryIds);
    channel.categoryIds = ids;

    if (!ids.length) {
      channel.categoryNames = [];
      return res.json(channel);
    }

    db.all(`SELECT id, name FROM categories WHERE id IN (${ids.map(() => '?').join(',')})`, ids, (err, cats) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      const byId = {};
      cats.forEach(c => { byId[c.id] = c.name; });
      channel.categoryNames = ids.map(id => byId[id]).filter(Boolean);
      res.json(channel);
    });
  });
});

// 更新渠道（按分类）
router.put('/:id', requireAdmin, (req, res) => {
  const { name, description, categoryIds } = req.body;
  const db = req.app.get('db');
  const ids = Array.isArray(categoryIds) ? categoryIds.map(Number).filter(Boolean) : [];

  db.get('SELECT * FROM channels WHERE id = ?', [req.params.id], (err, channel) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (!channel) {
      return res.status(404).json({ message: '渠道不存在' });
    }

    db.run('UPDATE channels SET name = ?, description = ?, categoryIds = ? WHERE id = ?',
      [name, description, JSON.stringify(ids), req.params.id],
      function (err) {
        if (err) {
          console.error(err);
          return res.status(500).json({ message: '服务器错误' });
        }
        db.get('SELECT * FROM channels WHERE id = ?', [req.params.id], (err, updatedChannel) => {
          if (err) {
            console.error(err);
            return res.status(500).json({ message: '服务器错误' });
          }
          res.json({ message: '渠道更新成功', channel: updatedChannel });
        });
      }
    );
  });
});

// 删除渠道
router.delete('/:id', requireAdmin, (req, res) => {
  const db = req.app.get('db');

  db.get('SELECT * FROM channels WHERE id = ?', [req.params.id], (err, channel) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (!channel) {
      return res.status(404).json({ message: '渠道不存在' });
    }

    // 清理遗留的渠道-案例关联（旧模型）
    db.run('DELETE FROM channel_cases WHERE channelId = ?', [req.params.id], (err) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      db.run('DELETE FROM channels WHERE id = ?', [req.params.id], (err) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ message: '服务器错误' });
        }
        res.json({ message: '渠道删除成功' });
      });
    });
  });
});

// 获取渠道关联的案例（按分类过滤）
router.get('/:id/cases', (req, res) => {
  const db = req.app.get('db');

  db.get('SELECT categoryIds FROM channels WHERE id = ?', [req.params.id], (err, channel) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (!channel) {
      return res.status(404).json({ message: '渠道不存在' });
    }

    const ids = parseIds(channel.categoryIds);
    if (!ids.length) {
      return res.json([]);
    }

    db.all(
      `SELECT c.* FROM cases c WHERE c.categoryId IN (${ids.map(() => '?').join(',')}) ORDER BY c.createdAt DESC`,
      ids,
      (err, cases) => {
        if (err) {
          console.error(err);
          return res.status(500).json({ message: '服务器错误' });
        }
        attachMedia(db, cases)
          .then((withMedia) => res.json(withMedia))
          .catch((e) => {
            console.error(e);
            res.status(500).json({ message: '服务器错误' });
          });
      }
    );
  });
});

module.exports = router;
