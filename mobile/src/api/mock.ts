/**
 * Demo ma'lumotlar. EXPO_PUBLIC_API_URL berilmagan bo'lsa, ilova shu manbadan ishlaydi.
 * Hamma narsa joriy sanaga nisbatan hisoblanadi — ilova har doim "jonli" ko'rinadi.
 */
import { addDays, parseYmd, toMinutes, ymd } from '@/lib/time';
import type {
  AttendanceDay, BulkGrade, ClassStudent, DayMenu, Grade, GradeKind, Homework, LocalFile, Meal, NewGrade, NewHomework, Notice, Parent,
  ScheduleBlock, ScheduleDay, Student, Teacher, TeacherDay, TeacherLesson,
  UploadedFile,
} from './types';

// ---------- yordamchi: aniq (deterministik) tasodif ----------
function seeded(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const at = (date: Date, minutes: number) => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setMinutes(minutes);
  return d.toISOString();
};

// ---------- odamlar ----------
export const parent: Parent = {
  _id: 'p1',
  fullName: 'Dilnoza Karimova',
  phone: '+998 90 123 45 67',
  relation: 'ona',
  children: ['s1', 's2'],
};

export const students: Student[] = [
  {
    _id: 's1',
    firstName: 'Ali',
    lastName: 'Karimov',
    className: '4-B',
    classTeacher: { name: 'Nodira Yusupova', phone: '+998 93 555 12 34' },
    birthDate: '2016-04-12',
    allergies: [],
    pickupPersons: [
      { name: 'Dilnoza Karimova', relation: 'Onasi', phone: '+998 90 123 45 67' },
      { name: 'Rustam Karimov', relation: 'Otasi', phone: '+998 91 765 43 21' },
      { name: 'Saodat Karimova', relation: 'Buvisi', phone: '+998 97 222 33 44' },
    ],
  },
  {
    _id: 's2',
    firstName: 'Madina',
    lastName: 'Karimova',
    className: '1-A',
    classTeacher: { name: 'Malika Saidova', phone: '+998 94 444 56 78' },
    birthDate: '2019-09-03',
    allergies: ['yong‘oq'],
    pickupPersons: [
      { name: 'Dilnoza Karimova', relation: 'Onasi', phone: '+998 90 123 45 67' },
      { name: 'Rustam Karimov', relation: 'Otasi', phone: '+998 91 765 43 21' },
    ],
  },
];

// ---------- dars jadvali ----------
type Subj = { title: string; teacher: string; room: string };
const S = (title: string, teacher: string, room: string): Subj => ({ title, teacher, room });

const sub4 = {
  mat: S('Matematika', 'Nodira Yusupova', '204-xona'),
  ona: S('Ona tili va o‘qish', 'Gulnora Rahimova', '204-xona'),
  eng: S('Ingliz tili', 'Jasur Aliyev', '311-xona'),
  rus: S('Rus tili', 'Elena Pak', '309-xona'),
  tab: S('Tabiiy fan', 'Sardor Qodirov', 'Laboratoriya'),
  inf: S('Informatika', 'Aziz Nurmatov', '210-xona'),
  jis: S('Jismoniy tarbiya', 'Bobur Toshev', 'Sport zali'),
  mus: S('Musiqa', 'Kamola Ergasheva', '401-xona'),
  tas: S('Tasviriy san’at', 'Kamola Ergasheva', '401-xona'),
  tar: S('Tarbiya', 'Nodira Yusupova', '204-xona'),
};
const sub1 = {
  sav: S('Savod o‘rgatish', 'Malika Saidova', '102-xona'),
  mat: S('Matematika', 'Malika Saidova', '102-xona'),
  eng: S('Ingliz tili', 'Jasur Aliyev', '311-xona'),
  olam: S('Atrofimizdagi olam', 'Malika Saidova', '102-xona'),
  mus: S('Musiqa', 'Kamola Ergasheva', '401-xona'),
  jis: S('Jismoniy tarbiya', 'Bobur Toshev', 'Sport zali'),
  tas: S('Tasviriy san’at', 'Kamola Ergasheva', '401-xona'),
};

