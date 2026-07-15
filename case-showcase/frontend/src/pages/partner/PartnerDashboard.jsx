import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiUrl, authHeaders, resolveMediaUrl } from '../../config';
import RichText from '../../components/RichText';
import PartnerSidebar from '../../components/PartnerSidebar';

const PartnerDashboard = () => {
  const [me, setMe] = useState(null);
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [caseLoading, setCaseLoading] = useState(false);
  const [channels, setChannels] = useState([]);
  const [currentChannelId, setCurrentChannelId] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCase, setSelectedCase] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const navigate = useNavigate();

  const fetchCases = async (channelId) => {
    if (!channelId) return;
    setCaseLoading(true);
    try {
      const res = await fetch(apiUrl(`/api/case/channel/${channelId}`), { headers: authHeaders() });
      if (res.ok) setCases(await res.json());
    } catch (err) {
      console.error('获取案例失败:', err);
    } finally {
      setCaseLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('partnerToken');
    if (!token) {
      navigate('/partner/login');
      return;
    }

    const fetchData = async () => {
      try {
        const meResponse = await fetch(apiUrl('/api/partner/me'), { headers: authHeaders(token) });
        if (meResponse.status === 401) {
          localStorage.removeItem('partnerToken');
          navigate('/partner/login');
          return;
        }
        if (meResponse.ok) {
          const meData = await meResponse.json();
          setMe(meData);
          const allowed = meData.allowedChannels || [];
          setChannels(allowed);
          const first = allowed[0];
          if (first) {
            setCurrentChannelId(first.id);
            await fetchCases(first.id);
          }
        }
      } catch (err) {
        console.error('获取数据失败:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [navigate]);

  const handleLogout = async () => {
    try {
      await fetch(apiUrl('/api/auth/logout'), { method: 'POST', headers: authHeaders(localStorage.getItem('partnerToken')) });
    } catch (e) { /* 忽略 */ }
    localStorage.removeItem('partnerToken');
    navigate('/partner/login');
  };

  const filteredCases = cases.filter(caseItem =>
    caseItem.title.toLowerCase().includes(search.toLowerCase()) ||
    (caseItem.description || '').toLowerCase().includes(search.toLowerCase())
  );

  const handleCaseClick = (caseItem) => {
    setSelectedCase(caseItem);
    setShowDetail(true);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="flex">
        <PartnerSidebar me={me} onLogout={handleLogout} current="cases" />

        <main className="ml-64 flex-1 p-8">
          <div className="flex items-center mb-6">
            {channels.length > 1 && (
              <select
                value={currentChannelId}
                onChange={(e) => { const id = Number(e.target.value); setCurrentChannelId(id); fetchCases(id); }}
                className="px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-secondary text-text"
              >
                {channels.map((ch) => (
                  <option key={ch.id} value={ch.id}>{ch.name}</option>
                ))}
              </select>
            )}
          </div>

          <div className="relative max-w-md mb-8">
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

          {loading || caseLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="text-xl text-text-secondary">加载中...</div>
            </div>
          ) : (
            <>
              <h2 className="text-3xl font-bold text-text mb-8 text-center">精选案例</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {filteredCases.map((caseItem) => (
                  <div
                    key={caseItem.id}
                    className="bg-card rounded-xl shadow-md overflow-hidden cursor-pointer group"
                    onClick={() => handleCaseClick(caseItem)}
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
            </>
          )}

          {showDetail && selectedCase && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-card rounded-lg shadow-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-xl font-bold text-text">{selectedCase.title}</h3>
                  <button type="button" onClick={() => setShowDetail(false)}
                    className="text-text-secondary hover:text-text text-2xl leading-none">&times;</button>
                </div>
                <div className="space-y-4 mb-4">
                  {((selectedCase.media && selectedCase.media.length ? selectedCase.media : []).map((m, idx) => (
                    m.type === 'video' ? (
                      <video key={idx} src={resolveMediaUrl(m.url)} controls className="w-full rounded-md bg-black max-h-96" />
                    ) : (
                      <img key={idx} src={resolveMediaUrl(m.url)} alt={selectedCase.title} className="w-full rounded-md object-contain max-h-96" />
                    )
                  )))}
                  {(!selectedCase.media || selectedCase.media.length === 0) && (
                    <div className="text-center text-text-secondary py-8">该案例暂无内容</div>
                  )}
                </div>
                <div className="bg-gray-50 rounded-md p-4">
                  <h4 className="text-text font-semibold mb-2">案例描述</h4>
                  <RichText text={selectedCase.description} className="text-text-secondary whitespace-pre-wrap" />
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default PartnerDashboard;
