import React from 'react';
import { User } from 'firebase/auth';
import {
  BisCatalog,
  ClassInfo,
  Faction,
  ModuleId,
  Ruleset,
  SpecData,
} from '../types';
import { MODULE_ORDER, MODULE_REGISTRY } from '../modules/registry';
import { roleBadgeCn } from '../utils';

interface TopNavigatorProps {
  catalog: BisCatalog;
  activeClass: ClassInfo;
  activeSpec: SpecData;
  secondarySpecId: string;
  faction: Faction;
  ruleset: Ruleset;
  activeModule: ModuleId;
  activeTab: string;
  isNewsView: boolean;
  hasPinnedHotfix: boolean;
  user: User | null;
  authBusy: boolean;
  tabBadges: Record<string, string | number | undefined>;
  onSelectClass: (classId: string) => void;
  onSelectSpec: (specId: string) => void;
  onSelectDualSpec: (specId: string) => void;
  onSelectFaction: (faction: Faction) => void;
  onSelectRuleset: (ruleset: Ruleset) => void;
  onSelectModule: (moduleId: ModuleId) => void;
  onSelectTab: (tabId: string) => void;
  onOpenNews: () => void;
  onPrefetchModule: (moduleId: ModuleId) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const TopNavigator: React.FC<TopNavigatorProps> = ({
  catalog,
  activeClass,
  activeSpec,
  secondarySpecId,
  faction,
  ruleset,
  activeModule,
  activeTab,
  isNewsView,
  hasPinnedHotfix,
  user,
  authBusy,
  tabBadges,
  onSelectClass,
  onSelectSpec,
  onSelectDualSpec,
  onSelectFaction,
  onSelectRuleset,
  onSelectModule,
  onSelectTab,
  onOpenNews,
  onPrefetchModule,
  onSignIn,
  onSignOut,
}) => {
  const classSpecs = activeClass.spec_ids
    .map((id) => catalog.specs[id])
    .filter(Boolean);
  const currentModule = MODULE_REGISTRY[activeModule];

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
                <h1>无限工坊</h1>
                <p>{currentModule.subtitleCn}</p>
              </div>
              {/* Compact stage toggle visible on mobile inside sticky header */}
              <div className="mobile-header-stage-switch" role="group" aria-label="阶段切换">
                {MODULE_ORDER.map((mid) => {
                  const mod = MODULE_REGISTRY[mid];
                  const active = !isNewsView && activeModule === mid;
                  return (
                    <button
                      key={mid}
                      type="button"
                      className={`mhs-btn ${active ? 'active' : ''}`}
                      onTouchStart={() => onPrefetchModule(mid)}
                      onClick={() => onSelectModule(mid)}
                    >
                      {mod.shortLabelCn}
                    </button>
                  );
                })}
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

              <button
                type="button"
                id="btn-mobile-news"
                className={`header-news-btn ${isNewsView ? 'active' : ''}`}
                onClick={onOpenNews}
                aria-label="热修与资讯"
              >
                <span aria-hidden="true">📰</span>
                <span>资讯</span>
                {hasPinnedHotfix && <span className="hotfix-dot" aria-hidden="true" />}
              </button>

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

      {/* Desktop unified two-level bar: Stage Switcher | Module Sub-Tabs | Global News */}
      <div className="container no-print">
        <div className="desktop-nav-shell">
          <div className="stage-switcher" role="tablist" aria-label="阶段模块切换">
            {MODULE_ORDER.map((mid) => {
              const mod = MODULE_REGISTRY[mid];
              const isSelected = !isNewsView && activeModule === mid;
              return (
                <button
                  key={mid}
                  type="button"
                  role="tab"
                  id={`module-btn-${mid}`}
                  aria-selected={isSelected}
                  className={`stage-btn ${isSelected ? 'active' : ''}`}
                  onMouseEnter={() => onPrefetchModule(mid)}
                  onFocus={() => onPrefetchModule(mid)}
                  onClick={() => onSelectModule(mid)}
                >
                  <span aria-hidden="true">{mod.icon}</span>
                  <span>{mod.labelCn}</span>
                  {mod.badgeCn && <span className="stage-new-badge">{mod.badgeCn}</span>}
                </button>
              );
            })}
          </div>

          <span className="nav-divider" aria-hidden="true" />

          <div className="desktop-tabs" role="tablist" aria-label={`${currentModule.labelCn}功能分页`}>
            {currentModule.tabs.map((t) => {
              const active = !isNewsView && activeTab === t.id;
              const badge = tabBadges[`${activeModule}:${t.id}`];
              return (
                <button
                  key={`${activeModule}-${t.id}`}
                  type="button"
                  role="tab"
                  id={`tab-${activeModule}-${t.id}`}
                  aria-selected={active}
                  className={`tab-btn ${active ? 'active' : ''}`}
                  onClick={() => onSelectTab(t.id)}
                >
                  <span>{t.label}</span>
                  {badge !== undefined && badge !== '' && (
                    <span className="tab-badge">{badge}</span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            id="tab-news"
            className={`global-news-tab ${isNewsView ? 'active' : ''}`}
            onClick={onOpenNews}
          >
            <span aria-hidden="true">📰</span>
            <span>热修与资讯</span>
            {hasPinnedHotfix && <span className="hotfix-dot" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile single-row bottom tab bar scoped to active module (6 items, zero horizontal scroll) */}
      <nav className="mobile-bottom-nav no-print" aria-label={`${currentModule.labelCn}移动端导航`}>
        {currentModule.tabs.map((t) => {
          const active = !isNewsView && activeTab === t.id;
          return (
            <button
              key={`${activeModule}-${t.id}`}
              type="button"
              id={`mob-tab-${activeModule}-${t.id}`}
              className={`mob-tab ${active ? 'active' : ''}`}
              onClick={() => onSelectTab(t.id)}
            >
              <span className="mob-icon" aria-hidden="true">
                {t.icon}
              </span>
              <span className="mob-lbl">{t.mobLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
