import React from 'react';

// 先转义 HTML，避免 XSS；仅注入安全的 <strong> 与 <br />
const escapeHtml = (s) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const renderRich = (text) => {
  if (!text) return '';
  let html = escapeHtml(text);
  // 加粗：**文字**
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // 换行
  html = html.split('\n').join('<br />');
  return html;
};

const RichText = ({ text, className = '' }) => (
  <div className={className} dangerouslySetInnerHTML={{ __html: renderRich(text) }} />
);

export default RichText;