const LESSON_SLOTS = [
  ['08:30', '09:15'], ['09:25', '10:10'], ['10:20', '11:05'],
  ['11:15', '12:00'], ['12:45', '13:30'], ['13:40', '14:25'],
] as const;

const CLUBS = ['Shaxmat', 'Robototexnika', 'Suzish', 'Rasm studiyasi', 'Futbol'];

function buildDay(weekday: number, lessons: (Subj | 'nap')[]): ScheduleDay {
  const blocks: ScheduleBlock[] = [
    { start: '08:00', end: '08:30', title: 'Nonushta', kind: 'meal', room: 'Oshxona' },
  ];
  lessons.forEach((l, i) => {
    const [start, end] = LESSON_SLOTS[i];
    if (i === 4) blocks.push({ start: '12:00', end: '12:45', title: 'Tushlik va sayr', kind: 'meal', room: 'Oshxona' });
    if (l === 'nap') blocks.push({ start, end, title: 'Kunduzgi dam olish', kind: 'rest', room: 'Dam olish xonasi' });
    else blocks.push({ start, end, title: l.title, kind: 'lesson', teacher: l.teacher, room: l.room });
  });
  blocks.push(
    { start: '14:30', end: '15:00', title: 'Poldnik', kind: 'meal', room: 'Oshxona' },
    { start: '15:00', end: '16:00', title: 'Uy vazifasi tayyorlash', kind: 'activity', teacher: 'Tarbiyachi', room: 'Sinf xonasi' },
    { start: '16:00', end: '17:00', title: `To‘garak: ${CLUBS[weekday - 1]}`, kind: 'activity', room: 'To‘garak xonasi' },
  );
  return { weekday, blocks };
}

const { mat, ona, eng, rus, tab, inf, jis, mus, tas, tar } = sub4;
const schedule4: ScheduleDay[] = [
  buildDay(1, [mat, ona, eng, tab, jis, mus]),
  buildDay(2, [ona, mat, rus, inf, eng, tas]),
  buildDay(3, [mat, eng, ona, tab, rus, tar]),
  buildDay(4, [eng, mat, ona, inf, jis, rus]),
  buildDay(5, [mat, ona, eng, tab, rus, jis]),
];
const schedule1: ScheduleDay[] = [
  buildDay(1, [sub1.sav, sub1.mat, sub1.olam, sub1.mus, 'nap', sub1.jis]),
  buildDay(2, [sub1.mat, sub1.sav, sub1.eng, sub1.tas, 'nap', sub1.olam]),
  buildDay(3, [sub1.sav, sub1.mat, sub1.jis, sub1.olam, 'nap', sub1.mus]),
  buildDay(4, [sub1.mat, sub1.sav, sub1.eng, sub1.tas, 'nap', sub1.jis]),
  buildDay(5, [sub1.sav, sub1.mat, sub1.olam, sub1.eng, 'nap', sub1.tas]),
];

export function scheduleFor(studentId: string): ScheduleDay[] {
  return studentId === 's2' ? schedule1 : schedule4;
}

export function scheduleOn(studentId: string, date: Date): ScheduleBlock[] {
  const wd = date.getDay();
  return scheduleFor(studentId).find((d) => d.weekday === wd)?.blocks ?? [];
}

