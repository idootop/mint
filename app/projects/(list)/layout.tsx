import type { ReactNode } from 'react';

import { ProjectSwitcher } from '../_project/ProjectSwitcher';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div>
      {children}
      <ProjectSwitcher />
    </div>
  );
}
