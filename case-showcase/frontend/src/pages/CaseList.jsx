import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiUrl, resolveMediaUrl } from '../config';
import CompanyHeader from '../components/CompanyHeader';
import CompanyFooter from '../components/CompanyFooter';

const CaseList = () => {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  const recordLog = async (type) => {
    try {
      const shareCode = localStorage.getItem('shareCode');
      const channelId = localStorage.getItem('channelId');
      await fetch(apiUrl('/api/log/record'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          caseId: null,
          shareCode,
          channelId: Number(channelId),
          ip: '127.0.0.1',
          userAgent: navigator.userAgent
        })
      });
    } catch (err) {
      console.error('记录日志失败:', err);
    }
  };

  useEffect(() => {
    const shareCode = localStorage.getItem('shareCode');
    if (!shareCode) {
      navigate('/');
      return;
    }

    const fetchCases = async () => {
      try {
        const channelId = localStorage.getItem('channelId');
        const response = await fetch(apiUrl(`/api/case/channel/${channelId}`));
        if (response.ok) {
          const data = await response.json();
          setCases(data);
          recordLog('pageView');
        }
      } catch (err) {
        console.error('获取案例列表失败:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchCases();
  }, [navigate]);

  const handleCaseClick = (caseId) => {
    navigate(`/case/${caseId}`);
  };

  const filteredCases = cases.filter(caseItem =>
    caseItem.title.toLowerCase().includes(search.toLowerCase()) ||
    caseItem.description.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
          <div className="text-xl text-text-secondary">加载中...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <CompanyHeader />

      <div className="container mx-auto px-4 py-6 flex-1">
        <div className="max-w-3xl mx-auto">
          <div className="relative">
            <input
              type="text"
              placeholder="搜索案例..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-4 py-3 pl-10 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
            />
            <svg className="absolute left-3 top-3.5 w-5 h-5 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>
      </div>
      
      <div className="container mx-auto px-4 pb-12">
        <h2 className="text-3xl font-bold text-text mb-8 text-center">精选案例</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredCases.map((caseItem) => (
            <div
              key={caseItem.id}
              className="bg-card rounded-xl shadow-md overflow-hidden card-hover cursor-pointer group"
              onClick={() => handleCaseClick(caseItem.id)}
            >
              <div className="relative overflow-hidden">
                <img
                  src={resolveMediaUrl(caseItem.cover) || 'https://via.placeholder.com/400x250?text=No+Cover'}
                  alt={caseItem.title}
                  className="w-full h-56 object-cover transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-40 group-hover:bg-opacity-60 transition-all duration-300">
                  <div className="w-20 h-20 rounded-full bg-white bg-opacity-90 flex items-center justify-center transform scale-90 group-hover:scale-100 transition-transform duration-300">
                    <svg className="w-10 h-10 text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
              </div>
              <div className="p-5">
                <div className="flex justify-between items-start mb-3">
                  <h3 className="text-xl font-bold text-text line-clamp-2">{caseItem.title}</h3>
                </div>
                <p className="text-text-secondary text-sm mb-4 line-clamp-3">{caseItem.description}</p>
                <div className="flex justify-end">
                  <button className="text-secondary hover:text-blue-700 font-medium flex items-center">
                    查看详情
                    <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        
        {filteredCases.length === 0 && (
          <div className="text-center py-16">
            <div className="w-24 h-24 mx-auto mb-4 text-text-secondary">
              <svg className="w-full h-full" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <h3 className="text-xl font-semibold text-text mb-2">暂无案例</h3>
            <p className="text-text-secondary">该渠道下暂无可用案例</p>
          </div>
        )}
      </div>
      <CompanyFooter />
    </div>
  );
};

export default CaseList;
