import type { ScanRequest } from '@/shared/messages';

export type TabId = ScanRequest['type'];

export interface TabDef {
  id: TabId;
  label: string;
  icon: string;
}

export const TABS: TabDef[] = [
  { id: 'headings', label: 'Headings', icon: 'M4 5h16M4 12h10M4 19h7' },
  { id: 'contrast', label: 'Contrast', icon: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 3v18' },
  { id: 'images', label: 'Images', icon: 'M3 5h18v14H3zM3 15l5-5 4 4 3-3 6 6' },
  { id: 'forms', label: 'Forms', icon: 'M4 6h16M4 12h16M4 18h10' },
  { id: 'aria', label: 'ARIA', icon: 'M7 4h10M12 4v16M9 20h6' },
  { id: 'automated', label: 'Automated audit', icon: 'M9 12l2 2 4-4M5 3h14v18H5z' },
];
