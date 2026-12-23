import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Menu, X } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useApp } from '@/app/AppContext';
import { cn } from '@/utils/cn';

export interface SidebarNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
  badge?: number | string;
}

export function WorkspaceSidebarLayout({
  workspaceTitle,
  workspaceSubtitle,
  items,
}: {
  workspaceTitle: string;
  workspaceSubtitle: string;
  items: SidebarNavItem[];
}) {
  const { user } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const renderNav = (onNavigate?: () => void) => (
    <nav className="space-y-0.5 px-3" aria-label={`${workspaceTitle} navigation`}>
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center justify-between gap-2.5 rounded-[var(--radius-control)] px-3 py-2 text-[13.5px] font-medium transition-colors',
              isActive
                ? 'bg-accent text-white shadow-[0_1px_2px_rgba(20,27,38,0.12)]'
                : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
            )
          }
        >
          {({ isActive }) => (
            <>
              <span className="flex items-center gap-2.5 min-w-0">
                <item.icon
                  className={cn('h-4 w-4 shrink-0', isActive ? 'text-white/90' : 'text-ink-muted')}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge !== 0 && (
                <span
                  className={cn(
                    'font-mono text-[10.5px] px-1.5 py-0.5 rounded-full tabular-nums',
                    isActive ? 'bg-white/20 text-white' : 'bg-surface-muted text-ink-muted'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-line bg-surface">
        <div className="px-5 py-5 border-b border-line">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-[4px] bg-ink text-canvas">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <span className="block font-serif text-[15px] font-medium text-ink">
                {workspaceTitle}
              </span>
              <span className="block font-mono text-[9.5px] uppercase tracking-[0.09em] text-ink-muted">
                {workspaceSubtitle}
              </span>
            </div>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto py-4">{renderNav()}</div>

        <div className="border-t border-line p-4 space-y-3 bg-canvas/50">
          <div className="rounded-[var(--radius-control)] border border-line bg-surface px-3 py-2.5">
            <p className="text-xs font-medium text-ink truncate">{user.name}</p>
            <p className="font-mono text-[10.5px] text-ink-muted uppercase tracking-[0.05em]">
              {user.role} · Demo data
            </p>
          </div>
          <Link
            to="/"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-muted transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Return to Student View
          </Link>
        </div>
      </aside>

      {/* Mobile header */}
      <div className="lg:hidden sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-surface px-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="rounded-[var(--radius-control)] p-1.5 text-ink hover:bg-surface-muted cursor-pointer"
            aria-label="Open workspace navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-serif text-base font-medium text-ink">{workspaceTitle}</span>
        </div>
        <Link to="/" className="text-xs font-medium text-accent hover:text-accent-hover">
          Student view
        </Link>
      </div>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-ink/35"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-surface border-r border-line shadow-paper-lg">
            <div className="flex items-center justify-between px-4 py-4 border-b border-line">
              <span className="font-serif text-base font-medium text-ink">{workspaceTitle}</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded text-ink-muted hover:text-ink cursor-pointer"
                aria-label="Close workspace navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-4">
              {renderNav(() => setDrawerOpen(false))}
            </div>
            <div className="border-t border-line p-4">
              <Link
                to="/"
                onClick={() => setDrawerOpen(false)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-line-strong px-3 py-2 text-xs font-medium text-ink-secondary"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Student view
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Main workspace content */}
      <main className="flex-1 lg:pl-64 min-w-0">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-10 py-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
