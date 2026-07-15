const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../middleware/auth');

// 新增分类
router.post('/create', requireAdmin, (req, res) => {
  const { name, description } = req.body;
  const db = req.app.get('db');

  if (!name || !name.trim()) {
    return res.status(400).json({ message: '分类名称必填' });
  }

  db.get('SELECT * FROM categories WHERE name = ?', [name.trim()], (err, existing) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (existing) {
      return res.status(400).json({ message: '分类名称已存在' });
    }

    db.run('INSERT INTO categories (name, description) VALUES (?, ?)', [name.trim(), description || ''], function (err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      res.json({ message: '分类创建成功', id: this.lastID });
    });
  });
});

// 分类列表（含案例数）
router.get('/list', requireAdmin, (req, res) => {
  const db = req.app.get('db');
  db.all(
    `SELECT c.*, (SELECT COUNT(*) FROM cases cs WHERE cs.categoryId = c.id) as caseCount
     FROM categories c
     ORDER BY c.createdAt DESC`,
    (err, categories) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      res.json(categories);
    }
  );
});

// 更新分类
router.put('/:id', requireAdmin, (req, res) => {
  const { name, description } = req.body;
  const db = req.app.get('db');

  if (!name || !name.trim()) {
    return res.status(400).json({ message: '分类名称必填' });
  }

  db.get('SELECT * FROM categories WHERE name = ? AND id != ?', [name.trim(), req.params.id], (err, existing) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (existing) {
      return res.status(400).json({ message: '分类名称已存在' });
    }

    db.run('UPDATE categories SET name = ?, description = ? WHERE id = ?',
      [name.trim(), description || '', req.params.id],
      function (err) {
        if (err) {
          console.error(err);
          return res.status(500).json({ message: '服务器错误' });
        }
        if (this.changes === 0) {
          return res.status(404).json({ message: '分类不存在' });
        }
        res.json({ message: '分类更新成功' });
      });
  });
});

// 删除分类（有案例引用时禁止）
router.delete('/:id', requireAdmin, (req, res) => {
  const db = req.app.get('db');

  db.get('SELECT COUNT(*) as count FROM cases WHERE categoryId = ?', [req.params.id], (err, row) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: '服务器错误' });
    }
    if (row.count > 0) {
      return res.status(400).json({ message: '该分类下仍有案例，无法删除' });
    }

    db.run('DELETE FROM categories WHERE id = ?', [req.params.id], function (err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ message: '服务器错误' });
      }
      if (this.changes === 0) {
        return res.status(404).json({ message: '分类不存在' });
      }
      res.json({ message: '分类删除成功' });
    });
  });
});

module.exports = router;
