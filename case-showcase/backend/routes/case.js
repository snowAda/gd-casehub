const express = require('express');
const router = express.Router();
const multer = require('multer');
const { uploadFile, deleteFile, sanitize, signUrl } = require('../s3');
const { requireAdmin } = require('../middleware/auth');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 500 * 1024 * 1024 } // 500MB
});

// 把 case_media 挂到 cases 上，并按 sortOrder 排序，附 cover 便捷字段
function attachMedia(db, cases) {
  if (!cases || cases.length === 0) return Promise.resolve(cases);
  const list = Array.isArray(cases) ? cases : [cases];
  const ids = list.map(c => c.id);
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT * FROM case_media WHERE caseId IN (${ids.map(() => '?').join(',')}) ORDER BY caseId, sortOrder ASC`,
      ids,
      (err, rows) => {
        if (err) return reject(err);
        const byCase = {};
        for (const r of rows) {
          (byCase[r.caseId] = byCase[r.caseId] || []).push(r);
        }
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

// 按 mediaMeta（有序）处理案例媒体：保留 existing 项、上传新文件、删除多余项
function applyMedia(db, caseId, mediaMeta, files) {
  return new Promise((resolve, reject) => {
    const meta = Array.isArray(mediaMeta) ? mediaMeta : [];
    db.all('SELECT id, url, cover FROM case_media WHERE caseId = ?', [caseId], (err, rows) => {
      if (err) return reject(err);
      const keptIds = meta.filter(m => m.existing).map(m => m.id);
      const toDelete = rows.filter(r => !keptIds.includes(r.id));
      toDelete.forEach(r => { deleteFile(r.url); if (r.cover) deleteFile(r.cover); });

      const delSql = keptIds.length
        ? `DELETE FROM case_media WHERE caseId = ? AND id NOT IN (${keptIds.map(() => '?').join(',')})`
        : 'DELETE FROM case_media WHERE caseId = ?';
      const delParams = keptIds.length ? [caseId, ...keptIds] : [caseId];
      db.run(delSql, delParams, (e) => {
        if (e) return reject(e);

        let seq = 0;
        const ops = meta.map((item) => new Promise((res, rej) => {
          const sortOrder = seq++;
          if (item.existing) {
            db.run('UPDATE case_media SET sortOrder = ? WHERE id = ? AND caseId = ?',
              [sortOrder, item.id, caseId],
              (er) => er ? rej(er) : res());
            return;
          }
          const file = files.find(f => f.fieldname === item.field);
          if (!file) return rej(new Error(`缺少文件: ${item.field}`));
          const folder = item.type === 'image' ? 'images' : 'videos';
          const key = `cases/${caseId}/${folder}/${Date.now()}-${sanitize(file.originalname)}`;
          uploadFile(key, file.buffer, file.mimetype)
            .then((url) => {
              let coverUrl = '';
              const coverFile = item.coverField ? files.find(f => f.fieldname === item.coverField) : null;
              const step = coverFile
                ? uploadFile(`cases/${caseId}/covers/${Date.now()}-${sanitize(coverFile.originalname)}`, coverFile.buffer, coverFile.mimetype)
                : Promise.resolve('');
              step.then((cov) => {
                coverUrl = cov || '';
                db.run(
                  'INSERT INTO case_media (caseId, type, url, cover, name, description, sortOrder) VALUES (?, ?, ?, ?, ?, ?, ?)',
                  [caseId, item.type, url, coverUrl, item.name || file.originalname, item.description || '', sortOrder],
                  (er) => er ? rej(er) : res()
                );
              }).catch(rej);
            })
            .catch(rej);
        }));

        Promise.all(ops)
          .then(() => attachMedia(db, { id: caseId }))
          .then((result) => resolve(result.media || []))
          .catch(reject);
      });
    });
  });
}

// 删除案例的全部媒体记录并 best-effort 清 S3 对象
function cleanupMedia(db, caseId) {
  return new Promise((resolve) => {
    db.all('SELECT * FROM case_media WHERE caseId = ?', [caseId], (err, rows) => {
      if (err || !rows) return resolve();
      rows.forEach(r => {
        deleteFile(r.url);
        if (r.cover) deleteFile(r.cover);
      });
      db.run('DELETE FROM case_media WHERE caseId = ?', [caseId], () => resolve());
    });
  });
}

// 新增案例
router.post('/add', requireAdmin, upload.any(), (req, res) => {
  const { title, description, categoryId } = req.body;
  let mediaMeta = [];
  try {
    mediaMeta = req.body.mediaMeta ? JSON.parse(req.body.mediaMeta) : [];
  } catch (e) {
    return res.status(400).json({ message: 'mediaMeta 格式错误' });
  }
  const db = req.app.get('db');

  db.run('INSERT INTO cases (title, description, categoryId) VALUES (?, ?, ?)', [title, description, categoryId ? Number(categoryId) : null], function (err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    const caseId = this.lastID;
    if (!mediaMeta.length) {
      return res.json({ message: '案例新增成功', case: { id: caseId, title, description, media: [], cover: '' } });
    }
    applyMedia(db, caseId, mediaMeta, req.files)
      .then((media) => {
        res.json({ message: '案例新增成功', case: { id: caseId, title, description, media, cover: '' } });
      })
      .catch((e) => {
        console.error(e);
        res.status(500).json({ message: '媒体上传失败: ' + e.message });
      });
  });
});

// 获取案例列表
router.get('/list', (req, res) => {
  const db = req.app.get('db');
  db.all('SELECT c.* FROM cases c ORDER BY c.createdAt DESC', (err, cases) => {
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
  });
});

// 获取单个案例
router.get('/:id', (req, res) => {
  const db = req.app.get('db');
  db.get('SELECT c.* FROM cases c WHERE c.id = ?', [req.params.id], (err, caseItem) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (!caseItem) {
      return res.status(404).json({ message: '案例不存在' });
    }
    attachMedia(db, caseItem)
      .then((withMedia) => res.json(withMedia))
      .catch((e) => {
        console.error(e);
        res.status(500).json({ message: '服务器错误' });
      });
  });
});

// 获取渠道关联的案例（按渠道绑定的分类过滤）
router.get('/channel/:channelId', (req, res) => {
  const db = req.app.get('db');

  db.get('SELECT categoryIds FROM channels WHERE id = ?', [req.params.channelId], (err, channel) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (!channel) {
      return res.status(404).json({ message: '渠道不存在' });
    }

    let ids = [];
    try {
      ids = channel.categoryIds ? JSON.parse(channel.categoryIds) : [];
    } catch (e) {
      ids = [];
    }
    ids = Array.isArray(ids) ? ids.map(Number).filter(Boolean) : [];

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

// 更新案例
router.put('/:id', requireAdmin, upload.any(), (req, res) => {
  const { title, description, categoryId } = req.body;
  let mediaMeta = [];
  try {
    mediaMeta = req.body.mediaMeta ? JSON.parse(req.body.mediaMeta) : [];
  } catch (e) {
    return res.status(400).json({ message: 'mediaMeta 格式错误' });
  }
  const db = req.app.get('db');

  db.get('SELECT * FROM cases WHERE id = ?', [req.params.id], (err, caseItem) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (!caseItem) {
      return res.status(404).json({ message: '案例不存在' });
    }

    db.run('UPDATE cases SET title = ?, description = ?, categoryId = ? WHERE id = ?', [title, description, categoryId ? Number(categoryId) : null, req.params.id], function (err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      applyMedia(db, req.params.id, mediaMeta, req.files)
        .then((media) => {
          res.json({ message: '案例更新成功', case: { id: caseItem.id, title, description, media, cover: '' } });
        })
        .catch((e) => {
          console.error(e);
          res.status(500).json({ message: '媒体上传失败: ' + e.message });
        });
    });
  });
});

// 删除案例
router.delete('/:id', requireAdmin, (req, res) => {
  const db = req.app.get('db');
  db.get('SELECT * FROM cases WHERE id = ?', [req.params.id], (err, caseItem) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (!caseItem) {
      return res.status(404).json({ message: '案例不存在' });
    }

    db.run('DELETE FROM channel_cases WHERE caseId = ?', [req.params.id], (err) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      cleanupMedia(db, req.params.id).then(() => {
        db.run('DELETE FROM cases WHERE id = ?', [req.params.id], (err) => {
          if (err) {
            console.error(err);
            return res.status(500).json({ message: '服务器错误' });
          }
          res.json({ message: '案例删除成功' });
        });
      });
    });
  });
});

module.exports = router;
