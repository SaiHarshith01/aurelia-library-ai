import { BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface/60 mt-16">
      <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-line">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-[4px] bg-ink text-canvas">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="font-serif text-base font-medium text-ink">
                Smart Library Book Finder AI
              </span>
            </div>
            <p className="mt-3 max-w-sm text-sm text-ink-muted leading-relaxed">
              An editorial academic discovery interface uniting hybrid catalogue search, grounded
              reading guidance, and precision operational tooling across campus libraries.
            </p>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted mb-3">
              Discovery
            </h3>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li><Link to="/" className="hover:text-ink transition-colors">Student Home</Link></li>
              <li><Link to="/search" className="hover:text-ink transition-colors">Catalogue Search</Link></li>
              <li><Link to="/assistant" className="hover:text-ink transition-colors">AI Assistant</Link></li>
              <li><Link to="/saved" className="hover:text-ink transition-colors">Reading List</Link></li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted mb-3">
              Workspaces
            </h3>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li><Link to="/faculty" className="hover:text-ink transition-colors">Faculty Research</Link></li>
              <li><Link to="/librarian" className="hover:text-ink transition-colors">Librarian Console</Link></li>
              <li><Link to="/admin" className="hover:text-ink transition-colors">Admin Governance</Link></li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-ink-muted mb-3">
              Environment Notice
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              Aurelia University Library is a fictional demonstration dataset. Catalogue holdings,
              barcodes, shelves, user accounts, and analytics run on an isolated in-memory mock
              service until connected to a live backend API.
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-ink-muted">
          <p>Smart Library Book Finder AI · Preview Build</p>
          <p className="font-mono text-[11px]">No auth tokens persisted in localStorage</p>
        </div>
      </div>
    </footer>
  );
}
