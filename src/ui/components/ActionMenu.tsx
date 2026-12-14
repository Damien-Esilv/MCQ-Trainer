import { useEffect, useRef, useState } from 'react';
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
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const toggleMenu = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = 200;
      const left = Math.min(
        window.innerWidth - menuWidth - 12,
        Math.max(12, rect.right - menuWidth)
      );
      const top = Math.min(window.innerHeight - 220, rect.bottom + 6);
      setCoords({ top, left });
    }
    setOpen(true);
  };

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
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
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
