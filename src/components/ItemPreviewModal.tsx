import React, { useEffect } from 'react';
import { ItemRecord } from '../types';
import { ItemTooltipCard } from './ItemTooltipCard';

interface ItemPreviewModalProps {
  item: ItemRecord | null;
  contextNote?: string;
  obtainState?: {
    checked: boolean;
    label?: string;
    onToggle: () => void;
  };
  onClose: () => void;
}

export const ItemPreviewModal: React.FC<ItemPreviewModalProps> = ({
  item,
  contextNote,
  obtainState,
  onClose,
}) => {
  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${item.name_cn} 物品详情`}
      onClick={onClose}
    >
      <div className="modal-card item-preview-modal" onClick={(e) => e.stopPropagation()}>
        <ItemTooltipCard item={item} defaultExpandSet />
        {contextNote && (
          <div className="preview-context-note">{contextNote}</div>
        )}
        <div className="preview-modal-actions">
          {obtainState ? (
            <button
              type="button"
              className={`choice-check-btn ${obtainState.checked ? 'is-checked' : ''}`}
              onClick={obtainState.onToggle}
            >
              <span className="check-box">{obtainState.checked ? '✓' : ''}</span>
              <span>{obtainState.label || (obtainState.checked ? '已拿到' : '标记已拿到')}</span>
            </button>
          ) : (
            <span />
          )}
          <button type="button" className="btn btn-sm" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};
