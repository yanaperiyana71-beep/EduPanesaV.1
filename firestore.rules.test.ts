/**
 * Security Rules Specification & Verification Suite for EDU SMART – Pengolahan Nilai
 * 1) Verifies static invariants ("Dirty Dozen" + RBAC + Student Read-Only + Finalized Score Lock)
 * 2) Runs live Firebase Firestore Emulator unit tests when FIRESTORE_EMULATOR_HOST is configured.
 * Run with: npx tsx firestore.rules.test.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf-8');

interface DirtyDozenCase {
  id: number;
  name: string;
  requiredRuleAssertion: RegExp;
  expectedOutcome: 'PERMISSION_DENIED';
}

const dirtyDozenChecks: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Global default deny catch-all at top of database match',
    requiredRuleAssertion: /match \/\{document=\*\*\} \{\s*allow read, write: if false;/,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Email spoofing blocked via email_verified == true',
    requiredRuleAssertion: /request\.auth\.token\.email_verified == true/,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Self-assigned admin role blocked on user creation',
    requiredRuleAssertion: /incoming\(\)\.role in \['guru', 'wali_kelas'\]/,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow / ghost field injection blocked via hasAll & hasOnly',
    requiredRuleAssertion: /keys\(\)\.hasOnly\(/,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-school list query isolated by schoolOwnerUid / staffUids without get() in list',
    requiredRuleAssertion: /allow list: if isSchoolMemberDoc\(existing\(\)\)/,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Path ID poisoning blocked via isValidId()',
    requiredRuleAssertion: /function isValidId\(id\)/,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned child record blocked via exists(/schools/...)',
    requiredRuleAssertion: /exists\(\/databases\/\$\(database\)\/documents\/schools\//,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Score range poisoning (>100 or <0) blocked in isValidScoreSheet',
    requiredRuleAssertion: /isValidOptionalScore\(/,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unauthorized Guru class/subject write blocked by assignment check',
    requiredRuleAssertion: /canGuruEditScope\(/,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable createdAt and request.time temporal integrity enforced',
    requiredRuleAssertion: /incoming\(\)\.createdAt == existing\(\)\.createdAt/,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Finalized ReportCard terminal state lock enforced for non-admins',
    requiredRuleAssertion: /existing\(\)\.status != 'final'/,
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'PII /users blanket read prevented',
    requiredRuleAssertion: /match \/users\/\{userId\}[\s\S]*allow get: if isVerifiedSignedIn\(\) && isValidId\(userId\) && \(\s*request\.auth\.uid == userId/,
    expectedOutcome: 'PERMISSION_DENIED',
  },
];

for (const testCase of dirtyDozenChecks) {
  assert.match(
    rulesText,
    testCase.requiredRuleAssertion,
    `[Case #${testCase.id}] Failed security assertion for ${testCase.name} (expected ${testCase.expectedOutcome})`
  );
  console.log(`PASS [#${testCase.id}] ${testCase.name} -> ${testCase.expectedOutcome}`);
}

const expectedCollections = [
  'users',
  'schools',
  'academicYears',
  'semesters',
  'classes',
  'students',
  'subjects',
  'teachers',
  'assessments',
  'scores',
  'gradeSettings',
  'reportCards',
  'publicDashboards',
  'staffRegistry',
];

for (const col of expectedCollections) {
  assert.match(
    rulesText,
    new RegExp(`match \\/${col}\\/\\{`),
    `Missing Firestore rules match block for collection /${col}`
  );
}

// Harden regression assertions beyond base Dirty Dozen
assert.match(
  rulesText,
  /match \/publicDashboards\/\{schoolId\}[\s\S]*allow list: if false;/,
  'publicDashboards must disallow list queries to prevent scraping'
);
assert.match(
  rulesText,
  /match \/publicDashboards\/\{schoolId\}[\s\S]*allow create:[\s\S]*isSchoolAdmin\(schoolId\)[\s\S]*allow update:[\s\S]*isSchoolAdmin\(schoolId\)/,
  'publicDashboards writes must be strictly Admin-only'
);
assert.match(
  rulesText,
  /match \/gradeSettings\/\{settingId\}[\s\S]*allow create:[\s\S]*isSchoolAdmin\(incoming\(\)\.schoolId\)[\s\S]*allow update:[\s\S]*isSchoolAdmin\(existing\(\)\.schoolId\)/,
  'gradeSettings writes must be strictly Admin-only'
);
assert.doesNotMatch(
  rulesText,
  /match \/gradeSettings\/\{settingId\}[\s\S]*getUserDoc\(\)\.role == 'guru'/,
  'gradeSettings must not permit Guru writes'
);
assert.match(
  rulesText,
  /match \/scores\/\{scoreId\}[\s\S]*isReportCardFinalized\(/,
  'scores writes must lock non-Admin edits when ReportCard is finalized'
);
assert.match(
  rulesText,
  /match \/assessments\/\{assessmentId\}[\s\S]*allow delete: if isVerifiedSignedIn\(\)[\s\S]*canGuruEditScope\(/,
  'assessments delete must require verified auth and Guru scope'
);
assert.match(
  rulesText,
  /match \/users\/\{userId\}[\s\S]*allow update:[\s\S]*incoming\(\)\.email == existing\(\)\.email[\s\S]*incoming\(\)\.schoolId == existing\(\)\.schoolId/,
  '/users updates must keep email and schoolId immutable'
);
assert.match(
  rulesText,
  /function isOwnStudentDoc\(data\)[\s\S]*data\.studentEmail\.size\(\) > 0/,
  'isOwnStudentDoc must require non-empty studentEmail or studentUid'
);

// Verify zero get()/exists() inside any allow list statement
const listRules = rulesText.match(/allow list:[^;]+;/g) || [];
assert.ok(listRules.length >= 12, 'Expected allow list guards across all core collections');
for (const ruleLine of listRules) {
  assert.doesNotMatch(
    ruleLine,
    /\b(get|exists|isSchoolMemberGet|isSchoolStudentGet|isSchoolAdmin|userDocExists)\s*\(/,
    `Disallowed document lookup inside allow list guard: ${ruleLine}`
  );
}

console.log(
  `ALL ${dirtyDozenChecks.length} DIRTY DOZEN + ${expectedCollections.length} COLLECTION + HARDENING INVARIANT CHECKS VERIFIED.`
);

async function runLiveEmulatorTests() {
  const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
  if (!emulatorHost) {
    console.log(
      'INFO: Live Firebase Emulator tests skipped (FIRESTORE_EMULATOR_HOST not set).'
    );
    return;
  }

  const [host, portStr] = emulatorHost.split(':');
  const port = Number(portStr || '8080');
  const { initializeTestEnvironment, assertFails, assertSucceeds } = await import(
    '@firebase/rules-unit-testing'
  );
  const { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, collection, getDocs, query, where } =
    await import('firebase/firestore');

  const testEnv = await initializeTestEnvironment({
    projectId: 'edu-smart-hardening-test',
    firestore: {
      host,
      port,
      rules: rulesText,
    },
  });

  try {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'schools', 'school-a'), {
        id: 'school-a',
        name: 'SMPN 1 Merdeka',
        npsn: '20219876',
        principalName: 'Kepala Sekolah A',
        ownerUid: 'admin-a',
        staffUids: ['admin-a', 'guru-a', 'wali-a'],
        staffEmails: [
          'yanaperiyana71@guru.smp.belajar.id',
          'guru-a@guru.smp.belajar.id',
          'wali-a@guru.smp.belajar.id',
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'schools', 'school-b'), {
        id: 'school-b',
        name: 'SMPN 2 Nusantara',
        npsn: '20219999',
        principalName: 'Kepala Sekolah B',
        ownerUid: 'admin-b',
        staffUids: ['admin-b'],
        staffEmails: ['admin-b@guru.smp.belajar.id'],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', 'guru-a'), {
        uid: 'guru-a',
        email: 'guru-a@guru.smp.belajar.id',
        displayName: 'Guru A',
        role: 'guru',
        schoolId: 'school-a',
        assignedClassIds: ['cls-7a'],
        assignedSubjectIds: ['sbj-mat'],
        homeroomClassId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', 'wali-a'), {
        uid: 'wali-a',
        email: 'wali-a@guru.smp.belajar.id',
        displayName: 'Wali A',
        role: 'wali_kelas',
        schoolId: 'school-a',
        assignedClassIds: [],
        assignedSubjectIds: [],
        homeroomClassId: 'cls-7a',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', 'siswa-1'), {
        uid: 'siswa-1',
        email: 'siswa1@smp.belajar.id',
        displayName: 'Siswa 1',
        role: 'siswa',
        schoolId: 'school-a',
        studentId: 'std-1',
        assignedClassIds: [],
        assignedSubjectIds: [],
        homeroomClassId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'students', 'std-1'), {
        id: 'std-1',
        schoolId: 'school-a',
        schoolOwnerUid: 'admin-a',
        staffUids: ['admin-a', 'guru-a', 'wali-a'],
        staffEmails: ['guru-a@guru.smp.belajar.id', 'wali-a@guru.smp.belajar.id'],
        nisn: '0098123401',
        name: 'Siswa 1',
        gender: 'L',
        classId: 'cls-7a',
        studentEmail: 'siswa1@smp.belajar.id',
        status: 'Aktif',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'students', 'std-2'), {
        id: 'std-2',
        schoolId: 'school-a',
        schoolOwnerUid: 'admin-a',
        staffUids: ['admin-a', 'guru-a', 'wali-a'],
        staffEmails: ['guru-a@guru.smp.belajar.id', 'wali-a@guru.smp.belajar.id'],
        nisn: '0098123402',
        name: 'Siswa 2',
        gender: 'P',
        classId: 'cls-7a',
        studentEmail: 'siswa2@smp.belajar.id',
        status: 'Aktif',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'reportCards', 'school-a__ay-1__sem-1__std-1'), {
        id: 'school-a__ay-1__sem-1__std-1',
        schoolId: 'school-a',
        schoolOwnerUid: 'admin-a',
        staffUids: ['admin-a', 'guru-a', 'wali-a'],
        staffEmails: ['guru-a@guru.smp.belajar.id', 'wali-a@guru.smp.belajar.id'],
        academicYearId: 'ay-1',
        semesterId: 'sem-1',
        classId: 'cls-7a',
        studentId: 'std-1',
        studentEmail: 'siswa1@smp.belajar.id',
        sickDays: 0,
        permitDays: 0,
        absentDays: 0,
        homeroomNote: 'Baik',
        status: 'final',
        updatedByUid: 'wali-a',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const unauthDb = testEnv.unauthenticatedContext().firestore();
    const unverifiedAdminDb = testEnv
      .authenticatedContext('spoof', {
        email: 'yanaperiyana71@guru.smp.belajar.id',
        email_verified: false,
      })
      .firestore();
    const guruDb = testEnv
      .authenticatedContext('guru-a', {
        email: 'guru-a@guru.smp.belajar.id',
        email_verified: true,
      })
      .firestore();
    const waliDb = testEnv
      .authenticatedContext('wali-a', {
        email: 'wali-a@guru.smp.belajar.id',
        email_verified: true,
      })
      .firestore();
    const siswaDb = testEnv
      .authenticatedContext('siswa-1', {
        email: 'siswa1@smp.belajar.id',
        email_verified: true,
      })
      .firestore();
    const adminDb = testEnv
      .authenticatedContext('admin-a', {
        email: 'yanaperiyana71@guru.smp.belajar.id',
        email_verified: true,
      })
      .firestore();

    // 1. Unauthenticated access denied
    await assertFails(getDoc(doc(unauthDb, 'students', 'std-1')));
    // 2. Email spoofing without email_verified denied
    await assertFails(getDoc(doc(unverifiedAdminDb, 'students', 'std-1')));
    // 3. Cross-school isolation denied
    await assertFails(getDoc(doc(guruDb, 'schools', 'school-b')));
    // 4. Guru writing out-of-scope subject/class denied
    await assertFails(
      setDoc(doc(guruDb, 'scores', 'sc-out-scope'), {
        id: 'sc-out-scope',
        schoolId: 'school-a',
        schoolOwnerUid: 'admin-a',
        academicYearId: 'ay-1',
        semesterId: 'sem-1',
        classId: 'cls-9a',
        subjectId: 'sbj-ipa',
        studentId: 'std-2',
        ulanganScores: {},
        tugasScores: {},
        updatedByUid: 'guru-a',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    // 5. Guru writing scores for finalized ReportCard denied
    await assertFails(
      setDoc(doc(guruDb, 'scores', 'school-a__ay-1__sem-1__sbj-mat__std-1'), {
        id: 'school-a__ay-1__sem-1__sbj-mat__std-1',
        schoolId: 'school-a',
        schoolOwnerUid: 'admin-a',
        academicYearId: 'ay-1',
        semesterId: 'sem-1',
        classId: 'cls-7a',
        subjectId: 'sbj-mat',
        studentId: 'std-1',
        reportCardId: 'school-a__ay-1__sem-1__std-1',
        ulanganScores: {},
        tugasScores: {},
        asts: 90,
        updatedByUid: 'guru-a',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    // 6. Wali kelas cannot edit finalized reportCard; Admin can
    await assertFails(
      updateDoc(doc(waliDb, 'reportCards', 'school-a__ay-1__sem-1__std-1'), {
        homeroomNote: 'Changed after final',
        updatedByUid: 'wali-a',
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(adminDb, 'reportCards', 'school-a__ay-1__sem-1__std-1'), {
        homeroomNote: 'Admin adjustment',
        updatedByUid: 'admin-a',
        updatedAt: serverTimestamp(),
      })
    );
    // 7. Siswa can read own record, denied reading peer record or deleting anything
    await assertSucceeds(getDoc(doc(siswaDb, 'students', 'std-1')));
    await assertFails(getDoc(doc(siswaDb, 'students', 'std-2')));
    await assertSucceeds(
      getDocs(
        query(
          collection(siswaDb, 'students'),
          where('schoolId', '==', 'school-a'),
          where('studentEmail', '==', 'siswa1@smp.belajar.id')
        )
      )
    );
    await assertFails(deleteDoc(doc(siswaDb, 'students', 'std-1')));

    console.log('ALL LIVE FIRESTORE EMULATOR SECURITY TESTS PASSED.');
  } finally {
    await testEnv.cleanup();
  }
}

await runLiveEmulatorTests();
