# Security Summary

**Reviewed Files**: 31
**Issues Resolved**: 14

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Hardcoded Default Passwords | `src/data/mockData.ts`, `src/components/ThreeDAuthModal.tsx`, `src/components/TeacherDashboard.tsx` | Multiple | Default passwords (`admin123`, `guru123`, `siswa123`) and local credential fallbacks were stored in client data and checked in browser state. | Critical | Fixed | Removed all default/fallback passwords and local account-switching bypasses; enforced Firebase Authentication (`GoogleAuthProvider` popup, verified Email/Password sign-in, and password reset). |
| Unverified Debug Token Leakage Risk | `src/firebase.ts`, `vite.config.ts` | 82–158 | Build-time evaluation with `NODE_ENV=development` could retain `self.FIREBASE_APPCHECK_DEBUG_TOKEN` assignment in production bundles. | High | Fixed | Added compile-time `__EDU_SMART_IS_DEV_SERVER__` flag (`command === 'serve' && mode !== 'production'`) paired with `import.meta.env.DEV && !import.meta.env.PROD`, ensuring debug token code is stripped from `dist/`. |
| Missing Auth & Route Gating | `src/App.tsx`, `src/components/Sidebar.tsx`, `src/context/FirestoreSyncContext.tsx` | Multiple | Initial boot loaded a student profile locally and permitted access to protected views/actions without a verified Firebase session. | Critical | Fixed | Gated protected views (`teacher`, `exam_participants`, `leaderboard`, `report`, and Admin settings), quiz/XP mutations, and Admin security/backup panels behind verified Firebase Authentication and role checks. |
| Plaintext Secrets & PINs in `localStorage` | `src/utils/storage.ts`, `src/components/settings/ExamParticipantsView.tsx`, `src/components/settings/DatabaseBackupSettingsView.tsx` | Multiple | Legacy password fields and exam PINs could be persisted or restored in `localStorage`. | High | Fixed | Added `stripSensitiveFields()` and `purgeLegacyAuthStorage()` to remove legacy password keys on load, moved exam PINs to memory-only CSPRNG state, and stripped passwords/PINs on export/restore. |
| Empty-Array Scope Bypass & Role Promotion | `src/components/grading/AssessmentScoreGrid.tsx`, `src/components/grading/SummativeScoreGrid.tsx`, `src/services/firestoreGradingService.ts` | Multiple | Empty `assignedClassIds`/`assignedSubjectIds` could fall back to broad defaults or pass client checks without explicit assignment. | High | Fixed | Removed non-admin default class/subject fallbacks, enforced explicit scope inclusion for `guru`, and tightened `wali_kelas` edit checks to their assigned `homeroomClassId`. |
| Unprotected Finalized Scores | `firestore.rules`, `src/components/grading/AssessmentScoreGrid.tsx`, `src/components/grading/SummativeScoreGrid.tsx` | Rules 900+ | Finalized `ReportCard` documents were locked, but linked subject `scores` remained editable by `guru`. | High | Fixed | Added `isReportCardFinalized()` checks on `/scores/{scoreId}` creates/updates in Firestore rules (Admin override only) and locked score grids in the UI for finalized students. |
| Non-Admin Settings & Counter Writes | `firestore.rules`, `src/components/grading/RecapAndWeightsView.tsx`, `src/context/FirestoreSyncContext.tsx` | Rules 520, 920 | `gradeSettings` allowed `guru` writes and `publicDashboards` allowed non-admin staff writes. | Medium | Fixed | Restricted `gradeSettings` and `publicDashboards` write operations strictly to `isSchoolAdmin(...)` in Firestore rules and restricted the corresponding React UI/sync hooks to Admin. |
| Student Data Isolation | `firestore.rules`, `src/services/firestoreGradingService.ts`, `src/components/grading/PrintAndExportView.tsx` | Multiple | Verified `siswa` accounts needed strict read-only scoping to their own records without reading peer records or modifying any document. | High | Fixed | Added `siswa` RBAC rules using `isOwnStudentDoc(existing())` (zero cross-document reads inside `allow list`) and added `subscribeStudentOwnData()` plus read-only portal rendering. |
| Assessment Delete Auth Check | `firestore.rules` | Rules 870 | `/assessments/{assessmentId}` `allow delete` omitted explicit `isVerifiedSignedIn()`. | Medium | Fixed | Added `isVerifiedSignedIn()` before `isValidId` and `canGuruEditScope` on `/assessments` deletes. |
| Admin User Update Scope | `firestore.rules` | Rules 640 | School admin `/users/{userId}` updates did not explicitly lock immutable `uid`, `email`, `schoolId`, and `createdAt` fields. | Medium | Fixed | Enforced immutable `uid`, `email`, `schoolId`, and `createdAt` checks plus `affectedKeys().hasOnly(...)` on school admin user updates. |
| Spreadsheet Formula & JSON Prototype Injection | `src/utils/excelHelper.ts`, `src/utils/gradingExport.ts`, `src/components/TeacherDashboard.tsx`, `src/components/settings/DatabaseBackupSettingsView.tsx` | Multiple | Exported Excel/CSV cells starting with `=`, `+`, `-`, `@` could trigger spreadsheet formula execution, and imported files/JSON lacked size, row, and prototype-key guards. | Medium | Fixed | Added `sanitizeSpreadsheetCell()`, 5 MB / 2,000-row Excel import caps, prototype-pollution key filtering, and 10 MB validated JSON backup parsing. |
| Untrusted External & Image URLs | `src/utils/googleDrive.ts`, `src/components/TPDetailView.tsx`, `src/components/grading/MasterDataManager.tsx`, `src/utils/gradingExport.ts` | Multiple | External video, Drive, avatar, and kop-surat logo URLs were rendered or linked without scheme/host validation. | Medium | Fixed | Added `sanitizeExternalUrl()` (strict allowlist for Drive/Docs/YouTube hosts over `https:`) and `sanitizeImageUrl()` (`https:` and safe raster `data:image/png|jpeg|webp` only, blocking SVG/script URIs). |
| Native Browser Dialogs & Unbounded Input | `src/components/TeacherDashboard.tsx`, `src/App.tsx` | Multiple | Native `window.confirm`/`alert` calls could behave inconsistently inside embedded iframes. | Low | Fixed | Replaced remaining browser `alert()`/`confirm()` dialogs with inline React confirmation modals and status notifications. |
| Dependency Audit Findings | `package.json`, `bun.lock` | `xlsx@0.18.5`, `@grpc/grpc-js@1.9.16` | `bun audit` flagged advisories in `xlsx@0.18.5` (no newer npm release available) and transitive `@grpc/grpc-js`. | Medium | Needs Follow-Up | Applied strict parser caps (`MAX_IMPORT_FILE_BYTES`, `MAX_IMPORT_ROWS`), disabled Excel formula/HTML parsing, and filtered prototype keys; monitor upstream dependency updates. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Firebase App Check | `src/firebase.ts` | Initializes `ReCaptchaEnterpriseProvider` with `isTokenAutoRefreshEnabled: true` once before `db` and `auth`, and enables the official Debug Token strictly in Vite dev server mode. |
| Firestore Rules Isolation | `firestore.rules` | Top-level catch-all default deny (`allow read, write: if false;`), verified email enforcement (`email_verified == true`), school ownership checks, and `hasOnly` schema validation on every collection. |
| Live Sync & Offline Resilience | `src/firebase.ts`, `src/context/FirestoreSyncContext.tsx` | Uses persistent multi-tab local cache with online/offline `enableNetwork()` recovery, clean `onSnapshot` disposal, and zero Firestore data deletion on logout. |
| Secrets & Environment | `.env.example`, `.gitignore` | Keeps `.env*` ignored in Git and stores no API secrets or debug tokens in source control or production build output. |

