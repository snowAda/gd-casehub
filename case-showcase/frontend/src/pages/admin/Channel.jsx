import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../../components/AdminSidebar';
import { apiUrl, authHeaders, formatDateTime } from '../../config';

const AdminChannel = () => {
  const [channels, setChannels] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: ''
  });
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
      return;
    }

    const fetchData = async () => {
      try {
        const channelsResponse = await fetch(apiUrl('/api/channel/list'), { headers: authHeaders() });
        if (channelsResponse.ok) {
          setChannels(await channelsResponse.json());
        } else if (channelsResponse.status === 401) {
          localStorage.removeItem('adminToken');
          navigate('/admin/login');
          return;
        }

        const categoriesResponse = await fetch(apiUrl('/api/category/list'), { headers: authHeaders() });
        if (categoriesResponse.ok) {
          setCategories(await categoriesResponse.json());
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

  const handleCategoryToggle = (id) => {
    setSelectedCategoryIds(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch(apiUrl('/api/channel/add'), {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ ...formData, categoryIds: selectedCategoryIds }),
      });
      if (response.ok) {
        const channelsResponse = await fetch(apiUrl('/api/channel/list'), { headers: authHeaders() });
        if (channelsResponse.ok) {
          setChannels(await channelsResponse.json());
        }
        setShowAddModal(false);
        setFormData({ name: '', description: '' });
        setSelectedCategoryIds([]);
      }
    } catch (err) {
      console.error('新增渠道失败:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('确定要删除这个渠道吗？')) {
      try {
        const response = await fetch(apiUrl(`/api/channel/${id}`), {
          method: 'DELETE',
          headers: authHeaders(),
        });
        if (response.ok) {
          const channelsResponse = await fetch(apiUrl('/api/channel/list'), { headers: authHeaders() });
          if (channelsResponse.ok) {
            setChannels(await channelsResponse.json());
          }
        }
      } catch (err) {
        console.error('删除渠道失败:', err);
      }
    }
  };

  const handleOpenEditModal = (channel) => {
    setSelectedChannel(channel);
    setFormData({
      name: channel.name,
      description: channel.description
    });
    setSelectedCategoryIds(channel.categoryIds || []);
    setShowEditModal(true);
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch(apiUrl(`/api/channel/${selectedChannel.id}`), {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ ...formData, categoryIds: selectedCategoryIds }),
      });
      if (response.ok) {
        const channelsResponse = await fetch(apiUrl('/api/channel/list'), { headers: authHeaders() });
        if (channelsResponse.ok) {
          setChannels(await channelsResponse.json());
        }
        setShowEditModal(false);
      }
    } catch (err) {
      console.error('编辑渠道失败:', err);
    } finally {
      setLoading(false);
    }
  };

  const renderCategoryManagement = () => (
    <div className="mb-8">
      <h4 className="text-lg font-semibold text-text mb-4">选择案例分类（可多选）</h4>
      {categories.length === 0 ? (
        <div className="p-4 border border-dashed border-border rounded-md text-center text-text-secondary">
          暂无分类，请先到「分类管理」创建分类
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-56 overflow-y-auto border border-border rounded-md p-3">
          {categories.map((cat) => (
            <label key={cat.id} className="flex items-center space-x-2 text-sm">
              <input
                type="checkbox"
                checked={selectedCategoryIds.includes(cat.id)}
                onChange={() => handleCategoryToggle(cat.id)}
              />
              <span>{cat.name}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="flex">
        <AdminSidebar current="channel" />

        <main className="ml-64 flex-1 p-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-text">渠道管理</h2>
            <button onClick={() => { setShowAddModal(true); setSelectedCategoryIds([]); }}
              className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors">
              新增渠道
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
                      <th className="px-4 py-2 text-left">渠道名称</th>
                      <th className="px-4 py-2 text-left">描述</th>
                      <th className="px-4 py-2 text-left">分类</th>
                      <th className="px-4 py-2 text-left">案例数</th>
                      <th className="px-4 py-2 text-left">创建时间</th>
                      <th className="px-4 py-2 text-left">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {channels.map((channel) => (
                      <tr key={channel.id} className="border-b">
                        <td className="px-4 py-2">{channel.name}</td>
                        <td className="px-4 py-2">{channel.description}</td>
                        <td className="px-4 py-2">
                          {channel.categoryNames && channel.categoryNames.length > 0
                            ? channel.categoryNames.join('、')
                            : '-'}
                        </td>
                        <td className="px-4 py-2">{channel.caseCount || 0}</td>
                        <td className="px-4 py-2">{channel.createdAt ? formatDateTime(channel.createdAt) : '-'}</td>
                        <td className="px-4 py-2">
                          <button onClick={() => handleOpenEditModal(channel)}
                            className="text-secondary hover:underline mr-4">编辑</button>
                          <button onClick={() => handleDelete(channel.id)}
                            className="text-red-600 hover:underline">删除</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {showAddModal && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
              <div className="bg-card rounded-lg shadow-lg p-6 w-full max-w-4xl">
                <h3 className="text-xl font-bold text-text mb-6">新增渠道</h3>
                <form onSubmit={handleAdd}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                    <div>
                      <label className="block text-text-secondary mb-2">渠道名称</label>
                      <input type="text" name="name" value={formData.name} onChange={handleInputChange}
                        className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" required />
                    </div>
                    <div>
                      <label className="block text-text-secondary mb-2">渠道描述</label>
                      <textarea name="description" value={formData.description} onChange={handleInputChange}
                        className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" rows={2} required />
                    </div>
                  </div>
                  {renderCategoryManagement()}
                  <div className="flex justify-end space-x-4">
                    <button type="button" onClick={() => { setShowAddModal(false); setSelectedCategoryIds([]); }}
                      className="px-4 py-2 border border-border rounded-md hover:bg-gray-100 transition-colors">取消</button>
                    <button type="submit" disabled={loading}
                      className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors disabled:bg-blue-300">
                      {loading ? '提交中...' : '提交'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {showEditModal && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
              <div className="bg-card rounded-lg shadow-lg p-6 w-full max-w-4xl">
                <h3 className="text-xl font-bold text-text mb-6">编辑渠道 - {selectedChannel?.name}</h3>
                <form onSubmit={handleEdit}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                    <div>
                      <label className="block text-text-secondary mb-2">渠道名称</label>
                      <input type="text" name="name" value={formData.name} onChange={handleInputChange}
                        className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" required />
                    </div>
                    <div>
                      <label className="block text-text-secondary mb-2">渠道描述</label>
                      <textarea name="description" value={formData.description} onChange={handleInputChange}
                        className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" rows={2} required />
                    </div>
                  </div>
                  {renderCategoryManagement()}
                  <div className="flex justify-end space-x-4">
                    <button type="button" onClick={() => setShowEditModal(false)}
                      className="px-4 py-2 border border-border rounded-md hover:bg-gray-100 transition-colors">取消</button>
                    <button type="submit" disabled={loading}
                      className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors disabled:bg-blue-300">
                      {loading ? '保存中...' : '保存'}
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

export default AdminChannel;