// ---------- menyu ----------
const LAK = 'laktoza', GLU = 'gluten', YON = 'yong‘oq', TUX = 'tuxum';
const WEEK_MENU: Omit<Meal, 'eaten'>[][] = [
  [
    { kind: 'nonushta', time: '08:00', dishes: [{ name: 'Sutli guruch bo‘tqasi', kcal: 210, allergens: [LAK] }, { name: 'Pishloqli buterbrod', kcal: 160, allergens: [LAK, GLU] }, { name: 'Ko‘k choy', kcal: 5 }] },
    { kind: 'tushlik', time: '12:00', dishes: [{ name: 'Mastava', kcal: 180 }, { name: 'Osh (bolalar porsiyasi)', kcal: 390 }, { name: 'Sabzi salati', kcal: 60 }, { name: 'Olma kompoti', kcal: 70 }] },
    { kind: 'poldnik', time: '14:30', dishes: [{ name: 'Qizil olma', kcal: 50 }, { name: 'Suli pechenyesi', kcal: 120, allergens: [GLU] }, { name: 'Kefir', kcal: 90, allergens: [LAK] }] },
  ],
  [
    { kind: 'nonushta', time: '08:00', dishes: [{ name: 'Bug‘da pishgan omlet', kcal: 190, allergens: [TUX, LAK] }, { name: 'Non va sariyog‘', kcal: 140, allergens: [GLU, LAK] }, { name: 'Kakao', kcal: 120, allergens: [LAK] }] },
    { kind: 'tushlik', time: '12:00', dishes: [{ name: 'Moshxo‘rda', kcal: 200 }, { name: 'Tovuq kotleti, guruch bilan', kcal: 360, allergens: [TUX] }, { name: 'Vinegret', kcal: 80 }, { name: 'Na’matak damlamasi', kcal: 40 }] },
    { kind: 'poldnik', time: '14:30', dishes: [{ name: 'Banan', kcal: 90 }, { name: 'Tvorogli zapekanka', kcal: 210, allergens: [LAK, TUX] }, { name: 'Sut', kcal: 100, allergens: [LAK] }] },
  ],
  [
    { kind: 'nonushta', time: '08:00', dishes: [{ name: 'Suli bo‘tqasi yong‘oq bilan', kcal: 230, allergens: [YON, GLU] }, { name: 'Asal', kcal: 60 }, { name: 'Ko‘k choy', kcal: 5 }] },
    { kind: 'tushlik', time: '12:00', dishes: [{ name: 'Mol go‘shtli sho‘rva', kcal: 220 }, { name: 'Qovurma lag‘mon', kcal: 380, allergens: [GLU, TUX] }, { name: 'Bodring-pomidor salati', kcal: 45 }, { name: 'O‘rik kompoti', kcal: 70 }] },
    { kind: 'poldnik', time: '14:30', dishes: [{ name: 'Nok', kcal: 60 }, { name: 'Qovoqli somsa', kcal: 180, allergens: [GLU] }, { name: 'Ayron', kcal: 60, allergens: [LAK] }] },
  ],
  [
    { kind: 'nonushta', time: '08:00', dishes: [{ name: 'Manna bo‘tqasi', kcal: 200, allergens: [LAK, GLU] }, { name: 'Qaynatilgan tuxum', kcal: 75, allergens: [TUX] }, { name: 'Limonli choy', kcal: 20 }] },
    { kind: 'tushlik', time: '12:00', dishes: [{ name: 'Chuchvara sho‘rva', kcal: 240, allergens: [GLU] }, { name: 'Tefteli, kartoshka pyuresi bilan', kcal: 350, allergens: [LAK] }, { name: 'Karam salati', kcal: 50 }, { name: 'Olma sharbati', kcal: 90 }] },
    { kind: 'poldnik', time: '14:30', dishes: [{ name: 'Mandarin', kcal: 40 }, { name: 'Yong‘oqli keks', kcal: 230, allergens: [YON, GLU, TUX] }, { name: 'Kefir', kcal: 90, allergens: [LAK] }] },
  ],
  [
    { kind: 'nonushta', time: '08:00', dishes: [{ name: 'Quymoq, qaymoq bilan', kcal: 260, allergens: [GLU, LAK, TUX] }, { name: 'Olma murabbosi', kcal: 50 }, { name: 'Ko‘k choy', kcal: 5 }] },
    { kind: 'tushlik', time: '12:00', dishes: [{ name: 'Tovuq sho‘rva', kcal: 190 }, { name: 'Dimlama', kcal: 330 }, { name: 'Achchiq-chuchuk salati', kcal: 40 }, { name: 'Gilos kompoti', kcal: 70 }] },
    { kind: 'poldnik', time: '14:30', dishes: [{ name: 'Olma', kcal: 50 }, { name: 'Mayizli bulochka', kcal: 200, allergens: [GLU, LAK] }, { name: 'Sut', kcal: 100, allergens: [LAK] }] },
  ],
];

