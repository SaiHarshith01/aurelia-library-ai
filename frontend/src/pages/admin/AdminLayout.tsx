import {
  BarChart3,
  Building2,
  ClipboardList,
  LayoutDashboard,
  Settings,
  Shield,
  Users,
} from 'lucide-react';
import { WorkspaceSidebarLayout, type SidebarNavItem } from '@/components/layout/WorkspaceSidebarLayout';

const ADMIN_ITEMS: SidebarNavItem[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'User Management', icon: Users },
  { to: '/admin/roles', label: 'Role Management', icon: Shield },
  { to: '/admin/departments', label: 'Departments', icon: Building2 },
  { to: '/admin/analytics', label: 'System Analytics', icon: BarChart3 },
  { to: '/admin/audit', label: 'Audit Reports', icon: ClipboardList },
  { to: '/admin/settings', label: 'Configuration', icon: Settings },
];

export function AdminLayout() {
  return (
    <WorkspaceSidebarLayout
      workspaceTitle="Admin Console"
      workspaceSubtitle="Governance & Policy"
      items={ADMIN_ITEMS}
    />
  );
}
