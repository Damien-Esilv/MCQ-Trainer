import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AppIcon } from './AppIcon';
import { RichContent } from './RichContent';

export interface RichSelectOption {
  value: string;
  label: string;
}

interface RichSelectProps {
  options: RichSelectOption[];
  value: string;
  placeholder: string;
  disabled?: boolean;
  status?: 'default' | 'correct' | 'wrong';
  variant?: 'block' | 'inline';
  allowClear?: boolean;
  mediaUrls?: Record<string, string>;
  ariaLabel?: string;
  onChange: (value: string) => void;
}

export function RichSelect({
  options,
  value,
  placeholder,
  disabled = false,
  status = 'default',
  variant = 'block',
  allowClear = false,
  mediaUrls,
  ariaLabel,
  onChange,
}: RichSelectProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    minWidth: number;
    maxWidth: number;
    maxHeight: number;
  }>({ top: 0, left: 0, minWidth: 180, maxWidth: 480, maxHeight: 280 });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  const computePosition = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const minWidth = Math.max(rect.width, variant === 'inline' ? 200 : rect.width);
    const maxWidth = Math.min(window.innerWidth - 24, 520);
    const menuWidth = listRef.current?.offsetWidth ?? Math.min(minWidth, maxWidth);
    const menuHeight = listRef.current?.offsetHeight ?? 260;

    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < Math.min(menuHeight, 220) && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(300, openUpward ? spaceAbove : spaceBelow));

    const renderedHeight = Math.min(menuHeight, maxHeight);
    const top = openUpward
      ? Math.max(12, rect.top - renderedHeight - 4)
      : Math.min(window.innerHeight - renderedHeight - 12, rect.bottom + 4);
    const left = Math.min(
      Math.max(12, window.innerWidth - menuWidth - 12),
      Math.max(12, rect.left)
    );

    setCoords({ top, left, minWidth, maxWidth, maxHeight });
  };

  useLayoutEffect(() => {
    if (!open) return;
    computePosition();
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (listRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const onScroll = (e: Event) => {
      if (listRef.current && e.target instanceof Node && listRef.current.contains(e.target)) {
        return;
      }
      setOpen(false);
    };

    const onResize = () => setOpen(false);

    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  const toggleOpen = () => {
    if (disabled) return;
    setOpen((prev) => !prev);
  };

  const handleSelect = (nextVal: string) => {
    setOpen(false);
    onChange(nextVal);
    triggerRef.current?.focus();
  };

  const triggerClasses = [
    'rich-select-trigger',
    variant === 'inline' ? 'rich-select-trigger--inline' : 'rich-select-trigger--block',
    status === 'correct' ? 'rich-select-trigger--correct' : '',
    status === 'wrong' ? 'rich-select-trigger--wrong' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={triggerClasses}
        disabled={disabled}
        onClick={toggleOpen}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        <span className="rich-select-value">
          {selectedOption ? (
            <RichContent content={selectedOption.label} mediaUrls={mediaUrls} inline />
          ) : (
            <span className="rich-select-placeholder">{placeholder}</span>
          )}
        </span>
        <AppIcon
          name="chevronDown"
          size={14}
          className={`rich-select-chevron ${open ? 'rich-select-chevron--open' : ''}`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={listRef}
            className="rich-select-popover"
            role="listbox"
            aria-label={ariaLabel}
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              minWidth: `${coords.minWidth}px`,
              maxWidth: `${coords.maxWidth}px`,
              maxHeight: `${coords.maxHeight}px`,
            }}
          >
            {allowClear && value !== '' && (
              <button
                type="button"
                role="option"
                aria-selected={false}
                className="rich-select-option rich-select-option--clear"
                onClick={() => handleSelect('')}
              >
                <span className="rich-select-option-label">{placeholder}</span>
              </button>
            )}
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`rich-select-option ${
                    isSelected ? 'rich-select-option--selected' : ''
                  }`}
                  onClick={() => handleSelect(opt.value)}
                >
                  <span className="rich-select-option-label">
                    <RichContent content={opt.label} mediaUrls={mediaUrls} inline />
                  </span>
                  {isSelected && (
                    <span className="rich-select-option-check">
                      <AppIcon name="check" size={14} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
