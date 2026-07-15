import React from 'react';
import { useNavigate } from 'react-router-dom';

const AdminSidebar = ({ current }) => {
  const navigate = useNavigate();

  const items = [
    { key: 'dashboard', label: '首页', to: '/admin' },
    { key: 'case', label: '案例管理', to: '/admin/case' },
    { key: 'category', label: '分类管理', to: '/admin/category' },
    { key: 'channel', label: '渠道管理', to: '/admin/channel' },
    { key: 'sharecode', label: '分享码管理', to: '/admin/sharecode' },
    { key: 'partner', label: '友商管理', to: '/admin/partner' },
    { key: 'log', label: '日志管理', to: '/admin/log' }
  ];

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    navigate('/admin/login');
  };

  return (
    <aside className="w-64 bg-primary text-white p-4 h-screen fixed flex flex-col">
      <img src="/logo.png" alt="Logo" className="h-10 w-auto mb-4 self-start" />
      <h1 className="text-xl font-bold mb-8">管理后台</h1>
      <nav className="flex-1">
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.key}>
              <a
                href={item.to}
                className={`block py-2 px-4 rounded-md transition-colors ${
                  current === item.key ? 'bg-blue-800' : 'hover:bg-blue-800'
                }`}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <button
        onClick={handleLogout}
        className="w-full py-2 px-4 bg-red-600 hover:bg-red-700 rounded-md transition-colors"
      >
        退出登录
      </button>
    </aside>
  );
};

export default AdminSidebar;
