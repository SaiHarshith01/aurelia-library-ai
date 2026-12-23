import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useApp } from '@/app/AppContext';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { libraryApi } from '@/services/api';
import { getBookAvailability } from '@/utils/bookUtils';

export function AdminDepartmentsPage() {
  const { user, pushToast } = useApp();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [facultyName, setFacultyName] = useState('Faculty of Natural Sciences');
  const [liaison, setLiaison] = useState('');
  const [building, setBuilding] = useState('');

  const deptsQuery = useQuery({ queryKey: ['departments'], queryFn: () => libraryApi.getDepartments() });
  const booksQuery = useQuery({ queryKey: ['admin-books'], queryFn: () => libraryApi.getAllBooksAdmin() });

  const createMutation = useMutation({
    mutationFn: () =>
      libraryApi.createDepartment(
        {
          code: code.trim().toUpperCase(),
          name: name.trim(),
          facultyName,
          liaisonLibrarian: liaison.trim() || 'Unassigned',
          building: building.trim() || 'Main Campus',
          activeCourses: 0,
          status: 'active',
        },
        user.name
      ),
    onSuccess: () => {
      setOpen(false);
      setCode('');
      setName('');
      setLiaison('');
      setBuilding('');
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
      pushToast({ title: 'Department added', tone: 'success' });
    },
  });

  const statsMap = useMemo(() => {
    const map = new Map<string, { titles: number; copies: number }>();
    for (const book of booksQuery.data ?? []) {
      const curr = map.get(book.department) ?? { titles: 0, copies: 0 };
      curr.titles += 1;
      curr.copies += getBookAvailability(book).total;
      map.set(book.department, curr);
    }
    return map;
  }, [booksQuery.data]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-accent">
            Academic Structure
          </p>
          <h1 className="mt-1 font-serif text-[32px] font-medium text-ink">
            Department Management
          </h1>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Department
        </Button>
      </header>

      <div className="rounded-[var(--radius-panel)] border border-line bg-surface overflow-x-auto shadow-paper-sm">
        <table className="w-full text-left text-sm min-w-[720px]">
          <thead>
            <tr className="border-b border-line bg-canvas/60 font-mono text-[10px] uppercase tracking-[0.07em] text-ink-muted">
              <th className="py-3 px-4 font-medium">Code</th>
              <th className="py-3 px-4 font-medium">Department / School</th>
              <th className="py-3 px-4 font-medium">Liaison Librarian</th>
              <th className="py-3 px-4 font-medium">Building</th>
              <th className="py-3 px-4 font-medium">Titles / Copies</th>
              <th className="py-3 px-4 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {(deptsQuery.data ?? []).map((dept) => {
              const st = statsMap.get(dept.name) ?? { titles: 0, copies: 0 };
              return (
                <tr key={dept.id} className="hover:bg-canvas/45">
                  <td className="py-3 px-4 font-mono text-xs font-medium text-accent">{dept.code}</td>
                  <td className="py-3 px-4">
                    <p className="font-serif text-[16px] font-medium text-ink">{dept.name}</p>
                    <p className="text-xs text-ink-muted">{dept.facultyName}</p>
                  </td>
                  <td className="py-3 px-4 text-xs text-ink-secondary">{dept.liaisonLibrarian}</td>
                  <td className="py-3 px-4 text-xs text-ink-muted">{dept.building}</td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-ink">
                    {st.titles} / {st.copies}
                  </td>
                  <td className="py-3 px-4">
                    <Badge dot tone={dept.status === 'active' ? 'available' : 'limited'}>
                      {dept.status}
                    </Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Academic Department">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!code.trim() || !name.trim()) return;
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="d-code" className="block text-xs font-medium text-ink mb-1">Code</label>
              <input id="d-code" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="CHEM" className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm font-mono uppercase" />
            </div>
            <div className="col-span-2">
              <label htmlFor="d-name" className="block text-xs font-medium text-ink mb-1">Department Name</label>
              <input id="d-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Chemistry" className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm" />
            </div>
          </div>
          <div>
            <label htmlFor="d-fac" className="block text-xs font-medium text-ink mb-1">School / Faculty</label>
            <input id="d-fac" value={facultyName} onChange={(e) => setFacultyName(e.target.value)} className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="d-liaison" className="block text-xs font-medium text-ink mb-1">Liaison Librarian</label>
              <input id="d-liaison" value={liaison} onChange={(e) => setLiaison(e.target.value)} className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm" />
            </div>
            <div>
              <label htmlFor="d-bld" className="block text-xs font-medium text-ink mb-1">Building</label>
              <input id="d-bld" value={building} onChange={(e) => setBuilding(e.target.value)} className="w-full h-10 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm">Create Department</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
