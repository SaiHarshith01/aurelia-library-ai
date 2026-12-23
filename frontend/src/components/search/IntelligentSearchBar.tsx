import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, CornerDownLeft, Search, Sparkles, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { libraryApi } from '@/services/api';
import type { SearchMode } from '@/types';
import { cn } from '@/utils/cn';

const MODES: { id: SearchMode; label: string; placeholder: string }[] = [
  {
    id: 'all',
    label: 'All fields',
    placeholder: 'Search title, author, ISBN, subject, or ask naturally…',
  },
  {
    id: 'natural',
    label: 'Natural language',
    placeholder: 'e.g. "Beginner-friendly machine learning with practical Python examples"',
  },
  { id: 'title', label: 'Title', placeholder: 'Search book title, e.g. Database System Concepts' },
  { id: 'author', label: 'Author', placeholder: 'Search author name, e.g. Gilbert Strang' },
  { id: 'isbn', label: 'ISBN', placeholder: 'Enter ISBN-10 or ISBN-13, e.g. 9780078022159' },
  { id: 'subject', label: 'Subject', placeholder: 'Search subject, e.g. Transaction Processing' },
  { id: 'department', label: 'Department', placeholder: 'Search department, e.g. Computer Science' },
];

export function IntelligentSearchBar({
  initialQuery = '',
  initialMode = 'all',
  variant = 'hero',
  onSearch,
}: {
  initialQuery?: string;
  initialMode?: SearchMode;
  variant?: 'hero' | 'compact';
  onSearch?: (query: string, mode: SearchMode) => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState(initialQuery);
  const [mode, setMode] = useState<SearchMode>(initialMode);
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<{ label: string; type: string; bookId?: string }[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    let active = true;
    const handle = window.setTimeout(() => {
      libraryApi.getSuggestions(query).then((list) => {
        if (active) {
          setSuggestions(list);
          setActiveIndex(-1);
        }
      });
    }, 90);
    return () => {
      active = false;
      window.clearTimeout(handle);
    };
  }, [query]);

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const currentMode = MODES.find((m) => m.id === mode) ?? MODES[0];

  const submitSearch = (nextQuery = query, nextMode = mode) => {
    setFocused(false);
    const trimmed = nextQuery.trim();
    if (onSearch) {
      onSearch(trimmed, nextMode);
      return;
    }
    const params = new URLSearchParams();
    if (trimmed) params.set('q', trimmed);
    if (nextMode !== 'all') params.set('mode', nextMode);
    navigate(`/search?${params.toString()}`);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, suggestions.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, -1));
    } else if (event.key === 'Escape') {
      setFocused(false);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        const item = suggestions[activeIndex];
        if (item.bookId) {
          setFocused(false);
          navigate(`/books/${item.bookId}`);
          return;
        }
        setQuery(item.label);
        submitSearch(item.label, item.type === 'Natural language' ? 'natural' : item.type === 'ISBN' ? 'isbn' : mode);
        return;
      }
      submitSearch();
    }
  };

  const isNaturalQuery = mode === 'natural' || query.trim().split(/\s+/).length >= 5;

  return (
    <div ref={wrapperRef} className="relative w-full">
      {/* Mode selector rail */}
      <div
        className={cn(
          'flex flex-wrap items-center gap-1.5',
          variant === 'hero' ? 'mb-2.5' : 'mb-2'
        )}
        role="tablist"
        aria-label="Search mode"
      >
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={mode === m.id}
            onClick={() => {
              setMode(m.id);
              inputRef.current?.focus();
            }}
            className={cn(
              'shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
              mode === m.id
                ? 'bg-ink text-white'
                : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Main search surface */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitSearch();
        }}
        className={cn(
          'relative flex items-center rounded-[var(--radius-panel)] bg-surface border transition-all duration-150',
          focused ? 'border-accent/60 shadow-paper-md' : 'border-line-strong shadow-paper-sm',
          variant === 'hero' ? 'min-h-[60px] px-4 py-2 gap-3' : 'min-h-[48px] px-3.5 py-1.5 gap-2.5'
        )}
      >
        {isNaturalQuery ? (
          <Sparkles className="h-5 w-5 text-accent shrink-0" aria-hidden="true" />
        ) : (
          <Search className="h-5 w-5 text-ink-muted shrink-0" aria-hidden="true" />
        )}

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKeyDown}
          placeholder={currentMode.placeholder}
          aria-label="Search library catalogue"
          aria-expanded={focused && suggestions.length > 0}
          aria-autocomplete="list"
          className={cn(
            'min-w-0 flex-1 bg-transparent text-ink placeholder:text-ink-subtle focus:outline-none',
            variant === 'hero' ? 'text-[15.5px] leading-snug' : 'text-sm'
          )}
        />

        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className="rounded-full p-1 text-ink-subtle hover:bg-surface-muted hover:text-ink transition-colors cursor-pointer"
            aria-label="Clear search query"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <button
          type="submit"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-[var(--radius-control)] bg-accent text-white font-medium hover:bg-accent-hover transition-colors cursor-pointer shrink-0',
            variant === 'hero' ? 'h-10 px-4 text-sm' : 'h-8.5 px-3.5 text-xs'
          )}
        >
          <span>Search</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </form>

      {/* Suggestions dropdown */}
      {focused && suggestions.length > 0 && (
        <div
          className="absolute left-0 right-0 top-full z-40 mt-2 rounded-[var(--radius-panel)] border border-line bg-surface shadow-paper-lg overflow-hidden"
          role="listbox"
        >
          <div className="border-b border-line/70 px-4 py-2 flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.06em] text-ink-muted">
            <span>{query.trim() ? 'Catalogue suggestions' : 'Try an academic query'}</span>
            <span className="inline-flex items-center gap-1 normal-case tracking-normal">
              <CornerDownLeft className="h-3 w-3" aria-hidden="true" /> to select
            </span>
          </div>
          <ul className="divide-y divide-line/60">
            {suggestions.map((item, index) => (
              <li key={`${item.type}-${item.label}`}>
                <button
                  type="button"
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (item.bookId) {
                      setFocused(false);
                      navigate(`/books/${item.bookId}`);
                    } else {
                      setQuery(item.label);
                      submitSearch(
                        item.label,
                        item.type === 'Natural language' ? 'natural' : item.type === 'ISBN' ? 'isbn' : mode
                      );
                    }
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors cursor-pointer',
                    index === activeIndex ? 'bg-accent-soft/70 text-ink' : 'hover:bg-surface-muted/70 text-ink'
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.type === 'Natural language' ? (
                      <Sparkles className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
                    ) : (
                      <BookOpen className="h-3.5 w-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.05em] text-ink-muted shrink-0">
                    {item.type}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="border-t border-line bg-surface-muted/60 px-4 py-2.5 flex items-center justify-between gap-3">
            <span className="text-xs text-ink-muted">
              Need deeper topic comparison across multiple chapters?
            </span>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setFocused(false);
                navigate(query.trim() ? `/assistant?prompt=${encodeURIComponent(query.trim())}` : '/assistant');
              }}
              className="text-xs font-medium text-accent hover:text-accent-hover transition-colors whitespace-nowrap cursor-pointer"
            >
              Ask AI Assistant →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
