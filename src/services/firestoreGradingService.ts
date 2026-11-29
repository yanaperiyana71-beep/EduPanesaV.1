import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AcademicYear,
  AssessmentItem,
  ClassRoom,
  GradeSetting,
  GradingRole,
  PublicDashboardSummary,
  ReportCard,
  School,
  Semester,
  StaffRegistryEntry,
  StudentRecord,
  StudentScoreSheet,
  SubjectRecord,
  TeacherRecord,
  UserAccount,
} from '../types/grading';
import { DEFAULT_GRADE_WEIGHTS } from '../utils/gradingEngine';
import { sanitizeImageUrl } from '../utils/googleDrive';
import { syncTracker } from './syncStatusTracker';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'yanaperiyana71@guru.smp.belajar.id';
export const DEFAULT_SCHOOL_ID = 'smpn-1-merdeka';

export class StaffNotRegisteredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StaffNotRegisteredError';
  }
}

export function buildStaffRegistryId(schoolId: string, email: string): string {
  return [
    sanitizeIdSegment(schoolId).slice(0, 32),
    sanitizeIdSegment(email.trim().toLowerCase()).slice(0, 120),
  ].join('__');
}

export function sanitizeIdSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'id';
}

export function buildScoreSheetId(
  schoolId: string,
  academicYearId: string,
  semesterId: string,
  subjectId: string,
  studentId: string
): string {
  return [
    sanitizeIdSegment(schoolId).slice(0, 24),
    sanitizeIdSegment(academicYearId).slice(0, 24),
    sanitizeIdSegment(semesterId).slice(0, 24),
    sanitizeIdSegment(subjectId).slice(0, 28),
    sanitizeIdSegment(studentId).slice(0, 36),
  ].join('__');
}

export function buildGradeSettingId(
  schoolId: string,
  academicYearId: string,
  semesterId: string
): string {
  return [
    sanitizeIdSegment(schoolId).slice(0, 32),
    sanitizeIdSegment(academicYearId).slice(0, 32),
    sanitizeIdSegment(semesterId).slice(0, 32),
  ].join('__');
}

export function buildReportCardId(
  schoolId: string,
  academicYearId: string,
  semesterId: string,
  studentId: string
): string {
  return [
    sanitizeIdSegment(schoolId).slice(0, 28),
    sanitizeIdSegment(academicYearId).slice(0, 28),
    sanitizeIdSegment(semesterId).slice(0, 28),
    sanitizeIdSegment(studentId).slice(0, 40),
  ].join('__');
}

