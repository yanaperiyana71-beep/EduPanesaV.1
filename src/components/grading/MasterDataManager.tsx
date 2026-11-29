import React, { useState } from 'react';
import {
  Building2,
  Calendar,
  BookOpen,
  Users,
  UserCheck,
  Plus,
  Pencil,
  Trash2,
  Save,
  Upload,
  CheckCircle2,
  ShieldAlert,
  Search,
} from 'lucide-react';
import {
  AcademicYear,
  ClassRoom,
  GradingRole,
  GradingSubSection,
  School,
  Semester,
  StudentRecord,
  SubjectRecord,
  TeacherRecord,
} from '../../types/grading';
import {
  checkDuplicateNisn,
  removeDocumentById,
  saveAcademicYear,
  saveClassRoom,
  saveSemester,
  saveStaffRegistryEntry,
  saveStudentRecord,
  saveSubjectRecord,
  saveTeacherRecord,
  updateSchoolProfile,
} from '../../services/firestoreGradingService';
import { sanitizeImageUrl } from '../../utils/googleDrive';

interface MasterDataManagerProps {
  section: Extract<
    GradingSubSection,
    'school' | 'years_semesters' | 'classes_subjects' | 'teachers' | 'students'
  >;
  school: School;
  academicYears: AcademicYear[];
  semesters: Semester[];
  classes: ClassRoom[];
  subjects: SubjectRecord[];
  teachers: TeacherRecord[];
  students: StudentRecord[];
  activeRole: GradingRole;
  onNotify: (type: 'success' | 'error', message: string) => void;
  onConfirmDelete: (title: string, message: string, onConfirm: () => Promise<void>) => void;
}

