import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';

export interface SearchableSelectOption {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  id?: string;
  label?: string;
  options: SearchableSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  helperText?: string;
  disabled?: boolean;
}

// Matches the list's max-h-60 class
const MENU_MAX_HEIGHT = 240;

/**
 * Single-select dropdown where the user can type to filter options.
 * Options starting with the typed text are listed first, so typing "ger" moves straight to Germany.
 * The list is rendered above the page and positioned against the input, so it stays visible when a
 * parent container (such as a modal) scrolls. It opens upwards when there is not enough room below.
 * Clicking the clear button (or leaving the input empty) resets the selection to "".
 */
export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  id,
  label,
  options,
  value,
  onChange,
  placeholder = 'Search or select...',
  helperText,
  disabled = false,
}) => {
  const generatedId = useId();
  const inputId = id || `searchable-select-${generatedId}`;
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});

  const selectedLabel = options.find(option => option.value === value)?.label || '';

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    const startsWith: SearchableSelectOption[] = [];
    const contains: SearchableSelectOption[] = [];
    options.forEach(option => {
      const optionLabel = option.label.toLowerCase();
      if (optionLabel.startsWith(q)) {
        startsWith.push(option);
      } else if (optionLabel.includes(q)) {
        contains.push(option);
      }
    });
    return [...startsWith, ...contains];
  }, [options, query]);

  const updateMenuPosition = () => {
    const root = rootRef.current;
    if (!root) return;
    const rect = root.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpwards = spaceBelow < MENU_MAX_HEIGHT && spaceAbove > spaceBelow;
    setMenuStyle({
      position: 'fixed',
      left: rect.left,
      width: rect.width,
      ...(openUpwards ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
    });
  };

  // Keep the list attached to the input while the page or any scroll container moves
  useLayoutEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();
    window.addEventListener('scroll', updateMenuPosition, true);
    window.addEventListener('resize', updateMenuPosition);
    return () => {
      window.removeEventListener('scroll', updateMenuPosition, true);
      window.removeEventListener('resize', updateMenuPosition);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // When the typed text changes, show the best matches from the top of the list
  useEffect(() => {
    if (menuRef.current) menuRef.current.scrollTop = 0;
  }, [query]);

  // Close the list when clicking anywhere outside this control and its list
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setIsOpen(false);
      setQuery('');
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen]);

  const choose = (nextValue: string) => {
    onChange(nextValue);
    setIsOpen(false);
    setQuery('');
  };

  const menu = isOpen && !disabled ? (
    <ul
      ref={menuRef}
      role="listbox"
      style={menuStyle}
      className="z-[60] max-h-60 overflow-y-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg"
    >
      {filteredOptions.length === 0 ? (
        <li className="px-3 py-2 text-xs text-slate-400">No matches found</li>
      ) : (
        filteredOptions.map(option => (
          <li key={option.value} role="option" aria-selected={option.value === value}>
            <button
              type="button"
              onMouseDown={event => event.preventDefault()}
              onClick={() => choose(option.value)}
              className={`w-full text-left px-3 py-1.5 text-sm transition ${
                option.value === value
                  ? 'bg-slate-100 font-normal text-slate-900'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {option.label}
            </button>
          </li>
        ))
      )}
    </ul>
  ) : null;

  return (
    <div className="w-full" ref={rootRef}>
      {label && (
        <label
          htmlFor={inputId}
          className={`block text-xs text-slate-700 mb-1.5 font-bold`}
        >
          {label}
        </label>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          placeholder={placeholder}
          value={isOpen ? query : selectedLabel}
          onFocus={() => {
            setIsOpen(true);
            setQuery('');
          }}
          onClick={() => {
            if (!isOpen) {
              setIsOpen(true);
              setQuery('');
            }
          }}
          onChange={event => {
            setQuery(event.target.value);
            setIsOpen(true);
          }}
          onKeyDown={event => {
            if (event.key === 'Escape') {
              setIsOpen(false);
              setQuery('');
            } else if (event.key === 'Enter' && isOpen) {
              event.preventDefault();
              if (filteredOptions.length > 0) choose(filteredOptions[0].value);
            }
          }}
          className="w-full rounded-md border border-slate-300 bg-white pl-8 pr-8 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-800 transition disabled:bg-slate-100 disabled:text-slate-500"
        />
        {value && !disabled && (
          <button
            type="button"
            onMouseDown={event => event.preventDefault()}
            onClick={() => choose('')}
            aria-label="Clear selection"
            title="Clear selection"
            className="absolute right-2 top-2 p-0.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {menu && createPortal(menu, document.body)}

      {helperText && <p className="mt-1 text-xs text-slate-500">{helperText}</p>}
    </div>
  );
};