export function menuOn(date: Date, now = new Date()): DayMenu {
  const wd = date.getDay();
  if (wd === 0 || wd === 6) return { date: ymd(date), meals: [] };
  const rnd = seeded('eat' + ymd(date));
  const isToday = ymd(date) === ymd(now);
  const isPast = date < new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const meals = WEEK_MENU[wd - 1].map((m) => {
    const done = isPast || (isToday && nowMin > toMinutes(m.time) + 30);
    const r = rnd();
    return { ...m, eaten: done ? (r > 0.25 ? 'full' : r > 0.07 ? 'half' : 'none') : undefined } as Meal;
  });
  return { date: ymd(date), meals };
}

// ---------- davomat ----------
export function attendanceOn(studentId: string, date: Date, now = new Date()): AttendanceDay {
  const day = ymd(date);
  const wd = date.getDay();
  if (wd === 0 || wd === 6) return { date: day, status: 'holiday' };
  const today = ymd(now);
  if (day > today) return { date: day, status: 'future' };

  const s = students.find((x) => x._id === studentId)!;
  const rnd = seeded(studentId + day);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  if (day === today) {
    const inMin = studentId === 's1' ? 7 * 60 + 52 : 7 * 60 + 58;
    const outMin = studentId === 's1' ? 17 * 60 + 6 : 16 * 60 + 41;
    if (nowMin < inMin) return { date: day, status: 'future' };
    const out = nowMin >= outMin;
    return {
      date: day,
      status: 'present',
      inAt: at(date, inMin),
      outAt: out ? at(date, outMin) : undefined,
      pickedUpBy: out ? s.pickupPersons[1].name : undefined,
    };
  }

  const r = rnd();
  if (r < 0.04) return { date: day, status: 'absent', note: 'Sababsiz' };
  if (r < 0.08) return { date: day, status: 'excused', note: 'Shamollash, shifokor ma’lumotnomasi' };
  const late = r < 0.14;
  const inMin = late ? 8 * 60 + 4 + Math.floor(rnd() * 16) : 7 * 60 + 38 + Math.floor(rnd() * 21);
  const outMin = 17 * 60 + Math.floor(rnd() * 42);
  const who = s.pickupPersons[Math.floor(rnd() * s.pickupPersons.length)];
  return {
    date: day,
    status: late ? 'late' : 'present',
    inAt: at(date, inMin),
    outAt: at(date, outMin),
    pickedUpBy: who.name,
  };
}

export function attendanceMonth(studentId: string, year: number, month: number, now = new Date()): AttendanceDay[] {
  const days: AttendanceDay[] = [];
  const last = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= last; d++) days.push(attendanceOn(studentId, new Date(year, month, d), now));
  return days;
}

// ---------- baholar ----------
const COMMENTS = [
  'Darsda faol qatnashdi',
  'Masalalarni mustaqil yechdi',
  'Uy vazifasini to‘liq bajardi',
  'Yozuvga e’tibor berish kerak',
  'Savollarga to‘g‘ri javob berdi',
  'Nazorat ishini yaxshi yozdi',
];

export function gradesFor(studentId: string, now = new Date()): Grade[] {
  const subjects = studentId === 's2'
    ? Object.values(sub1)
    : Object.values(sub4);
  const out: Grade[] = [];
  const rnd = seeded('g' + studentId);
  // Ikkinchi chorak: 3-noyabrdan bugungacha
  let d = new Date(now.getFullYear(), 10, 3);
  if (d > now) d = addDays(now, -40);
  let i = 0;
  while (d <= now) {
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) {
      const lessons = scheduleOn(studentId, d).filter((b) => b.kind === 'lesson');
      for (const l of lessons) {
        if (rnd() > 0.32) continue;
        const subj = subjects.find((s) => s.title === l.title)!;
        const r = rnd();
        const value = (r > 0.45 ? 5 : r > 0.12 ? 4 : 3) as Grade['value'];
        const kr = rnd();
        out.push({
          _id: `g${studentId}${i++}`,
          studentId,
          subject: subj.title,
          value,
          date: ymd(d),
          kind: kr > 0.9 ? 'nazorat' : kr > 0.7 ? 'uy vazifasi' : 'dars',
          teacher: subj.teacher,
          comment: rnd() > 0.55 ? COMMENTS[Math.floor(rnd() * COMMENTS.length)] : undefined,
          quarter: 2,
        });
      }
    }
    d = addDays(d, 1);
  }
  // O'qituvchi demo rejimda qo'ygan baholar ham ota-onaga ko'rinadi
  out.push(...givenGrades.filter((g) => g.studentId === studentId));
  return out.sort((a, b) => (a.date < b.date ? 1 : -1));
}

