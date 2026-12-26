import type { ReactNode } from 'react';

import { ProjectSwitcher } from '@/components/ProjectSwitcher';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div>
      {children}
      <ProjectSwitcher />
    </div>
  );
}
