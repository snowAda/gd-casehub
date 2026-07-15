import React from 'react';

const CompanyFooter = () => (
  <footer className="bg-primary text-white mt-2">
    <div className="w-full px-4 py-8">
      <div className="flex items-center gap-2 mb-3">
        <img
          src="/logo.png"
          alt="智能科技赋能引擎"
          className="h-9 w-9 rounded object-contain"
        />
        <span className="font-bold">智能科技赋能引擎</span>
      </div>
      <p className="text-sm text-blue-200 max-w-2xl leading-relaxed">
        我们专注于智能家居、物联网技术与人工智能应用的解决方案，通过技术创新与定制化服务，
        为家庭、商业和工业提供全面的智能化支持，提升用户体验与业务效率。
      </p>
      <p className="text-xs text-blue-300 mt-4">
        © {new Date().getFullYear()} 智能科技赋能引擎 GaiaSmartHome. 保留所有权利。
      </p>
    </div>
  </footer>
);

export default CompanyFooter;
