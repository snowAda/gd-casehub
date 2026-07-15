import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import 'video.js/dist/video-js.css';
import { apiUrl, resolveMediaUrl, formatDateTime } from '../config';
import CompanyHeader from '../components/CompanyHeader';
import CompanyFooter from '../components/CompanyFooter';
import RichText from '../components/RichText';

const VideoPlayer = lazy(() => import('./VideoPlayer'));

const CaseDetail = () => {
  const { id } = useParams();
  const [caseItem, setCaseItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const shareCode = localStorage.getItem('shareCode');
    if (!shareCode) {
      navigate('/');
      return;
    }

    const fetchCaseDetail = async () => {
      try {
        const response = await fetch(apiUrl(`/api/case/${id}`));
        if (response.ok) {
          const data = await response.json();
          setCaseItem(data);
          recordLog('pageView');
        } else {
          console.error('获取案例详情失败');
        }
      } catch (err) {
        console.error('获取案例详情失败:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchCaseDetail();
  }, [id, navigate]);

  const handlePlay = () => {
    setIsPlaying(true);
    recordLog('videoPlay');
  };

  const handlePause = () => {
    setIsPlaying(false);
  };

  const recordLog = async (type) => {
    try {
      const shareCode = localStorage.getItem('shareCode');
      const channelId = localStorage.getItem('channelId');
      await fetch(apiUrl('/api/log/record'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          caseId: id,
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

  const handleDownload = (url) => {
    recordLog('download');
    if (!url) return;
    const a = document.createElement('a');
    a.href = apiUrl(`/api/media/download?url=${encodeURIComponent(url)}`);
    const fname = decodeURIComponent(url.split('/').pop().split('?')[0]);
    a.download = fname || 'download';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleBack = () => {
    navigate('/cases');
  };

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

  if (!caseItem) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-24 h-24 mx-auto mb-4 text-text-secondary">
            <svg className="w-full h-full" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-text mb-2">案例不存在</h3>
          <p className="text-text-secondary mb-4">该案例可能已被删除或不存在</p>
          <button onClick={handleBack}
            className="bg-secondary text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors">
            返回案例列表
          </button>
        </div>
      </div>
    );
  }

  const media = (caseItem.media && caseItem.media.length)
    ? caseItem.media
    : (caseItem.videoUrl ? [{ type: 'video', url: caseItem.videoUrl, cover: caseItem.cover || caseItem.videoCover || '' }] : []);

  return (
    <div className="min-h-screen bg-background">
      <nav className="bg-primary text-white shadow-lg">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center">
            <button onClick={handleBack} className="mr-4 text-white hover:text-gray-200 transition-colors">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h1 className="text-2xl font-bold">案例展示平台</h1>
          </div>
          <div className="text-sm bg-white bg-opacity-20 px-3 py-1 rounded-full">欢迎访问</div>
        </div>
      </nav>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-6">
            <div className="flex flex-wrap items-center gap-3 mb-4">
              {caseItem.createdAt && (
                <span className="text-sm text-text-secondary">
                  {formatDateTime(caseItem.createdAt)}
                </span>
              )}
            </div>
            <h2 className="text-3xl font-bold text-text mb-4">{caseItem.title}</h2>
          </div>

          {media.length > 0 ? (
            <div className="space-y-8">
              {media.map((m, idx) => m.type === 'video' ? (
                <div key={idx} className="bg-card rounded-xl shadow-lg overflow-hidden">
                  <Suspense fallback={<div className="flex items-center justify-center h-80 text-text-secondary">加载播放器...</div>}>
                    <VideoPlayer
                      videoUrl={resolveMediaUrl(m.url)}
                      poster={resolveMediaUrl(m.cover || '')}
                      onPlay={handlePlay}
                      onPause={handlePause}
                    />
                  </Suspense>
                  <div className="p-4 bg-gray-50 border-t border-border">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center text-sm text-text-secondary">
                        <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        {isPlaying ? '播放中' : '已暂停'}
                      </div>
                      <button onClick={() => handleDownload(m.url)}
                        className="bg-accent text-white px-4 py-2 rounded-md hover:bg-orange-600 transition-colors flex items-center">
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        下载视频
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div key={idx} className="bg-card rounded-xl shadow-md overflow-hidden">
                  <img src={resolveMediaUrl(m.url)} alt={caseItem.title} className="w-full object-contain max-h-[80vh]" />
                </div>
              ))}
            </div>
          ) : (
            <div className="mb-8 bg-card rounded-xl shadow-md p-12 text-center text-text-secondary">
              该案例暂无内容
            </div>
          )}

          <div className="bg-card rounded-xl shadow-md p-6 mb-8">
            <h3 className="text-xl font-bold text-text mb-4">案例详情</h3>
            <div className="prose prose-lg text-text-secondary max-w-none">
              <RichText text={caseItem.description} />
            </div>
          </div>

          <div className="flex justify-center">
            <button onClick={handleBack}
              className="bg-gray-200 text-text px-6 py-3 rounded-md hover:bg-gray-300 transition-colors flex items-center">
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              返回案例列表
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CaseDetail;
