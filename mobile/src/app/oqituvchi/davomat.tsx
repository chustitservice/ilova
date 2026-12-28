import { teacherApi } from '@/api/client';
import { AttendanceView } from '@/components/AttendanceView';
import { TeacherMenu } from '@/components/TeacherMenu';
import { useTeacher } from '@/store/session';

/** O'qituvchining o'z davomati. */
export default function TeacherAttendanceScreen() {
  const teacher = useTeacher();
  return <AttendanceView id={`tatt:${teacher._id}`} load={teacherApi.attendance} own right={<TeacherMenu />} />;
}
