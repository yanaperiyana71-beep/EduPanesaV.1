# Security Specification: EDU SMART – Sistem Pengolahan Nilai Siswa SMP

## 1. Data Invariants & Master Source of Truth
1. **Default Deny**: Every unmatched path is denied (`match /{document=**} { allow read, write: if false; }`).
2. **School Isolation**: Every domain entity (`academicYears`, `semesters`, `classes`, `students`, `subjects`, `teachers`, `assessments`, `scores`, `gradeSettings`, `reportCards`) must reference a valid existing `schoolId` (`exists(/databases/$(database)/documents/schools/$(incoming().schoolId))`) and preserve `schoolId` and `schoolOwnerUid` immutably on updates.
3. **Authentication & Email Verification**: All writes and PII/grade reads require `request.auth != null && request.auth.token.email_verified == true`.
4. **Role-Based Access Control (RBAC)**:
   - **Bootstrapped Admin**: `request.auth.token.email_verified == true && request.auth.token.email == 'yanaperiyana71@guru.smp.belajar.id'` has global administrative privileges.
   - **Admin (`/users/{uid}.role == 'admin'` or School Owner)**: Full CRUD for their school's master data, teachers, students, assessments, scores, weight settings (`gradeSettings`), public summary (`publicDashboards`), and report cards.
   - **Guru (`/users/{uid}.role == 'guru'`)**: Can create/update/delete `assessments` (`ulangan` & `tugas`) and create/update `scores` (`ulanganScores`, `tugasScores`, `asts`, `asas`) ONLY for their assigned `classIds` and `subjectIds` within their `schoolId`. Cannot alter school master data (`schools`, `academicYears`, `semesters`, `classes`, `subjects`, `teachers`), `gradeSettings`, `publicDashboards`, or finalize `reportCards`.
   - **Wali Kelas (`/users/{uid}.role == 'wali_kelas'`)**: Can read school scores/assessments/students and update `reportCards` (`sickDays`, `permitDays`, `absentDays`, `homeroomNote`, `status`) ONLY for their `homeroomClassId` within their `schoolId`. Cannot alter `assessments` or `scores` unless also assigned as Admin.
   - **Siswa (`/users/{uid}.role == 'siswa'`)**: Read-only (`get`/`list`) access strictly limited to their own `students`, `scores`, and `reportCards` records matching their verified `studentEmail` or `studentUid` within their `schoolId`, plus `get` on referenced school metadata (`schools`, `academicYears`, `semesters`, `classes`, `subjects`). Cannot read other students' records or mutate any collection.
5. **Anti-Update-Gap & Immutable Keys**:
   - `createdAt` must equal `request.time` on create and remain immutable on update.
   - `updatedAt` must equal `request.time` on both create and update.
   - Ownership/relational foreign keys (`id`, `schoolId`, `schoolOwnerUid`, `academicYearId`, `semesterId`, `classId`, `subjectId`, `studentId`, `createdByUid`, `uid`, `email`) cannot be mutated on updates.
   - Terminal State Locking: Once a `ReportCard` reaches `status == 'final'`, only an `Admin` can re-open or edit that `ReportCard` OR modify linked `scores` (`!isFinalized || isSchoolAdmin(...)`).
6. **Value Boundaries (0–100 Scores & String/Array Caps)**:
   - `asts` and `asas` (when present/non-null) must be numbers in `[0, 100]`.
   - `ulanganWeight + tugasWeight + astsWeight + asasWeight` weights are numbers in `[0, 100]` and total `100`.
   - Every string field has strict `.size()` bounds; every array (`staffUids <= 50`, `subjectIds <= 30`, `classIds <= 30`) has explicit `.size()` and element type checks.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: `create` on `/scores/s1` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Email Spoofing (`email_verified: false`)**: `create` on `/schools/smp1` with `email: 'yanaperiyana71@guru.smp.belajar.id'` and `email_verified: false` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin Escalation**: Non-admin user creates `/users/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: Admin sends `create` on `/students/st1` containing extra unknown key `isVerified: true` -> `PERMISSION_DENIED` (blocked by `hasOnly`).
5. **Cross-School Data Exfiltration**: User belonging to `school-A` attempts `get` or `list` on `/students` belonging to `school-B` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Write to `/assessments/<1500-char invalid ID>` -> `PERMISSION_DENIED` (blocked by `isValidId`).
7. **Orphaned Record Creation**: Create `/assessments/a1` referencing nonexistent `schoolId: 'ghost-school'` -> `PERMISSION_DENIED` (blocked by `exists(/schools/...)`).
8. **Score Range Poisoning (`> 100` or `< 0`)**: Guru writes `asts: 150` or `asas: -5` to `/scores/sc1` -> `PERMISSION_DENIED`.
9. **Unauthorized Subject/Class Write by Guru**: Guru assigned only to `class-7a` / `sbj-mat` tries updating `/scores` for `class-9a` / `sbj-ipa` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering (`createdAt` / `schoolId`)**: Update `/scores/sc1` attempting to overwrite `createdAt` or `schoolId` -> `PERMISSION_DENIED`.
11. **Terminal State Bypass on Finalized ReportCard**: Wali Kelas attempts to edit `homeroomNote` after `ReportCard.status == 'final'` -> `PERMISSION_DENIED`.
12. **PII Blanket Read on `/users`**: Non-admin authenticated user attempts `list` or `get` on another user's `/users/{otherUid}` document -> `PERMISSION_DENIED`.

## 3. Public Dashboard & Anonymous Auth Boundary
1. `/publicDashboards/{schoolId}` stores strictly non-PII aggregate counters (`classCount`, `subjectCount`, `studentCount`, `assessmentCount`, `scoreSheetCount`, `reportFinalizedCount`) and public school profile labels (`schoolName`, `npsn`, `district`, `province`, `academicYearName`, `semesterName`).
2. Anonymous Firebase sessions (`signInAnonymously`) or authenticated users may `get` a known `/publicDashboards/{schoolId}` document for real-time `onSnapshot()` dashboard display without Google sign-in.
3. Collection queries (`allow list: if false;`) and writes (`allow create, update, delete`) are denied for anonymous users, and all 12 core collections (`students`, `scores`, `assessments`, `reportCards`, `users`, `teachers`, etc.) remain locked behind `isVerifiedSignedIn()`.

