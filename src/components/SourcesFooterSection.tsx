import React from 'react';
import { ModuleId, P1SourceRef, SpecData } from '../types';

interface SourcesFooterSectionProps {
  spec: SpecData;
  generatedAt: string;
  activeModule: ModuleId;
  p1GeneratedAt?: string;
  p1Sources?: P1SourceRef[];
}

const P1_NOTES = [
  'P1 配装权重与 EP 评分为基于当前已发现团本掉落与社区模拟的估算值，将随开荒进度持续更新。',
  '守望者崇敬档 4 枚印记戒指（275976/275977/275979/275980）在客户端 1.60.1 中显示装等 60，实际品质为史诗且属性高于尊敬档（68），此处保留客户端真实值。',
  'T1 手部代币任务「血之契约（Blood Pact）」中伊莫塔尔所在翼区表述在不同外站间存在细微差异，请以游戏内任务日志为准。',
  '德鲁伊野性坦克 T1 5 件套树皮术减冷却数值原文存在笔误（2- sec），待客户端二次核验。',
];

export const SourcesFooterSection: React.FC<SourcesFooterSectionProps> = ({
  spec,
  generatedAt,
  activeModule,
  p1GeneratedAt,
  p1Sources,
}) => {
  const showP1 = activeModule === 'p1' && p1Sources && p1Sources.length > 0;
  const displayDate = showP1 ? p1GeneratedAt || generatedAt : generatedAt;

  return (
    <footer className="app-footer">
      <div className="container">
        <div className="two-col-grid">
          <div className="panel" style={{ padding: '14px 16px' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 13.5, color: 'var(--ink-primary)' }}>
              {showP1 ? 'P1 数据透明度与已知差异说明' : '未核实或存在出入的地方'}
            </h3>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.65 }}>
              {(showP1 ? P1_NOTES : spec.unverified).map((u, i) => (
                <li key={i}>{u}</li>
              ))}
            </ul>
          </div>
          <div className="panel" style={{ padding: '14px 16px' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 13.5, color: 'var(--ink-primary)' }}>
              数据来源与更新日期（{displayDate}）
            </h3>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, lineHeight: 1.65 }}>
              {showP1
                ? p1Sources.map((s, i) => (
                    <li key={i}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer">
                        {s.name}
                      </a>{' '}
                      <span style={{ color: 'var(--ink-muted)' }}>
                        ({s.page_date || s.date || displayDate})
                      </span>
                    </li>
                  ))
                : spec.sources.map((s, i) => (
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
          魔兽世界：无限（WoW: Forever）社区配装参考工具 · 数据截至 {displayDate} · 勾选与备注支持跨端云端同步
        </div>
      </div>
    </footer>
  );
};
