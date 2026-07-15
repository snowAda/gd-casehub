import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';

// 懒加载组件
const ShareCodeAuth = lazy(() => import('./pages/ShareCodeAuth'));
const CaseList = lazy(() => import('./pages/CaseList'));
const CaseDetail = lazy(() => import('./pages/CaseDetail'));
const AdminLogin = lazy(() => import('./pages/admin/Login'));
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminCase = lazy(() => import('./pages/admin/Case'));
const AdminChannel = lazy(() => import('./pages/admin/Channel'));
const AdminShareCode = lazy(() => import('./pages/admin/ShareCode'));
const AdminLog = lazy(() => import('./pages/admin/Log'));
const AdminCategory = lazy(() => import('./pages/admin/Category'));
const AdminPartner = lazy(() => import('./pages/admin/Partner'));
const PartnerLogin = lazy(() => import('./pages/partner/PartnerLogin'));
const PartnerDashboard = lazy(() => import('./pages/partner/PartnerDashboard'));
const PartnerShare = lazy(() => import('./pages/partner/ShareManage'));

function App() {
  return (
    <Router>
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center">加载中...</div>}>
        <Routes>
          <Route path="/" element={<ShareCodeAuth />} />
          <Route path="/cases" element={<CaseList />} />
          <Route path="/case/:id" element={<CaseDetail />} />
          <Route path="/cases/:id" element={<CaseDetail />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/case" element={<AdminCase />} />
          <Route path="/admin/channel" element={<AdminChannel />} />
          <Route path="/admin/category" element={<AdminCategory />} />
          <Route path="/admin/sharecode" element={<AdminShareCode />} />
          <Route path="/admin/log" element={<AdminLog />} />
          <Route path="/admin/partner" element={<AdminPartner />} />
          <Route path="/partner/login" element={<PartnerLogin />} />
          <Route path="/partner" element={<PartnerDashboard />} />
          <Route path="/partner/share" element={<PartnerShare />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;