import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  auth,
  ensureAnonymousAuthSession,
  googleProvider,
  reconnectFirestore,
} from '../firebase';
import {
  AcademicYear,
  AssessmentItem,
  ClassRoom,
  GradeSetting,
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
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  bootstrapUserAndSchool,
  DEFAULT_SCHOOL_ID,
  StaffNotRegisteredError,
  subscribePublicDashboardSummary,
  subscribeSchoolGradingData,
  subscribeSchoolUsers,
  subscribeStaffRegistry,
  subscribeStudentOwnData,
  syncPublicDashboardSummary,
} from '../services/firestoreGradingService';
import { SyncStatusSnapshot, syncTracker } from '../services/syncStatusTracker';

interface FirestoreSyncContextValue {
  syncSnapshot: SyncStatusSnapshot;
  authReady: boolean;
  bootstrapping: boolean;
  signingIn: boolean;
  firebaseUser: User | null;
  isVerifiedUser: boolean;
  isVerifiedStaff: boolean;
  isVerifiedStudent: boolean;
  isBootAdmin: boolean;
  userAccount: UserAccount | null;
  school: School | null;
  publicSummary: PublicDashboardSummary | null;
  academicYears: AcademicYear[];
  semesters: Semester[];
  classes: ClassRoom[];
  subjects: SubjectRecord[];
  teachers: TeacherRecord[];
  students: StudentRecord[];
  assessments: AssessmentItem[];
  scores: StudentScoreSheet[];
  gradeSettings: GradeSetting[];
  reportCards: ReportCard[];
  schoolUsers: UserAccount[];
  staffRegistry: StaffRegistryEntry[];
  authDeniedMessage: string | null;
  clearAuthDeniedMessage: () => void;
  retrySync: () => Promise<boolean>;
  signInWithGoogle: (emailHint?: string) => Promise<void>;
  signOutCloud: () => Promise<void>;
}

const FirestoreSyncContext = createContext<FirestoreSyncContextValue | null>(null);