export async function bootstrapUserAndSchool(firebaseUser: User): Promise<{
  userAccount: UserAccount;
  school: School;
}> {
  const emailLower = (firebaseUser.email || '').trim().toLowerCase();
  const isBootAdmin =
    Boolean(firebaseUser.emailVerified) &&
    emailLower === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  let matchedRegistry: StaffRegistryEntry | null = null;
  let matchedStudentRecord: StudentRecord | null = null;

  if (!isBootAdmin) {
    if (!firebaseUser.emailVerified || !emailLower) {
      throw new StaffNotRegisteredError(
        'Akun Anda belum terverifikasi. Gunakan akun Google/Email terverifikasi yang terdaftar di sekolah.'
      );
    }

    try {
      const regQuery = query(
        collection(db, 'staffRegistry'),
        where('email', '==', emailLower)
      );
      const regSnap = await getDocs(regQuery);
      const activeEntry = regSnap.docs
        .map((d) => d.data() as StaffRegistryEntry)
        .find((entry) => entry.status === 'Aktif');

      if (activeEntry) {
        matchedRegistry = activeEntry;

        if (activeEntry.activatedUid !== firebaseUser.uid) {
          await syncTracker
            .trackWrite(() =>
              updateDoc(doc(db, 'staffRegistry', activeEntry.id), {
                activatedUid: firebaseUser.uid,
                updatedAt: serverTimestamp(),
              })
            )
            .catch(() => {
              // Non-blocking if claim already synced
            });
        }
      } else {
        // Fallback: check if email belongs to a registered active Student
        const studentQuery = query(
          collection(db, 'students'),
          where('studentEmail', '==', emailLower)
        );
        const studentSnap = await getDocs(studentQuery);
        const activeStudent = studentSnap.docs
          .map((d) => d.data() as StudentRecord)
          .find((st) => st.status === 'Aktif');

        if (!activeStudent) {
          throw new StaffNotRegisteredError(
            `Akun "${firebaseUser.email}" belum terdaftar sebagai Staf/Guru maupun Siswa aktif di EDU SMART. Hubungi Admin sekolah.`
          );
        }
        matchedStudentRecord = activeStudent;
      }
    } catch (err) {
      if (err instanceof StaffNotRegisteredError) {
        throw err;
      }
      handleFirestoreError(err, OperationType.LIST, 'staffRegistry');
    }
  }

  const userRef = doc(db, 'users', firebaseUser.uid);
  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
  }

  let userAccount: UserAccount;
  const targetSchoolId = isBootAdmin
    ? DEFAULT_SCHOOL_ID
    : matchedRegistry
    ? matchedRegistry.schoolId
    : matchedStudentRecord!.schoolId;

  if (userSnap.exists()) {
    userAccount = userSnap.data() as UserAccount;
  } else if (matchedStudentRecord) {
    const newStudentAccount: UserAccount = {
      uid: firebaseUser.uid,
      email: emailLower,
      displayName: firebaseUser.displayName || matchedStudentRecord.name || 'Siswa EDU SMART',
      role: 'siswa',
      schoolId: targetSchoolId,
      studentId: matchedStudentRecord.id,
      assignedClassIds: [],
      assignedSubjectIds: [],
      homeroomClassId: '',
    };
    try {
      await syncTracker.trackWrite(() =>
        setDoc(userRef, {
          ...newStudentAccount,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}`);
    }
    userAccount = newStudentAccount;
  } else {
    const sidForUser = (base: string) =>
      targetSchoolId === DEFAULT_SCHOOL_ID
        ? base
        : `${sanitizeIdSegment(targetSchoolId).slice(0, 14)}_${base}`;

    const assignedRole = isBootAdmin
      ? 'admin'
      : matchedRegistry!.role === 'admin'
      ? 'guru'
      : matchedRegistry!.role;

    const newAccount: UserAccount = {
      uid: firebaseUser.uid,
      email: firebaseUser.email || 'user@edusmart.sch.id',
      displayName: firebaseUser.displayName || matchedRegistry?.displayName || 'Pendidik EDU SMART',
      role: assignedRole,
      schoolId: targetSchoolId,
      ...(matchedRegistry ? { staffRegistryId: matchedRegistry.id } : {}),
      assignedClassIds: isBootAdmin
        ? [sidForUser('cls-7a'), sidForUser('cls-8a'), sidForUser('cls-9a')]
        : matchedRegistry?.assignedClassIds || [],
      assignedSubjectIds: isBootAdmin
        ? [sidForUser('sbj-mat'), sidForUser('sbj-ipa'), sidForUser('sbj-ind')]
        : matchedRegistry?.assignedSubjectIds || [],
      homeroomClassId: isBootAdmin
        ? sidForUser('cls-7a')
        : matchedRegistry?.homeroomClassId || '',
    };
    try {
      await syncTracker.trackWrite(() =>
        setDoc(userRef, {
          ...newAccount,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}`);
    }
    userAccount = newAccount;
  }

  const schoolId = isBootAdmin
    ? userAccount.schoolId || targetSchoolId
    : matchedRegistry
    ? matchedRegistry.schoolId
    : userAccount.schoolId || matchedStudentRecord!.schoolId;
  const schoolRef = doc(db, 'schools', schoolId);
  let schoolSnap;
  try {
    schoolSnap = await getDoc(schoolRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `schools/${schoolId}`);
  }

  if (!schoolSnap.exists()) {
    if (!isBootAdmin) {
      throw new StaffNotRegisteredError(
        'Data sekolah tujuan belum diinisialisasi oleh Admin utama.'
      );
    }
    const ownerUid = firebaseUser.uid;
    const staffUids = [ownerUid];
    const staffEmails = [
      BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
      'siti.rahmawati@guru.smp.belajar.id',
      'bambang.suryadi@guru.smp.belajar.id',
    ];
    const defaultSchool: School = {
      id: schoolId,
      name: 'SMP Negeri 1 Merdeka Belajar',
      npsn: '20219876',
      address: 'Jl. Pendidikan No. 45, Kec. Merdeka, Kota Bandung',
      district: 'Kota Bandung',
      province: 'Jawa Barat',
      phone: '(022) 7204561',
      email: firebaseUser.email || 'admin@smpn1merdeka.sch.id',
      website: 'https://smpn1merdeka.sch.id',
      principalName: 'Drs. H. Ahmad Hidayat, M.Pd.',
      principalNip: '19680415 199403 1 004',
      logoUrl: '',
      ownerUid,
      staffUids,
      staffEmails,
    };

    try {
      await syncTracker.trackWrite(() =>
        setDoc(schoolRef, {
          ...defaultSchool,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `schools/${schoolId}`);
    }

    schoolSnap = await getDoc(schoolRef);
  }

  const activeSchool = schoolSnap.data() as School;
  if (userAccount.role === 'siswa') {
    return {
      userAccount,
      school: activeSchool,
    };
  }
  const ownerUid = activeSchool.ownerUid || firebaseUser.uid;
  const staffUids = activeSchool.staffUids?.length ? activeSchool.staffUids : [ownerUid];
  const staffEmails = Array.from(
    new Set([
      ...(activeSchool.staffEmails || []),
      BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
      'siti.rahmawati@guru.smp.belajar.id',
      'bambang.suryadi@guru.smp.belajar.id',
    ])
  )
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 50);

  // Ensure initial staffRegistry allowlist exists and school documents carry staffEmails when admin logs in
  if (isBootAdmin) {
    try {
      const regSnap = await getDocs(
        query(collection(db, 'staffRegistry'), where('schoolId', '==', schoolId))
      );
      if (regSnap.empty) {
        const regBatch = writeBatch(db);
        const seedEntries: Array<Omit<StaffRegistryEntry, 'createdAt' | 'updatedAt'>> = [
          {
            id: buildStaffRegistryId(schoolId, 'siti.rahmawati@guru.smp.belajar.id'),
            schoolId,
            schoolOwnerUid: ownerUid,
            email: 'siti.rahmawati@guru.smp.belajar.id',
            displayName: 'Siti Rahmawati, S.Pd.',
            nip: '19870921 201212 2 003',
            role: 'guru',
            assignedClassIds: ['cls-7a', 'cls-8a'],
            assignedSubjectIds: ['sbj-ind', 'sbj-ing'],
            homeroomClassId: 'cls-8a',
            status: 'Aktif',
          },
          {
            id: buildStaffRegistryId(schoolId, 'bambang.suryadi@guru.smp.belajar.id'),
            schoolId,
            schoolOwnerUid: ownerUid,
            email: 'bambang.suryadi@guru.smp.belajar.id',
            displayName: 'Bambang Suryadi, M.Pd.',
            nip: '19790310 200501 1 008',
            role: 'wali_kelas',
            assignedClassIds: ['cls-9a'],
            assignedSubjectIds: ['sbj-ips', 'sbj-pkn'],
            homeroomClassId: 'cls-9a',
            status: 'Aktif',
          },
        ];
        for (const entry of seedEntries) {
          regBatch.set(doc(db, 'staffRegistry', entry.id), {
            ...entry,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await regBatch.commit();
      }
      if (!activeSchool.staffEmails || activeSchool.staffEmails.length === 0) {
        void syncSchoolStaffAccessLists(activeSchool).catch(() => {
          // Non-blocking background backfill
        });
      }
    } catch {
      // Non-blocking initial registry seed
    }
  }

  // Check if initial master data has already been seeded for this school
  let existingYearsSnap;
  try {
    const yearsQuery = isBootAdmin
      ? query(collection(db, 'academicYears'), where('schoolId', '==', schoolId))
      : query(
          collection(db, 'academicYears'),
          where('schoolId', '==', schoolId),
          where('staffEmails', 'array-contains', emailLower)
        );
    existingYearsSnap = await getDocs(yearsQuery);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'academicYears');
  }

  if (!existingYearsSnap.empty || !isBootAdmin) {
    return {
      userAccount,
      school: activeSchool,
    };
  }

  // Scope IDs per school when outside DEFAULT_SCHOOL_ID to avoid multi-school collisions
  const sid = (base: string) =>
    schoolId === DEFAULT_SCHOOL_ID
      ? base
      : `${sanitizeIdSegment(schoolId).slice(0, 14)}_${base}`;

  const batch = writeBatch(db);

  // Academic Year
  const yearId = sid('ay-2025-2026');
  const yearDoc: AcademicYear = {
    id: yearId,
    schoolId,
    schoolOwnerUid: ownerUid,
    staffUids,
    staffEmails,
    name: '2025/2026',
    isActive: true,
  };
  batch.set(doc(db, 'academicYears', yearId), {
    ...yearDoc,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Semesters (Ganjil & Genap)
  const sem1Id = sid('sem-1');
  const sem2Id = sid('sem-2');
  const semGanjil: Semester = {
    id: sem1Id,
    schoolId,
    schoolOwnerUid: ownerUid,
    staffUids,
    staffEmails,
    academicYearId: yearId,
    name: 'Ganjil',
    code: 1,
    isActive: true,
  };
  const semGenap: Semester = {
    id: sem2Id,
    schoolId,
    schoolOwnerUid: ownerUid,
    staffUids,
    staffEmails,
    academicYearId: yearId,
    name: 'Genap',
    code: 2,
    isActive: false,
  };
  batch.set(doc(db, 'semesters', semGanjil.id), {
    ...semGanjil,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'semesters', semGenap.id), {
    ...semGenap,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Classes VII, VIII, IX
  const cls7aId = sid('cls-7a');
  const cls8aId = sid('cls-8a');
  const cls9aId = sid('cls-9a');
  const initialClasses: ClassRoom[] = [
    {
      id: cls7aId,
      schoolId,
      schoolOwnerUid: ownerUid,
      staffUids,
      staffEmails,
      academicYearId: yearId,
      name: 'VII-A',
      level: 'VII',
      homeroomTeacherId: sid('tch-1'),
      homeroomTeacherName: 'Yana Periyana, S.Pd., M.Si.',
      homeroomTeacherNip: '19820512 200801 1 009',
    },
    {
      id: cls8aId,
      schoolId,
      schoolOwnerUid: ownerUid,
      staffUids,
      staffEmails,
      academicYearId: yearId,
      name: 'VIII-A',
      level: 'VIII',
      homeroomTeacherId: sid('tch-2'),
      homeroomTeacherName: 'Siti Rahmawati, S.Pd.',
      homeroomTeacherNip: '19870921 201212 2 003',
    },
    {
      id: cls9aId,
      schoolId,
      schoolOwnerUid: ownerUid,
      staffUids,
      staffEmails,
      academicYearId: yearId,
      name: 'IX-A',
      level: 'IX',
      homeroomTeacherId: sid('tch-3'),
      homeroomTeacherName: 'Bambang Suryadi, M.Pd.',
      homeroomTeacherNip: '19790310 200501 1 008',
    },
  ];
  for (const cls of initialClasses) {
    batch.set(doc(db, 'classes', cls.id), {
      ...cls,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 11 SMP Kurikulum Merdeka Subjects
  const sbjMatId = sid('sbj-mat');
  const sbjIpaId = sid('sbj-ipa');
  const sbjIndId = sid('sbj-ind');
  const sbjIngId = sid('sbj-ing');
  const sbjIpsId = sid('sbj-ips');
  const sbjPknId = sid('sbj-pkn');
  const sbjInfId = sid('sbj-inf');

  const initialSubjects: SubjectRecord[] = [
    { id: sid('sbj-pai'), schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, code: 'PAI', name: 'Pendidikan Agama & Budi Pekerti', category: 'Umum', kktp: 75, order: 1 },
    { id: sbjPknId, schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, code: 'PPKN', name: 'Pendidikan Pancasila', category: 'Umum', kktp: 75, order: 2 },
    { id: sbjIndId, schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, code: 'BIND', name: 'Bahasa Indonesia', category: 'Umum', kktp: 75, order: 3 },
    { id: sbjMatId, schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, code: 'MAT', name: 'Matematika', category: 'MIPA', kktp: 75, order: 4 },
    { id: sbjIpaId, schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, code: 'IPA', name: 'Ilmu Pengetahuan Alam', category: 'MIPA', kktp: 75, order: 5 },
    { id: sbjIpsId, schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, code: 'IPS', name: 'Ilmu Pengetahuan Sosial', category: 'Sosial', kktp: 75, order: 6 },
    { id: sbjIngId, schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, code: 'BING', name: 'Bahasa Inggris', category: 'Bahasa', kktp: 75, order: 7 },
    { id: sid('sbj-pjk'), schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, code: 'PJOK', name: 'Pendidikan Jasmani & Olahraga', category: 'Umum', kktp: 75, order: 8 },
    { id: sbjInfId, schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, code: 'INF', name: 'Informatika', category: 'Teknologi', kktp: 75, order: 9 },
    { id: sid('sbj-snb'), schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, code: 'SNB', name: 'Seni Budaya & Prakarya', category: 'Seni', kktp: 75, order: 10 },
    { id: sid('sbj-sun'), schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, code: 'BSUN', name: 'Bahasa Sunda (Muatan Lokal)', category: 'Mulok', kktp: 75, order: 11 },
  ];
  for (const sbj of initialSubjects) {
    batch.set(doc(db, 'subjects', sbj.id), {
      ...sbj,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Initial Teachers
  const initialTeachers: TeacherRecord[] = [
    {
      id: sid('tch-1'),
      schoolId,
      schoolOwnerUid: ownerUid,
      staffUids,
      staffEmails,
      nip: '19820512 200801 1 009',
      name: 'Yana Periyana, S.Pd., M.Si.',
      email: BOOTSTRAPPED_ADMIN_EMAIL,
      role: 'admin',
      subjectIds: [sbjMatId, sbjIpaId, sbjInfId],
      classIds: [cls7aId, cls8aId, cls9aId],
      homeroomClassId: cls7aId,
      status: 'Aktif',
    },
    {
      id: sid('tch-2'),
      schoolId,
      schoolOwnerUid: ownerUid,
      staffUids,
      staffEmails,
      nip: '19870921 201212 2 003',
      name: 'Siti Rahmawati, S.Pd.',
      email: 'siti.rahmawati@guru.smp.belajar.id',
      role: 'guru',
      subjectIds: [sbjIndId, sbjIngId],
      classIds: [cls7aId, cls8aId],
      homeroomClassId: cls8aId,
      status: 'Aktif',
    },
    {
      id: sid('tch-3'),
      schoolId,
      schoolOwnerUid: ownerUid,
      staffUids,
      staffEmails,
      nip: '19790310 200501 1 008',
      name: 'Bambang Suryadi, M.Pd.',
      email: 'bambang.suryadi@guru.smp.belajar.id',
      role: 'wali_kelas',
      subjectIds: [sbjIpsId, sbjPknId],
      classIds: [cls9aId],
      homeroomClassId: cls9aId,
      status: 'Aktif',
    },
  ];
  for (const tch of initialTeachers) {
    batch.set(doc(db, 'teachers', tch.id), {
      ...tch,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Initial Students
  const initialStudents: StudentRecord[] = [
    { id: sid('std-101'), schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, nisn: '0098123401', nis: '252607001', name: 'Ahmad Fauzi Rahman', gender: 'L', classId: cls7aId, className: 'VII-A', parentName: 'H. Rahman Hakim', status: 'Aktif' },
    { id: sid('std-102'), schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, nisn: '0098123402', nis: '252607002', name: 'Aulia Putri Maharani', gender: 'P', classId: cls7aId, className: 'VII-A', parentName: 'Dewi Kartika', status: 'Aktif' },
    { id: sid('std-103'), schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, nisn: '0098123403', nis: '252607003', name: 'Bagas Pratama Putra', gender: 'L', classId: cls7aId, className: 'VII-A', parentName: 'Budi Santoso', status: 'Aktif' },
    { id: sid('std-104'), schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, nisn: '0098123404', nis: '252607004', name: 'Citra Kirana Dewi', gender: 'P', classId: cls7aId, className: 'VII-A', parentName: 'Hendra Wijaya', status: 'Aktif' },
    { id: sid('std-105'), schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, nisn: '0098123405', nis: '252607005', name: 'Dimas Arya Kusuma', gender: 'L', classId: cls7aId, className: 'VII-A', parentName: 'Agus Kusuma', status: 'Aktif' },
    { id: sid('std-106'), schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, nisn: '0088123501', nis: '242508001', name: 'Elvira Nabila Sari', gender: 'P', classId: cls8aId, className: 'VIII-A', parentName: 'Suryanto', status: 'Aktif' },
    { id: sid('std-107'), schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, nisn: '0088123502', nis: '242508002', name: 'Fajar Ramadhan', gender: 'L', classId: cls8aId, className: 'VIII-A', parentName: 'M. Yusuf', status: 'Aktif' },
    { id: sid('std-108'), schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, nisn: '0078123601', nis: '232409001', name: 'Gita Savitri Ananda', gender: 'P', classId: cls9aId, className: 'IX-A', parentName: 'Rudi Hartono', status: 'Aktif' },
  ];
  for (const st of initialStudents) {
    batch.set(doc(db, 'students', st.id), {
      ...st,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Initial Assessments for Matematika VII-A Semester 1
  const ul1Id = sid('asm-ul-1');
  const ul2Id = sid('asm-ul-2');
  const tg1Id = sid('asm-tg-1');
  const tg2Id = sid('asm-tg-2');
  const initialAssessments: AssessmentItem[] = [
    { id: ul1Id, schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, academicYearId: yearId, semesterId: sem1Id, classId: cls7aId, subjectId: sbjMatId, type: 'ulangan', title: 'UH Bab 1 (Bilangan Bulat)', order: 1, date: '2025-08-18', createdByUid: firebaseUser.uid },
    { id: ul2Id, schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, academicYearId: yearId, semesterId: sem1Id, classId: cls7aId, subjectId: sbjMatId, type: 'ulangan', title: 'UH Bab 2 (Aljabar)', order: 2, date: '2025-09-22', createdByUid: firebaseUser.uid },
    { id: tg1Id, schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, academicYearId: yearId, semesterId: sem1Id, classId: cls7aId, subjectId: sbjMatId, type: 'tugas', title: 'Tugas 1 (Latihan Soal)', order: 1, date: '2025-08-10', createdByUid: firebaseUser.uid },
    { id: tg2Id, schoolId, schoolOwnerUid: ownerUid, staffUids, staffEmails, academicYearId: yearId, semesterId: sem1Id, classId: cls7aId, subjectId: sbjMatId, type: 'tugas', title: 'Tugas 2 (Proyek Mandiri)', order: 2, date: '2025-09-12', createdByUid: firebaseUser.uid },
  ];
  for (const asm of initialAssessments) {
    batch.set(doc(db, 'assessments', asm.id), {
      ...asm,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Initial Scores for Matematika VII-A Semester 1
  const sampleScores: Array<{ studentId: string; u1: number; u2: number; t1: number; t2: number; asts: number | null; asas: number | null }> = [
    { studentId: sid('std-101'), u1: 88, u2: 92, t1: 90, t2: 94, asts: 89, asas: 91 },
    { studentId: sid('std-102'), u1: 94, u2: 90, t1: 92, t2: 96, asts: 93, asas: 95 },
    { studentId: sid('std-103'), u1: 78, u2: 82, t1: 85, t2: 80, asts: 79, asas: 84 },
    { studentId: sid('std-104'), u1: 84, u2: 86, t1: 88, t2: 85, asts: 82, asas: null },
    { studentId: sid('std-105'), u1: 72, u2: 76, t1: 78, t2: 80, asts: 74, asas: 77 },
  ];
  for (const sc of sampleScores) {
    const scoreId = buildScoreSheetId(schoolId, yearId, sem1Id, sbjMatId, sc.studentId);
    const sheet: StudentScoreSheet = {
      id: scoreId,
      schoolId,
      schoolOwnerUid: ownerUid,
      staffUids,
      staffEmails,
      academicYearId: yearId,
      semesterId: sem1Id,
      classId: cls7aId,
      subjectId: sbjMatId,
      studentId: sc.studentId,
      ulanganScores: { [ul1Id]: sc.u1, [ul2Id]: sc.u2 },
      tugasScores: { [tg1Id]: sc.t1, [tg2Id]: sc.t2 },
      asts: sc.asts,
      asas: sc.asas,
      updatedByUid: firebaseUser.uid,
    };
    batch.set(doc(db, 'scores', scoreId), {
      ...sheet,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Initial Grade Setting (30/20/25/25)
  const settingId = buildGradeSettingId(schoolId, yearId, sem1Id);
  const defaultSetting: GradeSetting = {
    id: settingId,
    schoolId,
    schoolOwnerUid: ownerUid,
    staffUids,
    staffEmails,
    academicYearId: yearId,
    semesterId: sem1Id,
    ...DEFAULT_GRADE_WEIGHTS,
    updatedByUid: firebaseUser.uid,
  };
  batch.set(doc(db, 'gradeSettings', settingId), {
    ...defaultSetting,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await syncTracker.trackWrite(() => batch.commit());
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `schools/${schoolId}/seed`);
  }

  return {
    userAccount,
    school: activeSchool,
  };
}

export interface GradingSubscriptionCallbacks {
  onSchool: (school: School | null) => void;
  onAcademicYears: (years: AcademicYear[]) => void;
  onSemesters: (semesters: Semester[]) => void;
  onClasses: (classes: ClassRoom[]) => void;
  onStudents: (students: StudentRecord[]) => void;
  onSubjects: (subjects: SubjectRecord[]) => void;
  onTeachers: (teachers: TeacherRecord[]) => void;
  onAssessments: (assessments: AssessmentItem[]) => void;
  onScores: (scores: StudentScoreSheet[]) => void;
  onGradeSettings: (settings: GradeSetting[]) => void;
  onReportCards: (reports: ReportCard[]) => void;
  onError?: (err: Error) => void;
  shouldIgnoreError?: () => boolean;
}

export function subscribePublicDashboardSummary(
  schoolId: string,
  onSummary: (summary: PublicDashboardSummary | null) => void,
  onError?: (err: Error) => void,
  shouldIgnoreError?: () => boolean
): Unsubscribe {
  const path = `publicDashboards/${schoolId}`;
  let disposed = false;
  const unsub = onSnapshot(
    doc(db, 'publicDashboards', schoolId),
    { includeMetadataChanges: true },
    (snap) => {
      if (disposed) return;
      syncTracker.reportSnapshotMetadata({
        fromCache: snap.metadata.fromCache,
        hasPendingWrites: snap.metadata.hasPendingWrites,
      });
      onSummary(snap.exists() ? (snap.data() as PublicDashboardSummary) : null);
    },
    (err) => {
      if (disposed || shouldIgnoreError?.()) return;
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );
  return () => {
    disposed = true;
    unsub();
  };
}

export async function syncPublicDashboardSummary(
  payload: Omit<PublicDashboardSummary, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `publicDashboards/${payload.schoolId}`;
  const docRef = doc(db, 'publicDashboards', payload.schoolId);
  try {
    await syncTracker.trackWrite(async () => {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(docRef);
        const cleanData = {
          id: sanitizeIdSegment(payload.schoolId),
          schoolId: sanitizeIdSegment(payload.schoolId),
          schoolOwnerUid: payload.schoolOwnerUid.slice(0, 128),
          schoolName: payload.schoolName.trim().slice(0, 180) || 'SMP EDU SMART',
          npsn: payload.npsn.trim().slice(0, 30) || '00000000',
          district: (payload.district || '').trim().slice(0, 120),
          province: (payload.province || '').trim().slice(0, 120),
          academicYearName: payload.academicYearName.trim().slice(0, 40) || '2025/2026',
          semesterName: payload.semesterName.trim().slice(0, 20) || 'Ganjil',
          classCount: Math.max(0, Math.min(100000, Math.round(payload.classCount))),
          subjectCount: Math.max(0, Math.min(100000, Math.round(payload.subjectCount))),
          studentCount: Math.max(0, Math.min(100000, Math.round(payload.studentCount))),
          assessmentCount: Math.max(0, Math.min(100000, Math.round(payload.assessmentCount))),
          scoreSheetCount: Math.max(0, Math.min(100000, Math.round(payload.scoreSheetCount))),
          reportFinalizedCount: Math.max(
            0,
            Math.min(100000, Math.round(payload.reportFinalizedCount))
          ),
        };
        if (!snap.exists()) {
          tx.set(docRef, {
            ...cleanData,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(docRef, {
            schoolName: cleanData.schoolName,
            npsn: cleanData.npsn,
            district: cleanData.district,
            province: cleanData.province,
            academicYearName: cleanData.academicYearName,
            semesterName: cleanData.semesterName,
            classCount: cleanData.classCount,
            subjectCount: cleanData.subjectCount,
            studentCount: cleanData.studentCount,
            assessmentCount: cleanData.assessmentCount,
            scoreSheetCount: cleanData.scoreSheetCount,
            reportFinalizedCount: cleanData.reportFinalizedCount,
            updatedAt: serverTimestamp(),
          });
        }
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeSchoolGradingData(
  schoolId: string,
  currentUid: string,
  currentEmail: string,
  isBootAdmin: boolean,
  callbacks: GradingSubscriptionCallbacks
): Unsubscribe {
  const emailLower = currentEmail.trim().toLowerCase();
  const makeSchoolQuery = (colName: string) => {
    const colRef = collection(db, colName);
    if (isBootAdmin) {
      return query(colRef, where('schoolId', '==', schoolId));
    }
    if (emailLower) {
      return query(
        colRef,
        where('schoolId', '==', schoolId),
        where('staffEmails', 'array-contains', emailLower)
      );
    }
    return query(
      colRef,
      where('schoolId', '==', schoolId),
      where('staffUids', 'array-contains', currentUid)
    );
  };

  const unsubscribers: Unsubscribe[] = [];
  let disposed = false;

  unsubscribers.push(
    onSnapshot(
      doc(db, 'schools', schoolId),
      { includeMetadataChanges: true },
      (snap) => {
        if (disposed) return;
        syncTracker.reportSnapshotMetadata({
          fromCache: snap.metadata.fromCache,
          hasPendingWrites: snap.metadata.hasPendingWrites,
        });
        callbacks.onSchool(snap.exists() ? (snap.data() as School) : null);
      },
      (err) => {
        if (disposed || callbacks.shouldIgnoreError?.()) return;
        try {
          handleFirestoreError(err, OperationType.GET, `schools/${schoolId}`);
        } catch (wrapped) {
          callbacks.onError?.(wrapped as Error);
        }
      }
    )
  );

  const bindCollection = <T>(
    colName: string,
    handler: (items: T[]) => void,
    sorter?: (a: T, b: T) => number
  ) => {
    const q = makeSchoolQuery(colName);
    unsubscribers.push(
      onSnapshot(
        q,
        { includeMetadataChanges: true },
        (snapshot) => {
          if (disposed) return;
          syncTracker.reportSnapshotMetadata({
            fromCache: snapshot.metadata.fromCache,
            hasPendingWrites: snapshot.metadata.hasPendingWrites,
          });
          const rows = snapshot.docs.map((d) => d.data() as T);
          if (sorter) rows.sort(sorter);
          handler(rows);
        },
        (err) => {
          if (disposed || callbacks.shouldIgnoreError?.()) return;
          try {
            handleFirestoreError(err, OperationType.LIST, colName);
          } catch (wrapped) {
            callbacks.onError?.(wrapped as Error);
          }
        }
      )
    );
  };

  bindCollection<AcademicYear>('academicYears', callbacks.onAcademicYears, (a, b) =>
    a.name.localeCompare(b.name)
  );
  bindCollection<Semester>('semesters', callbacks.onSemesters, (a, b) => a.code - b.code);
  bindCollection<ClassRoom>('classes', callbacks.onClasses, (a, b) =>
    a.name.localeCompare(b.name)
  );
  bindCollection<StudentRecord>('students', callbacks.onStudents, (a, b) =>
    a.name.localeCompare(b.name, 'id')
  );
  bindCollection<SubjectRecord>('subjects', callbacks.onSubjects, (a, b) =>
    (a.order ?? 99) - (b.order ?? 99) || a.name.localeCompare(b.name, 'id')
  );
  bindCollection<TeacherRecord>('teachers', callbacks.onTeachers, (a, b) =>
    a.name.localeCompare(b.name, 'id')
  );
  bindCollection<AssessmentItem>('assessments', callbacks.onAssessments, (a, b) =>
    a.order - b.order
  );
  bindCollection<StudentScoreSheet>('scores', callbacks.onScores);
  bindCollection<GradeSetting>('gradeSettings', callbacks.onGradeSettings);
  bindCollection<ReportCard>('reportCards', callbacks.onReportCards);

  return () => {
    disposed = true;
    unsubscribers.forEach((unsub) => unsub());
  };
}

export function subscribeStudentOwnData(
  schoolId: string,
  currentEmail: string,
  callbacks: {
    onSchool: (school: School | null) => void;
    onAcademicYears: (years: AcademicYear[]) => void;
    onSemesters: (semesters: Semester[]) => void;
    onClasses: (classes: ClassRoom[]) => void;
    onStudents: (students: StudentRecord[]) => void;
    onSubjects: (subjects: SubjectRecord[]) => void;
    onScores: (scores: StudentScoreSheet[]) => void;
    onReportCards: (reports: ReportCard[]) => void;
    onError?: (err: Error) => void;
    shouldIgnoreError?: () => boolean;
  }
): Unsubscribe {
  const emailLower = currentEmail.trim().toLowerCase();
  const unsubscribers: Unsubscribe[] = [];
  let disposed = false;

  const yearCache = new Map<string, AcademicYear>();
  const semCache = new Map<string, Semester>();
  const classCache = new Map<string, ClassRoom>();
  const subjectCache = new Map<string, SubjectRecord>();

  const fetchDocIfNeeded = async <T,>(
    colName: string,
    id: string,
    cache: Map<string, T>,
    emit: (rows: T[]) => void,
    sorter?: (a: T, b: T) => number
  ) => {
    const cleanId = id?.trim();
    if (!cleanId || cache.has(cleanId) || disposed) return;
    try {
      const snap = await getDoc(doc(db, colName, cleanId));
      if (disposed || !snap.exists()) return;
      cache.set(cleanId, snap.data() as T);
      const list = Array.from(cache.values());
      if (sorter) list.sort(sorter);
      emit(list);
    } catch {
      // Ignore unauthorized or missing individual lookup docs
    }
  };

  unsubscribers.push(
    onSnapshot(
      doc(db, 'schools', schoolId),
      { includeMetadataChanges: true },
      (snap) => {
        if (disposed) return;
        syncTracker.reportSnapshotMetadata({
          fromCache: snap.metadata.fromCache,
          hasPendingWrites: snap.metadata.hasPendingWrites,
        });
        callbacks.onSchool(snap.exists() ? (snap.data() as School) : null);
      },
      (err) => {
        if (disposed || callbacks.shouldIgnoreError?.()) return;
        try {
          handleFirestoreError(err, OperationType.GET, `schools/${schoolId}`);
        } catch (wrapped) {
          callbacks.onError?.(wrapped as Error);
        }
      }
    )
  );

  // Resolve standard school subjects via targeted getDoc (never list entire collection)
  const sidPrefix =
    schoolId === DEFAULT_SCHOOL_ID ? '' : `${sanitizeIdSegment(schoolId).slice(0, 14)}_`;
  const standardSubjectIds = [
    'sbj-pai',
    'sbj-pkn',
    'sbj-ind',
    'sbj-mat',
    'sbj-ipa',
    'sbj-ips',
    'sbj-ing',
    'sbj-pjk',
    'sbj-inf',
    'sbj-snb',
    'sbj-sun',
  ].map((id) => `${sidPrefix}${id}`);
  for (const sbjId of standardSubjectIds) {
    void fetchDocIfNeeded<SubjectRecord>(
      'subjects',
      sbjId,
      subjectCache,
      callbacks.onSubjects,
      (a, b) => (a.order ?? 99) - (b.order ?? 99)
    );
  }

  // Own student records only
  unsubscribers.push(
    onSnapshot(
      query(
        collection(db, 'students'),
        where('schoolId', '==', schoolId),
        where('studentEmail', '==', emailLower)
      ),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (disposed) return;
        const rows = snapshot.docs.map((d) => d.data() as StudentRecord);
        callbacks.onStudents(rows);
        for (const st of rows) {
          void fetchDocIfNeeded<ClassRoom>('classes', st.classId, classCache, callbacks.onClasses);
        }
      },
      (err) => {
        if (disposed || callbacks.shouldIgnoreError?.()) return;
        callbacks.onError?.(err);
      }
    )
  );

  // Own score sheets only
  unsubscribers.push(
    onSnapshot(
      query(
        collection(db, 'scores'),
        where('schoolId', '==', schoolId),
        where('studentEmail', '==', emailLower)
      ),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (disposed) return;
        const rows = snapshot.docs.map((d) => d.data() as StudentScoreSheet);
        callbacks.onScores(rows);
        for (const sc of rows) {
          void fetchDocIfNeeded<AcademicYear>('academicYears', sc.academicYearId, yearCache, callbacks.onAcademicYears);
          void fetchDocIfNeeded<Semester>('semesters', sc.semesterId, semCache, callbacks.onSemesters, (a, b) => a.code - b.code);
          void fetchDocIfNeeded<ClassRoom>('classes', sc.classId, classCache, callbacks.onClasses);
          void fetchDocIfNeeded<SubjectRecord>('subjects', sc.subjectId, subjectCache, callbacks.onSubjects, (a, b) => (a.order ?? 99) - (b.order ?? 99));
        }
      },
      (err) => {
        if (disposed || callbacks.shouldIgnoreError?.()) return;
        callbacks.onError?.(err);
      }
    )
  );

  // Own report cards only
  unsubscribers.push(
    onSnapshot(
      query(
        collection(db, 'reportCards'),
        where('schoolId', '==', schoolId),
        where('studentEmail', '==', emailLower)
      ),
      { includeMetadataChanges: true },
      (snapshot) => {
        if (disposed) return;
        const rows = snapshot.docs.map((d) => d.data() as ReportCard);
        callbacks.onReportCards(rows);
        for (const rc of rows) {
          void fetchDocIfNeeded<AcademicYear>('academicYears', rc.academicYearId, yearCache, callbacks.onAcademicYears);
          void fetchDocIfNeeded<Semester>('semesters', rc.semesterId, semCache, callbacks.onSemesters, (a, b) => a.code - b.code);
          void fetchDocIfNeeded<ClassRoom>('classes', rc.classId, classCache, callbacks.onClasses);
        }
      },
      (err) => {
        if (disposed || callbacks.shouldIgnoreError?.()) return;
        callbacks.onError?.(err);
      }
    )
  );

  return () => {
    disposed = true;
    unsubscribers.forEach((unsub) => unsub());
  };
}

// =========================================================
// SCHOOL & MASTER DATA MUTATIONS
// =========================================================
export async function updateSchoolProfile(school: School): Promise<void> {
  const path = `schools/${school.id}`;
  try {
    await syncTracker.trackWrite(() =>
      updateDoc(doc(db, 'schools', school.id), {
        name: school.name.trim().slice(0, 180),
        npsn: school.npsn.trim().slice(0, 30),
        address: (school.address || '').trim().slice(0, 300),
        district: (school.district || '').trim().slice(0, 120),
        province: (school.province || '').trim().slice(0, 120),
        phone: (school.phone || '').trim().slice(0, 40),
        email: (school.email || '').trim().slice(0, 160),
        website: (school.website || '').trim().slice(0, 200),
        principalName: school.principalName.trim().slice(0, 150),
        principalNip: (school.principalNip || '').trim().slice(0, 50),
        logoUrl: sanitizeImageUrl(school.logoUrl || ''),
        staffUids: (school.staffUids || [school.ownerUid]).slice(0, 50),
        staffEmails: (
          school.staffEmails || [BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()]
        )
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 50),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveAcademicYear(
  item: Omit<AcademicYear, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `academicYears/${item.id}`;
  try {
    await syncTracker.trackWrite(() =>
      isNew
        ? setDoc(doc(db, 'academicYears', item.id), {
            ...item,
            name: item.name.trim().slice(0, 40),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        : updateDoc(doc(db, 'academicYears', item.id), {
            name: item.name.trim().slice(0, 40),
            isActive: item.isActive,
            updatedAt: serverTimestamp(),
          })
    );
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeDocumentById(collectionName: string, id: string): Promise<void> {
  const path = `${collectionName}/${id}`;
  try {
    await syncTracker.trackWrite(() => deleteDoc(doc(db, collectionName, id)));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveSemester(
  item: Omit<Semester, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `semesters/${item.id}`;
  try {
    await syncTracker.trackWrite(() =>
      isNew
        ? setDoc(doc(db, 'semesters', item.id), {
            ...item,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        : updateDoc(doc(db, 'semesters', item.id), {
            name: item.name,
            code: item.code,
            isActive: item.isActive,
            updatedAt: serverTimestamp(),
          })
    );
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveClassRoom(
  item: Omit<ClassRoom, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `classes/${item.id}`;
  try {
    await syncTracker.trackWrite(() =>
      isNew
        ? setDoc(doc(db, 'classes', item.id), {
            ...item,
            name: item.name.trim().slice(0, 60),
            homeroomTeacherId: item.homeroomTeacherId || '',
            homeroomTeacherName: (item.homeroomTeacherName || '').slice(0, 150),
            homeroomTeacherNip: (item.homeroomTeacherNip || '').slice(0, 50),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        : updateDoc(doc(db, 'classes', item.id), {
            academicYearId: item.academicYearId,
            name: item.name.trim().slice(0, 60),
            level: item.level,
            homeroomTeacherId: item.homeroomTeacherId || '',
            homeroomTeacherName: (item.homeroomTeacherName || '').slice(0, 150),
            homeroomTeacherNip: (item.homeroomTeacherNip || '').slice(0, 50),
            updatedAt: serverTimestamp(),
          })
    );
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveSubjectRecord(
  item: Omit<SubjectRecord, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `subjects/${item.id}`;
  try {
    await syncTracker.trackWrite(() =>
      isNew
        ? setDoc(doc(db, 'subjects', item.id), {
            ...item,
            code: item.code.trim().toUpperCase().slice(0, 20),
            name: item.name.trim().slice(0, 150),
            category: (item.category || 'Umum').slice(0, 80),
            kktp: Math.min(100, Math.max(0, Number(item.kktp) || 75)),
            order: item.order ?? 99,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        : updateDoc(doc(db, 'subjects', item.id), {
            code: item.code.trim().toUpperCase().slice(0, 20),
            name: item.name.trim().slice(0, 150),
            category: (item.category || 'Umum').slice(0, 80),
            kktp: Math.min(100, Math.max(0, Number(item.kktp) || 75)),
            order: item.order ?? 99,
            updatedAt: serverTimestamp(),
          })
    );
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveTeacherRecord(
  item: Omit<TeacherRecord, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `teachers/${item.id}`;
  try {
    await syncTracker.trackWrite(() =>
      isNew
        ? setDoc(doc(db, 'teachers', item.id), {
            ...item,
            nip: item.nip.trim().slice(0, 50),
            name: item.name.trim().slice(0, 150),
            email: (item.email || '').trim().slice(0, 180),
            subjectIds: (item.subjectIds || []).slice(0, 30),
            classIds: (item.classIds || []).slice(0, 30),
            homeroomClassId: item.homeroomClassId || '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        : updateDoc(doc(db, 'teachers', item.id), {
            nip: item.nip.trim().slice(0, 50),
            name: item.name.trim().slice(0, 150),
            email: (item.email || '').trim().slice(0, 180),
            role: item.role,
            subjectIds: (item.subjectIds || []).slice(0, 30),
            classIds: (item.classIds || []).slice(0, 30),
            homeroomClassId: item.homeroomClassId || '',
            status: item.status,
            updatedAt: serverTimestamp(),
          })
    );
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveStudentRecord(
  item: Omit<StudentRecord, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `students/${item.id}`;
  const cleanEmail = (item.studentEmail || '').trim().toLowerCase().slice(0, 180);
  const cleanUid = (item.studentUid || '').trim().slice(0, 128);
  try {
    await syncTracker.trackWrite(() =>
      isNew
        ? setDoc(doc(db, 'students', item.id), {
            ...item,
            nisn: item.nisn.trim().slice(0, 30),
            nis: (item.nis || '').trim().slice(0, 30),
            name: item.name.trim().slice(0, 150),
            className: (item.className || '').slice(0, 60),
            parentName: (item.parentName || '').trim().slice(0, 150),
            ...(cleanEmail ? { studentEmail: cleanEmail } : {}),
            ...(cleanUid ? { studentUid: cleanUid } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        : updateDoc(doc(db, 'students', item.id), {
            nisn: item.nisn.trim().slice(0, 30),
            nis: (item.nis || '').trim().slice(0, 30),
            name: item.name.trim().slice(0, 150),
            gender: item.gender,
            classId: item.classId,
            className: (item.className || '').slice(0, 60),
            parentName: (item.parentName || '').trim().slice(0, 150),
            studentEmail: cleanEmail,
            studentUid: cleanUid,
            status: item.status,
            updatedAt: serverTimestamp(),
          })
    );
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

// =========================================================
// ASSESSMENTS (ULANGAN & TUGAS) & SCORES MUTATIONS
// =========================================================
export async function saveAssessmentItem(
  item: Omit<AssessmentItem, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `assessments/${item.id}`;
  try {
    await syncTracker.trackWrite(() =>
      isNew
        ? setDoc(doc(db, 'assessments', item.id), {
            ...item,
            title: item.title.trim().slice(0, 120),
            date: (item.date || '').slice(0, 30),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        : updateDoc(doc(db, 'assessments', item.id), {
            title: item.title.trim().slice(0, 120),
            order: item.order,
            date: (item.date || '').slice(0, 30),
            updatedAt: serverTimestamp(),
          })
    );
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function upsertStudentScoreSheet(params: {
  schoolId: string;
  schoolOwnerUid: string;
  staffUids: string[];
  staffEmails?: string[];
  academicYearId: string;
  semesterId: string;
  classId: string;
  subjectId: string;
  studentId: string;
  studentEmail?: string;
  studentUid?: string;
  updatedByUid: string;
  existingSheet?: StudentScoreSheet;
  patch: {
    ulanganScores?: Record<string, number | null>;
    tugasScores?: Record<string, number | null>;
    singleUlanganEntry?: { assessmentId: string; value: number | null };
    singleTugasEntry?: { assessmentId: string; value: number | null };
    asts?: number | null;
    asas?: number | null;
  };
}): Promise<void> {
  const sheetId = buildScoreSheetId(
    params.schoolId,
    params.academicYearId,
    params.semesterId,
    params.subjectId,
    params.studentId
  );
  const reportCardId = buildReportCardId(
    params.schoolId,
    params.academicYearId,
    params.semesterId,
    params.studentId
  );
  const path = `scores/${sheetId}`;
  const docRef = doc(db, 'scores', sheetId);
  const cleanStudentEmail = (
    params.studentEmail ?? params.existingSheet?.studentEmail ?? ''
  )
    .trim()
    .toLowerCase()
    .slice(0, 180);
  const cleanStudentUid = (
    params.studentUid ?? params.existingSheet?.studentUid ?? ''
  )
    .trim()
    .slice(0, 128);

  try {
    await syncTracker.trackWrite(() =>
      runTransaction(db, async (tx) => {
        const snap = await tx.get(docRef);
        const serverSheet = snap.exists() ? (snap.data() as StudentScoreSheet) : null;

        const baseUlangan: Record<string, number | null> = {
          ...(serverSheet?.ulanganScores || params.existingSheet?.ulanganScores || {}),
        };
        const baseTugas: Record<string, number | null> = {
          ...(serverSheet?.tugasScores || params.existingSheet?.tugasScores || {}),
        };

        if (params.patch.ulanganScores) {
          Object.assign(baseUlangan, params.patch.ulanganScores);
        }
        if (params.patch.tugasScores) {
          Object.assign(baseTugas, params.patch.tugasScores);
        }
        if (params.patch.singleUlanganEntry) {
          const { assessmentId, value } = params.patch.singleUlanganEntry;
          if (value === null) {
            delete baseUlangan[assessmentId];
          } else {
            baseUlangan[assessmentId] = value;
          }
        }
        if (params.patch.singleTugasEntry) {
          const { assessmentId, value } = params.patch.singleTugasEntry;
          if (value === null) {
            delete baseTugas[assessmentId];
          } else {
            baseTugas[assessmentId] = value;
          }
        }

        const nextAsts =
          params.patch.asts !== undefined
            ? params.patch.asts
            : (serverSheet?.asts ?? params.existingSheet?.asts ?? null);
        const nextAsas =
          params.patch.asas !== undefined
            ? params.patch.asas
            : (serverSheet?.asas ?? params.existingSheet?.asas ?? null);

        if (!serverSheet) {
          tx.set(docRef, {
            id: sheetId,
            reportCardId,
            schoolId: params.schoolId,
            schoolOwnerUid: params.schoolOwnerUid,
            staffUids: params.staffUids.slice(0, 50),
            ...(params.staffEmails
              ? { staffEmails: params.staffEmails.slice(0, 50) }
              : {}),
            academicYearId: params.academicYearId,
            semesterId: params.semesterId,
            classId: params.classId,
            subjectId: params.subjectId,
            studentId: params.studentId,
            ...(cleanStudentEmail ? { studentEmail: cleanStudentEmail } : {}),
            ...(cleanStudentUid ? { studentUid: cleanStudentUid } : {}),
            ulanganScores: baseUlangan,
            tugasScores: baseTugas,
            asts: nextAsts,
            asas: nextAsas,
            updatedByUid: params.updatedByUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(docRef, {
            reportCardId,
            ...(cleanStudentEmail ? { studentEmail: cleanStudentEmail } : {}),
            ...(cleanStudentUid ? { studentUid: cleanStudentUid } : {}),
            ulanganScores: baseUlangan,
            tugasScores: baseTugas,
            asts: nextAsts,
            asas: nextAsas,
            updatedByUid: params.updatedByUid,
            updatedAt: serverTimestamp(),
          });
        }
      })
    );
  } catch (err) {
    handleFirestoreError(
      err,
      params.existingSheet ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function saveGradeSettingRecord(
  setting: Omit<GradeSetting, 'createdAt' | 'updatedAt'>,
  existsInDb: boolean
): Promise<void> {
  const path = `gradeSettings/${setting.id}`;
  try {
    await syncTracker.trackWrite(() =>
      !existsInDb
        ? setDoc(doc(db, 'gradeSettings', setting.id), {
            ...setting,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        : updateDoc(doc(db, 'gradeSettings', setting.id), {
            ulanganWeight: setting.ulanganWeight,
            tugasWeight: setting.tugasWeight,
            astsWeight: setting.astsWeight,
            asasWeight: setting.asasWeight,
            kktp: setting.kktp,
            updatedByUid: setting.updatedByUid,
            updatedAt: serverTimestamp(),
          })
    );
  } catch (err) {
    handleFirestoreError(
      err,
      existsInDb ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function saveReportCardRecord(
  report: Omit<ReportCard, 'createdAt' | 'updatedAt'>,
  existsInDb: boolean
): Promise<void> {
  const path = `reportCards/${report.id}`;
  const cleanEmail = (report.studentEmail || '').trim().toLowerCase().slice(0, 180);
  const cleanUid = (report.studentUid || '').trim().slice(0, 128);
  try {
    await syncTracker.trackWrite(() =>
      !existsInDb
        ? setDoc(doc(db, 'reportCards', report.id), {
            ...report,
            ...(cleanEmail ? { studentEmail: cleanEmail } : {}),
            ...(cleanUid ? { studentUid: cleanUid } : {}),
            homeroomNote: report.homeroomNote.slice(0, 1000),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        : updateDoc(doc(db, 'reportCards', report.id), {
            sickDays: report.sickDays,
            permitDays: report.permitDays,
            absentDays: report.absentDays,
            homeroomNote: report.homeroomNote.slice(0, 1000),
            status: report.status,
            ...(cleanEmail ? { studentEmail: cleanEmail } : {}),
            ...(cleanUid ? { studentUid: cleanUid } : {}),
            updatedByUid: report.updatedByUid,
            updatedAt: serverTimestamp(),
          })
    );
  } catch (err) {
    handleFirestoreError(
      err,
      existsInDb ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function checkDuplicateNisn(
  schoolId: string,
  nisn: string,
  excludeStudentId?: string
): Promise<boolean> {
  try {
    const q = query(
      collection(db, 'students'),
      where('schoolId', '==', schoolId),
      where('nisn', '==', nisn.trim())
    );
    const snap = await getDocs(q);
    return snap.docs.some((d) => d.id !== excludeStudentId);
  } catch {
    return false;
  }
}

export async function updateCurrentUserRole(
  uid: string,
  role: GradingRole,
  updates?: Partial<
    Pick<
      UserAccount,
      'assignedClassIds' | 'assignedSubjectIds' | 'homeroomClassId' | 'displayName'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await syncTracker.trackWrite(() =>
      updateDoc(doc(db, 'users', uid), {
        role,
        ...(updates || {}),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeSchoolUsers(
  schoolId: string,
  currentUid: string,
  isBootAdmin: boolean,
  onUsers: (users: UserAccount[]) => void,
  onError?: (err: Error) => void,
  shouldIgnoreError?: () => boolean
): Unsubscribe {
  const colRef = collection(db, 'users');
  const q = isBootAdmin
    ? query(colRef, where('schoolId', '==', schoolId))
    : query(colRef, where('uid', '==', currentUid));

  let disposed = false;
  const unsub = onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (disposed) return;
      syncTracker.reportSnapshotMetadata({
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
      const list = snapshot.docs.map((d) => d.data() as UserAccount);
      list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'id'));
      onUsers(list);
    },
    (err) => {
      if (disposed || shouldIgnoreError?.()) return;
      try {
        handleFirestoreError(err, OperationType.LIST, 'users');
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );

  return () => {
    disposed = true;
    unsub();
  };
}

// =========================================================
// REGISTERED STAFF ALLOWLIST (/staffRegistry) & ACCESS SYNC
// =========================================================
export function subscribeStaffRegistry(
  schoolId: string,
  onEntries: (entries: StaffRegistryEntry[]) => void,
  onError?: (err: Error) => void,
  shouldIgnoreError?: () => boolean
): Unsubscribe {
  const q = query(collection(db, 'staffRegistry'), where('schoolId', '==', schoolId));
  let disposed = false;
  const unsub = onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      if (disposed) return;
      syncTracker.reportSnapshotMetadata({
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      });
      const list = snapshot.docs.map((d) => d.data() as StaffRegistryEntry);
      list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'id'));
      onEntries(list);
    },
    (err) => {
      if (disposed || shouldIgnoreError?.()) return;
      try {
        handleFirestoreError(err, OperationType.LIST, 'staffRegistry');
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );

  return () => {
    disposed = true;
    unsub();
  };
}

export async function syncSchoolStaffAccessLists(school: School): Promise<string[]> {
  const regSnap = await getDocs(
    query(collection(db, 'staffRegistry'), where('schoolId', '==', school.id))
  );
  const activeEmails = regSnap.docs
    .map((d) => d.data() as StaffRegistryEntry)
    .filter((entry) => entry.status === 'Aktif')
    .map((entry) => entry.email.trim().toLowerCase());

  const mergedEmails = Array.from(
    new Set([
      BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
      ...activeEmails,
    ])
  )
    .filter(Boolean)
    .slice(0, 50);

  const schoolCollections = [
    'academicYears',
    'semesters',
    'classes',
    'subjects',
    'teachers',
    'students',
    'assessments',
    'scores',
    'gradeSettings',
    'reportCards',
  ];

  await syncTracker.trackWrite(async () => {
    const batch = writeBatch(db);
    let ops = 0;
    const commitIfFull = async (force = false) => {
      if (ops >= 400 || (force && ops > 0)) {
        await batch.commit();
        ops = 0;
      }
    };

    batch.update(doc(db, 'schools', school.id), {
      staffEmails: mergedEmails,
      updatedAt: serverTimestamp(),
    });
    ops += 1;

    for (const colName of schoolCollections) {
      const colSnap = await getDocs(
        query(collection(db, colName), where('schoolId', '==', school.id))
      );
      for (const docItem of colSnap.docs) {
        batch.update(docItem.ref, {
          staffEmails: mergedEmails,
          updatedAt: serverTimestamp(),
        });
        ops += 1;
        await commitIfFull(false);
      }
    }

    await commitIfFull(true);
  });

  return mergedEmails;
}

export async function saveStaffRegistryEntry(
  entry: Omit<StaffRegistryEntry, 'id' | 'createdAt' | 'updatedAt'>,
  school?: School
): Promise<string> {
  const emailLower = entry.email.trim().toLowerCase();
  if (!emailLower || !emailLower.includes('@')) {
    throw new Error('Alamat email Google staf/guru wajib diisi dengan format yang benar.');
  }
  const id = buildStaffRegistryId(entry.schoolId, emailLower);
  const path = `staffRegistry/${id}`;
  try {
    const existing = await getDoc(doc(db, 'staffRegistry', id));
    await syncTracker.trackWrite(() =>
      existing.exists()
        ? updateDoc(doc(db, 'staffRegistry', id), {
            displayName: entry.displayName.trim().slice(0, 150),
            nip: (entry.nip || '').trim().slice(0, 50),
            role: entry.role,
            assignedClassIds: (entry.assignedClassIds || []).slice(0, 30),
            assignedSubjectIds: (entry.assignedSubjectIds || []).slice(0, 30),
            homeroomClassId: (entry.homeroomClassId || '').slice(0, 64),
            status: entry.status,
            updatedAt: serverTimestamp(),
          })
        : setDoc(doc(db, 'staffRegistry', id), {
            id,
            schoolId: entry.schoolId,
            schoolOwnerUid: entry.schoolOwnerUid,
            email: emailLower,
            displayName: entry.displayName.trim().slice(0, 150),
            nip: (entry.nip || '').trim().slice(0, 50),
            role: entry.role,
            assignedClassIds: (entry.assignedClassIds || []).slice(0, 30),
            assignedSubjectIds: (entry.assignedSubjectIds || []).slice(0, 30),
            homeroomClassId: (entry.homeroomClassId || '').slice(0, 64),
            status: entry.status,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
    );
    if (school) {
      await syncSchoolStaffAccessLists(school);
    }
    return id;
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      path
    );
  }
}

export async function removeStaffRegistryEntry(
  id: string,
  school?: School
): Promise<void> {
  const path = `staffRegistry/${id}`;
  try {
    await syncTracker.trackWrite(() => deleteDoc(doc(db, 'staffRegistry', id)));
    if (school) {
      await syncSchoolStaffAccessLists(school);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface SchoolCloudBackupPayload {
  version: string;
  exportedAt: string;
  schoolId: string;
  school: Record<string, unknown> | null;
  collections: {
    academicYears: Record<string, unknown>[];
    semesters: Record<string, unknown>[];
    classes: Record<string, unknown>[];
    subjects: Record<string, unknown>[];
    teachers: Record<string, unknown>[];
    students: Record<string, unknown>[];
    assessments: Record<string, unknown>[];
    scores: Record<string, unknown>[];
    gradeSettings: Record<string, unknown>[];
    reportCards: Record<string, unknown>[];
  };
}

function stripTimestamps(data: Record<string, unknown>): Record<string, unknown> {
  const clone = { ...data };
  delete clone.createdAt;
  delete clone.updatedAt;
  return clone;
}

export async function exportSchoolBackupSnapshot(
  schoolId: string,
  currentUid: string,
  isBootAdmin: boolean,
  currentEmail?: string
): Promise<SchoolCloudBackupPayload> {
  const schoolSnap = await getDoc(doc(db, 'schools', schoolId)).catch((err) =>
    handleFirestoreError(err, OperationType.GET, `schools/${schoolId}`)
  );
  const emailLower = (currentEmail || '').trim().toLowerCase();

  const fetchCol = async (colName: string): Promise<Record<string, unknown>[]> => {
    const colRef = collection(db, colName);
    const q = isBootAdmin
      ? query(colRef, where('schoolId', '==', schoolId))
      : emailLower
      ? query(
          colRef,
          where('schoolId', '==', schoolId),
          where('staffEmails', 'array-contains', emailLower)
        )
      : query(
          colRef,
          where('schoolId', '==', schoolId),
          where('staffUids', 'array-contains', currentUid)
        );
    try {
      const snap = await getDocs(q);
      return snap.docs.map((d) => stripTimestamps(d.data() as Record<string, unknown>));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colName);
    }
  };

  const [
    academicYears,
    semesters,
    classes,
    subjects,
    teachers,
    students,
    assessments,
    scores,
    gradeSettings,
    reportCards,
  ] = await Promise.all([
    fetchCol('academicYears'),
    fetchCol('semesters'),
    fetchCol('classes'),
    fetchCol('subjects'),
    fetchCol('teachers'),
    fetchCol('students'),
    fetchCol('assessments'),
    fetchCol('scores'),
    fetchCol('gradeSettings'),
    fetchCol('reportCards'),
  ]);

  return {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    schoolId,
    school: schoolSnap.exists()
      ? stripTimestamps(schoolSnap.data() as Record<string, unknown>)
      : null,
    collections: {
      academicYears,
      semesters,
      classes,
      subjects,
      teachers,
      students,
      assessments,
      scores,
      gradeSettings,
      reportCards,
    },
  };
}

export async function restoreSchoolBackupSnapshot(
  targetSchoolId: string,
  currentUid: string,
  payload: SchoolCloudBackupPayload
): Promise<{ restoredCount: number }> {
  if (!payload || !payload.collections || typeof payload.collections !== 'object') {
    throw new Error('Format file cadangan JSON tidak valid.');
  }

  const schoolRef = doc(db, 'schools', targetSchoolId);
  const schoolSnap = await getDoc(schoolRef).catch((err) =>
    handleFirestoreError(err, OperationType.GET, `schools/${targetSchoolId}`)
  );

  let ownerUid = currentUid;
  let staffUids = [currentUid];
  let staffEmails = [BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()];

  if (schoolSnap.exists()) {
    const existingSchool = schoolSnap.data() as School;
    ownerUid = existingSchool.ownerUid || currentUid;
    staffUids = Array.from(
      new Set([...(existingSchool.staffUids || [ownerUid]), currentUid])
    ).slice(0, 50);
    staffEmails = Array.from(
      new Set([
        ...(existingSchool.staffEmails || []),
        BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase(),
      ])
    ).slice(0, 50);

    if (payload.school) {
      const s = stripTimestamps(payload.school);
      await syncTracker
        .trackWrite(() =>
          updateDoc(schoolRef, {
            name: String(s.name || existingSchool.name).slice(0, 180),
            npsn: String(s.npsn || existingSchool.npsn).slice(0, 30),
            address: String(s.address || '').slice(0, 300),
            district: String(s.district || '').slice(0, 120),
            province: String(s.province || '').slice(0, 120),
            phone: String(s.phone || '').slice(0, 40),
            email: String(s.email || '').slice(0, 160),
            website: String(s.website || '').slice(0, 200),
            principalName: String(s.principalName || existingSchool.principalName).slice(0, 150),
            principalNip: String(s.principalNip || '').slice(0, 50),
            logoUrl: sanitizeImageUrl(String(s.logoUrl || '')),
            staffUids,
            staffEmails,
            updatedAt: serverTimestamp(),
          })
        )
        .catch((err) => handleFirestoreError(err, OperationType.UPDATE, `schools/${targetSchoolId}`));
    }
  } else if (payload.school) {
    const s = stripTimestamps(payload.school);
    await syncTracker
      .trackWrite(() =>
        setDoc(schoolRef, {
          ...s,
          logoUrl: sanitizeImageUrl(String(s.logoUrl || '')),
          id: targetSchoolId,
          ownerUid,
          staffUids,
          staffEmails,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      )
      .catch((err) => handleFirestoreError(err, OperationType.CREATE, `schools/${targetSchoolId}`));
  }

  const collectionOrder: Array<keyof SchoolCloudBackupPayload['collections']> = [
    'academicYears',
    'semesters',
    'classes',
    'subjects',
    'teachers',
    'students',
    'assessments',
    'scores',
    'gradeSettings',
    'reportCards',
  ];

  let restoredCount = payload.school ? 1 : 0;

  for (const colName of collectionOrder) {
    const items = payload.collections[colName] || [];
    for (const raw of items) {
      const docId = String(raw.id || '').trim();
      if (!docId || !/^[a-zA-Z0-9_\-]+$/.test(docId)) continue;

      const clean = stripTimestamps(raw);
      const docRef = doc(db, colName, docId);
      const existingDoc = await getDoc(docRef).catch(() => null);

      const baseFields: Record<string, unknown> = {
        ...clean,
        id: docId,
        schoolId: targetSchoolId,
        schoolOwnerUid: ownerUid,
        staffUids,
        staffEmails,
      };

      if (
        (colName === 'students' || colName === 'scores' || colName === 'reportCards') &&
        typeof baseFields.studentEmail === 'string'
      ) {
        baseFields.studentEmail = baseFields.studentEmail.trim().toLowerCase().slice(0, 180);
      }
      if (
        (colName === 'students' || colName === 'scores' || colName === 'reportCards') &&
        typeof baseFields.studentUid === 'string'
      ) {
        baseFields.studentUid = baseFields.studentUid.trim().slice(0, 128);
      }
      if (
        colName === 'scores' &&
        !baseFields.reportCardId &&
        typeof baseFields.academicYearId === 'string' &&
        typeof baseFields.semesterId === 'string' &&
        typeof baseFields.studentId === 'string'
      ) {
        baseFields.reportCardId = buildReportCardId(
          targetSchoolId,
          baseFields.academicYearId,
          baseFields.semesterId,
          baseFields.studentId
        );
      }

      if (colName === 'assessments' && !baseFields.createdByUid) {
        baseFields.createdByUid = currentUid;
      }
      if (
        (colName === 'scores' || colName === 'gradeSettings' || colName === 'reportCards') &&
        !baseFields.updatedByUid
      ) {
        baseFields.updatedByUid = currentUid;
      }

      if (existingDoc && existingDoc.exists()) {
        const existingData = existingDoc.data();
        const updatePayload: Record<string, unknown> = {
          ...baseFields,
          schoolOwnerUid: existingData.schoolOwnerUid || ownerUid,
          updatedAt: serverTimestamp(),
        };
        if (existingData.academicYearId && colName === 'semesters') {
          updatePayload.academicYearId = existingData.academicYearId;
        }
        if (colName === 'assessments') {
          updatePayload.academicYearId = existingData.academicYearId;
          updatePayload.semesterId = existingData.semesterId;
          updatePayload.classId = existingData.classId;
          updatePayload.subjectId = existingData.subjectId;
          updatePayload.type = existingData.type;
          updatePayload.createdByUid = existingData.createdByUid;
        }
        if (colName === 'scores') {
          updatePayload.academicYearId = existingData.academicYearId;
          updatePayload.semesterId = existingData.semesterId;
          updatePayload.classId = existingData.classId;
          updatePayload.subjectId = existingData.subjectId;
          updatePayload.studentId = existingData.studentId;
        }
        if (colName === 'gradeSettings') {
          updatePayload.academicYearId = existingData.academicYearId;
          updatePayload.semesterId = existingData.semesterId;
        }
        if (colName === 'reportCards') {
          updatePayload.academicYearId = existingData.academicYearId;
          updatePayload.semesterId = existingData.semesterId;
          updatePayload.classId = existingData.classId;
          updatePayload.studentId = existingData.studentId;
        }
        await syncTracker
          .trackWrite(() => updateDoc(docRef, updatePayload))
          .catch((err) => handleFirestoreError(err, OperationType.UPDATE, `${colName}/${docId}`));
      } else {
        await syncTracker
          .trackWrite(() =>
            setDoc(docRef, {
              ...baseFields,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          )
          .catch((err) => handleFirestoreError(err, OperationType.CREATE, `${colName}/${docId}`));
      }
      restoredCount += 1;
    }
  }

  return { restoredCount };
}
