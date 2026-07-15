const express = require('express');
const router = express.Router();
const { s3, keyFromUrl } = require('../s3');
const config = require('../config');

// 下载代理：前端请求同源地址，后端用凭证从 S3/R2 取流并以附件形式回传，
// 避免跨域 <a download> 被忽略导致页面跳转。
router.get('/download', (req, res) => {
  const url = req.query.url;
  const key = keyFromUrl(url);
  if (!key) return res.status(400).json({ message: '无效的媒体地址' });

  const obj = s3.getObject({ Bucket: config.s3.bucket, Key: key });
  obj.on('httpHeaders', (statusCode, headers) => {
    if (statusCode >= 400) {
      if (!res.headersSent) res.status(statusCode).end();
      return;
    }
    res.set('Content-Type', headers['content-type'] || 'application/octet-stream');
    const raw = decodeURIComponent(key.split('/').pop());
    res.set('Content-Disposition', `attachment; filename="${raw}"`);
  });
  obj.on('error', (err) => {
    console.error('媒体下载失败:', err.message);
    if (!res.headersSent) res.status(500).json({ message: '下载失败' });
  });
  obj.createReadStream().pipe(res);
});

module.exports = router;
