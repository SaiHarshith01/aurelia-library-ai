import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  ChevronDown,
  Menu,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  X,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useApp } from '@/app/AppContext';
import type { UserRole } from '@/types';
import { cn } from '@/utils/cn';

const ROLE_OPTIONS: { id: UserRole; label: string; route: string; hint: string }[] = [
  { id: 'student', label: 'Student', route: '/', hint: 'Discovery, search & reading list' },
  { id: 'faculty', label: 'Faculty', route: '/faculty', hint: 'Reserves & department research' },
  { id: 'librarian', label: 'Librarian', route: '/librarian', hint: 'Catalogue & copy inventory' },
  { id: 'admin', label: 'Administrator', route: '/admin', hint: 'Users, RBAC & audit reports' },
];

export function SiteHeader() {
  const { role, user, setRole } = useApp();
  const navigate = useNavigate();
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setRoleMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const navItems = [
    { to: '/', label: 'Discover', end: true },
    { to: '/search', label: 'Catalogue' },
    { to: '/assistant', label: 'AI Assistant', icon: Sparkles },
    { to: '/saved', label: 'Reading List', icon: Bookmark },
    { to: '/faculty', label: 'Faculty' },
  ];

  const handleRoleSwitch = (option: (typeof ROLE_OPTIONS)[number]) => {
    setRole(option.id);
    setRoleMenuOpen(false);
    setMobileOpen(false);
    navigate(option.route);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-line/90 bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand mark */}
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <span className="flex h-8 w-8 items-center justify-center rounded-[5px] bg-ink text-canvas transition-colors group-hover:bg-accent">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="leading-none">
            <span className="block font-serif text-[16px] font-medium tracking-[-0.01em] text-ink">
              Aurelia Library
            </span>
            <span className="block font-mono text-[9.5px] uppercase tracking-[0.12em] text-ink-muted mt-0.5">
              Book Finder AI
            </span>
          </div>
        </Link>

        {/* Primary desktop navigation */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'inline-flex items-center gap-1.5 rounded-[var(--radius-control)] px-3 py-1.5 text-[13.5px] font-medium transition-colors',
                  isActive
                    ? 'bg-surface text-ink shadow-paper-sm'
                    : 'text-ink-secondary hover:text-ink hover:bg-surface-muted/80'
                )
              }
            >
              {item.icon && <item.icon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />}
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right utility actions */}
        <div className="flex items-center gap-2.5">
          <span
            className="hidden sm:inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted"
            title="Running on isolated mock catalogue service (not connected to a production database)"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-status-limited" aria-hidden="true" />
            Demo Data
          </span>

          {/* Workspace / Role switcher */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setRoleMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={roleMenuOpen}
              className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted transition-colors cursor-pointer"
            >
              <UserCircle2 className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
              <span className="hidden md:inline max-w-[120px] truncate">{user.name}</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.05em] text-ink-muted">
                {role}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            </button>

            {roleMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-72 rounded-[var(--radius-panel)] border border-line bg-surface shadow-paper-lg overflow-hidden z-50"
              >
                <div className="border-b border-line px-4 py-3 bg-surface-muted/50">
                  <p className="text-xs font-medium text-ink">{user.name}</p>
                  <p className="text-[11px] font-mono text-ink-muted mt-0.5">{user.email}</p>
                </div>
                <div className="p-1.5">
                  <p className="px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    Switch workspace view
                  </p>
                  {ROLE_OPTIONS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      role="menuitem"
                      onClick={() => handleRoleSwitch(option)}
                      className={cn(
                        'w-full flex items-start justify-between gap-2 rounded-[var(--radius-control)] px-2.5 py-2 text-left transition-colors cursor-pointer',
                        role === option.id ? 'bg-accent-soft text-accent-ink' : 'hover:bg-surface-muted text-ink'
                      )}
                    >
                      <div>
                        <span className="block text-sm font-medium">{option.label}</span>
                        <span className="block text-[11px] text-ink-muted">{option.hint}</span>
                      </div>
                      {role === option.id && (
                        <ShieldCheck className="h-4 w-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                    </button>
                  ))}
                </div>
                <div className="border-t border-line px-4 py-2 text-[10.5px] text-ink-muted bg-canvas/60">
                  In-memory role switch for preview. No auth tokens stored in localStorage.
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden rounded-[var(--radius-control)] p-2 text-ink-secondary hover:bg-surface-muted transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-line bg-surface px-4 py-4 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2 rounded-[var(--radius-control)] px-3 py-2.5 text-sm font-medium',
                  isActive ? 'bg-accent-soft text-accent-ink' : 'text-ink-secondary hover:bg-surface-muted'
                )
              }
            >
              {item.icon && <item.icon className="h-4 w-4 text-accent" aria-hidden="true" />}
              {item.label}
            </NavLink>
          ))}
          <div className="pt-3 mt-3 border-t border-line flex flex-wrap gap-2">
            {ROLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleRoleSwitch(opt)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium cursor-pointer',
                  role === opt.id
                    ? 'bg-ink text-white border-ink'
                    : 'bg-canvas text-ink-secondary border-line'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
