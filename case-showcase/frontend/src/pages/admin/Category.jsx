import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../../components/AdminSidebar';
import { apiUrl, authHeaders, formatDateTime } from '../../config';

const AdminCategory = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState({ name: '', description: '' });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
      return;
    }
    fetchCategories();
  }, [navigate]);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/category/list'), { headers: authHeaders() });
      if (res.status === 401) {
        localStorage.removeItem('adminToken');
        navigate('/admin/login');
        return;
      }
      if (res.ok) setCategories(await res.json());
    } catch (err) {
      console.error('获取分类失败:', err);
    } finally {
      setLoading(false);
    }
  };

  const openAdd = () => {
    setEditing(null);
    setFormData({ name: '', description: '' });
    setError('');
    setShowModal(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setFormData({ name: cat.name, description: cat.description || '' });
    setError('');
    setShowModal(true);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const isEdit = !!editing;
      const url = isEdit ? apiUrl(`/api/category/${editing.id}`) : apiUrl('/api/category/create');
      const res = await fetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: authHeaders(),
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (res.ok) {
        setShowModal(false);
        fetchCategories();
      } else {
        setError(data.message || '保存失败');
      }
    } catch (err) {
      console.error('保存分类失败:', err);
      setError('服务器错误');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('确定删除该分类？')) return;
    try {
      const res = await fetch(apiUrl(`/api/category/${id}`), { method: 'DELETE', headers: authHeaders() });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setCategories(prev => prev.filter(c => c.id !== id));
      } else {
        alert(data.message || '删除失败');
      }
    } catch (err) {
      console.error('删除分类失败:', err);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="flex">
        <AdminSidebar current="category" />

        <main className="ml-64 flex-1 p-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-text">分类管理</h2>
            <button onClick={openAdd}
              className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors">
              新增分类
            </button>
          </div>

          {error && showModal && (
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
                      <th className="px-4 py-2 text-left">分类名称</th>
                      <th className="px-4 py-2 text-left">描述</th>
                      <th className="px-4 py-2 text-left">案例数</th>
                      <th className="px-4 py-2 text-left">创建时间</th>
                      <th className="px-4 py-2 text-left">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-text-secondary">
                          暂无分类，点击右上角新增
                        </td>
                      </tr>
                    ) : (
                      categories.map((cat) => (
                        <tr key={cat.id} className="border-b">
                          <td className="px-4 py-2">{cat.name}</td>
                          <td className="px-4 py-2">{cat.description || '-'}</td>
                          <td className="px-4 py-2">{cat.caseCount || 0}</td>
                          <td className="px-4 py-2">{cat.createdAt ? formatDateTime(cat.createdAt) : '-'}</td>
                          <td className="px-4 py-2">
                            <button onClick={() => openEdit(cat)} className="text-secondary hover:underline mr-4">编辑</button>
                            <button onClick={() => handleDelete(cat.id)} className="text-red-600 hover:underline">删除</button>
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
              <div className="bg-card rounded-lg shadow-lg p-6 w-full max-w-lg">
                <h3 className="text-xl font-bold text-text mb-4">{editing ? '编辑分类' : '新增分类'}</h3>
                {error && (
                  <div className="bg-red-100 text-red-700 p-3 rounded-md mb-4">{error}</div>
                )}
                <form onSubmit={handleSubmit}>
                  <div className="mb-4">
                    <label className="block text-text-secondary mb-2">分类名称</label>
                    <input type="text" name="name" value={formData.name} onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" required />
                  </div>
                  <div className="mb-6">
                    <label className="block text-text-secondary mb-2">描述（可选）</label>
                    <textarea name="description" value={formData.description} onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" rows={3} />
                  </div>
                  <div className="flex justify-end space-x-4">
                    <button type="button" onClick={() => setShowModal(false)}
                      className="px-4 py-2 border border-border rounded-md hover:bg-gray-100 transition-colors">取消</button>
                    <button type="submit"
                      className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors">
                      {editing ? '保存' : '创建'}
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

export default AdminCategory;
