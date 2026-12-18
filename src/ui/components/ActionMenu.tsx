import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AppIconName } from '../../assets/assets.registry';
import { useI18n } from '../hooks/useI18n';
import { AppIcon } from './AppIcon';

export interface ActionMenuItem {
  label: string;
  icon: AppIconName;
  danger?: boolean;
  onClick: () => void;
}

interface ActionMenuProps {
  items: ActionMenuItem[];
  buttonSize?: 'sm' | 'xs';
}

export function ActionMenu({ items, buttonSize = 'sm' }: ActionMenuProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight?: number }>({
    top: 0,
    left: 0,
  });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const toggleMenu = () => {
    setOpen((prev) => !prev);
  };

  useLayoutEffect(() => {
    if (!open) return;
    const triggerRect = triggerRef.current?.getBoundingClientRect();
    const menuEl = menuRef.current;
    if (!triggerRect || !menuEl) return;

    const margin = 12;
    const gap = 6;
    const menuRect = menuEl.getBoundingClientRect();
    const menuWidth = Math.max(menuRect.width, 200);
    const menuHeight = menuRect.height;

    const left = Math.min(
      window.innerWidth - menuWidth - margin,
      Math.max(margin, triggerRect.right - menuWidth)
    );

    const spaceBelow = window.innerHeight - triggerRect.bottom - gap - margin;
    const spaceAbove = triggerRect.top - gap - margin;

    if (menuHeight <= spaceBelow) {
      setPos({ top: triggerRect.bottom + gap, left });
    } else if (menuHeight <= spaceAbove) {
      setPos({ top: triggerRect.top - gap - menuHeight, left });
    } else if (spaceBelow >= spaceAbove) {
      setPos({
        top: triggerRect.bottom + gap,
        left,
        maxHeight: Math.max(120, spaceBelow),
      });
    } else {
      const clampedH = Math.max(120, spaceAbove);
      setPos({
        top: Math.max(margin, triggerRect.top - gap - clampedH),
        left,
        maxHeight: clampedH,
      });
    }
  }, [open, items.length]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScrollOrResize = () => setOpen(false);

    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`btn btn--ghost ${buttonSize === 'xs' ? 'btn--icon-xs' : 'btn--icon-sm'}`}
        onClick={toggleMenu}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('common.moreActions')}
        title={t('common.moreActions')}
      >
        <AppIcon name="moreHorizontal" size={15} />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="action-menu-popover"
            style={{
              top: `${pos.top}px`,
              left: `${pos.left}px`,
              maxHeight: pos.maxHeight ? `${pos.maxHeight}px` : undefined,
              overflowY: pos.maxHeight ? 'auto' : undefined,
            }}
            role="menu"
          >
            {items.map((item, idx) => (
              <button
                key={idx}
                type="button"
                role="menuitem"
                className={`action-menu-item ${
                  item.danger ? 'action-menu-item--danger' : ''
                }`}
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
              >
                <AppIcon name={item.icon} size={14} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
