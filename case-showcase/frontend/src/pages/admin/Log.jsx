import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../../components/AdminSidebar';
import { apiUrl, authHeaders, formatDateTime } from '../../config';

const AdminLog = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    type: '',
    actorType: '',
    startDate: '',
    endDate: ''
  });
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
      return;
    }

    const fetchLogs = async () => {
      try {
        const params = new URLSearchParams();
        if (filters.type) params.append('type', filters.type);
        if (filters.actorType) params.append('actorType', filters.actorType);
        if (filters.startDate) params.append('startDate', filters.startDate);
        if (filters.endDate) params.append('endDate', filters.endDate);

        const response = await fetch(apiUrl(`/api/log/list?${params.toString()}`), { headers: authHeaders() });
        if (response.ok) {
          const data = await response.json();
          setLogs(data);
        } else if (response.status === 401) {
          localStorage.removeItem('adminToken');
          navigate('/admin/login');
        }
      } catch (err) {
        console.error('获取日志列表失败:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchLogs();
  }, [navigate, filters]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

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

  const getActorLabel = (log) => {
    if (!log.actorUsername) return log.actorType === 'employee' ? '员工(匿名)' : '-';
    const roleLabel = log.actorRole === 'partner' ? '友商' : (log.actorRole === 'admin' ? '管理员' : log.actorRole || '');
    return `${log.actorUsername}（${roleLabel}）`;
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="flex">
        <AdminSidebar current="log" />

        <main className="ml-64 flex-1 p-8">
          <h2 className="text-2xl font-bold text-text mb-6">日志管理</h2>

          <div className="bg-card rounded-lg shadow-md p-6 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-text-secondary mb-2">日志类型</label>
                <select name="type" value={filters.type} onChange={handleFilterChange}
                  className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary">
                  <option value="">全部类型</option>
                  <option value="pageView">页面访问</option>
                  <option value="videoPlay">视频播放</option>
                  <option value="download">视频下载</option>
                  <option value="login">登录</option>
                  <option value="logout">退出登录</option>
                  <option value="accountCreate">创建账号</option>
                  <option value="accountDelete">删除账号</option>
                  <option value="shareCodeGenerate">生成分享码</option>
                  <option value="shareCodeVerify">验证分享码</option>
                </select>
              </div>
              <div>
                <label className="block text-text-secondary mb-2">操作人类型</label>
                <select name="actorType" value={filters.actorType} onChange={handleFilterChange}
                  className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary">
                  <option value="">全部</option>
                  <option value="admin">管理员</option>
                  <option value="partner">友商</option>
                  <option value="employee">员工(匿名)</option>
                </select>
              </div>
              <div>
                <label className="block text-text-secondary mb-2">开始时间</label>
                <input type="datetime-local" name="startDate" value={filters.startDate} onChange={handleFilterChange}
                  className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" />
              </div>
              <div>
                <label className="block text-text-secondary mb-2">结束时间</label>
                <input type="datetime-local" name="endDate" value={filters.endDate} onChange={handleFilterChange}
                  className="w-full px-4 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary" />
              </div>
            </div>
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
                      <th className="px-4 py-2 text-left">时间</th>
                      <th className="px-4 py-2 text-left">类型</th>
                      <th className="px-4 py-2 text-left">操作人</th>
                      <th className="px-4 py-2 text-left">案例</th>
                      <th className="px-4 py-2 text-left">分享码</th>
                      <th className="px-4 py-2 text-left">渠道</th>
                      <th className="px-4 py-2 text-left">详情</th>
                      <th className="px-4 py-2 text-left">IP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => (
                      <tr key={log.id} className="border-b">
                        <td className="px-4 py-2">{log.createdAt ? formatDateTime(log.createdAt) : '-'}</td>
                        <td className="px-4 py-2">{getTypeLabel(log.type)}</td>
                        <td className="px-4 py-2">{getActorLabel(log)}</td>
                        <td className="px-4 py-2">{log.caseTitle || '-'}</td>
                        <td className="px-4 py-2 font-mono">{log.shareCode || '-'}</td>
                        <td className="px-4 py-2">{log.channelName || '-'}</td>
                        <td className="px-4 py-2">{log.detail || '-'}</td>
                        <td className="px-4 py-2 font-mono">{log.ip}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default AdminLog;
