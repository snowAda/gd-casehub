import React from 'react';

const CompanyHeader = () => (
  <header className="bg-primary text-white shadow-lg">
    <div className="w-full px-4 py-3 flex items-center gap-3">
      <img
        src="/logo.png"
        alt="智能科技赋能引擎"
        className="h-12 w-12 rounded object-contain"
      />
      <div className="leading-tight">
        <div className="text-lg font-bold">智能科技赋能引擎</div>
        <div className="text-xs text-blue-200">人工智能 + 数字基建赋能行业创新</div>
      </div>
    </div>
  </header>
);

export default CompanyHeader;
