import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

function placeChipClass(active) {
  return active
    ? 'bg-blue-50 font-semibold text-blue-700'
    : 'text-gray-700 hover:bg-gray-50';
}

export default function LogbookPlaceRegionDropdown({
  chips,
  activePlace,
  onSelect,
  allLabel,
  groupLabel,
  placeholderLabel,
}) {
  const listboxId = useId();
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const options = [{ name: '', count: null }, ...chips];
  const selectedIndex = activePlace
    ? Math.max(0, options.findIndex((opt) => opt.name === activePlace))
    : 0;
  const triggerLabel = activePlace || placeholderLabel;

  const closeMenu = useCallback(() => {
    setOpen(false);
    setActiveIndex(-1);
  }, []);

  const selectAt = useCallback(
    (index) => {
      const opt = options[index];
      if (!opt) return;
      onSelect(opt.name);
      closeMenu();
      triggerRef.current?.focus();
    },
    [closeMenu, onSelect, options],
  );

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu();
        triggerRef.current?.focus();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => {
          const next = prev < 0 ? selectedIndex : prev;
          return (next + 1) % options.length;
        });
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => {
          const next = prev < 0 ? selectedIndex : prev;
          return (next - 1 + options.length) % options.length;
        });
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        if (activeIndex >= 0) {
          e.preventDefault();
          selectAt(activeIndex);
        }
      }
    };
    const onPointer = (e) => {
      const target = e.target;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      closeMenu();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer, true);
    };
  }, [open, closeMenu, activeIndex, options.length, selectAt, selectedIndex]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    menuRef.current
      ?.querySelector(`[data-option-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  const handleOpen = () => {
    setOpen((v) => {
      const next = !v;
      if (next) setActiveIndex(selectedIndex);
      return next;
    });
  };

  return (
    <div
      className="min-w-0 pl-5 pr-3 pb-4 sm:pl-6"
      data-testid="logbook-place-chip-row"
    >
      <div className="relative min-w-0 max-w-full">
        <button
          ref={triggerRef}
          type="button"
          className="inline-flex min-h-11 w-full max-w-full items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-left text-sm font-medium text-gray-800 shadow-sm transition-colors hover:border-blue-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          data-testid="logbook-place-region-dropdown-trigger"
          onClick={handleOpen}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              if (!open) {
                setOpen(true);
                setActiveIndex(selectedIndex);
              }
            }
          }}
        >
          <span className="min-w-0 truncate">{triggerLabel}</span>
          <ChevronDown
            size={16}
            aria-hidden
            className={`shrink-0 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
        {open ? (
          <ul
            id={listboxId}
            ref={menuRef}
            role="listbox"
            aria-label={groupLabel}
            data-testid="logbook-place-region-dropdown-menu"
            className="gateo-scrollbar--light absolute left-0 right-0 z-20 mt-1 max-h-[min(16rem,calc(100vh-12rem))] overflow-y-auto overscroll-contain rounded-xl border border-gray-200 bg-white py-1 shadow-lg"
          >
            {options.map((opt, index) => {
              const isAll = opt.name === '';
              const selected = isAll ? !activePlace : activePlace === opt.name;
              const highlighted = activeIndex === index;
              const label = isAll ? allLabel : opt.name;
              return (
                <li
                  key={isAll ? '__all__' : opt.name}
                  role="option"
                  aria-selected={selected}
                  data-option-index={index}
                  data-testid={isAll ? 'logbook-place-region-option-all' : `logbook-place-region-option-${opt.name}`}
                >
                  <button
                    type="button"
                    className={`flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-sm ${placeChipClass(selected)} ${
                      highlighted ? 'ring-1 ring-inset ring-blue-200' : ''
                    }`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => selectAt(index)}
                  >
                    <span className="min-w-0 truncate">{label}</span>
                    {!isAll ? (
                      <span className={`shrink-0 text-[10px] tabular-nums ${selected ? 'text-blue-600/80' : 'text-gray-400'}`}>
                        {opt.count}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </div>
  );
}