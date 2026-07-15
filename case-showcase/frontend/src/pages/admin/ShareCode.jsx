import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../../components/AdminSidebar';
import { apiUrl, authHeaders, formatDateTime } from '../../config';

const AdminShareCode = () => {
  const [shareCodes, setShareCodes] = useState([]);
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [formData, setFormData] = useState({
    channelId: '',
    validUntil: '',
    maxUses: ''
  });
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
      return;
    }

    const fetchData = async () => {
      try {
        const shareCodesResponse = await fetch(apiUrl('/api/shareCode/list'), { headers: authHeaders() });
        if (shareCodesResponse.ok) {
          const shareCodesData = await shareCodesResponse.json();
          setShareCodes(shareCodesData);
        } else if (shareCodesResponse.status === 401) {
          localStorage.removeItem('adminToken');
          navigate('/admin/login');
          return;
        }

        const channelsResponse = await fetch(apiUrl('/api/channel/list'), { headers: authHeaders() });
        if (channelsResponse.ok) {
          const channelsData = await channelsResponse.json();
          setChannels(channelsData);
        }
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
    setLoading(true);

    try {
      const response = await fetch(apiUrl('/api/shareCode/generate'), {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          ...formData,
          channelId: Number(formData.channelId),
          maxUses: Number(formData.maxUses)
        }),
      });

      if (response.ok) {
        const listResponse = await fetch(apiUrl('/api/shareCode/list'), { headers: authHeaders() });
        if (listResponse.ok) {
          const data = await listResponse.json();
          setShareCodes(data);
        }
        setShowGenerateModal(false);
        setFormData({ channelId: '', validUntil: '', maxUses: '' });
      } else {
        const data = await response.json();
        alert(data.message || '生成失败');
      }
    } catch (err) {
      console.error('生成分享码失败:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('确定要删除这个分享码吗？')) {
      try {
        const response = await fetch(apiUrl(`/api/shareCode/${id}`), {
          method: 'DELETE',
          headers: authHeaders(),
        });
        if (response.ok) {
          setShareCodes(prev => prev.filter(shareCode => shareCode.id !== id));
        }
      } catch (err) {
        console.error('删除分享码失败:', err);
      }
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="flex">
        <AdminSidebar current="sharecode" />

        <main className="ml-64 flex-1 p-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-text">分享码管理</h2>
            <button onClick={() => setShowGenerateModal(true)}
              className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors">
              生成分享码
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center">
              <div className="text-xl text-text-secondary">加载中...</div>
            </div>
          ) : (
            <div className="bg-card rounded-lg shadow-md p-6">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="px-4 py-2 text-left">分享码</th>
                      <th className="px-4 py-2 text-left">关联渠道</th>
                      <th className="px-4 py-2 text-left">有效期</th>
                      <th className="px-4 py-2 text-left">最大使用次数</th>
                      <th className="px-4 py-2 text-left">已使用次数</th>
                      <th className="px-4 py-2 text-left">创建者</th>
                      <th className="px-4 py-2 text-left">创建时间</th>
                      <th className="px-4 py-2 text-left">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shareCodes.map((shareCode) => (
                      <tr key={shareCode.id} className="border-b">
                        <td className="px-4 py-2 font-mono">{shareCode.code}</td>
                        <td className="px-4 py-2">{shareCode.channelName || '-'}</td>
                        <td className="px-4 py-2">{shareCode.validUntil ? formatDateTime(shareCode.validUntil) : '-'}</td>
                        <td className="px-4 py-2">{shareCode.maxUses}</td>
                        <td className="px-4 py-2">{shareCode.usedCount}</td>
                        <td className="px-4 py-2">{shareCode.createdByRole === 'partner' ? '友商' : (shareCode.createdByRole || '管理员')}</td>
                        <td className="px-4 py-2">{shareCode.createdAt ? formatDateTime(shareCode.createdAt) : '-'}</td>
                        <td className="px-4 py-2">
                          <button onClick={() => handleDelete(shareCode.id)}
                            className="text-red-600 hover:underline">删除</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {showGenerateModal && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
              <div className="bg-card rounded-lg shadow-lg p-6 w-full max-w-2xl">
                <h3 className="text-xl font-bold text-text mb-4">生成分享码</h3>
                <form onSubmit={handleGenerate}>
                  <div className="mb-4">
                    <label className="block text-text-secondary mb-2">关联渠道</label>
                    <select name="channelId" value={formData.channelId} onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" required>
                      <option value="">请选择渠道</option>
                      {channels.map((channel) => (
                        <option key={channel.id} value={channel.id}>{channel.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="mb-4">
                    <label className="block text-text-secondary mb-2">有效期</label>
                    <input type="datetime-local" name="validUntil" value={formData.validUntil} onChange={handleInputChange}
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
                    <button type="submit" disabled={loading}
                      className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors disabled:bg-blue-300">
                      {loading ? '生成中...' : '生成'}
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

export default AdminShareCode;