// ---------- bildirishnomalar ----------
export function noticesFor(studentId: string, now = new Date()): Notice[] {
  const s = students.find((x) => x._id === studentId)!;
  const today = attendanceOn(studentId, now, now);
  const list: Notice[] = [];
  if (today.outAt) {
    list.push({ _id: 'n-out', at: today.outAt, kind: 'attendance', read: false, title: `${s.firstName} maktabdan chiqdi`, body: `Olib ketdi: ${today.pickedUpBy}. Asosiy kirish, Face ID.` });
  }
  if (today.inAt) {
    list.push({ _id: 'n-in', at: today.inAt, kind: 'attendance', read: false, title: `${s.firstName} maktabga keldi`, body: 'Asosiy kirish, Face ID orqali qayd etildi.' });
  }
  const g = gradesFor(studentId, now).slice(0, 2);
  g.forEach((x, i) => list.push({
    _id: 'n-g' + i, at: parseYmd(x.date).toISOString(), kind: 'grade', read: i > 0,
    title: `${x.subject}: ${x.value}`, body: x.comment ?? `${x.teacher} baho qo‘ydi.`,
  }));
  list.push(
    { _id: 'n-a1', at: addDays(now, -1).toISOString(), kind: 'announcement', read: true, title: 'Ota-onalar yig‘ilishi 24-dekabr, 18:00 da', body: 'Majlislar zalida 2-chorak natijalari muhokama qilinadi.' },
    { _id: 'n-a2', at: addDays(now, -2).toISOString(), kind: 'announcement', read: true, title: 'Yangi yil bayrami 27-dekabr kuni', body: 'Bolalar bayram kiyimida kelishlari mumkin. Dars 13:00 gacha.' },
    { _id: 'n-p1', at: addDays(now, -4).toISOString(), kind: 'payment', read: true, title: 'Dekabr oyi to‘lovi qabul qilindi', body: 'Rahmat! Keyingi to‘lov muddati 5-yanvar.' },
  );
  return list.sort((a, b) => (a.at < b.at ? 1 : -1));
}

// ---------- uy vazifalari ----------
const HW_TEXT: Record<string, [string, string][]> = {
  Matematika: [['92–95-misollar', 'Darslikning 48-betidagi misollarni daftarga yeching.'], ['Ko‘paytirish jadvali', '7 va 8 ga ko‘paytirishni yod oling.'], ['Masalalar', '3 ta masalani shartini chizib yeching.']],
  'Ona tili va o‘qish': [['“Bahor” she’ri', 'She’rni ifodali o‘qib, yod oling.'], ['54-mashq', 'Gaplarni ko‘chirib, egani tagiga chizing.']],
  'Ingliz tili': [['New words: Unit 6', 'Write each word 3 times and make sentences.'], ['Workbook p. 41', 'Exercises 1–3.']],
  'Rus tili': [['Упражнение 112', 'Списать текст, подчеркнуть глаголы.']],
  'Tabiiy fan': [['O‘simlik qismlari', 'Bitta o‘simlikning rasmini chizib, qismlarini yozing.']],
  Informatika: [['Algoritm', 'Ertalabki ishlaringiz algoritmini 6 qadamda yozing.']],
  'Savod o‘rgatish': [['“M” harfi', 'Daftarga bir qator “M” harfini yozing.']],
  'Atrofimizdagi olam': [['Fasllar', 'Qish fasli haqida 3 ta gap aytib bering.']],
};

