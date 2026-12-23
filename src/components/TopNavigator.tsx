import React from 'react';
import { User } from 'firebase/auth';
import {
  AppTab,
  BisCatalog,
  ClassInfo,
  Faction,
  Ruleset,
  SpecData,
} from '../types';
import { roleBadgeCn } from '../utils';

interface TopNavigatorProps {
  catalog: BisCatalog;
  activeClass: ClassInfo;
  activeSpec: SpecData;
  secondarySpecId: string;
  faction: Faction;
  ruleset: Ruleset;
  activeTab: AppTab;
  user: User | null;
  authBusy: boolean;
  mainDoneCount: number;
  mainTotalCount: number;
  onSelectClass: (classId: string) => void;
  onSelectSpec: (specId: string) => void;
  onSelectDualSpec: (specId: string) => void;
  onSelectFaction: (faction: Faction) => void;
  onSelectRuleset: (ruleset: Ruleset) => void;
  onSelectTab: (tab: AppTab) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

const TABS: { id: AppTab; label: string; mobLabel: string; icon: string }[] = [
  { id: 'gear', label: '配装主表', mobLabel: '配装', icon: '⚔️' },
  { id: 'routes', label: '60 前副本路线', mobLabel: '路线', icon: '🗺️' },
  { id: 't05', label: 'T0 → T0.5 全景', mobLabel: 'T0.5', icon: '🛡️' },
  { id: 'stats', label: '属性与命中核算', mobLabel: '命中', icon: '📊' },
  { id: 'planner', label: '牌子与奥山花费', mobLabel: '牌子', icon: '🪙' },
  { id: 'boe', label: '装绑与拍卖参考', mobLabel: '拍卖', icon: '⚖️' },
  { id: 'news', label: '热修与资讯', mobLabel: '资讯', icon: '📰' },
];

export const TopNavigator: React.FC<TopNavigatorProps> = ({
  catalog,
  activeClass,
  activeSpec,
  secondarySpecId,
  faction,
  ruleset,
  activeTab,
  user,
  authBusy,
  mainDoneCount,
  mainTotalCount,
  onSelectClass,
  onSelectSpec,
  onSelectDualSpec,
  onSelectFaction,
  onSelectRuleset,
  onSelectTab,
  onSignIn,
  onSignOut,
}) => {
  const classSpecs = activeClass.spec_ids
    .map((id) => catalog.specs[id])
    .filter(Boolean);

  return (
    <>
      <header className="top-header no-print">
        <div className="container">
          <div className="header-brand-row">
            <div className="brand-group">
              <div className="brand-crest" aria-hidden="true">
                W
              </div>
              <div className="brand-titles">
                <h1>无限工坊 · 全职业团本前毕业配装</h1>
                <p>魔兽世界：无限（WoW: Forever）60级 Pre-Raid BiS · 含 T0.5 原始蓝装出处与双专精规划</p>
              </div>
            </div>

            <div className="header-controls">
              <div className="seg-group" role="group" aria-label="阵营选择">
                <button
                  type="button"
                  id="btn-faction-horde"
                  className={`seg-btn ${faction === 'horde' ? 'active is-horde' : ''}`}
                  onClick={() => onSelectFaction('horde')}
                >
                  部落
                </button>
                <button
                  type="button"
                  id="btn-faction-alliance"
                  className={`seg-btn ${faction === 'alliance' ? 'active is-alliance' : ''}`}
                  onClick={() => onSelectFaction('alliance')}
                >
                  联盟
                </button>
              </div>

              <div className="seg-group" role="group" aria-label="规则服">
                <button
                  type="button"
                  id="btn-ruleset-pvp"
                  className={`seg-btn ${ruleset === 'pvp' ? 'active' : ''}`}
                  onClick={() => onSelectRuleset('pvp')}
                >
                  PvP
                </button>
                <button
                  type="button"
                  id="btn-ruleset-pve"
                  className={`seg-btn ${ruleset === 'pve' ? 'active' : ''}`}
                  onClick={() => onSelectRuleset('pve')}
                >
                  PvE
                </button>
              </div>

              <span className="region-chip">国服 CN</span>

              {user ? (
                <div className="auth-signed">
                  {user.photoURL && (
                    <img
                      className="auth-avatar"
                      src={user.photoURL}
                      alt=""
                      referrerPolicy="no-referrer"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  )}
                  <span style={{ maxWidth: 96, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {user.displayName || '已同步'}
                  </span>
                  <button
                    type="button"
                    className="auth-signout"
                    onClick={onSignOut}
                    title="退出登录"
                  >
                    退出
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  id="btn-google-signin"
                  className="auth-btn"
                  disabled={authBusy}
                  onClick={onSignIn}
                >
                  {authBusy ? '登录中…' : '登录同步进度'}
                </button>
              )}
            </div>
          </div>

          <nav className="class-rail" aria-label="选择职业">
            {catalog.classes.map((cls) => (
              <button
                key={cls.id}
                type="button"
                id={`cls-btn-${cls.id}`}
                className={`class-btn ${cls.id === activeClass.id ? 'active' : ''}`}
                style={{ '--cls-color': cls.color } as React.CSSProperties}
                onClick={() => onSelectClass(cls.id)}
              >
                <span className="class-dot" />
                <span>{cls.name_cn}</span>
              </button>
            ))}
          </nav>

          <div className="spec-bar">
            <div className="spec-pills" role="group" aria-label="选择专精">
              {classSpecs.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  id={`spec-btn-${sp.id}`}
                  className={`spec-pill ${sp.id === activeSpec.id ? 'active' : ''}`}
                  onClick={() => onSelectSpec(sp.id)}
                >
                  <span className={`role-chip role-${sp.role}`}>
                    {roleBadgeCn(sp.role)}
                  </span>
                  <span>{sp.spec_cn.replace(activeClass.name_cn, '').trim() || sp.spec_cn}</span>
                </button>
              ))}
            </div>

            {classSpecs.length > 1 && (
              <div className="dual-select-wrap">
                <label htmlFor="dual-spec-select">双专精对比：</label>
                <select
                  id="dual-spec-select"
                  className="dual-select"
                  value={secondarySpecId}
                  onChange={(e) => onSelectDualSpec(e.target.value)}
                >
                  <option value="">不开启对比</option>
                  {classSpecs
                    .filter((sp) => sp.id !== activeSpec.id)
                    .map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        + {sp.spec_cn}
                      </option>
                    ))}
                </select>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="container no-print">
        <div className="desktop-tabs" role="tablist" aria-label="功能分页">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={activeTab === t.id}
              className={`tab-btn ${activeTab === t.id ? 'active' : ''}`}
              onClick={() => onSelectTab(t.id)}
            >
              <span>{t.label}</span>
              {t.id === 'gear' && (
                <span className="tab-badge">
                  {mainDoneCount}/{mainTotalCount}
                </span>
              )}
              {t.id === 't05' && (
                <span className="tab-badge">8</span>
              )}
            </button>
          ))}
        </div>
      </div>

      <nav className="mobile-bottom-nav no-print" aria-label="移动端导航">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`mob-tab ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => onSelectTab(t.id)}
          >
            <span className="mob-icon" aria-hidden="true">
              {t.icon}
            </span>
            <span>{t.mobLabel}</span>
          </button>
        ))}
      </nav>
    </>
  );
};
