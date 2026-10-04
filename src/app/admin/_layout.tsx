import { RoleTabs } from '@/components';
import { tabsByRole } from '@/features/home/tabs';

export default function AdminLayout() {
  return <RoleTabs tabs={tabsByRole.admin} />;
}
