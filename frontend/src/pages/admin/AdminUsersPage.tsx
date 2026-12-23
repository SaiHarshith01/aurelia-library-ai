import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { libraryApi } from '@/services/api';
import type { UserRole } from '@/types';

export function AdminUsersPage() {
  const { user: currentUser, pushToast } = useApp();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [department, setDepartment] = useState('Computer Science');

  const usersQuery = useQuery({ queryKey: ['users'], queryFn: () => libraryApi.getUsers() });
  const deptsQuery = useQuery({ queryKey: ['departments'], queryFn: () => libraryApi.getDepartments() });

  const createMutation = useMutation({
    mutationFn: () =>
      libraryApi.createUser(
        {
          name: name.trim(),
          email: email.trim(),
          role,
          department,
          status: 'invited',
          academicId: `${role.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
        },
        currentUser.name
      ),
    onSuccess: () => {
      setCreateOpen(false);
      setName('');
      setEmail('');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      pushToast({ title: 'User invited (demo directory)', tone: 'success' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { role?: UserRole; status?: 'active' | 'invited' | 'suspended' } }) =>
      libraryApi.updateUser(id, patch, currentUser.name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      pushToast({ title: 'User account updated', tone: 'success' });
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (usersQuery.data ?? []).filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.academicId.toLowerCase().includes(q)
      );
    });
  }, [usersQuery.data, search, roleFilter]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
            Directory Governance
          </p>
          <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">User Management</h1>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Invite User
        </Button>
      </header>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, or academic ID…"
            className="w-full h-9.5 pl-9 pr-3 rounded-[var(--radius-control)] border border-line-strong bg-surface text-sm focus:outline-none focus:border-accent"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filter users by role"
          className="h-9.5 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm"
        >
          <option value="all">All roles</option>
          <option value="student">Student</option>
          <option value="faculty">Faculty</option>
          <option value="librarian">Librarian</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <div className="rounded-[var(--radius-panel)] border border-line bg-surface overflow-x-auto shadow-paper-sm">
        <table className="w-full text-left text-sm min-w-[740px]">
          <thead>
            <tr className="border-b border-line bg-canvas/60 font-mono text-[10px] uppercase tracking-[0.07em] text-ink-muted">
              <th className="py-3 px-4 font-medium">User</th>
              <th className="py-3 px-4 font-medium">Academic ID</th>
              <th className="py-3 px-4 font-medium">Department</th>
              <th className="py-3 px-4 font-medium">Role</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {filtered.map((u) => (
              <tr key={u.id} className="hover:bg-canvas/45">
                <td className="py-3 px-4">
                  <p className="font-medium text-ink">{u.name}</p>
                  <p className="text-xs text-ink-muted font-mono">{u.email}</p>
                </td>
                <td className="py-3 px-4 font-mono text-xs text-ink-secondary">{u.academicId}</td>
                <td className="py-3 px-4 text-xs text-ink-secondary">{u.department}</td>
                <td className="py-3 px-4">
                  <select
                    aria-label={`Change role for ${u.name}`}
                    value={u.role}
                    onChange={(e) => updateMutation.mutate({ id: u.id, patch: { role: e.target.value as UserRole } })}
                    className="h-8 rounded-[var(--radius-control)] border border-line bg-surface px-2 text-xs"
                  >
                    <option value="student">Student</option>
                    <option value="faculty">Faculty</option>
                    <option value="librarian">Librarian</option>
                    <option value="admin">Admin</option>
                  </select>
                </td>
                <td className="py-3 px-4">
                  <Badge
                    dot
                    tone={u.status === 'active' ? 'available' : u.status === 'invited' ? 'limited' : 'unavailable'}
                  >
                    {u.status}
                  </Badge>
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() =>
                      updateMutation.mutate({
                        id: u.id,
                        patch: { status: u.status === 'suspended' ? 'active' : 'suspended' },
                      })
                    }
                    className="text-xs font-medium text-accent hover:text-accent-hover cursor-pointer"
                  >
                    {u.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Invite University Member">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim() || !email.trim()) return;
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="usr-name" className="block text-xs font-medium text-ink mb-1">Full Name</label>
            <input id="usr-name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm" />
          </div>
          <div>
            <label htmlFor="usr-email" className="block text-xs font-medium text-ink mb-1">Institutional Email</label>
            <input id="usr-email" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="usr-role" className="block text-xs font-medium text-ink mb-1">Role</label>
              <select id="usr-role" value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm">
                <option value="student">Student</option>
                <option value="faculty">Faculty</option>
                <option value="librarian">Librarian</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label htmlFor="usr-dept" className="block text-xs font-medium text-ink mb-1">Department</label>
              <select id="usr-dept" value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm">
                {(deptsQuery.data ?? []).map((d) => (
                  <option key={d.id} value={d.name}>{d.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={createMutation.isPending}>Send Invite</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
