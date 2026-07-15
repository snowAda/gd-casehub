import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../../components/AdminSidebar';
import { apiUrl, authHeaders, formatDateTime } from '../../config';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [cases, setCases] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
      return;
    }

    const fetchStats = async () => {
      try {
        const response = await fetch(apiUrl('/api/stats'), { headers: authHeaders() });
        if (response.ok) {
          const data = await response.json();
          setStats(data);
        } else if (response.status === 401) {
          localStorage.removeItem('adminToken');
          navigate('/admin/login');
        }
      } catch (err) {
        console.error('获取统计数据失败:', err);
      }
    };

    const fetchRecentLogs = async () => {
      try {
        const response = await fetch(apiUrl('/api/log/list'), { headers: authHeaders() });
        if (response.ok) {
          const data = await response.json();
          setRecentLogs(data.slice(0, 10));
        }
      } catch (err) {
        console.error('获取最近活动失败:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
    fetchRecentLogs();

    const fetchCategories = async () => {
      try {
        const res = await fetch(apiUrl('/api/category/list'), { headers: authHeaders() });
        if (res.ok) setCategories(await res.json());
      } catch (err) {
        console.error('获取分类失败:', err);
      }
    };

    const fetchCases = async () => {
      try {
        const res = await fetch(apiUrl('/api/case/list'), { headers: authHeaders() });
        if (res.ok) setCases(await res.json());
      } catch (err) {
        console.error('获取案例失败:', err);
      }
    };

    fetchCategories();
    fetchCases();
  }, [navigate]);

  const getTypeLabel = (type) => {
    switch (type) {
      case 'pageView': return '页面访问';
      case 'videoPlay': return '视频播放';
      case 'download': return '视频下载';
      case 'login': return '登录';
      case 'logout': return '退出登录';
      case 'accountCreate': return '创建账号';
      case 'accountDelete': return '删除账号';
      case 'shareCodeGenerate': return '生成分享码';
      case 'shareCodeVerify': return '验证分享码';
      default: return type;
    }
  };

  const getTypeDescription = (log) => {
    switch (log.type) {
      case 'pageView': return `访问了案例页面`;
      case 'videoPlay': return `播放了视频「${log.caseTitle || '-'}」`;
      case 'download': return `下载了视频「${log.caseTitle || '-'}」`;
      case 'login': return `账号 ${log.actorUsername || '-'} 登录`;
      case 'logout': return `账号 ${log.actorUsername || '-'} 退出登录`;
      case 'accountCreate': return log.detail || '创建账号';
      case 'accountDelete': return log.detail || '删除账号';
      case 'shareCodeGenerate': return log.detail || '生成分享码';
      case 'shareCodeVerify': return `员工通过分享码 ${log.shareCode || ''} 访问`;
      default: return log.detail || log.type;
    }
  };

  const categoryName = (id) => {
    const c = categories.find(cat => cat.id === id);
    return c ? c.name : '-';
  };

  const mediaSummary = (c) => {
    const media = c.media || [];
    const v = media.filter(m => m.type === 'video').length;
    const i = media.filter(m => m.type === 'image').length;
    return `${v} 视频 · ${i} 图片`;
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="flex">
        <AdminSidebar current="dashboard" />

        <main className="ml-64 flex-1 p-8">
          <div className="bg-card rounded-lg shadow-md p-6 mb-6">
            <h2 className="text-2xl font-bold text-text mb-4">仪表盘</h2>
            {loading ? (
              <div className="text-center py-8 text-text-secondary">加载中...</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-6 gap-6">
                <div className="bg-blue-50 p-4 rounded-md">
                  <h3 className="text-text-secondary mb-2">媒体数量</h3>
                  <p className="text-2xl font-bold text-secondary">{stats?.videoCount || 0}</p>
                </div>
                <div className="bg-green-50 p-4 rounded-md">
                  <h3 className="text-text-secondary mb-2">案例数量</h3>
                  <p className="text-2xl font-bold text-green-600">{stats?.caseCount || 0}</p>
                </div>
                <div className="bg-orange-50 p-4 rounded-md">
                  <h3 className="text-text-secondary mb-2">渠道数量</h3>
                  <p className="text-2xl font-bold text-accent">{stats?.channelCount || 0}</p>
                </div>
                <div className="bg-purple-50 p-4 rounded-md">
                  <h3 className="text-text-secondary mb-2">分享码数量</h3>
                  <p className="text-2xl font-bold text-purple-600">{stats?.shareCodeCount || 0}</p>
                </div>
                <div className="bg-teal-50 p-4 rounded-md">
                  <h3 className="text-text-secondary mb-2">友商账号</h3>
                  <p className="text-2xl font-bold text-teal-600">{stats?.partnerCount || 0}</p>
                </div>
                <div className="bg-red-50 p-4 rounded-md">
                  <h3 className="text-text-secondary mb-2">日志数量</h3>
                  <p className="text-2xl font-bold text-red-600">{stats?.logCount || 0}</p>
                </div>
              </div>
            )}
          </div>
          <div className="bg-card rounded-lg shadow-md p-6">
            <h2 className="text-xl font-bold text-text mb-4">最近活动</h2>
            {loading ? (
              <div className="text-center py-8 text-text-secondary">加载中...</div>
            ) : recentLogs.length === 0 ? (
              <div className="text-center py-8 text-text-secondary">暂无活动记录</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="px-4 py-2 text-left">时间</th>
                      <th className="px-4 py-2 text-left">类型</th>
                      <th className="px-4 py-2 text-left">描述</th>
                      <th className="px-4 py-2 text-left">渠道</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentLogs.map((log) => (
                      <tr key={log.id} className="border-b">
                        <td className="px-4 py-2">{log.createdAt ? formatDateTime(log.createdAt) : '-'}</td>
                        <td className="px-4 py-2">{getTypeLabel(log.type)}</td>
                        <td className="px-4 py-2">{getTypeDescription(log)}</td>
                        <td className="px-4 py-2">{log.channelName || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-card rounded-lg shadow-md p-6 mt-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-text">案例概览</h2>
              <button onClick={() => navigate('/admin/case')}
                className="text-secondary hover:underline text-sm">查看全部</button>
            </div>
            {cases.length === 0 ? (
              <div className="text-center py-8 text-text-secondary">暂无案例</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="px-4 py-2 text-left">案例标题</th>
                      <th className="px-4 py-2 text-left">描述</th>
                      <th className="px-4 py-2 text-left">分类</th>
                      <th className="px-4 py-2 text-left">媒体</th>
                      <th className="px-4 py-2 text-left">创建时间</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cases.slice(0, 10).map((caseItem) => (
                      <tr key={caseItem.id} className="border-b">
                        <td className="px-4 py-2">{caseItem.title}</td>
                        <td className="px-4 py-2"><div className="line-clamp-2 max-w-md">{caseItem.description}</div></td>
                        <td className="px-4 py-2">{categoryName(caseItem.categoryId)}</td>
                        <td className="px-4 py-2">{mediaSummary(caseItem)}</td>
                        <td className="px-4 py-2">{caseItem.createdAt ? formatDateTime(caseItem.createdAt) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminDashboard;