const createdHomework: Homework[] = [];
const givenGrades: Grade[] = [];
let gradeSeq = 0;

/** Har bir dars kunidan keyin shu fanlar bo'yicha vazifa beriladi (oxirgi 2 hafta). */
function baseHomework(className: string, schedule: ScheduleDay[], now: Date): Homework[] {
  const out: Homework[] = [];
  const rnd = seeded('hw' + className);
  for (let back = 14; back >= 0; back--) {
    const d = addDays(now, -back);
    const day = schedule.find((x) => x.weekday === d.getDay());
    if (!day) continue;
    for (const b of day.blocks) {
      const opts = HW_TEXT[b.title];
      if (b.kind !== 'lesson' || !opts || rnd() > 0.45) continue;
      const [title, description] = opts[Math.floor(rnd() * opts.length)];
      let due = addDays(d, 1 + Math.floor(rnd() * 3));
      while (due.getDay() === 0 || due.getDay() === 6) due = addDays(due, 1);
      out.push({ _id: `hw-${className}-${ymd(d)}-${b.start}`, className, subject: b.title, title, description, date: ymd(d), dueDate: ymd(due), teacher: b.teacher ?? '' });
    }
  }
  return out;
}

export function homeworkFor(studentId: string, now = new Date()): Homework[] {
  const s = students.find((x) => x._id === studentId)!;
  const list = [...baseHomework(s.className, scheduleFor(studentId), now), ...createdHomework.filter((h) => h.className === s.className)];
  return list.map((h) => ({ ...h, mine: undefined })).sort((a, b) => (a.dueDate < b.dueDate ? 1 : -1));
}

// ---------- o'qituvchi ----------
export const teacher: Teacher = { _id: 't1', fullName: 'Nodira Yusupova', phone: '+998 93 555 12 34' };

export function teacherSchedule(): TeacherDay[] {
  return schedule4.map((day) => {
    const lessons: TeacherLesson[] = day.blocks
      .filter((b) => b.kind === 'lesson' && b.teacher === teacher.fullName)
      .map((b) => ({ start: b.start, end: b.end, subject: b.title, className: '4-B', room: b.room }));
    // Boshqa sinfdagi darslar — 4-B da bo'sh soatlarda
    const taken = new Set(lessons.map((l) => l.start));
    LESSON_SLOTS.forEach(([start, end], i) => {
      if (!taken.has(start) && (i + day.weekday) % 3 === 0) {
        lessons.push({ start, end, subject: 'Matematika', className: i % 2 ? '3-A' : '4-A', room: '204-xona' });
      }
    });
    return { weekday: day.weekday, lessons: lessons.sort((a, b) => toMinutes(a.start) - toMinutes(b.start)) };
  });
}

/** O'qituvchining o'z davomati: kechikish birinchi darsga qarab. */
export function teacherAttendanceMonth(year: number, month: number, now = new Date()): AttendanceDay[] {
  const sched = teacherSchedule();
  const last = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: last }, (_, i): AttendanceDay => {
    const d = new Date(year, month, i + 1);
    const date = ymd(d);
    const lesson = sched.find((x) => x.weekday === d.getDay())?.lessons[0];
    if (date > ymd(now)) return { date, status: 'future' };
    if (!lesson) return { date, status: 'holiday' };
    const rnd = seeded('tatt' + date);
    const r = rnd();
    const isToday = date === ymd(now);
    if (r < 0.05 && !isToday) return { date, status: 'absent' };
    const late = r < 0.13 && !isToday;
    const inMin = toMinutes(lesson.start) + (late ? 3 + Math.floor(rnd() * 12) : -10 - Math.floor(rnd() * 25));
    const outMin = 15 * 60 + Math.floor(rnd() * 60);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    if (isToday && nowMin < inMin) return { date, status: 'future' };
    return { date, status: late ? 'late' : 'present', inAt: at(d, inMin), outAt: isToday && nowMin < outMin ? undefined : at(d, outMin) };
  });
}

