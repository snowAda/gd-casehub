// 统一行为日志写入
function getClientInfo(req) {
  if (!req) return { ip: '', userAgent: '' };
  const ip =
    (req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip'])) ||
    (req.connection && req.connection.remoteAddress) ||
    (req.socket && req.socket.remoteAddress) ||
    '';
  const userAgent = (req.headers && req.headers['user-agent']) || '';
  return { ip: String(ip).split(',')[0].trim(), userAgent: String(userAgent) };
}

function insertLog(db, fields = {}) {
  const {
    type,
    actorId = null,
    actorRole = null,
    actorType = null,
    caseId = null,
    shareCode = null,
    channelId = null,
    detail = null,
    ip = '',
    userAgent = ''
  } = fields;

  db.run(
    `INSERT INTO logs (type, actorId, actorRole, actorType, caseId, shareCode, channelId, detail, ip, userAgent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [type, actorId, actorRole, actorType, caseId, shareCode, channelId, detail, ip, userAgent],
    (err) => {
      if (err) console.error('写入日志失败:', err.message);
    }
  );
}

module.exports = { insertLog, getClientInfo };
