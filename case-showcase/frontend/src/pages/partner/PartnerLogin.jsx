import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiUrl, authHeaders } from '../../config';

const PartnerLogin = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();

      if (response.ok) {
        if (data.user && data.user.role !== 'partner') {
          setError('请使用友商账号登录');
        } else {
          localStorage.setItem('partnerToken', data.token);
          localStorage.setItem('partnerUser', JSON.stringify(data.user));
          navigate('/partner');
        }
      } else {
        setError(data.message || '登录失败');
      }
    } catch (err) {
      setError('服务器错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary to-secondary p-4">
      <div className="bg-card rounded-xl shadow-lg p-8 w-full max-w-md">
        <div className="flex justify-center mb-6">
          <img src="/logo.png" alt="Logo" className="h-16 w-auto rounded-md bg-gray-900 p-2" />
        </div>
        <h1 className="text-2xl font-bold text-center text-text mb-6">友商门户登录</h1>
        {error && (
          <div className="bg-red-100 text-red-700 p-3 rounded-md mb-4">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit}>
          <div className="mb-4 flex items-center">
            <label className="w-16 shrink-0 text-text-secondary">账号</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="flex-1 px-4 py-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary"
              required
            />
          </div>
          <div className="mb-6 flex items-center">
            <label className="w-16 shrink-0 text-text-secondary">密码</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="flex-1 px-4 py-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-secondary text-white py-3 rounded-md hover:bg-blue-700 transition-colors disabled:bg-blue-300"
          >
            {loading ? '登录中...' : '登录'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default PartnerLogin;
