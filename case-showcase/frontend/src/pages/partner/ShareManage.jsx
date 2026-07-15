import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import PartnerSidebar from '../../components/PartnerSidebar';
import { apiUrl, authHeaders, formatDateTime } from '../../config';

const logTypeLabel = (type) => {
  switch (type) {
    case 'pageView': return '页面访问';
    case 'videoPlay': return '视频播放';
    case 'download': return '视频下载';
    case 'login': return '登录';
    case 'logout': return '退出登录';
    case 'shareCodeVerify': return '验证分享码';
    case 'accountCreate': return '创建账号';
    case 'accountDelete': return '删除账号';
    default: return type;
  }
};

const ShareManage = () => {
  const [me, setMe] = useState(null);
  const [shareCodes, setShareCodes] = useState([]);
  const [selectedCode, setSelectedCode] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [logLoading, setLogLoading] = useState(false);
  const [error, setError] = useState('');
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [formData, setFormData] = useState({ channelId: '', validUntil: '', maxUses: '' });
  const [generating, setGenerating] = useState(false);
  const navigate = useNavigate();

  const fetchShareCodes = async () => {
    const res = await fetch(apiUrl('/api/partner/sharecodes'), { headers: authHeaders(localStorage.getItem('partnerToken')) });
    if (res.ok) {
      const sc = await res.json();
      setShareCodes(sc);
      return sc;
    }
    return [];
  };

  const selectCode = async (code) => {
    setSelectedCode(code);
    setLogLoading(true);
    try {
      const res = await fetch(apiUrl(`/api/partner/logs?shareCode=${encodeURIComponent(code)}`), { headers: authHeaders(localStorage.getItem('partnerToken')) });
      if (res.ok) setLogs(await res.json());
    } catch (err) {
      console.error('获取日志失败:', err);
    } finally {
      setLogLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('partnerToken');
    if (!token) {
      navigate('/partner/login');
      return;
    }

    const fetchData = async () => {
      try {
        const meResponse = await fetch(apiUrl('/api/partner/me'), { headers: authHeaders(token) });
        if (meResponse.status === 401) {
          localStorage.removeItem('partnerToken');
          navigate('/partner/login');
          return;
        }
        if (meResponse.ok) setMe(await meResponse.json());

        const sc = await fetchShareCodes();
        if (sc.length) await selectCode(sc[0].code);
      } catch (err) {
        console.error('获取数据失败:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [navigate]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');
    setGenerating(true);
    try {
      const response = await fetch(apiUrl('/api/shareCode/generate'), {
        method: 'POST',
        headers: authHeaders(localStorage.getItem('partnerToken')),
        body: JSON.stringify({
          ...formData,
          channelId: Number(formData.channelId),
          maxUses: Number(formData.maxUses)
        }),
      });
      const data = await response.json();
      if (response.ok) {
        setShowGenerateModal(false);
        setFormData({ channelId: '', validUntil: '', maxUses: '' });
        const sc = await fetchShareCodes();
        if (sc.length && !selectedCode) await selectCode(sc[0].code);
      } else {
        setError(data.message || '生成失败');
      }
    } catch (err) {
      console.error('生成分享码失败:', err);
      setError('服务器错误');
    } finally {
      setGenerating(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch(apiUrl('/api/auth/logout'), { method: 'POST', headers: authHeaders(localStorage.getItem('partnerToken')) });
    } catch (e) { /* 忽略 */ }
    localStorage.removeItem('partnerToken');
    navigate('/partner/login');
  };

  const channels = me?.allowedChannels || [];
  const maxValidUntil = me?.expiresAt
    ? me.expiresAt.replace(' ', 'T').slice(0, 16)
    : undefined;

  return (
    <div className="min-h-screen bg-background">
      <div className="flex">
        <PartnerSidebar me={me} onLogout={handleLogout} current="share" />

        <main className="ml-64 flex-1 p-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-text">分享管理</h2>
            <button onClick={() => { setError(''); setShowGenerateModal(true); }}
              className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors">
              生成分享码
            </button>
          </div>
          {error && (
            <div className="bg-red-100 text-red-700 p-3 rounded-md mb-4">{error}</div>
          )}

          {loading ? (
            <div className="text-center py-8 text-text-secondary">加载中...</div>
          ) : (
            <>
              <div className="bg-card rounded-lg shadow-md p-6 mb-6">
                <h3 className="text-lg font-semibold text-text mb-4">分享码列表</h3>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-gray-100">
                        <th className="px-4 py-2 text-left">分享码</th>
                        <th className="px-4 py-2 text-left">关联渠道</th>
                        <th className="px-4 py-2 text-left">有效期</th>
                        <th className="px-4 py-2 text-left">最大使用次数</th>
                        <th className="px-4 py-2 text-left">已使用次数</th>
                        <th className="px-4 py-2 text-left">创建时间</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shareCodes.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-6 text-center text-text-secondary">暂无分享码</td>
                        </tr>
                      ) : (
                        shareCodes.map((sc) => (
                          <tr
                            key={sc.id}
                            onClick={() => selectCode(sc.code)}
                            className={`border-b cursor-pointer transition-colors ${selectedCode === sc.code ? 'bg-blue-50' : 'hover:bg-gray-50'}`}
                          >
                            <td className="px-4 py-2 font-mono">{sc.code}</td>
                            <td className="px-4 py-2">{sc.channelName || '-'}</td>
                            <td className="px-4 py-2">{sc.validUntil ? formatDateTime(sc.validUntil) : '-'}</td>
                            <td className="px-4 py-2">{sc.maxUses}</td>
                            <td className="px-4 py-2">{sc.usedCount}</td>
                            <td className="px-4 py-2">{sc.createdAt ? formatDateTime(sc.createdAt) : '-'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-card rounded-lg shadow-md p-6">
                <h3 className="text-lg font-semibold text-text mb-4">
                  使用日志{selectedCode ? `（${selectedCode}）` : ''}
                </h3>
                {!selectedCode ? (
                  <div className="text-center py-8 text-text-secondary">请选择上方分享码查看日志</div>
                ) : logLoading ? (
                  <div className="text-center py-8 text-text-secondary">加载中...</div>
                ) : logs.length === 0 ? (
                  <div className="text-center py-8 text-text-secondary">该分享码暂无使用日志</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-gray-100">
                          <th className="px-4 py-2 text-left">时间</th>
                          <th className="px-4 py-2 text-left">类型</th>
                          <th className="px-4 py-2 text-left">案例</th>
                          <th className="px-4 py-2 text-left">渠道</th>
                        </tr>
                      </thead>
                      <tbody>
                        {logs.map((log) => (
                          <tr key={log.id} className="border-b">
                            <td className="px-4 py-2">{log.createdAt ? formatDateTime(log.createdAt) : '-'}</td>
                            <td className="px-4 py-2">{logTypeLabel(log.type)}</td>
                            <td className="px-4 py-2">{log.caseTitle || '-'}</td>
                            <td className="px-4 py-2">{log.channelName || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}

          {showGenerateModal && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
              <div className="bg-card rounded-lg shadow-lg p-6 w-full max-w-2xl">
                <h3 className="text-xl font-bold text-text mb-4">生成分享码（分享给公司员工）</h3>
                <form onSubmit={handleGenerate}>
                  <div className="mb-4">
                    <label className="block text-text-secondary mb-2">关联渠道（仅限被授权渠道）</label>
                    <select name="channelId" value={formData.channelId} onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" required>
                      <option value="">请选择渠道</option>
                      {channels.map((channel) => (
                        <option key={channel.id} value={channel.id}>{channel.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="mb-4">
                    <label className="block text-text-secondary mb-2">有效期{maxValidUntil ? `（不超过账号有效期 ${maxValidUntil.replace('T', ' ')}）` : ''}</label>
                    <input type="datetime-local" name="validUntil" value={formData.validUntil} onChange={handleInputChange}
                      max={maxValidUntil}
                      className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" required />
                  </div>
                  <div className="mb-6">
                    <label className="block text-text-secondary mb-2">最大使用次数</label>
                    <input type="number" name="maxUses" value={formData.maxUses} onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" min="1" required />
                  </div>
                  <div className="flex justify-end space-x-4">
                    <button type="button" onClick={() => setShowGenerateModal(false)}
                      className="px-4 py-2 border border-border rounded-md hover:bg-gray-100 transition-colors">取消</button>
                    <button type="submit" disabled={generating}
                      className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors disabled:bg-blue-300">
                      {generating ? '生成中...' : '生成'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default ShareManage;