export const MasterDataManager: React.FC<MasterDataManagerProps> = ({
  section,
  school,
  academicYears,
  semesters,
  classes,
  subjects,
  teachers,
  students,
  activeRole,
  onNotify,
  onConfirmDelete,
}) => {
  const isAdmin = activeRole === 'admin';
  const staffUids = school.staffUids || [school.ownerUid];
  const staffEmails = school.staffEmails || [];

  // School form
  const [schoolForm, setSchoolForm] = useState<School>(school);
  const [savingSchool, setSavingSchool] = useState(false);

  React.useEffect(() => {
    setSchoolForm(school);
  }, [school]);

  // Academic Year & Semester state
  const [yearName, setYearName] = useState('');
  const [editingYearId, setEditingYearId] = useState<string | null>(null);
  const [semesterYearId, setSemesterYearId] = useState(academicYears[0]?.id || '');
  const [semesterType, setSemesterType] = useState<'Ganjil' | 'Genap'>('Ganjil');

  React.useEffect(() => {
    if (!semesterYearId && academicYears.length > 0) {
      setSemesterYearId(academicYears[0].id);
    }
  }, [academicYears, semesterYearId]);

  // Class & Subject state
  const [classNameInput, setClassNameInput] = useState('');
  const [classLevel, setClassLevel] = useState<'VII' | 'VIII' | 'IX'>('VII');
  const [classYearId, setClassYearId] = useState(academicYears[0]?.id || '');
  const [classTeacherId, setClassTeacherId] = useState('');
  const [editingClassId, setEditingClassId] = useState<string | null>(null);

  const [subjectCode, setSubjectCode] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [subjectCategory, setSubjectCategory] = useState('Umum');
  const [subjectKktp, setSubjectKktp] = useState('75');
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);

  // Teacher state
  const [teacherNip, setTeacherNip] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherRole, setTeacherRole] = useState<GradingRole>('guru');
  const [teacherSubjects, setTeacherSubjects] = useState<string[]>([]);
  const [teacherClasses, setTeacherClasses] = useState<string[]>([]);
  const [teacherHomeroomId, setTeacherHomeroomId] = useState('');
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);

  // Student state
  const [studentSearch, setStudentSearch] = useState('');
  const [studentFilterClass, setStudentFilterClass] = useState('all');
  const [studentNisn, setStudentNisn] = useState('');
  const [studentNis, setStudentNis] = useState('');
  const [studentName, setStudentName] = useState('');
  const [studentGender, setStudentGender] = useState<'L' | 'P'>('L');
  const [studentClassId, setStudentClassId] = useState(classes[0]?.id || '');
  const [studentParent, setStudentParent] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);

  React.useEffect(() => {
    if (!classYearId && academicYears.length > 0) setClassYearId(academicYears[0].id);
  }, [academicYears, classYearId]);

  React.useEffect(() => {
    if (!studentClassId && classes.length > 0) setStudentClassId(classes[0].id);
  }, [classes, studentClassId]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 220;
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/png', 0.85);
          if (dataUrl.length > 90000) {
            onNotify('error', 'Ukuran logo terlalu besar. Gunakan gambar beresolusi lebih kecil.');
            return;
          }
          setSchoolForm((prev) => ({ ...prev, logoUrl: dataUrl }));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!schoolForm.name.trim() || !schoolForm.npsn.trim() || !schoolForm.principalName.trim()) {
      onNotify('error', 'Nama Sekolah, NPSN, dan Kepala Sekolah wajib diisi.');
      return;
    }
    setSavingSchool(true);
    try {
      await updateSchoolProfile(schoolForm);
      onNotify('success', 'Identitas sekolah berhasil disimpan ke Cloud Firestore.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    } finally {
      setSavingSchool(false);
    }
  };

  const handleSaveYear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !yearName.trim()) return;
    const duplicate = academicYears.some(
      (y) => y.name.toLowerCase() === yearName.trim().toLowerCase() && y.id !== editingYearId
    );
    if (duplicate) {
      onNotify('error', 'Tahun pelajaran tersebut sudah terdaftar.');
      return;
    }
    const id = editingYearId || `ay-${Date.now()}`;
    try {
      await saveAcademicYear(
        {
          id,
          schoolId: school.id,
          schoolOwnerUid: school.ownerUid,
          staffUids,
          staffEmails,
          name: yearName.trim(),
          isActive: editingYearId
            ? academicYears.find((y) => y.id === editingYearId)?.isActive ?? false
            : academicYears.length === 0,
        },
        !editingYearId
      );
      setYearName('');
      setEditingYearId(null);
      onNotify('success', 'Data tahun pelajaran tersimpan.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleAddSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !semesterYearId) return;
    const duplicate = semesters.some(
      (s) => s.academicYearId === semesterYearId && s.name === semesterType
    );
    if (duplicate) {
      onNotify('error', `Semester ${semesterType} untuk tahun pelajaran tersebut sudah ada.`);
      return;
    }
    try {
      await saveSemester(
        {
          id: `sem-${semesterYearId}-${semesterType.toLowerCase()}-${Date.now().toString().slice(-4)}`,
          schoolId: school.id,
          schoolOwnerUid: school.ownerUid,
          staffUids,
          staffEmails,
          academicYearId: semesterYearId,
          name: semesterType,
          code: semesterType === 'Ganjil' ? 1 : 2,
          isActive: semesters.length === 0,
        },
        true
      );
      onNotify('success', `Semester ${semesterType} berhasil ditambahkan.`);
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !classNameInput.trim()) return;
    const duplicate = classes.some(
      (c) => c.name.toLowerCase() === classNameInput.trim().toLowerCase() && c.id !== editingClassId
    );
    if (duplicate) {
      onNotify('error', 'Nama kelas sudah ada.');
      return;
    }
    const wali = teachers.find((t) => t.id === classTeacherId);
    const id = editingClassId || `cls-${Date.now()}`;
    try {
      await saveClassRoom(
        {
          id,
          schoolId: school.id,
          schoolOwnerUid: school.ownerUid,
          staffUids,
          staffEmails,
          academicYearId: classYearId || academicYears[0]?.id || 'ay-2025-2026',
          name: classNameInput.trim(),
          level: classLevel,
          homeroomTeacherId: wali?.id || '',
          homeroomTeacherName: wali?.name || '',
          homeroomTeacherNip: wali?.nip || '',
        },
        !editingClassId
      );
      setClassNameInput('');
      setClassTeacherId('');
      setEditingClassId(null);
      onNotify('success', 'Data kelas berhasil disimpan.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !subjectCode.trim() || !subjectName.trim()) return;
    const kktpVal = Number(subjectKktp);
    if (Number.isNaN(kktpVal) || kktpVal < 0 || kktpVal > 100) {
      onNotify('error', 'KKTP harus bernilai antara 0 sampai 100.');
      return;
    }
    const duplicate = subjects.some(
      (s) => s.code.toLowerCase() === subjectCode.trim().toLowerCase() && s.id !== editingSubjectId
    );
    if (duplicate) {
      onNotify('error', 'Kode mata pelajaran sudah terdaftar.');
      return;
    }
    const id = editingSubjectId || `sbj-${Date.now()}`;
    try {
      await saveSubjectRecord(
        {
          id,
          schoolId: school.id,
          schoolOwnerUid: school.ownerUid,
          staffUids,
          staffEmails,
          code: subjectCode.trim().toUpperCase(),
          name: subjectName.trim(),
          category: subjectCategory,
          kktp: kktpVal,
          order: editingSubjectId
            ? subjects.find((s) => s.id === editingSubjectId)?.order ?? subjects.length + 1
            : subjects.length + 1,
        },
        !editingSubjectId
      );
      setSubjectCode('');
      setSubjectName('');
      setSubjectKktp('75');
      setEditingSubjectId(null);
      onNotify('success', 'Data mata pelajaran tersimpan.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !teacherNip.trim() || !teacherName.trim()) {
      onNotify('error', 'NIP dan Nama Guru wajib diisi.');
      return;
    }
    const id = editingTeacherId || `tch-${Date.now()}`;
    try {
      await saveTeacherRecord(
        {
          id,
          schoolId: school.id,
          schoolOwnerUid: school.ownerUid,
          staffUids,
          staffEmails,
          nip: teacherNip.trim(),
          name: teacherName.trim(),
          email: teacherEmail.trim(),
          role: teacherRole,
          subjectIds: teacherSubjects,
          classIds: teacherClasses,
          homeroomClassId: teacherHomeroomId,
          status: 'Aktif',
        },
        !editingTeacherId
      );
      if (teacherEmail.trim().includes('@')) {
        await saveStaffRegistryEntry(
          {
            schoolId: school.id,
            schoolOwnerUid: school.ownerUid,
            email: teacherEmail.trim().toLowerCase(),
            displayName: teacherName.trim(),
            nip: teacherNip.trim(),
            role: teacherRole,
            assignedClassIds: teacherClasses,
            assignedSubjectIds: teacherSubjects,
            homeroomClassId: teacherHomeroomId,
            status: 'Aktif',
          },
          school
        );
      }
      setTeacherNip('');
      setTeacherName('');
      setTeacherEmail('');
      setTeacherSubjects([]);
      setTeacherClasses([]);
      setTeacherHomeroomId('');
      setEditingTeacherId(null);
      onNotify(
        'success',
        teacherEmail.trim().includes('@')
          ? 'Data guru tersimpan & akun Google didaftarkan ke izin Masuk Staf.'
          : 'Data guru & penugasan tersimpan.'
      );
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !studentNisn.trim() || !studentName.trim() || !studentClassId) {
      onNotify('error', 'NISN, Nama Peserta Didik, dan Kelas wajib diisi.');
      return;
    }
    const isDuplicateLocal = students.some(
      (s) => s.nisn.trim() === studentNisn.trim() && s.id !== editingStudentId
    );
    const isDuplicateDb =
      isDuplicateLocal ||
      (await checkDuplicateNisn(school.id, studentNisn.trim(), editingStudentId || undefined));
    if (isDuplicateDb) {
      onNotify('error', `NISN ${studentNisn.trim()} sudah digunakan peserta didik lain.`);
      return;
    }

    const cleanStudentEmail = studentEmail.trim().toLowerCase();
    if (cleanStudentEmail && !cleanStudentEmail.includes('@')) {
      onNotify('error', 'Format email siswa tidak valid.');
      return;
    }

    const cls = classes.find((c) => c.id === studentClassId);
    const id = editingStudentId || `std-${Date.now()}`;
    try {
      await saveStudentRecord(
        {
          id,
          schoolId: school.id,
          schoolOwnerUid: school.ownerUid,
          staffUids,
          staffEmails,
          nisn: studentNisn.trim(),
          nis: studentNis.trim(),
          name: studentName.trim(),
          gender: studentGender,
          classId: studentClassId,
          className: cls?.name || '',
          parentName: studentParent.trim(),
          studentEmail: cleanStudentEmail || undefined,
          status: 'Aktif',
        },
        !editingStudentId
      );
      setStudentNisn('');
      setStudentNis('');
      setStudentName('');
      setStudentParent('');
      setStudentEmail('');
      setEditingStudentId(null);
      onNotify('success', 'Data peserta didik tersimpan di Cloud Firestore.');
    } catch (err) {
      onNotify('error', (err as Error).message);
    }
  };

  const ReadOnlyBanner = !isAdmin ? (
    <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-2.5">
      <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
      <span>Mode Hanya Lihat ({activeRole === 'guru' ? 'Guru' : 'Wali Kelas'}): Hanya Admin yang dapat menambah, mengubah, atau menghapus data master.</span>
    </div>
  ) : null;

  if (section === 'school') {
    return (
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden text-slate-800">
        <div className="bg-[#0f1f3d] px-6 py-4 flex items-center justify-between border-b-2 border-amber-400">
          <div className="flex items-center gap-3 text-white">
            <Building2 className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold">1. Data Identitas Sekolah & Kop Rapor</h2>
              <p className="text-xs text-slate-300">Digunakan otomatis pada header PDF, Excel, Leger, dan Rapor Resmi</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveSchool} className="p-6 space-y-5">
          {ReadOnlyBanner}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#0f1f3d] mb-1">Nama Sekolah *</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={schoolForm.name}
                  onChange={(e) => setSchoolForm({ ...schoolForm, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-400 focus:border-[#0f1f3d] outline-none disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0f1f3d] mb-1">NPSN *</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={schoolForm.npsn}
                  onChange={(e) => setSchoolForm({ ...schoolForm, npsn: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-400 outline-none disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0f1f3d] mb-1">Telepon</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={schoolForm.phone || ''}
                  onChange={(e) => setSchoolForm({ ...schoolForm, phone: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-400 outline-none disabled:bg-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#0f1f3d] mb-1">Alamat Lengkap</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={schoolForm.address || ''}
                  onChange={(e) => setSchoolForm({ ...schoolForm, address: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-400 outline-none disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0f1f3d] mb-1">Kabupaten / Kota</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={schoolForm.district || ''}
                  onChange={(e) => setSchoolForm({ ...schoolForm, district: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-400 outline-none disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0f1f3d] mb-1">Provinsi</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={schoolForm.province || ''}
                  onChange={(e) => setSchoolForm({ ...schoolForm, province: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-400 outline-none disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0f1f3d] mb-1">Nama Kepala Sekolah *</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={schoolForm.principalName}
                  onChange={(e) => setSchoolForm({ ...schoolForm, principalName: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-400 outline-none disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0f1f3d] mb-1">NIP Kepala Sekolah</label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={schoolForm.principalNip || ''}
                  onChange={(e) => setSchoolForm({ ...schoolForm, principalNip: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-400 outline-none disabled:bg-slate-100"
                />
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-28 h-28 rounded-2xl bg-white border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden">
                {sanitizeImageUrl(schoolForm.logoUrl) ? (
                  <img
                    src={sanitizeImageUrl(schoolForm.logoUrl)}
                    alt="Logo Sekolah"
                    className="w-full h-full object-contain p-2"
                  />
                ) : (
                  <Building2 className="w-10 h-10 text-slate-300" />
                )}
              </div>
              <div>
                <div className="text-xs font-bold text-[#0f1f3d]">Logo Sekolah (Kop Cetak)</div>
                <p className="text-[11px] text-slate-500 mt-0.5">Format PNG / JPG otomatis dikompresi</p>
              </div>
              {isAdmin && (
                <label className="cursor-pointer px-4 py-2 rounded-xl bg-[#0f1f3d] hover:bg-[#1a3366] text-white text-xs font-bold flex items-center gap-2 transition-colors">
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>Unggah Logo</span>
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
              )}
            </div>
          </div>

          {isAdmin && (
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="submit"
                disabled={savingSchool}
                className="px-5 py-2.5 rounded-xl bg-[#0f1f3d] hover:bg-[#172e59] text-white text-xs font-bold flex items-center gap-2 shadow-sm disabled:opacity-60"
              >
                <Save className="w-4 h-4 text-amber-400" />
                <span>{savingSchool ? 'Menyimpan...' : 'Simpan Identitas Sekolah'}</span>
              </button>
            </div>
          )}
        </form>
      </div>
    );
  }

  if (section === 'years_semesters') {
    return (
      <div className="space-y-6 text-slate-800">
        {ReadOnlyBanner}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Tahun Pelajaran */}
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
            <div className="bg-[#0f1f3d] px-5 py-3.5 border-b-2 border-amber-400 flex items-center gap-2.5 text-white">
              <Calendar className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold">2. Data Tahun Pelajaran</h3>
            </div>
            <div className="p-5 space-y-4">
              {isAdmin && (
                <form onSubmit={handleSaveYear} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Contoh: 2026/2027"
                    value={yearName}
                    onChange={(e) => setYearName(e.target.value)}
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-amber-400 outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#0f1f3d] text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5 text-amber-400" />
                    <span>{editingYearId ? 'Simpan' : 'Tambah'}</span>
                  </button>
                </form>
              )}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {academicYears.map((y) => (
                  <div key={y.id} className="px-4 py-3 flex items-center justify-between bg-white hover:bg-slate-50">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-bold text-[#0f1f3d]">{y.name}</span>
                      {y.isActive && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          Aktif
                        </span>
                      )}
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1.5">
                        {!y.isActive && (
                          <button
                            onClick={() => saveAcademicYear({ ...y, isActive: true }, false)}
                            className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 text-[11px] font-bold hover:bg-amber-200"
                          >
                            Aktifkan
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setEditingYearId(y.id);
                            setYearName(y.name);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#0f1f3d] hover:bg-slate-100"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() =>
                            onConfirmDelete('Hapus Tahun Pelajaran', `Hapus tahun pelajaran ${y.name}?`, async () => {
                              await removeDocumentById('academicYears', y.id);
                              onNotify('success', 'Tahun pelajaran dihapus.');
                            })
                          }
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Semester Ganjil & Genap */}
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
            <div className="bg-[#0f1f3d] px-5 py-3.5 border-b-2 border-amber-400 flex items-center gap-2.5 text-white">
              <CheckCircle2 className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold">3. Data Semester Ganjil & Genap</h3>
            </div>
            <div className="p-5 space-y-4">
              {isAdmin && (
                <form onSubmit={handleAddSemester} className="grid grid-cols-3 gap-2">
                  <select
                    value={semesterYearId}
                    onChange={(e) => setSemesterYearId(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                  >
                    {academicYears.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={semesterType}
                    onChange={(e) => setSemesterType(e.target.value as 'Ganjil' | 'Genap')}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                  >
                    <option value="Ganjil">Semester Ganjil</option>
                    <option value="Genap">Semester Genap</option>
                  </select>
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-[#0f1f3d] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5 text-amber-400" />
                    <span>Tambah</span>
                  </button>
                </form>
              )}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {semesters.map((s) => {
                  const yearObj = academicYears.find((y) => y.id === s.academicYearId);
                  return (
                    <div key={s.id} className="px-4 py-3 flex items-center justify-between bg-white hover:bg-slate-50">
                      <div>
                        <span className="text-sm font-bold text-[#0f1f3d]">
                          Semester {s.name} ({s.code})
                        </span>
                        <span className="ml-2 text-xs text-slate-500">TP {yearObj?.name || '-'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {s.isActive ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Aktif
                          </span>
                        ) : (
                          isAdmin && (
                            <button
                              onClick={() => saveSemester({ ...s, isActive: true }, false)}
                              className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 text-[11px] font-bold hover:bg-amber-200"
                            >
                              Aktifkan
                            </button>
                          )
                        )}
                        {isAdmin && (
                          <button
                            onClick={() =>
                              onConfirmDelete('Hapus Semester', `Hapus Semester ${s.name}?`, async () => {
                                await removeDocumentById('semesters', s.id);
                                onNotify('success', 'Semester dihapus.');
                              })
                            }
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'classes_subjects') {
    return (
      <div className="space-y-6 text-slate-800">
        {ReadOnlyBanner}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Classes VII, VIII, IX */}
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
            <div className="bg-[#0f1f3d] px-5 py-3.5 border-b-2 border-amber-400 flex items-center gap-2.5 text-white">
              <Users className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold">4. Data Kelas VII, VIII & IX</h3>
            </div>
            <div className="p-5 space-y-4">
              {isAdmin && (
                <form onSubmit={handleSaveClass} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <select
                    value={classLevel}
                    onChange={(e) => setClassLevel(e.target.value as 'VII' | 'VIII' | 'IX')}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                  >
                    <option value="VII">Kelas VII</option>
                    <option value="VIII">Kelas VIII</option>
                    <option value="IX">Kelas IX</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Nama (mis. VII-B)"
                    value={classNameInput}
                    onChange={(e) => setClassNameInput(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                  />
                  <select
                    value={classTeacherId}
                    onChange={(e) => setClassTeacherId(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                  >
                    <option value="">Pilih Wali Kelas</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-[#0f1f3d] text-white text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5 text-amber-400" />
                    <span>{editingClassId ? 'Update' : 'Tambah'}</span>
                  </button>
                </form>
              )}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden max-h-[380px] overflow-y-auto">
                {classes.map((c) => (
                  <div key={c.id} className="px-4 py-3 flex items-center justify-between hover:bg-slate-50">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-[#0f1f3d] text-amber-300 text-[10px] font-bold">
                          {c.level}
                        </span>
                        <span className="text-sm font-bold text-[#0f1f3d]">{c.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Wali Kelas: {c.homeroomTeacherName || 'Belum ditentukan'}
                      </div>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditingClassId(c.id);
                            setClassLevel(c.level);
                            setClassNameInput(c.name);
                            setClassTeacherId(c.homeroomTeacherId || '');
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() =>
                            onConfirmDelete('Hapus Kelas', `Hapus kelas ${c.name}?`, async () => {
                              await removeDocumentById('classes', c.id);
                              onNotify('success', 'Kelas dihapus.');
                            })
                          }
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Mata Pelajaran */}
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
            <div className="bg-[#0f1f3d] px-5 py-3.5 border-b-2 border-amber-400 flex items-center gap-2.5 text-white">
              <BookOpen className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold">5. Data Mata Pelajaran</h3>
            </div>
            <div className="p-5 space-y-4">
              {isAdmin && (
                <form onSubmit={handleSaveSubject} className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <input
                    type="text"
                    placeholder="Kode (MAT)"
                    value={subjectCode}
                    onChange={(e) => setSubjectCode(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Nama Mapel"
                    value={subjectName}
                    onChange={(e) => setSubjectName(e.target.value)}
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="KKTP"
                    value={subjectKktp}
                    onChange={(e) => setSubjectKktp(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-[#0f1f3d] text-white text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5 text-amber-400" />
                    <span>{editingSubjectId ? 'Update' : 'Tambah'}</span>
                  </button>
                </form>
              )}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden max-h-[380px] overflow-y-auto">
                {subjects.map((s) => (
                  <div key={s.id} className="px-4 py-2.5 flex items-center justify-between hover:bg-slate-50">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-mono text-[10px] font-bold">
                          {s.code}
                        </span>
                        <span className="text-xs font-bold text-[#0f1f3d]">{s.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">KKTP: {s.kktp}</div>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditingSubjectId(s.id);
                            setSubjectCode(s.code);
                            setSubjectName(s.name);
                            setSubjectCategory(s.category || 'Umum');
                            setSubjectKktp(String(s.kktp));
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() =>
                            onConfirmDelete('Hapus Mata Pelajaran', `Hapus ${s.name}?`, async () => {
                              await removeDocumentById('subjects', s.id);
                              onNotify('success', 'Mata pelajaran dihapus.');
                            })
                          }
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'teachers') {
    const toggleItem = (list: string[], id: string, setter: (next: string[]) => void) => {
      setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
    };

    return (
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden text-slate-800">
        <div className="bg-[#0f1f3d] px-6 py-4 border-b-2 border-amber-400 flex items-center gap-3 text-white">
          <UserCheck className="w-5 h-5 text-amber-400" />
          <div>
            <h2 className="text-base font-bold">6. Data Guru Mata Pelajaran & Penugasan Akses</h2>
            <p className="text-xs text-slate-300">Atur guru pengampu mata pelajaran, kelas tugas, dan Wali Kelas</p>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {ReadOnlyBanner}
          {isAdmin && (
            <form onSubmit={handleSaveTeacher} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  placeholder="NIP / NUPTK *"
                  value={teacherNip}
                  onChange={(e) => setTeacherNip(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                />
                <input
                  type="text"
                  placeholder="Nama Lengkap & Gelar *"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                />
                <input
                  type="email"
                  placeholder="Email Akun Belajar / Google"
                  value={teacherEmail}
                  onChange={(e) => setTeacherEmail(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                />
                <select
                  value={teacherRole}
                  onChange={(e) => setTeacherRole(e.target.value as GradingRole)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                >
                  <option value="guru">Peran: Guru Mapel</option>
                  <option value="wali_kelas">Peran: Wali Kelas</option>
                  <option value="admin">Peran: Admin</option>
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <div className="text-[11px] font-bold text-[#0f1f3d] mb-1.5">Mata Pelajaran Diampu:</div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 bg-white rounded-xl border border-slate-200">
                    {subjects.map((sbj) => (
                      <button
                        type="button"
                        key={sbj.id}
                        onClick={() => toggleItem(teacherSubjects, sbj.id, setTeacherSubjects)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                          teacherSubjects.includes(sbj.id)
                            ? 'bg-[#0f1f3d] text-amber-300 border-[#0f1f3d]'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {sbj.code}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-[#0f1f3d] mb-1.5">Kelas Diajar:</div>
                  <div className="flex flex-wrap gap-1.5 p-2 bg-white rounded-xl border border-slate-200">
                    {classes.map((cls) => (
                      <button
                        type="button"
                        key={cls.id}
                        onClick={() => toggleItem(teacherClasses, cls.id, setTeacherClasses)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                          teacherClasses.includes(cls.id)
                            ? 'bg-amber-500 text-white border-amber-600'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {cls.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-[#0f1f3d] mb-1.5">Wali Kelas Untuk:</div>
                  <select
                    value={teacherHomeroomId}
                    onChange={(e) => setTeacherHomeroomId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                  >
                    <option value="">-- Bukan Wali Kelas --</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        Kelas {cls.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                {editingTeacherId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTeacherId(null);
                      setTeacherNip('');
                      setTeacherName('');
                      setTeacherEmail('');
                      setTeacherSubjects([]);
                      setTeacherClasses([]);
                      setTeacherHomeroomId('');
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Batal
                  </button>
                )}
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0f1f3d] text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4 text-amber-400" />
                  <span>{editingTeacherId ? 'Simpan Perubahan Guru' : 'Tambah Guru'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#0f1f3d] text-white">
                <tr>
                  <th className="px-4 py-3">NIP</th>
                  <th className="px-4 py-3">Nama Guru</th>
                  <th className="px-4 py-3">Peran</th>
                  <th className="px-4 py-3">Mata Pelajaran</th>
                  <th className="px-4 py-3">Kelas Tugas</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teachers.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-slate-600">{t.nip}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#0f1f3d]">{t.name}</div>
                      {t.email && <div className="text-[11px] text-slate-500">{t.email}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[10px] uppercase">
                        {t.role.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(t.subjectIds || []).map((sid) => {
                          const sbj = subjects.find((s) => s.id === sid);
                          return (
                            <span key={sid} className="px-1.5 py-0.5 rounded bg-slate-100 text-[#0f1f3d] text-[10px] font-semibold">
                              {sbj?.code || sid}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {(t.classIds || [])
                        .map((cid) => classes.find((c) => c.id === cid)?.name || cid)
                        .join(', ') || '-'}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right space-x-1">
                        <button
                          onClick={() => {
                            setEditingTeacherId(t.id);
                            setTeacherNip(t.nip);
                            setTeacherName(t.name);
                            setTeacherEmail(t.email || '');
                            setTeacherRole(t.role);
                            setTeacherSubjects(t.subjectIds || []);
                            setTeacherClasses(t.classIds || []);
                            setTeacherHomeroomId(t.homeroomClassId || '');
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() =>
                            onConfirmDelete('Hapus Data Guru', `Hapus data guru ${t.name}?`, async () => {
                              await removeDocumentById('teachers', t.id);
                              onNotify('success', 'Data guru dihapus.');
                            })
                          }
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // section === 'students'
  const filteredStudents = students.filter((s) => {
    const matchClass = studentFilterClass === 'all' || s.classId === studentFilterClass;
    const q = studentSearch.trim().toLowerCase();
    const matchSearch =
      !q || s.name.toLowerCase().includes(q) || s.nisn.toLowerCase().includes(q);
    return matchClass && matchSearch;
  });

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden text-slate-800">
      <div className="bg-[#0f1f3d] px-6 py-4 border-b-2 border-amber-400 flex items-center justify-between text-white">
        <div className="flex items-center gap-3">
          <Users className="w-5 h-5 text-amber-400" />
          <div>
            <h2 className="text-base font-bold">7. Data Peserta Didik</h2>
            <p className="text-xs text-slate-300">Validasi NISN unik otomatis & pengelompokan kelas SMP</p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold">
          Total: {students.length} Siswa
        </span>
      </div>

      <div className="p-6 space-y-5">
        {ReadOnlyBanner}

        {isAdmin && (
          <form onSubmit={handleSaveStudent} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <input
              type="text"
              placeholder="NISN *"
              value={studentNisn}
              onChange={(e) => setStudentNisn(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
            />
            <input
              type="text"
              placeholder="NIS Sekolah"
              value={studentNis}
              onChange={(e) => setStudentNis(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
            />
            <input
              type="text"
              placeholder="Nama Lengkap Siswa *"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              className="lg:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
            />
            <select
              value={studentGender}
              onChange={(e) => setStudentGender(e.target.value as 'L' | 'P')}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
            >
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>
            <select
              value={studentClassId}
              onChange={(e) => setStudentClassId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  Kelas {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Nama Orang Tua / Wali"
              value={studentParent}
              onChange={(e) => setStudentParent(e.target.value)}
              className="lg:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
            />
            <input
              type="email"
              placeholder="Email Login Siswa (Opsional)"
              value={studentEmail}
              onChange={(e) => setStudentEmail(e.target.value)}
              className="lg:col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
            />
            <div className="lg:col-span-2 flex justify-end gap-2">
              {editingStudentId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingStudentId(null);
                    setStudentNisn('');
                    setStudentNis('');
                    setStudentName('');
                    setStudentParent('');
                    setStudentEmail('');
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                className="flex-1 px-4 py-2 rounded-xl bg-[#0f1f3d] text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>{editingStudentId ? 'Simpan Perubahan' : 'Tambah Siswa'}</span>
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Cari nama atau NISN siswa..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
          <select
            value={studentFilterClass}
            onChange={(e) => setStudentFilterClass(e.target.value)}
            className="w-full sm:w-48 px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
          >
            <option value="all">Semua Kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                Kelas {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#0f1f3d] text-white">
              <tr>
                <th className="px-3.5 py-3 text-center w-10">No</th>
                <th className="px-3.5 py-3">NISN</th>
                <th className="px-3.5 py-3">Nama Peserta Didik</th>
                <th className="px-3.5 py-3 text-center">L/P</th>
                <th className="px-3.5 py-3">Kelas</th>
                <th className="px-3.5 py-3">Orang Tua</th>
                {isAdmin && <th className="px-3.5 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.map((s, idx) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-3.5 py-2.5 text-center text-slate-500">{idx + 1}</td>
                  <td className="px-3.5 py-2.5 font-mono text-slate-700">{s.nisn}</td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-bold text-[#0f1f3d]">{s.name}</div>
                    {s.studentEmail && (
                      <div className="text-[11px] font-mono text-slate-500">{s.studentEmail}</div>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-center">{s.gender}</td>
                  <td className="px-3.5 py-2.5">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-[#0f1f3d] font-bold text-[11px]">
                      {classes.find((c) => c.id === s.classId)?.name || s.className || '-'}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-600">{s.parentName || '-'}</td>
                  {isAdmin && (
                    <td className="px-3.5 py-2.5 text-right space-x-1">
                      <button
                        onClick={() => {
                          setEditingStudentId(s.id);
                          setStudentNisn(s.nisn);
                          setStudentNis(s.nis || '');
                          setStudentName(s.name);
                          setStudentGender(s.gender);
                          setStudentClassId(s.classId);
                          setStudentParent(s.parentName || '');
                          setStudentEmail(s.studentEmail || '');
                        }}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          onConfirmDelete('Hapus Peserta Didik', `Hapus data siswa ${s.name}?`, async () => {
                            await removeDocumentById('students', s.id);
                            onNotify('success', 'Peserta didik dihapus.');
                          })
                        }
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {filteredStudents.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    Tidak ada peserta didik sesuai filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