export const FirestoreSyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [syncSnapshot, setSyncSnapshot] = useState<SyncStatusSnapshot>(() =>
    syncTracker.getSnapshot()
  );
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [school, setSchool] = useState<School | null>(null);
  const [publicSummary, setPublicSummary] = useState<PublicDashboardSummary | null>(null);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [scores, setScores] = useState<StudentScoreSheet[]>([]);
  const [gradeSettings, setGradeSettings] = useState<GradeSetting[]>([]);
  const [reportCards, setReportCards] = useState<ReportCard[]>([]);
  const [schoolUsers, setSchoolUsers] = useState<UserAccount[]>([]);
  const [staffRegistry, setStaffRegistry] = useState<StaffRegistryEntry[]>([]);
  const [authDeniedMessage, setAuthDeniedMessage] = useState<string | null>(null);

  const [listenerGeneration, setListenerGeneration] = useState(0);
  const activeSummaryDigestRef = useRef<string>('');
  const activeUnsubsRef = useRef<Array<() => void>>([]);
  const activeSessionUidRef = useRef<string | null>(null);
  const listenerGenerationRef = useRef<number>(0);
  const isSigningOutRef = useRef<boolean>(false);

  const teardownActiveListenersSync = useCallback(() => {
    listenerGenerationRef.current += 1;
    const unsubs = activeUnsubsRef.current;
    activeUnsubsRef.current = [];
    activeSessionUidRef.current = null;
    for (const unsub of unsubs) {
      try {
        unsub();
      } catch {
        // Ignore individual unsubscribe cleanup failures
      }
    }
    syncTracker.setActiveListenersCount(0);
  }, []);

  const isVerifiedUser = Boolean(
    firebaseUser && !firebaseUser.isAnonymous && firebaseUser.emailVerified
  );
  const isBootAdmin = Boolean(
    isVerifiedUser &&
      firebaseUser?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
  const isVerifiedStudent = Boolean(
    isVerifiedUser && !isBootAdmin && userAccount?.role === 'siswa'
  );
  const isVerifiedStaff = Boolean(
    isVerifiedUser &&
      (isBootAdmin ||
        (userAccount &&
          (userAccount.role === 'admin' ||
            userAccount.role === 'guru' ||
            userAccount.role === 'wali_kelas')))
  );

  // Subscribe to global sync status tracker
  useEffect(() => {
    return syncTracker.subscribe(setSyncSnapshot);
  }, []);

  // Online/Offline recovery listener
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      syncTracker.setOnlineState(true);
      void reconnectFirestore();
    };
    const handleOffline = () => {
      syncTracker.setOnlineState(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    syncTracker.setOnlineState(navigator.onLine);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Single deduplicated Firebase Auth listener + limited Anonymous Auth for public reads
  useEffect(() => {
    let mounted = true;
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (!mounted) return;
      if (!user) {
        // Synchronously detach any active listeners BEFORE attempting anonymous fallback
        teardownActiveListenersSync();
        const anonResult = await ensureAnonymousAuthSession();
        if (!mounted) return;
        isSigningOutRef.current = false;
        setFirebaseUser(anonResult.user);
        setAuthReady(true);
        return;
      }

      if (activeSessionUidRef.current && activeSessionUidRef.current !== user.uid) {
        teardownActiveListenersSync();
      }
      isSigningOutRef.current = false;
      syncTracker.clearError();
      setFirebaseUser(user);
      setAuthReady(true);
    });

    return () => {
      mounted = false;
      unsubAuth();
      teardownActiveListenersSync();
    };
  }, [teardownActiveListenersSync]);

  // Attach single deduplicated Firestore onSnapshot listeners based on access level
  useEffect(() => {
    if (!authReady) return;

    let cancelled = false;
    const myGen = ++listenerGenerationRef.current;

    const shouldIgnoreTeardownError = () =>
      cancelled ||
      listenerGenerationRef.current !== myGen ||
      isSigningOutRef.current ||
      !auth.currentUser;

    // Reset private state when not a verified staff user
    if (!firebaseUser || firebaseUser.isAnonymous || !firebaseUser.emailVerified) {
      teardownActiveListenersSync();
      const postTeardownGen = listenerGenerationRef.current;

      setUserAccount(null);
      setSchool(null);
      setAcademicYears([]);
      setSemesters([]);
      setClasses([]);
      setSubjects([]);
      setTeachers([]);
      setStudents([]);
      setAssessments([]);
      setScores([]);
      setGradeSettings([]);
      setReportCards([]);
      setSchoolUsers([]);
      setStaffRegistry([]);

      const initPublicSummarySync = async () => {
        if (!firebaseUser || !auth.currentUser || auth.currentUser.uid !== firebaseUser.uid) {
          return;
        }
        try {
          await firebaseUser.getIdToken();
        } catch {
          return;
        }
        if (
          cancelled ||
          listenerGenerationRef.current !== postTeardownGen ||
          isSigningOutRef.current ||
          auth.currentUser?.uid !== firebaseUser.uid
        ) {
          return;
        }

        activeSessionUidRef.current = firebaseUser.uid;
        const unsubPublic = subscribePublicDashboardSummary(
          DEFAULT_SCHOOL_ID,
          (summary) => {
            if (!cancelled && listenerGenerationRef.current === postTeardownGen) {
              setPublicSummary(summary);
            }
          },
          () => {
            // Handled via syncTracker error state without crashing UI
          },
          () =>
            cancelled ||
            listenerGenerationRef.current !== postTeardownGen ||
            isSigningOutRef.current ||
            !auth.currentUser
        );
        activeUnsubsRef.current = [unsubPublic];
        syncTracker.setActiveListenersCount(1);
      };

      void initPublicSummarySync();

      return () => {
        cancelled = true;
        teardownActiveListenersSync();
      };
    }

    // Verified Admin / Guru / Wali Kelas: bootstrap school + attach full live sync listeners once
    const initStaffSync = async () => {
      teardownActiveListenersSync();
      const staffGen = listenerGenerationRef.current;
      setBootstrapping(true);
      try {
        if (!auth.currentUser || auth.currentUser.uid !== firebaseUser.uid) {
          return;
        }
        // Ensure Firebase Auth ID token is ready in Firestore SDK before reads/listeners start
        await firebaseUser.getIdToken();
        if (
          cancelled ||
          listenerGenerationRef.current !== staffGen ||
          isSigningOutRef.current ||
          auth.currentUser?.uid !== firebaseUser.uid
        ) {
          return;
        }

        const res = await bootstrapUserAndSchool(firebaseUser);
        if (
          cancelled ||
          listenerGenerationRef.current !== staffGen ||
          isSigningOutRef.current ||
          auth.currentUser?.uid !== firebaseUser.uid
        ) {
          return;
        }
        setUserAccount(res.userAccount);
        setSchool(res.school);
        setAuthDeniedMessage(null);

        const isStale = () =>
          cancelled ||
          listenerGenerationRef.current !== staffGen ||
          isSigningOutRef.current ||
          !auth.currentUser ||
          auth.currentUser.uid !== firebaseUser.uid;

        activeSessionUidRef.current = firebaseUser.uid;

        if (res.userAccount.role === 'siswa' && !isBootAdmin) {
          setTeachers([]);
          setAssessments([]);
          setGradeSettings([]);
          setSchoolUsers([]);
          setStaffRegistry([]);

          const unsubStudent = subscribeStudentOwnData(
            res.school.id,
            firebaseUser.email || '',
            {
              onSchool: (s) => !isStale() && s && setSchool(s),
              onAcademicYears: (rows) => !isStale() && setAcademicYears(rows),
              onSemesters: (rows) => !isStale() && setSemesters(rows),
              onClasses: (rows) => !isStale() && setClasses(rows),
              onStudents: (rows) => !isStale() && setStudents(rows),
              onSubjects: (rows) => !isStale() && setSubjects(rows),
              onScores: (rows) => !isStale() && setScores(rows),
              onReportCards: (rows) => !isStale() && setReportCards(rows),
              onError: (err) => {
                if (!isStale()) {
                  syncTracker.reportSyncError(err.message);
                }
              },
              shouldIgnoreError: isStale,
            }
          );

          const unsubPublic = subscribePublicDashboardSummary(
            res.school.id,
            (summary) => {
              if (!isStale()) setPublicSummary(summary);
            },
            () => {},
            isStale
          );

          activeUnsubsRef.current = [unsubStudent, unsubPublic];
          syncTracker.setActiveListenersCount(5);
        } else {
          const unsubData = subscribeSchoolGradingData(
            res.school.id,
            firebaseUser.uid,
            firebaseUser.email || '',
            isBootAdmin,
            {
              onSchool: (s) => !isStale() && s && setSchool(s),
              onAcademicYears: (rows) => !isStale() && setAcademicYears(rows),
              onSemesters: (rows) => !isStale() && setSemesters(rows),
              onClasses: (rows) => !isStale() && setClasses(rows),
              onStudents: (rows) => !isStale() && setStudents(rows),
              onSubjects: (rows) => !isStale() && setSubjects(rows),
              onTeachers: (rows) => !isStale() && setTeachers(rows),
              onAssessments: (rows) => !isStale() && setAssessments(rows),
              onScores: (rows) => !isStale() && setScores(rows),
              onGradeSettings: (rows) => !isStale() && setGradeSettings(rows),
              onReportCards: (rows) => !isStale() && setReportCards(rows),
              onError: (err) => {
                if (!isStale()) {
                  syncTracker.reportSyncError(err.message);
                }
              },
              shouldIgnoreError: isStale,
            }
          );

          const unsubUsers = subscribeSchoolUsers(
            res.school.id,
            firebaseUser.uid,
            isBootAdmin,
            (rows) => !isStale() && setSchoolUsers(rows),
            (err) => {
              if (!isStale()) {
                syncTracker.reportSyncError(err.message);
              }
            },
            isStale
          );

          const unsubPublic = subscribePublicDashboardSummary(
            res.school.id,
            (summary) => {
              if (!isStale()) setPublicSummary(summary);
            },
            () => {
              // Non-blocking
            },
            isStale
          );

          const unsubList = [unsubData, unsubUsers, unsubPublic];
          if (isBootAdmin || res.userAccount.role === 'admin') {
            const unsubRegistry = subscribeStaffRegistry(
              res.school.id,
              (rows) => !isStale() && setStaffRegistry(rows),
              (err) => {
                if (!isStale()) {
                  syncTracker.reportSyncError(err.message);
                }
              },
              isStale
            );
            unsubList.push(unsubRegistry);
          }

          activeUnsubsRef.current = unsubList;
          syncTracker.setActiveListenersCount(unsubList.length + 10);
        }
      } catch (err) {
        if (err instanceof StaffNotRegisteredError) {
          isSigningOutRef.current = true;
          teardownActiveListenersSync();
          setAuthDeniedMessage(err.message);
          syncTracker.clearError();
          try {
            await signOut(auth);
          } finally {
            isSigningOutRef.current = false;
          }
          return;
        }
        if (!shouldIgnoreTeardownError()) {
          syncTracker.reportSyncError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelled) setBootstrapping(false);
      }
    };

    void initStaffSync();

    return () => {
      cancelled = true;
      teardownActiveListenersSync();
    };
  }, [authReady, firebaseUser, isBootAdmin, listenerGeneration, teardownActiveListenersSync]);

  // Automatically keep /publicDashboards/{schoolId} synchronized (Admins only, non-PII counters)
  const isActualAdminUser = Boolean(
    isVerifiedUser && (isBootAdmin || userAccount?.role === 'admin')
  );
  useEffect(() => {
    if (!isActualAdminUser || !school || bootstrapping) return;

    const activeYear = academicYears.find((y) => y.isActive) || academicYears[0];
    const activeSem = semesters.find((s) => s.isActive) || semesters[0];
    const finalizedCount = reportCards.filter((r) => r.status === 'final').length;

    const payload = {
      id: school.id,
      schoolId: school.id,
      schoolOwnerUid: school.ownerUid,
      schoolName: school.name,
      npsn: school.npsn,
      district: school.district || '',
      province: school.province || '',
      academicYearName: activeYear?.name || '2025/2026',
      semesterName: activeSem?.name || 'Ganjil',
      classCount: classes.length,
      subjectCount: subjects.length,
      studentCount: students.length,
      assessmentCount: assessments.length,
      scoreSheetCount: scores.length,
      reportFinalizedCount: finalizedCount,
    };

    const digest = JSON.stringify(payload);
    if (digest === activeSummaryDigestRef.current) return;

    const timer = setTimeout(() => {
      if (!auth.currentUser || auth.currentUser.isAnonymous || isSigningOutRef.current) return;
      activeSummaryDigestRef.current = digest;
      void syncPublicDashboardSummary(payload).catch(() => {
        // Ignore background summary sync failure so active editing isn't interrupted
      });
    }, 650);

    return () => clearTimeout(timer);
  }, [
    isActualAdminUser,
    school,
    bootstrapping,
    academicYears,
    semesters,
    classes.length,
    subjects.length,
    students.length,
    assessments.length,
    scores.length,
    reportCards,
  ]);

  const retrySync = useCallback(async () => {
    const ok = await reconnectFirestore();
    if (!auth.currentUser) {
      const anonResult = await ensureAnonymousAuthSession();
      if (anonResult.user) {
        setFirebaseUser(anonResult.user);
      }
    }
    setListenerGeneration((g) => g + 1);
    return ok;
  }, []);

  const clearAuthDeniedMessage = useCallback(() => {
    setAuthDeniedMessage(null);
  }, []);

  const signInWithGoogle = useCallback(async (emailHint?: string) => {
    setSigningIn(true);
    setAuthDeniedMessage(null);
    try {
      isSigningOutRef.current = false;
      const trimmedHint = emailHint?.trim();
      if (trimmedHint) {
        const hintedProvider = new GoogleAuthProvider();
        hintedProvider.setCustomParameters({
          prompt: 'select_account',
          login_hint: trimmedHint,
        });
        await signInWithPopup(auth, hintedProvider);
      } else {
        await signInWithPopup(auth, googleProvider);
      }
      syncTracker.clearError();
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutCloud = useCallback(async () => {
    isSigningOutRef.current = true;
    activeSummaryDigestRef.current = '';
    // CRITICAL: Tear down ALL active onSnapshot listeners BEFORE calling signOut(auth)
    teardownActiveListenersSync();
    try {
      await signOut(auth);
      syncTracker.clearError();
    } finally {
      isSigningOutRef.current = false;
    }
  }, [teardownActiveListenersSync]);

  return (
    <FirestoreSyncContext.Provider
      value={{
        syncSnapshot,
        authReady,
        bootstrapping,
        signingIn,
        firebaseUser,
        isVerifiedUser,
        isVerifiedStaff,
        isVerifiedStudent,
        isBootAdmin,
        userAccount,
        school,
        publicSummary,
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
        schoolUsers,
        staffRegistry,
        authDeniedMessage,
        clearAuthDeniedMessage,
        retrySync,
        signInWithGoogle,
        signOutCloud,
      }}
    >
      {children}
    </FirestoreSyncContext.Provider>
  );
};

export function useFirestoreSync(): FirestoreSyncContextValue {
  const ctx = useContext(FirestoreSyncContext);
  if (!ctx) {
    throw new Error('useFirestoreSync must be used inside <FirestoreSyncProvider>');
  }
  return ctx;
}