const FIRST = ['Aziza', 'Bekzod', 'Diyora', 'Javohir', 'Kamila', 'Laziz', 'Mohinur', 'Nodir', 'Oydin', 'Sardor', 'Shahzoda', 'Temur', 'Umida', 'Xurshid', 'Zarina', 'Asilbek'];
const LAST = ['Abdullayev', 'Ergashev', 'Hasanov', 'Ismoilov', 'Jo‘rayev', 'Mirzayev', 'Nazarov', 'Olimov', 'Qosimov', 'Rahimov', 'Sobirov', 'Tursunov'];

export function classStudents(className: string): ClassStudent[] {
  const rnd = seeded('cls' + className);
  const list: ClassStudent[] = [];
  const n = 12 + Math.floor(rnd() * 5);
  for (let i = 0; i < n; i++) {
    const firstName = FIRST[Math.floor(rnd() * FIRST.length)];
    let lastName = LAST[Math.floor(rnd() * LAST.length)];
    // Qizlar familiyasi "-a" bilan
    if (/[aho]$/.test(firstName) && !/(bek|or|od|ur|id)$/.test(firstName)) lastName += 'a';
    list.push({ _id: `${className}-${i}`, firstName, lastName });
  }
  if (className === '4-B') list.push({ _id: 's1', firstName: 'Ali', lastName: 'Karimov' });
  return list.sort((a, b) => a.lastName.localeCompare(b.lastName));
}

export function classGrades(className: string, subject: string, date: string, kind: GradeKind): Grade[] {
  const ids = new Set(classStudents(className).map((s) => s._id));
  return givenGrades.filter((g) => ids.has(g.studentId) && g.subject === subject && g.date === date && g.kind === kind);
}

const quarterOf = (date: string) => {
  const m = Number(date.slice(5, 7));
  return (m >= 9 && m <= 10 ? 1 : m >= 11 ? 2 : m <= 3 ? 3 : 4) as Grade['quarter'];
};

/** Bitta o'quvchiga, bitta fan, kun va baho turi uchun bitta baho: qayta qo'yilsa — almashtiriladi. */
export function saveGrade(g: NewGrade): Grade {
  const i = givenGrades.findIndex((x) => x.studentId === g.studentId && x.subject === g.subject && x.date === g.date && x.kind === g.kind);
  const grade: Grade = {
    _id: i >= 0 ? givenGrades[i]._id : `tg${Date.now()}-${++gradeSeq}`,
    studentId: g.studentId,
    subject: g.subject,
    value: g.value,
    date: g.date,
    kind: g.kind,
    teacher: teacher.fullName,
    comment: g.comment || undefined,
    quarter: quarterOf(g.date),
  };
  if (i >= 0) givenGrades[i] = grade;
  else givenGrades.push(grade);
  return grade;
}

export function saveGrades(b: BulkGrade): Grade[] {
  return b.items.map((it) => saveGrade({ ...it, className: b.className, subject: b.subject, date: b.date, kind: b.kind }));
}

export function removeGrade(id: string) {
  const i = givenGrades.findIndex((g) => g._id === id);
  if (i >= 0) givenGrades.splice(i, 1);
}

export function teacherHomework(now = new Date()): Homework[] {
  const own = baseHomework('4-B', schedule4, now).filter((h) => h.teacher === teacher.fullName);
  return [...createdHomework.map((h) => ({ ...h, mine: true })), ...own]
    .sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));
}

/** Demo: fayl hech qayerga ketmaydi, telefondagi nusxasi ko'rsatiladi. */
export const uploadFile = (f: LocalFile): UploadedFile => ({ type: f.type, publicId: f.uri, version: 0, signature: '' });

export function addHomework({ file, ...h }: NewHomework, now = new Date()): Homework {
  const hw: Homework = { ...h, ...(file ? { file: { url: file.publicId, type: file.type } } : {}), _id: `th${Date.now()}`, date: ymd(now), teacher: teacher.fullName, mine: true };
  createdHomework.unshift(hw);
  return hw;
}

export function removeHomework(id: string) {
  const i = createdHomework.findIndex((h) => h._id === id);
  if (i >= 0) createdHomework.splice(i, 1);
}
