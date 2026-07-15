import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../../components/AdminSidebar';
import RichText from '../../components/RichText';
import { apiUrl, authHeaders, resolveMediaUrl, formatDateTime } from '../../config';

const AdminCase = () => {
  const [cases, setCases] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedCase, setSelectedCase] = useState(null);
  const [previewCase, setPreviewCase] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [formData, setFormData] = useState({ title: '', description: '', categoryId: '' });
  const [mediaItems, setMediaItems] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const dragIndex = useRef(null);
  const idSeq = useRef(1);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
      return;
    }
    fetchCategories();
    fetchCases();
  }, [navigate]);

  const fetchCategories = async () => {
    try {
      const res = await fetch(apiUrl('/api/category/list'), { headers: authHeaders() });
      if (res.ok) setCategories(await res.json());
    } catch (err) {
      console.error('获取分类失败:', err);
    }
  };

  const fetchCases = async () => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/case/list'));
      if (res.ok) setCases(await res.json());
    } catch (err) {
      console.error('获取数据失败:', err);
    } finally {
      setLoading(false);
    }
  };

  const categoryName = (id) => {
    const c = categories.find(cat => cat.id === id);
    return c ? c.name : '-';
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // 添加文件（视频/图片），生成本地预览
  const addFiles = (type, fileList) => {
    const arr = Array.from(fileList);
    const items = arr.map(file => ({
      id: idSeq.current++,
      type,
      file,
      coverFile: null,
      url: '',
      cover: '',
      name: file.name,
      previewUrl: URL.createObjectURL(file)
    }));
    setMediaItems(prev => [...prev, ...items]);
  };

  const removeMedia = (id) => {
    setMediaItems(prev => {
      const target = prev.find(m => m.id === id);
      if (target && target.previewUrl && target.file) URL.revokeObjectURL(target.previewUrl);
      return prev.filter(m => m.id !== id);
    });
  };

  const setCover = (id, coverFile) => {
    if (!coverFile) return;
    setMediaItems(prev => prev.map(m =>
      m.id === id ? { ...m, coverFile, coverPreviewUrl: URL.createObjectURL(coverFile) } : m
    ));
  };

  const move = (from, to) => {
    if (to < 0 || to >= mediaItems.length) return;
    setMediaItems(prev => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const openAdd = () => {
    setFormData({ title: '', description: '', categoryId: '' });
    setMediaItems([]);
    setShowAddModal(true);
  };

  const openEdit = (caseItem) => {
    setSelectedCase(caseItem);
    setFormData({ title: caseItem.title, description: caseItem.description, categoryId: caseItem.categoryId || '' });
    setMediaItems((caseItem.media || []).map(m => ({
      id: m.id,
      type: m.type,
      file: null,
      coverFile: null,
      url: m.url,
      cover: m.cover || '',
      name: m.name || '',
      previewUrl: resolveMediaUrl(m.url),
      coverPreviewUrl: m.cover ? resolveMediaUrl(m.cover) : ''
    })));
    setShowEditModal(true);
  };

  const buildFormData = () => {
    const fd = new FormData();
    fd.append('title', formData.title);
    fd.append('description', formData.description);
    const meta = [];
    mediaItems.forEach((item) => {
      if (item.file) {
        const field = `f${item.id}`;
        fd.append(field, item.file);
        const entry = { type: item.type, field };
        if (item.coverFile) {
          const cField = `c${item.id}`;
          fd.append(cField, item.coverFile);
          entry.coverField = cField;
        }
        meta.push(entry);
      } else {
        meta.push({ type: item.type, existing: true, id: item.id, url: item.url, cover: item.cover });
      }
    });
    fd.append('mediaMeta', JSON.stringify(meta));
    fd.append('categoryId', formData.categoryId || '');
    return fd;
  };

  const submit = async (e, isEdit) => {
    e.preventDefault();
    if (!formData.title.trim()) return;
    setSubmitting(true);
    try {
      const fd = buildFormData();
      const url = isEdit ? apiUrl(`/api/case/${selectedCase.id}`) : apiUrl('/api/case/add');
      // 注意：FormData(multipart) 不能带 Content-Type，仅带 Authorization
      const authHeader = { Authorization: `Bearer ${localStorage.getItem('adminToken') || ''}` };
      const res = await fetch(url, { method: isEdit ? 'PUT' : 'POST', body: fd, headers: authHeader });
      if (res.ok) {
        await fetchCases();
        setShowAddModal(false);
        setShowEditModal(false);
        setMediaItems([]);
      } else {
        const data = await res.json().catch(() => ({}));
        alert(data.message || '保存失败');
      }
    } catch (err) {
      console.error('保存案例失败:', err);
      alert('保存失败：' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePreview = async (id) => {
    try {
      const res = await fetch(apiUrl(`/api/case/${id}`));
      if (res.ok) {
        setPreviewCase(await res.json());
        setShowPreview(true);
      }
    } catch (err) {
      console.error('获取案例详情失败:', err);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('确定要删除这个案例吗？')) return;
    try {
      const res = await fetch(apiUrl(`/api/case/${id}`), {
        method: 'DELETE',
        headers: authHeaders()
      });
      if (res.ok) setCases(prev => prev.filter(c => c.id !== id));
      else {
        const data = await res.json().catch(() => ({}));
        alert(data.message || '删除失败');
      }
    } catch (err) {
      console.error('删除案例失败:', err);
    }
  };

  const mediaSummary = (c) => {
    const media = c.media || [];
    const v = media.filter(m => m.type === 'video').length;
    const i = media.filter(m => m.type === 'image').length;
    return `${v} 视频 · ${i} 图片`;
  };

  const renderMediaEditor = () => (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-2">
        <label className="block text-text-secondary">媒体内容（视频 / 图片，可多个，拖拽调整顺序）</label>
        <div className="space-x-2">
          <label className="cursor-pointer text-sm bg-blue-50 text-secondary px-3 py-1 rounded-md hover:bg-blue-100">
            添加视频
            <input type="file" accept="video/*" multiple hidden onChange={(e) => { addFiles('video', e.target.files); e.target.value = ''; }} />
          </label>
          <label className="cursor-pointer text-sm bg-green-50 text-green-700 px-3 py-1 rounded-md hover:bg-green-100">
            添加图片
            <input type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles('image', e.target.files); e.target.value = ''; }} />
          </label>
        </div>
      </div>

      {mediaItems.length === 0 ? (
        <div className="text-sm text-text-secondary border border-dashed border-border rounded-md p-6 text-center">
          尚未添加媒体，点击上方按钮上传视频或图片
        </div>
      ) : (
        <ul className="space-y-2">
          {mediaItems.map((item, index) => (
            <li
              key={item.id}
              draggable
              onDragStart={() => { dragIndex.current = index; }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); if (dragIndex.current !== null) move(dragIndex.current, index); dragIndex.current = null; }}
              className="flex items-center gap-3 border border-border rounded-md p-2 bg-white"
            >
              <span className="cursor-move text-text-secondary select-none" title="拖拽排序">⠿</span>
              <div className="w-16 h-16 flex-shrink-0 rounded overflow-hidden bg-gray-100 flex items-center justify-center">
                {item.type === 'image' ? (
                  <img src={item.previewUrl || resolveMediaUrl(item.url)} alt="" className="w-full h-full object-cover" />
                ) : (
                  <video src={item.previewUrl || resolveMediaUrl(item.url)} className="w-full h-full object-cover" muted />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`text-xs px-2 py-0.5 rounded ${item.type === 'video' ? 'bg-blue-100 text-secondary' : 'bg-green-100 text-green-700'}`}>
                    {item.type === 'video' ? '视频' : '图片'}
                  </span>
                  <span className="text-sm text-text truncate">{item.name || item.url}</span>
                </div>
                {item.type === 'video' && (
                  <div className="mt-1 flex items-center gap-2">
                    <label className="cursor-pointer text-xs text-secondary hover:underline">
                      设封面
                      <input type="file" accept="image/*" hidden onChange={(e) => setCover(item.id, e.target.files[0])} />
                    </label>
                    {item.coverPreviewUrl && <img src={item.coverPreviewUrl} alt="封面" className="w-8 h-8 object-cover rounded" />}
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <button type="button" onClick={() => move(index, index - 1)} disabled={index === 0}
                  className="text-xs px-2 py-0.5 border border-border rounded hover:bg-gray-100 disabled:opacity-30">↑</button>
                <button type="button" onClick={() => move(index, index + 1)} disabled={index === mediaItems.length - 1}
                  className="text-xs px-2 py-0.5 border border-border rounded hover:bg-gray-100 disabled:opacity-30">↓</button>
              </div>
              <button type="button" onClick={() => removeMedia(item.id)}
                className="text-red-600 hover:underline text-sm px-2">删除</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const renderModal = (isEdit) => (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
      <div className="bg-card rounded-lg shadow-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <h3 className="text-xl font-bold text-text mb-4">{isEdit ? '编辑案例' : '新增案例'}</h3>
        <form onSubmit={(e) => submit(e, isEdit)}>
          <div className="mb-4">
            <label className="block text-text-secondary mb-2">案例标题</label>
            <input type="text" name="title" value={formData.title} onChange={handleInputChange}
              className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" required />
          </div>
          <div className="mb-4">
            <label className="block text-text-secondary mb-2">案例描述</label>
            <textarea name="description" value={formData.description} onChange={handleInputChange}
              className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" rows={3} required />
          </div>
          <div className="mb-4">
            <label className="block text-text-secondary mb-2">案例分类</label>
            <select name="categoryId" value={formData.categoryId} onChange={handleInputChange}
              className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary">
              <option value="">未分类</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>
          {renderMediaEditor()}
          <div className="flex justify-end space-x-4">
            <button type="button" onClick={() => { isEdit ? setShowEditModal(false) : setShowAddModal(false); }}
              className="px-4 py-2 border border-border rounded-md hover:bg-gray-100 transition-colors">取消</button>
            <button type="submit" disabled={submitting || !formData.title.trim()}
              className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors disabled:bg-blue-300">
              {submitting ? '提交中...' : (isEdit ? '保存' : '提交')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="flex">
        <AdminSidebar current="case" />

        <main className="ml-64 flex-1 p-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-text">案例管理</h2>
            <button onClick={openAdd}
              className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors">
              新增案例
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
                      <th className="px-4 py-2 text-left">案例标题</th>
                      <th className="px-4 py-2 text-left">描述</th>
                      <th className="px-4 py-2 text-left">分类</th>
                      <th className="px-4 py-2 text-left">媒体</th>
                      <th className="px-4 py-2 text-left">创建时间</th>
                      <th className="px-4 py-2 text-left">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cases.map((caseItem) => (
                      <tr key={caseItem.id} className="border-b">
                        <td className="px-4 py-2">{caseItem.title}</td>
                        <td className="px-4 py-2"><div className="line-clamp-2 max-w-md">{caseItem.description}</div></td>
                        <td className="px-4 py-2">{categoryName(caseItem.categoryId)}</td>
                        <td className="px-4 py-2">{mediaSummary(caseItem)}</td>
                        <td className="px-4 py-2">{caseItem.createdAt ? formatDateTime(caseItem.createdAt) : '-'}</td>
                        <td className="px-4 py-2">
                          <button onClick={() => handlePreview(caseItem.id)}
                            className="text-blue-600 hover:underline mr-4">预览</button>
                          <button onClick={() => openEdit(caseItem)}
                            className="text-secondary hover:underline mr-4">编辑</button>
                          <button onClick={() => handleDelete(caseItem.id)}
                            className="text-red-600 hover:underline">删除</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {showAddModal && renderModal(false)}
          {showEditModal && renderModal(true)}

          {showPreview && previewCase && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4">
              <div className="bg-card rounded-lg shadow-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xl font-bold text-text">案例预览</h3>
                  <button type="button" onClick={() => setShowPreview(false)}
                    className="text-text-secondary hover:text-text text-2xl leading-none">&times;</button>
                </div>
                <h2 className="text-2xl font-bold text-text mb-2">{previewCase.title}</h2>
                {previewCase.categoryId ? (
                  <div className="mb-4">
                    <span className="inline-block bg-blue-50 text-secondary text-sm px-2 py-0.5 rounded">
                      {categoryName(previewCase.categoryId)}
                    </span>
                  </div>
                ) : null}
                <div className="space-y-4 mb-4">
                  {(previewCase.media && previewCase.media.length ? previewCase.media : []).map((m, idx) => (
                    m.type === 'video' ? (
                      <video key={idx} src={resolveMediaUrl(m.url)} controls className="w-full rounded-md bg-black max-h-96" />
                    ) : (
                      <img key={idx} src={resolveMediaUrl(m.url)} alt={previewCase.title} className="w-full rounded-md object-contain max-h-96" />
                    )
                  ))}
                  {(!previewCase.media || previewCase.media.length === 0) && (
                    <div className="text-center text-text-secondary py-8">该案例暂无内容</div>
                  )}
                </div>
                <div className="bg-gray-50 rounded-md p-4">
                  <h4 className="text-text font-semibold mb-2">案例描述</h4>
                  <RichText text={previewCase.description} className="text-text-secondary whitespace-pre-wrap" />
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default AdminCase;
