import React from 'react';
import { SpecData } from '../types';

interface SourcesFooterSectionProps {
  spec: SpecData;
  generatedAt: string;
}

export const SourcesFooterSection: React.FC<SourcesFooterSectionProps> = ({
  spec,
  generatedAt,
}) => {
  return (
    <footer className="app-footer">
      <div className="container">
        <div className="two-col-grid">
          <div className="panel" style={{ padding: '14px 16px' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 13.5, color: 'var(--ink-primary)' }}>
              未核实或存在出入的地方
            </h3>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.65 }}>
              {spec.unverified.map((u, i) => (
                <li key={i}>{u}</li>
              ))}
            </ul>
          </div>
          <div className="panel" style={{ padding: '14px 16px' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 13.5, color: 'var(--ink-primary)' }}>
              数据来源与更新日期（{generatedAt}）
            </h3>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.65 }}>
              {spec.sources.map((s, i) => (
                <li key={i}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer">
                    {s.name}
                  </a>{' '}
                  <span style={{ color: 'var(--ink-muted)' }}>({s.date})</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div style={{ textAlign: 'center', marginTop: 18, fontSize: 11.5, color: 'var(--ink-muted)' }}>
          魔兽世界：无限（WoW: Forever）社区配装参考工具 · 数据截至 {generatedAt} · 勾选与备注支持跨端云端同步
        </div>
      </div>
    </footer>
  );
};
