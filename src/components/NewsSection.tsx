import React, { useMemo, useState } from 'react';
import {
  BisCatalog,
  ClassInfo,
  ItemRecord,
  NewsCategory,
  NewsPayload,
} from '../types';
import { handleIconError, qualityClass, resolveIconUrl } from '../utils';
import { ItemTooltipCard } from './ItemTooltipCard';

interface NewsSectionProps {
  newsData: NewsPayload | null;
  loading: boolean;
  error: string | null;
  activeClass: ClassInfo;
  catalog: BisCatalog;
  itemsDb: Record<string, ItemRecord>;
  onRefresh: () => void;
  onSelectClass: (classId: string) => void;
}

const CATEGORY_LABEL: Record<NewsCategory, string> = {
  hotfix: '热修',
  news: '资讯',
  event: '活动',
};

const EXTERNAL_ITEM_NAMES: Record<number, string> = {
  12217: '龙息红椒',
  3824: '暗影之油',
  3829: '冰霜之油',
  18329: '急速秘药',
};

function formatUtc8Display(iso: string): string {
  if (!iso) return '';
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (m) return `${m[1]} ${m[2]} (UTC+8)`;
  return iso;
}

export const NewsSection: React.FC<NewsSectionProps> = ({
  newsData,
  loading,
  error,
  activeClass,
  catalog,
  itemsDb,
  onRefresh,
  onSelectClass,
}) => {
  const [category, setCategory] = useState<'all' | NewsCategory>('all');
  const [onlyCurrentClass, setOnlyCurrentClass] = useState(false);
  const [previewItem, setPreviewItem] = useState<ItemRecord | null>(null);

  const classMap = useMemo(() => {
    const map = new Map<string, ClassInfo>();
    for (const c of catalog.classes) map.set(c.id, c);
    return map;
  }, [catalog.classes]);

  const counts = useMemo(() => {
    const list = newsData?.items || [];
    return {
      all: list.length,
      hotfix: list.filter((i) => i.category === 'hotfix').length,
      news: list.filter((i) => i.category === 'news').length,
      event: list.filter((i) => i.category === 'event').length,
    };
  }, [newsData]);

  const filteredItems = useMemo(() => {
    const list = [...(newsData?.items || [])];
    list.sort((a, b) => {
      const pinDiff = Number(b.pinned) - Number(a.pinned);
      if (pinDiff !== 0) return pinDiff;
      return b.published_at_utc8.localeCompare(a.published_at_utc8);
    });
    return list.filter((it) => {
      if (category !== 'all' && it.category !== category) return false;
      if (onlyCurrentClass) {
        return (
          it.affected_classes.includes('all') ||
          it.affected_classes.includes(activeClass.id)
        );
      }
      return true;
    });
  }, [newsData, category, onlyCurrentClass, activeClass.id]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="panel">
        <div className="panel-title">
          <span className="panel-title-bar">热修与资讯动态</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {newsData?.updated_at_utc8 && (
              <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                最近更新：{formatUtc8Display(newsData.updated_at_utc8)}
              </span>
            )}
            <button
              type="button"
              className="btn btn-sm"
              onClick={onRefresh}
              disabled={loading}
            >
              {loading ? '刷新中…' : '刷新动态'}
            </button>
          </div>
        </div>

        <div className="filter-toolbar" style={{ marginBottom: 0 }}>
          <div className="chip-row">
            {(['all', 'hotfix', 'news', 'event'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-chip ${category === cat ? 'active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat === 'all' ? '全部' : CATEGORY_LABEL[cat]} ({counts[cat]})
              </button>
            ))}

            <button
              type="button"
              className={`filter-chip ${onlyCurrentClass ? 'active' : ''}`}
              style={
                onlyCurrentClass
                  ? {
                      borderColor: activeClass.color,
                      color: activeClass.color,
                      background: 'rgba(255,255,255,0.06)',
                    }
                  : undefined
              }
              onClick={() => setOnlyCurrentClass((v) => !v)}
            >
              仅看与当前职业（{activeClass.name_cn}）相关
            </button>
          </div>
        </div>
      </div>

      {error && !newsData && (
        <div className="banner banner-warn">
          <span>暂未获取到最新热修与资讯：{error}</span>
          <button type="button" className="btn btn-sm" onClick={onRefresh}>
            重试
          </button>
        </div>
      )}

      {loading && !newsData ? (
        <div className="panel" style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--ink-muted)' }}>
          正在加载最新热修与资讯…
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--ink-muted)' }}>
          当前筛选条件下暂无匹配动态，可尝试切换到「全部」或关闭职业过滤。
        </div>
      ) : (
        <div className="news-list">
          {filteredItems.map((it) => {
            const isAllClass = it.affected_classes.includes('all');
            const isRelevant = isAllClass || it.affected_classes.includes(activeClass.id);

            return (
              <article
                key={it.id}
                className={`panel news-card ${it.pinned ? 'is-pinned' : ''} ${isRelevant ? 'is-relevant' : ''}`}
              >
                <div className="news-card-head">
                  <div className="news-badges">
                    {it.pinned && <span className="tag tag-pinned">置顶</span>}
                    <span className={`tag tag-news-${it.category}`}>
                      {CATEGORY_LABEL[it.category]}
                    </span>
                    {isRelevant && (
                      <span className="tag tag-relevant">
                        与当前{activeClass.name_cn}相关
                      </span>
                    )}
                  </div>
                  <time className="news-time" dateTime={it.published_at_utc8}>
                    {formatUtc8Display(it.published_at_utc8)}
                  </time>
                </div>

                <h3 className="news-title">{it.title}</h3>
                <p className="news-summary">{it.summary}</p>

                {it.gear_impact && (
                  <div className="news-impact-box">
                    <b>配装与实战影响：</b>
                    <span>{it.gear_impact}</span>
                  </div>
                )}

                <div className="news-meta-rows">
                  <div className="news-meta-group">
                    <span className="news-meta-label">受影响职业：</span>
                    {isAllClass ? (
                      <span className="tag tag-vendor">全职业通用</span>
                    ) : (
                      it.affected_classes.map((cid) => {
                        const cls = classMap.get(cid);
                        if (!cls) return null;
                        const active = cid === activeClass.id;
                        return (
                          <button
                            key={cid}
                            type="button"
                            className={`news-class-chip ${active ? 'active' : ''}`}
                            style={{ '--cls-color': cls.color } as React.CSSProperties}
                            onClick={() => onSelectClass(cid)}
                            title={`切换至${cls.name_cn}`}
                          >
                            <span className="class-dot" />
                            <span>{cls.name_cn}</span>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {it.affected_item_ids.length > 0 && (
                    <div className="news-meta-group">
                      <span className="news-meta-label">关联物品：</span>
                      {it.affected_item_ids.map((id) => {
                        const rec = itemsDb[String(id)];
                        if (rec) {
                          return (
                            <button
                              key={id}
                              type="button"
                              className={`news-item-pill is-clickable ${qualityClass(rec.quality)}`}
                              onClick={() => setPreviewItem(rec)}
                              title={`点击查看「${rec.name_cn}」完整属性`}
                            >
                              <img
                                src={resolveIconUrl(rec.icon)}
                                alt=""
                                width={18}
                                height={18}
                                loading="lazy"
                                decoding="async"
                                onError={handleIconError}
                              />
                              <span>{rec.name_cn}</span>
                            </button>
                          );
                        }
                        const extName = EXTERNAL_ITEM_NAMES[id] || `物品 #${id}`;
                        return (
                          <a
                            key={id}
                            href={`https://www.wowhead.com/forever/item=${id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="news-item-pill is-external"
                            title="前往 Wowhead 无限服查看详情"
                          >
                            <span>{extName}</span>
                            <span className="mono" style={{ fontSize: 10.5, opacity: 0.78 }}>
                              #{id} ↗
                            </span>
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="news-card-foot">
                  <a
                    href={it.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="news-source-link"
                  >
                    查看来源报道 ↗
                  </a>
                  <span className="news-foot-dates">
                    来源日期：{it.source_date} · 核验日期：{it.retrieved_at_utc8} (UTC+8)
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {newsData?._source === 'bundled_fallback' && (
        <div className="news-fallback-note">当前显示本地缓存快照</div>
      )}

      {previewItem && (
        <div className="modal-backdrop" onClick={() => setPreviewItem(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontWeight: 700, fontSize: 15 }}>物品详情预览（ID: {previewItem.id}）</span>
              <button type="button" className="btn btn-sm" onClick={() => setPreviewItem(null)}>
                关闭
              </button>
            </div>
            <ItemTooltipCard item={previewItem} defaultExpandSet={true} />
          </div>
        </div>
      )}
    </div>
  );
};