## PoC Verification

### Unauthenticated & Role Bypass Blocking
| Field | Value |
|---|---|
| Issue Type | Unauthenticated / Unprivileged Role & Cross-Student Data Access |
| Impact | Critical |
| Affected File | `firestore.rules:49,96,743,897,940` and `src/App.tsx:167` |
| Test Scenario | A `siswa` user (`siswa1@smp.belajar.id`) attempts to query peer student document `students/std-2` or a `guru` attempts to update `scores` after `reportCards/{id}.status == 'final'`. |

#### How It Was Fixed
Firestore rules enforce `isOwnStudentDoc(existing())` on `students`, `scores`, and `reportCards`, and lock `scores` mutations behind `!isReportCardFinalized(...)` unless the caller is `isSchoolAdmin(...)`. In the React client, unauthenticated sessions boot into public Tamu preview mode with no student profile loaded and all grading/admin workspaces gated behind verified Firebase Auth.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Client or direct SDK requests `getDoc(doc(db, 'students', 'std-2'))` as `siswa1@smp.belajar.id`. | Enters `match /students/{studentId}` `allow get` |
| 2 | `isSchoolMemberGet(existing().schoolId)` evaluates `false` (`role == 'siswa'` is excluded by `isStaffRoleUser()`), then `isOwnStudentDoc(existing())` compares `existing().studentEmail` (`siswa2@smp.belajar.id`) with `siswa1@smp.belajar.id`. | Check returns `false` -> **PERMISSION_DENIED** |
| 3 | Guru attempts `updateDoc` on `scores/{id}` linked to a `reportCards/{id}` with `status: 'final'`. | `isReportCardFinalized(...)` returns `true`, `isSchoolAdmin(...)` returns `false` -> **PERMISSION_DENIED** |

#### Conclusion
**Fix Verified** - Cross-student reads and post-finalization score modifications are rejected server-side by Firestore Security Rules and gated client-side in React.

### Spreadsheet Formula & Malicious URL Neutralization
| Field | Value |
|---|---|
| Issue Type | Spreadsheet Formula Injection & Unsafe External URL Rendering |
| Impact | Medium |
| Affected File | `src/utils/excelHelper.ts`, `src/utils/gradingExport.ts`, `src/utils/googleDrive.ts` |
| Test Scenario | Exporting a student name or note containing `=cmd\|'/C calc'!A0` to Excel/CSV, or supplying `javascript:alert(1)` / `data:image/svg+xml,...` in school logo or Drive material links. |

#### How It Was Fixed
All CSV and Excel export helpers pass text cells through `sanitizeSpreadsheetCell()`, prepending a single quote (`'`) to values starting with `=`, `+`, `-`, `@`, `\t`, or `\r`. All URL and image sinks pass through `sanitizeExternalUrl()` (strict `https:` host allowlist) or `sanitizeImageUrl()` (`https:` and raster `data:image/png|jpeg|webp` only).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Payload `=cmd\|'/C calc'!A0` is passed to `sanitizeSpreadsheetCell()` during export. | Leading `=` detected and escaped to `'=cmd\|'/C calc'!A0` |
| 2 | Payload `javascript:alert(1)` or `data:image/svg+xml,<svg...>` is passed to `sanitizeExternalUrl()` or `sanitizeImageUrl()`. | Scheme/MIME validation rejects input and returns `''` |
| 3 | Final UI link and exported file are produced. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Formula payloads are neutralized before export and unsafe URLs/SVGs are stripped before rendering.
