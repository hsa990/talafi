import type { Role } from '@prisma/client';
export interface NavItem {
  href: string;
  key: string;
  icon: 'tower' | 'recon' | 'orders' | 'predict' | 'priority' | 'agent' | 'cases' | 'field' | 'insights' | 'lab' | 'admin' | 'returns' | 'copilot';
  roles: Role[];
  group: 'operate' | 'improve' | 'system';
}
const MGMT: Role[] = ['OPS_MANAGER', 'INVENTORY_CONTROLLER', 'SUPERVISOR'];
export const NAV: NavItem[] = [
  { href: '/control-tower', key: 'controlTower', icon: 'tower', roles: [...MGMT, 'TENANT_ADMIN'], group: 'operate' },
  { href: '/reconciliation', key: 'reconciliation', icon: 'recon', roles: MGMT, group: 'operate' },
  { href: '/orders', key: 'orders', icon: 'orders', roles: [...MGMT, 'CLIENT_VIEWER'], group: 'operate' },
  { href: '/priority', key: 'priority', icon: 'priority', roles: MGMT, group: 'operate' },
  { href: '/agent', key: 'agent', icon: 'agent', roles: MGMT, group: 'operate' },
  { href: '/exceptions', key: 'exceptions', icon: 'cases', roles: MGMT, group: 'operate' },
  { href: '/returns', key: 'returns', icon: 'returns', roles: MGMT, group: 'operate' },
  { href: '/field', key: 'field', icon: 'field', roles: ['FLOOR_OPERATOR', 'SUPERVISOR'], group: 'operate' },
  { href: '/copilot', key: 'copilot', icon: 'copilot', roles: MGMT, group: 'improve' },
  { href: '/predict', key: 'predict', icon: 'predict', roles: MGMT, group: 'improve' },
  { href: '/insights', key: 'insights', icon: 'insights', roles: [...MGMT, 'CLIENT_VIEWER'], group: 'improve' },
  { href: '/lab', key: 'lab', icon: 'lab', roles: ['OPS_MANAGER', 'INVENTORY_CONTROLLER'], group: 'improve' },
  { href: '/admin', key: 'admin', icon: 'admin', roles: ['TENANT_ADMIN', 'OPS_MANAGER'], group: 'system' },
];
export const navFor = (r: Role) => NAV.filter((n) => n.roles.includes(r));
