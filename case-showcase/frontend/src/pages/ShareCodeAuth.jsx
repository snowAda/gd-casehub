import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CompanyHeader from '../components/CompanyHeader';
import CompanyFooter from '../components/CompanyFooter';
import { apiUrl } from '../config';

const ShareCodeAuth = () => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // 调用后端API验证分享码
      const response = await fetch(apiUrl('/api/shareCode/verify'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code }),
      });
      const data = await response.json();
      if (response.ok) {
        localStorage.setItem('shareCode', code);
        localStorage.setItem('channelId', data.shareCode.channelId);
        navigate('/cases');
      } else {
        setError(data.message);
      }
    } catch (err) {
      setError('服务器错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <CompanyHeader />
      <main className="flex-1 flex items-center justify-center bg-gradient-to-br from-primary to-secondary p-4">
        <div className="bg-card rounded-xl shadow-lg p-8 w-full max-w-md">
          <h1 className="text-2xl font-bold text-center text-text mb-6">请输入分享码</h1>
        {error && (
          <div className="bg-red-100 text-red-700 p-3 rounded-md mb-4">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <input
              type="text"
              placeholder="请输入分享码"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full px-4 py-3 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-secondary text-white py-3 rounded-md hover:bg-blue-700 transition-colors disabled:bg-blue-300"
          >
            {loading ? '验证中...' : '提交'}
          </button>
        </form>
      </div>
      </main>
      <CompanyFooter />
    </div>
  );
};

export default ShareCodeAuth;