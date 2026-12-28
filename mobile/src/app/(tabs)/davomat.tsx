import { api } from '@/api/client';
import { AttendanceView } from '@/components/AttendanceView';
import { useActiveChild } from '@/store/session';

export default function AttendanceScreen() {
  const child = useActiveChild();
  return <AttendanceView id={`att:${child._id}`} load={(y, m) => api.attendance(child._id, y, m)} />;
}
