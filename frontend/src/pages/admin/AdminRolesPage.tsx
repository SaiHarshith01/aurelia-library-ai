import { Check, Minus } from 'lucide-react';
import type { UserRole } from '@/types';

const PERMISSIONS: { label: string; scope: string; access: Record<UserRole, boolean> }[] = [
  { label: 'Hybrid catalogue search & discovery', scope: 'Discovery', access: { student: true, faculty: true, librarian: true, admin: true } },
  { label: 'Grounded AI reading recommendations', scope: 'Discovery', access: { student: true, faculty: true, librarian: true, admin: true } },
  { label: 'Save books & place reserve holds', scope: 'Circulation', access: { student: true, faculty: true, librarian: true, admin: true } },
  { label: 'Manage course reading reserves', scope: 'Academic', access: { student: false, faculty: true, librarian: true, admin: true } },
  { label: 'Create & edit catalogue records', scope: 'Cataloging', access: { student: false, faculty: false, librarian: true, admin: true } },
  { label: 'Bulk CSV intake & metadata validation', scope: 'Cataloging', access: { student: false, faculty: false, librarian: true, admin: true } },
  { label: 'Copy-level barcode & shelf updates', scope: 'Inventory', access: { student: false, faculty: false, librarian: true, admin: true } },
  { label: 'Provision users & assign roles', scope: 'Governance', access: { student: false, faculty: false, librarian: false, admin: true } },
  { label: 'Modify loan policies & ranking weights', scope: 'Governance', access: { student: false, faculty: false, librarian: false, admin: true } },
  { label: 'Inspect & export system audit reports', scope: 'Governance', access: { student: false, faculty: false, librarian: false, admin: true } },
];

export function AdminRolesPage() {
  const roles: UserRole[] = ['student', 'faculty', 'librarian', 'admin'];

  return (
    <div className="space-y-6">
      <header className="border-b border-line pb-5">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
          Access Control Policy
        </p>
        <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">
          Role Management (RBAC Matrix)
        </h1>
        <p className="mt-1 text-sm text-ink-muted max-w-2xl">
          Reference permission boundaries for each institutional role. Production enforcement must be verified server-side.
        </p>
      </header>

      <div className="rounded-[var(--radius-panel)] border border-line bg-surface overflow-x-auto shadow-paper-sm">
        <table className="w-full text-left text-sm min-w-[680px]">
          <thead>
            <tr className="border-b border-line bg-canvas/60 font-mono text-[10px] uppercase tracking-[0.07em] text-ink-muted">
              <th className="py-3.5 px-5 font-medium">Capability</th>
              <th className="py-3.5 px-3 font-medium">Domain</th>
              {roles.map((r) => (
                <th key={r} className="py-3.5 px-4 text-center font-medium">{r}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {PERMISSIONS.map((perm) => (
              <tr key={perm.label} className="hover:bg-canvas/40">
                <td className="py-3.5 px-5 font-medium text-ink">{perm.label}</td>
                <td className="py-3.5 px-3 font-mono text-[11px] text-ink-muted">{perm.scope}</td>
                {roles.map((r) => (
                  <td key={r} className="py-3.5 px-4 text-center">
                    {perm.access[r] ? (
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-status-available-bg text-status-available">
                        <Check className="h-3.5 w-3.5" aria-label="Allowed" />
                      </span>
                    ) : (
                      <span className="inline-flex h-6 w-6 items-center justify-center text-ink-subtle">
                        <Minus className="h-3.5 w-3.5" aria-label="Not allowed" />
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
