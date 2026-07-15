require('dotenv').config();

function normalizeUrlPrefix(prefix) {
  if (!prefix) return '';
  const trimmed = prefix.trim();
  if (!trimmed) return '';
  return trimmed.startsWith('/') ? trimmed.replace(/\/+$/, '') : `/${trimmed.replace(/\/+$/, '')}`;
}

module.exports = {
  port: process.env.PORT || 3000,
  mongoURI: process.env.MONGO_URI || 'mongodb://localhost:27017/case-showcase',
  jwtSecret: process.env.JWT_SECRET || 'your-secret-key',
  s3: {
    region: process.env.S3_REGION || 'us-east-1',
    bucket: process.env.S3_BUCKET || '',
    accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    endpoint: process.env.S3_ENDPOINT || ''
  },
  uploadPath: process.env.UPLOAD_PATH || '/Users/sam/Downloads/GD',
  uploadUrlPrefix: normalizeUrlPrefix(process.env.UPLOAD_URL_PREFIX || '/videos'),
  coverUrlPrefix: normalizeUrlPrefix(process.env.COVER_URL_PREFIX || '/img'),
  mediaBaseUrl: (process.env.MEDIA_BASE_URL || '').replace(/\/+$/, ''),
  enableStaticServe: process.env.ENABLE_STATIC_SERVE === 'true',
  databasePath: process.env.DATABASE_PATH || './database.db',
  buildMediaUrl(relativePath) {
    if (!relativePath) return '';
    if (/^https?:\/\//i.test(relativePath)) return relativePath;
    const path = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
    return this.mediaBaseUrl ? `${this.mediaBaseUrl}${path}` : path;
  }
};
