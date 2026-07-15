import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../../components/AdminSidebar';
import { apiUrl, authHeaders, formatDateTime } from '../../config';

const statusLabel = (status) => {
  switch (status) {
    case 'active': return '生效中';
    case 'expired': return '已过期';
    case 'disabled': return '已禁用';
    default: return status;
  }
};

const statusClass = (status) => {
  switch (status) {
    case 'active': return 'text-green-600';
    case 'expired': return 'text-orange-600';
    case 'disabled': return 'text-red-600';
    default: return 'text-text-secondary';
  }
};

const AdminPartner = () => {
  const [partners, setPartners] = useState([]);
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    expiresAt: '',
    allowedChannels: []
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
        const partnersResponse = await fetch(apiUrl('/api/partner/list'), { headers: authHeaders() });
        if (partnersResponse.ok) {
          setPartners(await partnersResponse.json());
        } else if (partnersResponse.status === 401) {
          localStorage.removeItem('adminToken');
          navigate('/admin/login');
          return;
        }

        const channelsResponse = await fetch(apiUrl('/api/channel/list'), { headers: authHeaders() });
        if (channelsResponse.ok) {
          setChannels(await channelsResponse.json());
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

  const handleChannelToggle = (id) => {
    setFormData(prev => {
      const exists = prev.allowedChannels.includes(id);
      return {
        ...prev,
        allowedChannels: exists
          ? prev.allowedChannels.filter(c => c !== id)
          : [...prev.allowedChannels, id]
      };
    });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const response = await fetch(apiUrl('/api/partner/create'), {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          username: formData.username,
          password: formData.password,
          expiresAt: formData.expiresAt ? new Date(formData.expiresAt).toISOString() : null,
          allowedChannels: formData.allowedChannels
        }),
      });
      const data = await response.json();
      if (response.ok) {
        const listResponse = await fetch(apiUrl('/api/partner/list'), { headers: authHeaders() });
        if (listResponse.ok) setPartners(await listResponse.json());
        setShowModal(false);
        setFormData({ username: '', password: '', expiresAt: '', allowedChannels: [] });
      } else {
        setError(data.message || '创建失败');
      }
    } catch (err) {
      console.error('创建友商账号失败:', err);
      setError('服务器错误');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('确定要删除该友商账号吗？其生成的分享码仍对员工有效。')) {
      try {
        const response = await fetch(apiUrl(`/api/partner/${id}`), {
          method: 'DELETE',
          headers: authHeaders(),
        });
        if (response.ok) {
          setPartners(prev => prev.filter(p => p.id !== id));
        }
      } catch (err) {
        console.error('删除友商账号失败:', err);
      }
    }
  };

  const channelName = (id) => {
    const c = channels.find(ch => ch.id === id);
    return c ? c.name : `#${id}`;
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="flex">
        <AdminSidebar current="partner" />

        <main className="ml-64 flex-1 p-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-text">友商管理</h2>
            <button onClick={() => { setError(''); setShowModal(true); }}
              className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors">
              创建友商临时账号
            </button>
          </div>

          {error && (
            <div className="bg-red-100 text-red-700 p-3 rounded-md mb-4">{error}</div>
          )}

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
                      <th className="px-4 py-2 text-left">账号</th>
                      <th className="px-4 py-2 text-left">状态</th>
                      <th className="px-4 py-2 text-left">有效期</th>
                      <th className="px-4 py-2 text-left">授权渠道</th>
                      <th className="px-4 py-2 text-left">创建时间</th>
                      <th className="px-4 py-2 text-left">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {partners.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-text-secondary">
                          暂无友商账号
                        </td>
                      </tr>
                    ) : (
                      partners.map((p) => (
                        <tr key={p.id} className="border-b">
                          <td className="px-4 py-2">{p.username}</td>
                          <td className={`px-4 py-2 font-semibold ${statusClass(p.status)}`}>{statusLabel(p.status)}</td>
                          <td className="px-4 py-2">{p.expiresAt ? formatDateTime(p.expiresAt) : '永久'}</td>
                          <td className="px-4 py-2">
                            {p.allowedChannels && p.allowedChannels.length > 0
                              ? p.allowedChannels.map(channelName).join('、')
                              : '-'}
                          </td>
                          <td className="px-4 py-2">{p.createdAt ? formatDateTime(p.createdAt) : '-'}</td>
                          <td className="px-4 py-2">
                            <button onClick={() => handleDelete(p.id)}
                              className="text-red-600 hover:underline">删除</button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {showModal && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
              <div className="bg-card rounded-lg shadow-lg p-6 w-full max-w-2xl">
                <h3 className="text-xl font-bold text-text mb-4">创建友商临时账号</h3>
                {error && (
                  <div className="bg-red-100 text-red-700 p-3 rounded-md mb-4">{error}</div>
                )}
                <form onSubmit={handleCreate}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className="block text-text-secondary mb-2">账号</label>
                      <input type="text" name="username" value={formData.username} onChange={handleInputChange}
                        className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" required />
                    </div>
                    <div>
                      <label className="block text-text-secondary mb-2">密码</label>
                      <input type="text" name="password" value={formData.password} onChange={handleInputChange}
                        className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" required />
                    </div>
                  </div>
                  <div className="mb-4">
                    <label className="block text-text-secondary mb-2">有效期（留空为永久）</label>
                    <input type="datetime-local" name="expiresAt" value={formData.expiresAt} onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" />
                  </div>
                  <div className="mb-6">
                    <label className="block text-text-secondary mb-2">授权渠道（可多选）</label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto border border-border rounded-md p-3">
                      {channels.map((channel) => (
                        <label key={channel.id} className="flex items-center space-x-2 text-sm">
                          <input
                            type="checkbox"
                            checked={formData.allowedChannels.includes(channel.id)}
                            onChange={() => handleChannelToggle(channel.id)}
                          />
                          <span>{channel.name}</span>
                        </label>
                      ))}
                    </div>
                    {formData.allowedChannels.length === 0 && (
                      <p className="text-xs text-red-500 mt-1">至少选择一个授权渠道</p>
                    )}
                  </div>
                  <div className="flex justify-end space-x-4">
                    <button type="button" onClick={() => setShowModal(false)}
                      className="px-4 py-2 border border-border rounded-md hover:bg-gray-100 transition-colors">取消</button>
                    <button type="submit" disabled={formData.allowedChannels.length === 0}
                      className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors disabled:bg-blue-300">
                      创建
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

export default AdminPartner;
