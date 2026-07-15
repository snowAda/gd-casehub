import React from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDateTime } from '../config';

const PartnerSidebar = ({ me, onLogout, current }) => {
  const navigate = useNavigate();
  const items = [
    { key: 'cases', label: '案例查看', to: '/partner' },
    { key: 'share', label: '分享管理', to: '/partner/share' },
  ];
  const isExpired = me && me.expiresAt && new Date(me.expiresAt) < new Date();

  return (
    <aside className="w-64 bg-primary text-white p-4 h-screen fixed flex flex-col">
      <img src="/logo.png" alt="Logo" className="h-10 w-auto mb-4 self-start" />
      <h1 className="text-xl font-bold mb-8">友商门户</h1>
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
      {me && (
        <div className="mb-4 text-sm bg-blue-800/40 rounded-md p-3">
          <div className="font-semibold">{me.username}</div>
          <div className="mt-1 text-blue-100">
            有效期至：{me.expiresAt ? formatDateTime(me.expiresAt) : '永久'}
          </div>
          {isExpired && <div className="mt-1 text-red-200">账号已过期</div>}
        </div>
      )}
      <button
        onClick={onLogout}
        className="w-full py-2 px-4 bg-red-600 hover:bg-red-700 rounded-md transition-colors"
      >
        退出登录
      </button>
    </aside>
  );
};

export default PartnerSidebar;
