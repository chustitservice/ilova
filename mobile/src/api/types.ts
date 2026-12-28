/**
 * Server bilan kelishilgan ma'lumot turlari.
 * Har bir tur MongoDB kolleksiyasidagi hujjatga mos keladi (server/src/models).
 */

export type ID = string;

export interface Parent {
  _id: ID;
  fullName: string;
  phone: string;
  relation: 'ota' | 'ona' | 'vasiy';
  children: ID[];
}

export interface PickupPerson {
  name: string;
  relation: string;
  phone: string;
  /** CRM'da yuklangan surat — qo'riqchi shu surat bo'yicha tanib oladi. */
  photoUrl?: string;
}

export interface Student {
  _id: ID;
  firstName: string;
  lastName: string;
  className: string; // "4-B"
  classTeacher: { name: string; phone: string };
  birthDate: string | null; // ISO
  allergies: string[]; // ["yong'oq", "laktoza"]
  pickupPersons: PickupPerson[];
  photoUrl?: string;
}

/** Turniket / Face ID / qo'lda kiritilgan har bir voqea. */
export interface AttendanceEvent {
  _id: ID;
  studentId: ID;
  type: 'in' | 'out';
  at: string; // ISO vaqt
  source: 'faceid' | 'card' | 'qr' | 'manual';
  gate?: string; // "Asosiy kirish"
  pickedUpBy?: string; // faqat "out" uchun
}

/** nodata — o'sha kuni turniket ma'lumot yubormagan (kelmadi deb hisoblanmaydi) */
export type DayStatus = 'present' | 'late' | 'absent' | 'excused' | 'holiday' | 'future' | 'nodata';

export interface AttendanceDay {
  date: string; // YYYY-MM-DD
  status: DayStatus;
  inAt?: string;
  outAt?: string;
  pickedUpBy?: string;
  note?: string;
}

export interface Dish {
  name: string;
  kcal?: number;
  allergens?: string[];
  /** Oshxona CRM'da yuklagan surat (Cloudinary). */
  imageUrl?: string;
}

export type MealKind = 'nonushta' | 'tushlik' | 'poldnik';

export interface Meal {
  kind: MealKind;
  time: string; // "08:00"
  /** Ovqatning umumiy surati (ixtiyoriy). */
  imageUrl?: string;
  dishes: Dish[];
  /** Tarbiyachi belgisi — faqat o'tgan ovqatlar uchun. */
  eaten?: 'full' | 'half' | 'none';
}

export interface DayMenu {
  date: string;
  meals: Meal[];
}

export interface Grade {
  _id: ID;
  studentId: ID;
  subject: string;
  value: 1 | 2 | 3 | 4 | 5;
  date: string;
  kind: 'dars' | 'nazorat' | 'uy vazifasi' | 'imtihon';
  teacher: string;
  comment?: string;
  quarter: 1 | 2 | 3 | 4;
}

export type BlockKind = 'lesson' | 'meal' | 'activity' | 'rest';

export interface ScheduleBlock {
  start: string; // "08:30"
  end: string;
  title: string;
  kind: BlockKind;
  teacher?: string;
  room?: string;
}

/** weekday: 1 = Dushanba ... 6 = Shanba */
export interface ScheduleDay {
  weekday: number;
  blocks: ScheduleBlock[];
}

export interface Notice {
  _id: ID;
  at: string;
  kind: 'attendance' | 'grade' | 'menu' | 'announcement' | 'payment';
  title: string;
  body?: string;
  read: boolean;
}

export interface TodaySummary {
  student: Student;
  attendance: AttendanceDay;
  schedule: ScheduleBlock[];
  menu: DayMenu;
  recentGrades: Grade[];
  notices: Notice[];
  /** CRM sozlamalari: dars boshlanishi va kechikish chegarasi. */
  school?: SchoolInfo;
}

export interface SchoolInfo {
  name: string;
  startTime: string; // "08:00"
  endTime: string;
  lateThreshold: string; // "08:30"
}

/** Uy vazifasi — sinfga beriladi. */
/** Vazifaga biriktirilgan fayl (Cloudinary). */
export interface HomeworkFile {
  url: string;
  type: 'image' | 'pdf';
}

/** Telefonda tanlangan, hali yuklanmagan fayl. */
export interface LocalFile {
  uri: string;
  name: string;
  type: HomeworkFile['type'];
  mime: string;
  size?: number;
  /** Faqat vebda. */
  web?: Blob;
}

/** Cloudinary qabul qilgan fayl: server `signature` orqali tekshiradi. */
export interface UploadedFile {
  type: HomeworkFile['type'];
  publicId: string;
  version: number;
  signature: string;
}

export interface Homework {
  _id: ID;
  className: string;
  subject: string;
  title: string;
  description?: string;
  date: string; // berilgan kun, YYYY-MM-DD
  dueDate: string; // topshirish muddati, YYYY-MM-DD
  teacher: string;
  file?: HomeworkFile;
  /** Faqat o'qituvchi ilovada bergan vazifani o'chira oladi. */
  mine?: boolean;
  /** Ota-ona "bajarildi" deb belgilagan (MongoDB, app_hwdone). */
  done?: boolean;
}

export type Role = 'parent' | 'teacher';

export interface Teacher {
  _id: ID;
  fullName: string;
  phone: string;
}

/** O'qituvchi jadvalidagi dars: qaysi sinfda. */
export interface TeacherLesson {
  start: string;
  end: string;
  subject: string;
  className: string;
  room?: string;
}

export interface TeacherDay {
  weekday: number;
  lessons: TeacherLesson[];
}

/** Baho qo'yish ro'yxati uchun o'quvchi. */
export interface ClassStudent {
  _id: ID;
  firstName: string;
  lastName: string;
}

export type GradeKind = Grade['kind'];

export interface NewGrade {
  studentId: ID;
  className: string;
  subject: string;
  value: Grade['value'];
  date: string;
  kind: GradeKind;
  comment?: string;
}

/** Bir nechta o'quvchiga bir vaqtda baho. value berilmasa — faqat izoh yangilanadi. */
export interface BulkGrade {
  className: string;
  subject: string;
  date: string;
  kind: GradeKind;
  items: { studentId: ID; value: Grade['value']; comment?: string }[];
}

export interface NewHomework {
  className: string;
  subject: string;
  title: string;
  description?: string;
  dueDate: string;
  file?: UploadedFile;
}
