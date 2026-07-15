const AWS = require('aws-sdk');
const config = require('./config');

const s3Config = {
  region: config.s3.region,
  accessKeyId: config.s3.accessKeyId,
  secretAccessKey: config.s3.secretAccessKey,
  signatureVersion: 'v4'
};

// S3 兼容服务（R2 / OSS / MinIO）通过 S3_ENDPOINT 指定。
// R2 用虚拟主机式地址（即公开 URL 形式），不加 path-style。
if (config.s3.endpoint) {
  s3Config.endpoint = config.s3.endpoint;
}

const s3 = new AWS.S3(s3Config);
const BUCKET = config.s3.bucket;

function sanitize(name) {
  return String(name || 'file').replace(/[^\w.\-]+/g, '_');
}

// 上传 buffer 到 S3，返回完整对象 URL（data.Location）
async function uploadFile(key, body, mime) {
  const params = {
    Bucket: BUCKET,
    Key: key,
    Body: body,
    ContentType: mime || 'application/octet-stream'
  };
  // AWS S3 用对象 ACL 公开读；S3 兼容(MinIO/R2/OSS)通常靠桶策略，跳过 ACL
  if (!config.s3.endpoint) params.ACL = 'public-read';
  const data = await s3.upload(params).promise();
  return data.Location;
}

// 根据完整 URL 解析对象 key 并删除（best-effort）
async function deleteFile(url) {
  if (!url) return;
  try {
    const key = keyFromUrl(url);
    if (!key) return;
    await s3.deleteObject({ Bucket: BUCKET, Key: key }).promise();
  } catch (err) {
    console.error('删除 S3 对象失败(best-effort):', err.message);
  }
}

// 从完整对象 URL 解析出 key（兼容虚拟主机式 / path-style）
function keyFromUrl(url) {
  if (!url) return '';
  try {
    const u = new URL(url);
    const host = u.hostname;
    if (host.startsWith(`${BUCKET}.`)) {
      return u.pathname.replace(/^\/+/, '');
    }
    const parts = u.pathname.replace(/^\/+/, '').split('/');
    if (parts[0] === BUCKET) return parts.slice(1).join('/');
    return u.pathname.replace(/^\/+/, '');
  } catch (e) {
    return '';
  }
}

// 生成 getObject 预签名 URL（私有 bucket 也能匿名访问，无需公开/CORS）
function getSignedUrl(key, expires = 86400) {
  if (!key) return '';
  return s3.getSignedUrl('getObject', { Bucket: BUCKET, Key: key, Expires: expires });
}

// 把存储的完整 URL 转成预签名 URL（解析不出 key 则原样返回）
function signUrl(url) {
  const key = keyFromUrl(url);
  return key ? getSignedUrl(key) : (url || '');
}

module.exports = { s3, uploadFile, deleteFile, sanitize, keyFromUrl, getSignedUrl, signUrl };
