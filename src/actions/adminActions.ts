'use server';

import dbConnect from '@/lib/db';
import Teacher from '@/models/Teacher';
import Student from '@/models/Student';
import Attendance from '@/models/Attendance';
import Grade from '@/models/Grade';
import Journal from '@/models/Journal';
import JournalHeader from '@/models/JournalHeader';
import Feedback from '@/models/Feedback';
import AdminUser from '@/models/AdminUser';
import School from '@/models/School';
import { cookies } from 'next/headers';
import { signSession, verifySession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { hashPassword } from '@/lib/password';
import { isRedirectError, escapeRegExp } from '@/lib/utils';

/**
 * Memverifikasi halaman admin secara sinkronus sebelum render halaman berlanjut.
 */
export async function verifyAdminPage() {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get('session')?.value;
  if (!sessionToken) {
    redirect('/sign-in?clear=1');
  }
  const session = await verifySession(sessionToken);
  if (!session || !session.userId || !session.isAdmin) {
    redirect('/');
  }
}

/**
 * Memastikan request dikirim oleh administrator yang sah.
 */
async function requireAdminAuth() {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get('session')?.value;
  if (!sessionToken) {
    redirect('/sign-in?clear=1');
  }
  const session = await verifySession(sessionToken);
  if (!session || !session.userId || !session.isAdmin) {
    redirect('/');
  }
  return session.userId;
}

/**
 * Mendapatkan seluruh data statistik sistem untuk dashboard admin.
 */
export async function getAdminStats() {
  try {
    await dbConnect();
    await requireAdminAuth();

    // 1. Dapatkan semua email admin agar tidak terhitung sebagai guru/wali kelas
    const adminUsers = await AdminUser.find({}).lean();
    const adminEmails = adminUsers.map((a) => (a.username || '').toLowerCase().trim());
    const adminEmailSet = new Set(adminEmails);

    // 2. Dapatkan guru reguler (non-admin)
    const allTeachers = await Teacher.find({}).sort({ name: 1 }).lean();
    const teachers = allTeachers.filter(
      (t) => !adminEmailSet.has((t.email || '').toLowerCase().trim())
    );

    const validTeacherIdStrs = teachers.map((t) => t._id.toString());
    const teacherMap = new Map(teachers.map((t) => [t._id.toString(), t]));

    // 3. Hitung total data dasar
    const teacherCount = teachers.length;
    const schoolCount = await School.countDocuments();

    // 4. Fetch data agregat secara paralel untuk seluruh guru
    const [
      allStudents,
      allJournals,
      allAttendances,
      allGrades,
      allFeedbacks,
    ] = await Promise.all([
      Student.find({ teacherId: { $in: validTeacherIdStrs } }, { _id: 1, teacherId: 1, className: 1, name: 1, createdAt: 1 }).lean(),
      Journal.find({ teacherId: { $in: validTeacherIdStrs } }, { _id: 1, teacherId: 1, className: 1, createdAt: 1, updatedAt: 1, subject: 1, material: 1, date: 1 }).lean(),
      Attendance.find({ teacherId: { $in: validTeacherIdStrs } }, { _id: 1, teacherId: 1, studentId: 1, status: 1, date: 1, createdAt: 1 }).lean(),
      Grade.find({ teacherId: { $in: validTeacherIdStrs } }, { _id: 1, teacherId: 1, studentId: 1, subject: 1, category: 1, score: 1, date: 1, createdAt: 1 }).lean(),
      Feedback.find({ teacherId: { $in: validTeacherIdStrs } }, { _id: 1, teacherId: 1, className: 1, category: 1, subject: 1, createdAt: 1 }).lean(),
    ]);

    const studentCount = allStudents.length;
    const totalJournalCount = allJournals.length;
    const totalGradeCount = allGrades.length;

    // Presensi Sistem
    let totalHadir = 0;
    let totalSakit = 0;
    let totalIzin = 0;
    let totalAlfa = 0;

    allAttendances.forEach((att) => {
      if (att.status === 'Hadir') totalHadir++;
      else if (att.status === 'Sakit') totalSakit++;
      else if (att.status === 'Izin') totalIzin++;
      else if (att.status === 'Alfa') totalAlfa++;
    });

    const totalAttendanceRecords = totalHadir + totalSakit + totalIzin + totalAlfa;
    const attendanceBreakdown = {
      hadir: totalHadir,
      sakit: totalSakit,
      izin: totalIzin,
      alfa: totalAlfa,
      total: totalAttendanceRecords,
      hadirPct: totalAttendanceRecords > 0 ? Math.round((totalHadir / totalAttendanceRecords) * 100) : 0,
      sakitPct: totalAttendanceRecords > 0 ? Math.round((totalSakit / totalAttendanceRecords) * 100) : 0,
      izinPct: totalAttendanceRecords > 0 ? Math.round((totalIzin / totalAttendanceRecords) * 100) : 0,
      alfaPct: totalAttendanceRecords > 0 ? Math.round((totalAlfa / totalAttendanceRecords) * 100) : 0,
    };

    // Indeks global siswa untuk resolusi kelas & nama siswa pada aktivitas
    const studentInfoMap = new Map<string, { name: string; className: string }>();
    allStudents.forEach((s) => {
      studentInfoMap.set(s._id.toString(), {
        name: s.name || 'Siswa',
        className: s.className || '-',
      });
    });

    const getDayKey = (d: Date) =>
      `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

    const toValidDate = (value?: Date | string | null): Date | null => {
      if (!value) return null;
      const d = new Date(value);
      return Number.isNaN(d.getTime()) ? null : d;
    };

    type RecentActivityItem = {
      id: string;
      type: 'jurnal' | 'presensi' | 'nilai' | 'siswa' | 'feedback' | 'login';
      teacherName: string;
      schoolName: string;
      className: string;
      title: string;
      description: string;
      date: string;
    };

    const recentActivitiesList: RecentActivityItem[] = [];

    // 1. Aktivitas Jurnal KBM
    allJournals.forEach((j) => {
      const t = teacherMap.get(j.teacherId);
      if (!t) return;
      const ts = toValidDate(j.createdAt) || toValidDate(j.date);
      if (!ts) return;
      recentActivitiesList.push({
        id: `jurnal-${j._id.toString()}`,
        type: 'jurnal',
        teacherName: t.name || 'Wali Kelas',
        schoolName: t.schoolName || '-',
        className: j.className || t.className || '-',
        title: j.subject || 'Jurnal KBM',
        description: j.material || '-',
        date: ts.toISOString(),
      });
    });

    // 2. Aktivitas Presensi Siswa (dikelompokkan per guru, kelas, dan tanggal)
    const attendanceGroups = new Map<
      string,
      {
        teacherId: string;
        className: string;
        latestAt: Date;
        total: number;
        hadir: number;
        sakit: number;
        izin: number;
        alfa: number;
      }
    >();

    allAttendances.forEach((att) => {
      const t = teacherMap.get(att.teacherId);
      if (!t) return;
      const ts = toValidDate(att.createdAt) || toValidDate(att.date);
      if (!ts) return;
      const sInfo = att.studentId ? studentInfoMap.get(att.studentId.toString()) : undefined;
      const cls = sInfo?.className || t.className || '-';
      const dayKey = getDayKey(toValidDate(att.date) || ts);
      const groupKey = `${att.teacherId}|${cls}|${dayKey}`;

      const curr = attendanceGroups.get(groupKey) || {
        teacherId: att.teacherId,
        className: cls,
        latestAt: ts,
        total: 0,
        hadir: 0,
        sakit: 0,
        izin: 0,
        alfa: 0,
      };
      if (ts.getTime() > curr.latestAt.getTime()) curr.latestAt = ts;
      curr.total += 1;
      if (att.status === 'Hadir') curr.hadir += 1;
      else if (att.status === 'Sakit') curr.sakit += 1;
      else if (att.status === 'Izin') curr.izin += 1;
      else if (att.status === 'Alfa') curr.alfa += 1;
      attendanceGroups.set(groupKey, curr);
    });

    attendanceGroups.forEach((group, key) => {
      const t = teacherMap.get(group.teacherId);
      if (!t) return;
      const parts: string[] = [];
      if (group.hadir > 0) parts.push(`${group.hadir} Hadir`);
      if (group.sakit > 0) parts.push(`${group.sakit} Sakit`);
      if (group.izin > 0) parts.push(`${group.izin} Izin`);
      if (group.alfa > 0) parts.push(`${group.alfa} Alfa`);
      recentActivitiesList.push({
        id: `presensi-${key}`,
        type: 'presensi',
        teacherName: t.name || 'Wali Kelas',
        schoolName: t.schoolName || '-',
        className: group.className,
        title: `Presensi ${group.total} Siswa`,
        description: parts.length > 0 ? parts.join(', ') : 'Rekap kehadiran siswa',
        date: group.latestAt.toISOString(),
      });
    });

    // 3. Aktivitas Input Nilai (dikelompokkan per guru, kelas, mapel, kategori, dan hari input)
    const gradeGroups = new Map<
      string,
      {
        teacherId: string;
        className: string;
        subject: string;
        category: string;
        latestAt: Date;
        count: number;
        scoreSum: number;
        sampleStudentName: string;
        sampleScore: number;
      }
    >();

    allGrades.forEach((g) => {
      const t = teacherMap.get(g.teacherId);
      if (!t) return;
      const ts = toValidDate(g.createdAt) || toValidDate(g.date);
      if (!ts) return;
      const sInfo = g.studentId ? studentInfoMap.get(g.studentId.toString()) : undefined;
      const cls = sInfo?.className || t.className || '-';
      const subject = g.subject || 'Mata Pelajaran';
      const category = g.category || 'Nilai';
      const dayKey = getDayKey(ts);
      const groupKey = `${g.teacherId}|${cls}|${subject}|${category}|${dayKey}`;

      const curr = gradeGroups.get(groupKey);
      if (!curr) {
        gradeGroups.set(groupKey, {
          teacherId: g.teacherId,
          className: cls,
          subject,
          category,
          latestAt: ts,
          count: 1,
          scoreSum: Number(g.score) || 0,
          sampleStudentName: sInfo?.name || 'Siswa',
          sampleScore: Number(g.score) || 0,
        });
      } else {
        if (ts.getTime() > curr.latestAt.getTime()) {
          curr.latestAt = ts;
          curr.sampleStudentName = sInfo?.name || curr.sampleStudentName;
          curr.sampleScore = Number(g.score) || 0;
        }
        curr.count += 1;
        curr.scoreSum += Number(g.score) || 0;
      }
    });

    gradeGroups.forEach((group, key) => {
      const t = teacherMap.get(group.teacherId);
      if (!t) return;
      const avgScore = Math.round(group.scoreSum / group.count);
      recentActivitiesList.push({
        id: `nilai-${key}`,
        type: 'nilai',
        teacherName: t.name || 'Wali Kelas',
        schoolName: t.schoolName || '-',
        className: group.className,
        title: `${group.subject} (${group.category})`,
        description:
          group.count === 1
            ? `${group.sampleStudentName} — Nilai ${group.sampleScore}`
            : `Input nilai ${group.count} siswa (rata-rata ${avgScore})`,
        date: group.latestAt.toISOString(),
      });
    });

    // 4. Aktivitas Penambahan Data Siswa (dikelompokkan per guru, kelas, dan hari)
    const studentGroups = new Map<
      string,
      {
        teacherId: string;
        className: string;
        latestAt: Date;
        count: number;
        latestStudentName: string;
      }
    >();

    allStudents.forEach((s) => {
      const t = teacherMap.get(s.teacherId);
      if (!t) return;
      const ts = toValidDate(s.createdAt);
      if (!ts) return;
      const cls = s.className || t.className || '-';
      const dayKey = getDayKey(ts);
      const groupKey = `${s.teacherId}|${cls}|${dayKey}`;

      const curr = studentGroups.get(groupKey);
      if (!curr) {
        studentGroups.set(groupKey, {
          teacherId: s.teacherId,
          className: cls,
          latestAt: ts,
          count: 1,
          latestStudentName: s.name || 'Siswa',
        });
      } else {
        if (ts.getTime() > curr.latestAt.getTime()) {
          curr.latestAt = ts;
          curr.latestStudentName = s.name || curr.latestStudentName;
        }
        curr.count += 1;
      }
    });

    studentGroups.forEach((group, key) => {
      const t = teacherMap.get(group.teacherId);
      if (!t) return;
      recentActivitiesList.push({
        id: `siswa-${key}`,
        type: 'siswa',
        teacherName: t.name || 'Wali Kelas',
        schoolName: t.schoolName || '-',
        className: group.className,
        title: 'Data Siswa',
        description:
          group.count === 1
            ? `Menambahkan siswa ${group.latestStudentName}`
            : `Menambahkan ${group.count} siswa baru (${group.latestStudentName} dkk.)`,
        date: group.latestAt.toISOString(),
      });
    });

    // 5. Aktivitas Feedback / Masukan Guru
    allFeedbacks.forEach((fb) => {
      const t = teacherMap.get(fb.teacherId);
      if (!t) return;
      const ts = toValidDate(fb.createdAt);
      if (!ts) return;
      recentActivitiesList.push({
        id: `feedback-${fb._id.toString()}`,
        type: 'feedback',
        teacherName: t.name || 'Wali Kelas',
        schoolName: t.schoolName || '-',
        className: fb.className || t.className || '-',
        title: `Feedback (${fb.category || 'Masukan'})`,
        description: fb.subject || '-',
        date: ts.toISOString(),
      });
    });

    // 6. Aktivitas Login Terakhir Guru
    teachers.forEach((t) => {
      const loginDate = toValidDate(t.lastLoginAt);
      if (!loginDate) return;
      const teacherClasses = Array.isArray(t.classes) && t.classes.length > 0
        ? t.classes.filter(Boolean)
        : (t.className ? [t.className] : []);
      recentActivitiesList.push({
        id: `login-${t._id.toString()}`,
        type: 'login',
        teacherName: t.name || 'Wali Kelas',
        schoolName: t.schoolName || '-',
        className: t.className || teacherClasses[0] || '-',
        title: 'Login Sistem',
        description: `Masuk ke akun Smart Class${t.schoolName ? ` — ${t.schoolName}` : ''}`,
        date: loginDate.toISOString(),
      });
    });

    const recentActivities = recentActivitiesList
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 20);

    // Entri Jurnal Pembelajaran KBM Terkini (backward-compatible)
    const recentJournals = allJournals
      .slice()
      .sort((a, b) => {
        const ta = (toValidDate(a.createdAt) || toValidDate(a.date))?.getTime() || 0;
        const tb = (toValidDate(b.createdAt) || toValidDate(b.date))?.getTime() || 0;
        return tb - ta;
      })
      .slice(0, 6)
      .flatMap((j) => {
        const t = teacherMap.get(j.teacherId);
        if (!t) return [];
        return [{
          id: j._id.toString(),
          teacherName: t.name || 'Wali Kelas',
          schoolName: t.schoolName || '-',
          className: j.className || t.className || '-',
          subject: j.subject || 'Umum',
          material: j.material || '-',
          date: j.createdAt ? new Date(j.createdAt).toISOString() : new Date(j.date).toISOString(),
        }];
      });

    const teacherFeedbacksMap = new Map<string, typeof allFeedbacks>();
    allFeedbacks.forEach((f) => {
      const tId = f.teacherId;
      const list = teacherFeedbacksMap.get(tId) || [];
      list.push(f);
      teacherFeedbacksMap.set(tId, list);
    });

    // Pengelompokan Data Per Guru (In-Memory Indexing)
    const teacherStudentsMap = new Map<string, typeof allStudents>();
    allStudents.forEach((s) => {
      const tId = s.teacherId;
      const list = teacherStudentsMap.get(tId) || [];
      list.push(s);
      teacherStudentsMap.set(tId, list);
    });

    const teacherJournalsMap = new Map<string, typeof allJournals>();
    allJournals.forEach((j) => {
      const tId = j.teacherId;
      const list = teacherJournalsMap.get(tId) || [];
      list.push(j);
      teacherJournalsMap.set(tId, list);
    });

    const teacherAttendancesMap = new Map<string, typeof allAttendances>();
    allAttendances.forEach((a) => {
      const tId = a.teacherId;
      const list = teacherAttendancesMap.get(tId) || [];
      list.push(a);
      teacherAttendancesMap.set(tId, list);
    });

    const teacherGradesMap = new Map<string, typeof allGrades>();
    allGrades.forEach((g) => {
      const tId = g.teacherId;
      const list = teacherGradesMap.get(tId) || [];
      list.push(g);
      teacherGradesMap.set(tId, list);
    });

    // Olah statistik per guru
    const teacherStats = teachers.map((t) => {
      const teacherIdStr = t._id.toString();

      const teacherClasses = Array.isArray(t.classes) && t.classes.length > 0
        ? Array.from(new Set(t.classes.filter(Boolean)))
        : (t.className ? [t.className] : []);

      const tStudents = teacherStudentsMap.get(teacherIdStr) || [];
      const studentClassMap = new Map<string, string>();
      const studentCountByClass = new Map<string, number>();

      tStudents.forEach((s) => {
        const sId = s._id.toString();
        const cls = s.className || '-';
        studentClassMap.set(sId, cls);
        studentCountByClass.set(cls, (studentCountByClass.get(cls) || 0) + 1);
      });

      const tJournals = teacherJournalsMap.get(teacherIdStr) || [];
      const journalCountByClass = new Map<string, number>();
      tJournals.forEach((j) => {
        const cls = j.className || (teacherClasses[0] || '-');
        journalCountByClass.set(cls, (journalCountByClass.get(cls) || 0) + 1);
      });

      const allClasses = Array.from(
        new Set([
          ...teacherClasses,
          ...Array.from(studentCountByClass.keys()),
          ...Array.from(journalCountByClass.keys()),
        ])
      );

      const classStudentCounts = allClasses.map((cls) => ({
        className: cls,
        count: studentCountByClass.get(cls) || 0,
      }));

      const tAttendances = teacherAttendancesMap.get(teacherIdStr) || [];
      const classAttMap = new Map<string, { total: number; hadir: number }>();
      let hadirAttendance = 0;

      tAttendances.forEach((att) => {
        if (att.status === 'Hadir') hadirAttendance++;
        const sId = att.studentId?.toString();
        const clsName = (sId ? studentClassMap.get(sId) : null) || teacherClasses[0] || '-';
        const curr = classAttMap.get(clsName) || { total: 0, hadir: 0 };
        curr.total += 1;
        if (att.status === 'Hadir') curr.hadir += 1;
        classAttMap.set(clsName, curr);
      });

      const totalAttendance = tAttendances.length;
      const attendanceRate = totalAttendance > 0 ? Math.round((hadirAttendance / totalAttendance) * 100) : 0;

      const classAttendanceRates = allClasses.map((cls) => {
        const data = classAttMap.get(cls);
        return {
          className: cls,
          rate: data && data.total > 0 ? Math.round((data.hadir / data.total) * 100) : null,
          total: data?.total || 0,
        };
      });

      const classJournalCounts = allClasses.map((cls) => ({
        className: cls,
        count: journalCountByClass.get(cls) || 0,
      }));
      const journalCount = tJournals.length;

      const tGrades = teacherGradesMap.get(teacherIdStr) || [];
      const gradeCount = tGrades.length;
      const gradeCountByClass = new Map<string, number>();
      tGrades.forEach((g) => {
        const sId = g.studentId?.toString();
        const cls = (sId ? studentClassMap.get(sId) : null) || teacherClasses[0] || '-';
        gradeCountByClass.set(cls, (gradeCountByClass.get(cls) || 0) + 1);
      });

      const classGradeCounts = allClasses.map((cls) => ({
        className: cls,
        count: gradeCountByClass.get(cls) || 0,
      }));

      let resolvedLastLogin = t.lastLoginAt ? new Date(t.lastLoginAt).toISOString() : null;
      let resolvedLastActive: Date | null = null;
      if (t.lastActiveAt) {
        const activeDate = toValidDate(t.lastActiveAt);
        const createdDate = toValidDate(t.createdAt);
        if (activeDate) {
          const isDistinctFromCreation =
            Boolean(t.lastLoginAt) ||
            !createdDate ||
            Math.abs(activeDate.getTime() - createdDate.getTime()) > 60 * 1000;
          if (isDistinctFromCreation) {
            resolvedLastActive = activeDate;
            if (!resolvedLastLogin) {
              resolvedLastLogin = activeDate.toISOString();
            }
          }
        }
      }

      // Hitung timestamp aktivitas terakhir guru dari seluruh sumber aktivitas
      let latestActivityMs = 0;
      const considerTimestamp = (value?: Date | string | null) => {
        const d = toValidDate(value);
        if (d && d.getTime() > latestActivityMs) {
          latestActivityMs = d.getTime();
        }
      };

      considerTimestamp(resolvedLastLogin);
      considerTimestamp(resolvedLastActive);
      tJournals.forEach((j) => {
        considerTimestamp(j.updatedAt);
        considerTimestamp(j.createdAt);
      });
      tAttendances.forEach((a) => considerTimestamp(a.createdAt));
      tGrades.forEach((g) => considerTimestamp(g.createdAt));
      tStudents.forEach((s) => considerTimestamp(s.createdAt));
      (teacherFeedbacksMap.get(teacherIdStr) || []).forEach((f) => considerTimestamp(f.createdAt));

      const lastActivityAt = latestActivityMs > 0 ? new Date(latestActivityMs).toISOString() : null;

      return {
        id: teacherIdStr,
        name: t.name,
        email: t.email,
        schoolName: t.schoolName || '-',
        className: t.className || (teacherClasses[0] || '-'),
        classes: teacherClasses,
        classStudentCounts,
        classAttendanceRates,
        classJournalCounts,
        classGradeCounts,
        studentCount: tStudents.length,
        journalCount,
        gradeCount,
        attendanceRate,
        totalAttendance,
        lastLoginAt: resolvedLastLogin,
        lastActivityAt,
        createdAt: t.createdAt ? new Date(t.createdAt).toISOString() : new Date().toISOString(),
      };
    }).sort((a, b) => {
      const timeA = a.lastActivityAt ? new Date(a.lastActivityAt).getTime() : 0;
      const timeB = b.lastActivityAt ? new Date(b.lastActivityAt).getTime() : 0;
      if (timeB !== timeA) return timeB - timeA;
      return a.name.localeCompare(b.name, 'id-ID');
    });

    // Hitung rata-rata tingkat kehadiran seluruh kelas
    const teachersWithAttendance = teacherStats.filter((t) => t.totalAttendance > 0);
    const overallAttendanceRate = teachersWithAttendance.length > 0
      ? Math.round(teachersWithAttendance.reduce((acc, curr) => acc + curr.attendanceRate, 0) / teachersWithAttendance.length)
      : 0;

    // Pre-bucket aktivitas harian (O(N)) untuk rentang 7 hari, minggu ini (Sen-Min), dan 30 hari
    const now = new Date();
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const toLocalDayKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const journalCountByDay = new Map<string, number>();
    for (const j of allJournals) {
      const ts = toValidDate(j.createdAt) || toValidDate(j.date);
      if (!ts) continue;
      const key = toLocalDayKey(ts);
      journalCountByDay.set(key, (journalCountByDay.get(key) || 0) + 1);
    }

    const attendanceCountByDay = new Map<string, number>();
    for (const a of allAttendances) {
      const ts = toValidDate(a.createdAt) || toValidDate(a.date);
      if (!ts) continue;
      const key = toLocalDayKey(ts);
      attendanceCountByDay.set(key, (attendanceCountByDay.get(key) || 0) + 1);
    }

    const gradeCountByDay = new Map<string, number>();
    for (const g of allGrades) {
      const ts = toValidDate(g.createdAt) || toValidDate(g.date);
      if (!ts) continue;
      const key = toLocalDayKey(ts);
      gradeCountByDay.set(key, (gradeCountByDay.get(key) || 0) + 1);
    }

    const studentCountByDay = new Map<string, number>();
    for (const s of allStudents) {
      const ts = toValidDate(s.createdAt);
      if (!ts) continue;
      const key = toLocalDayKey(ts);
      studentCountByDay.set(key, (studentCountByDay.get(key) || 0) + 1);
    }

    const loginCountByDay = new Map<string, number>();
    for (const tsStat of teacherStats) {
      const ts = toValidDate(tsStat.lastLoginAt);
      if (!ts) continue;
      const key = toLocalDayKey(ts);
      loginCountByDay.set(key, (loginCountByDay.get(key) || 0) + 1);
    }

    const buildDateList = (range: '7d' | 'week' | '30d'): Date[] => {
      const dates: Date[] = [];
      if (range === 'week') {
        const dayOfWeek = now.getDay(); // 0 = Min, 1 = Sen, ..., 6 = Sab
        const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        for (let i = 0; i < 7; i++) {
          dates.push(
            new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday + i)
          );
        }
      } else {
        const count = range === '30d' ? 30 : 7;
        for (let i = count - 1; i >= 0; i--) {
          dates.push(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i));
        }
      }
      return dates;
    };

    const buildActivitySeries = (range: '7d' | 'week' | '30d') =>
      buildDateList(range).map((d) => {
        const key = toLocalDayKey(d);
        const dayLabel = dayNames[d.getDay()];
        const dateStr = `${d.getDate()}/${d.getMonth() + 1}`;
        const jCount = journalCountByDay.get(key) || 0;
        const aCount = attendanceCountByDay.get(key) || 0;
        const gCount = gradeCountByDay.get(key) || 0;

        return {
          date: dateStr,
          day: dayLabel,
          fullLabel: `${dayLabel}, ${dateStr}`,
          jurnal: jCount,
          presensi: aCount,
          nilai: gCount,
          total: jCount + aCount + gCount,
        };
      });

    const buildUsageSeries = (range: '7d' | 'week' | '30d') =>
      buildDateList(range).map((d) => {
        const key = toLocalDayKey(d);
        const dayLabel = dayNames[d.getDay()];
        const dateStr = `${d.getDate()}/${d.getMonth() + 1}`;
        const lCount = loginCountByDay.get(key) || 0;
        const aCount = attendanceCountByDay.get(key) || 0;
        const sCount = studentCountByDay.get(key) || 0;

        return {
          date: dateStr,
          day: dayLabel,
          fullLabel: `${dayLabel}, ${dateStr}`,
          login: lCount,
          presensi: aCount,
          siswa: sCount,
          total: lCount + aCount + sCount,
        };
      });

    const activityTrendByRange = {
      '7d': buildActivitySeries('7d'),
      week: buildActivitySeries('week'),
      '30d': buildActivitySeries('30d'),
    };

    const usageTrendByRange = {
      '7d': buildUsageSeries('7d'),
      week: buildUsageSeries('week'),
      '30d': buildUsageSeries('30d'),
    };

    const activityTrend = activityTrendByRange['7d'];

    return {
      teacherCount,
      schoolCount,
      studentCount,
      totalJournalCount,
      totalGradeCount,
      overallAttendanceRate,
      attendanceBreakdown,
      recentJournals,
      recentActivities,
      teacherStats,
      activityTrend,
      activityTrendByRange,
      usageTrendByRange,
    };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    if (isRedirectError(error)) {
      throw error;
    }
    console.error('Error generating admin stats:', error);
    throw new Error(error.message || 'Gagal menghasilkan statistik admin.');
  }
}

/**
 * Mengambil daftar seluruh wali kelas.
 */
export async function getTeachers() {
  try {
    await dbConnect();
    await requireAdminAuth();

    // Dapatkan semua email admin
    const adminUsers = await AdminUser.find({}).lean();
    const adminEmails = adminUsers.map((a) => a.username);

    // Ambil guru reguler saja
    const teachers = await Teacher.find({ email: { $nin: adminEmails } }).sort({ name: 1 }).lean();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return teachers.map((t: any) => {
      let resolvedLastLogin = t.lastLoginAt ? new Date(t.lastLoginAt).toISOString() : null;
      if (!resolvedLastLogin && t.lastActiveAt && t.createdAt) {
        const diff = Math.abs(new Date(t.lastActiveAt).getTime() - new Date(t.createdAt).getTime());
        if (diff > 60 * 1000) {
          resolvedLastLogin = new Date(t.lastActiveAt).toISOString();
        }
      }

      const teacherClasses = t.classes && t.classes.length > 0
        ? t.classes
        : (t.className ? [t.className] : []);

      return {
        _id: t._id.toString(),
        name: t.name,
        email: t.email,
        schoolName: t.schoolName || '',
        className: t.className || (teacherClasses[0] || ''),
        classes: teacherClasses,
        role: t.role || 'Wali Kelas',
        isEmailVerified: Boolean(t.isEmailVerified),
        lastLoginAt: resolvedLastLogin,
        createdAt: t.createdAt ? new Date(t.createdAt).toISOString() : new Date().toISOString(),
      };
    }).sort((a, b) => {
      const timeA = a.lastLoginAt ? new Date(a.lastLoginAt).getTime() : 0;
      const timeB = b.lastLoginAt ? new Date(b.lastLoginAt).getTime() : 0;
      if (timeB !== timeA) return timeB - timeA;
      return a.name.localeCompare(b.name, 'id-ID');
    });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    if (isRedirectError(error)) {
      throw error;
    }
    console.error('Error fetching teachers:', error);
    throw new Error(error.message || 'Gagal mengambil data guru.');
  }
}

/**
 * Mengubah data profil wali kelas oleh admin.
 */
export async function updateTeacher(id: string, data: {
  name: string;
  email: string;
  schoolName?: string;
  className?: string;
  role?: 'Wali Kelas' | 'Kepala Sekolah';
  isEmailVerified?: boolean;
}) {
  try {
    await dbConnect();
    await requireAdminAuth();

    const { name, email, schoolName, className, role, isEmailVerified } = data;
    if (!name || !email) {
      throw new Error('Nama dan email wajib diisi.');
    }

    if (schoolName && schoolName.trim()) {
      await ensureSchoolExists(schoolName.trim());
    }

    const normalizedEmail = email.toLowerCase().trim();
    // Cek jika email dipakai guru lain
    const existing = await Teacher.findOne({ email: normalizedEmail, _id: { $ne: id } });
    if (existing) {
      throw new Error('Email sudah digunakan oleh guru lain.');
    }

    const parsedClasses = className
      ? Array.from(new Set(className.split(/[,/]/).map((s) => s.trim()).filter(Boolean)))
      : [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updateFields: any = {
      name: name.trim(),
      email: normalizedEmail,
      schoolName: schoolName?.trim(),
      className: parsedClasses[0] || className?.trim() || '',
      classes: parsedClasses.length > 0 ? parsedClasses : (className?.trim() ? [className.trim()] : []),
      role: role || 'Wali Kelas',
    };

    if (parsedClasses.length > 0) {
      updateFields.activeClass = parsedClasses[0];
    }

    if (typeof isEmailVerified === 'boolean') {
      updateFields.isEmailVerified = isEmailVerified;
      if (isEmailVerified) {
        updateFields.emailVerificationToken = undefined;
        updateFields.emailVerificationExpires = undefined;
      }
    }

    await Teacher.findByIdAndUpdate(id, updateFields);

    revalidatePath('/admin/sekolah');
    revalidatePath('/admin/guru');
    revalidatePath('/admin');

    return { success: true };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    if (isRedirectError(error)) {
      throw error;
    }
    console.error('Error updating teacher:', error);
    return { success: false, error: error.message || 'Gagal mengubah data guru.' };
  }
}

/**
 * Menghapus guru beserta seluruh data terkait (Siswa, Tabungan, Absensi, Nilai).
 */
export async function deleteTeacher(id: string) {
  try {
    await dbConnect();
    await requireAdminAuth();

    // Pastikan admin tidak menghapus dirinya sendiri jika sedang login
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get('session')?.value;
    if (sessionToken) {
      const session = await verifySession(sessionToken);
      if (session && session.userId === id) {
        throw new Error('Anda tidak dapat menghapus akun Anda sendiri saat sedang masuk.');
      }
    }

    // Lakukan cascade delete untuk seluruh data terkait guru ini
    await Teacher.findByIdAndDelete(id);
    await Student.deleteMany({ teacherId: id });
    await Attendance.deleteMany({ teacherId: id });
    await Grade.deleteMany({ teacherId: id });
    await Journal.deleteMany({ teacherId: id });
    await JournalHeader.deleteMany({ teacherId: id });

    revalidatePath('/admin/sekolah');
    revalidatePath('/admin/guru');
    revalidatePath('/admin');

    return { success: true };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    if (isRedirectError(error)) {
      throw error;
    }
    console.error('Error deleting teacher:', error);
    return { success: false, error: error.message || 'Gagal menghapus data guru.' };
  }
}

/**
 * Memastikan nama sekolah ada di koleksi Master Data Sekolah (School).
 * Jika belum ada, akan ditambahkan secara otomatis.
 */
export async function ensureSchoolExists(name: string) {
  if (!name || !name.trim()) return null;
  const trimmed = name.trim();
  const safePattern = escapeRegExp(trimmed);

  await dbConnect();

  const existing = await School.findOne({
    name: { $regex: new RegExp(`^${safePattern}$`, 'i') },
  });

  if (!existing) {
    try {
      const created = await School.create({ name: trimmed });
      return JSON.parse(JSON.stringify(created));
    // eslint-disable-next-line @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any
    } catch (error: any) {
      const found = await School.findOne({
        name: { $regex: new RegExp(`^${safePattern}$`, 'i') },
      });
      return found ? JSON.parse(JSON.stringify(found)) : null;
    }
  }

  return JSON.parse(JSON.stringify(existing));
}

/**
 * Mengambil daftar sekolah (Public - digunakan di Sign-Up & Admin).
 * Otomatis menyinkronkan data sekolah dari koleksi Teacher ke koleksi Master Data School.
 */
export async function getSchools() {
  try {
    await dbConnect();

    const adminUsers = await AdminUser.find({}).lean();
    const adminEmails = adminUsers.map((a) => (a.username || '').toLowerCase().trim());
    const adminEmailSet = new Set(adminEmails);

    const [schools, teachers] = await Promise.all([
      School.find({}).sort({ name: 1 }).lean(),
      Teacher.find({}, { _id: 1, email: 1, schoolName: 1 }).lean(),
    ]);

    const validTeachers = teachers.filter(
      (t) => !adminEmailSet.has((t.email || '').toLowerCase().trim())
    );
    const validTeacherIds = validTeachers.map((t) => t._id.toString());

    // Sync missing school names from teacher records if any
    const existingSchoolNamesLower = new Set(schools.map((s) => (s.name || '').toLowerCase().trim()));
    const teacherSchoolNames = Array.from(
      new Set(validTeachers.map((t) => t.schoolName).filter(Boolean))
    ) as string[];

    const missingSchools = teacherSchoolNames.filter(
      (name) => name.trim().length >= 2 && !existingSchoolNamesLower.has(name.trim().toLowerCase())
    );

    if (missingSchools.length > 0) {
      for (const missingName of missingSchools) {
        try {
          await School.create({ name: missingName.trim() });
          console.log(`[SYNC] Auto-created missing school: "${missingName}"`);
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch (err) {}
      }
      const updatedSchools = await School.find({}).sort({ name: 1 }).lean();
      schools.length = 0;
      schools.push(...updatedSchools);
    }

    const students = await Student.find({ teacherId: { $in: validTeacherIds } }, { teacherId: 1 }).lean();

    const teacherCountBySchool = new Map<string, number>();
    const teacherIdsBySchool = new Map<string, string[]>();

    validTeachers.forEach((t) => {
      if (t.schoolName) {
        const sName = t.schoolName.trim();
        teacherCountBySchool.set(sName, (teacherCountBySchool.get(sName) || 0) + 1);
        const ids = teacherIdsBySchool.get(sName) || [];
        ids.push(t._id.toString());
        teacherIdsBySchool.set(sName, ids);
      }
    });

    const studentCountByTeacher = new Map<string, number>();
    students.forEach((s) => {
      if (s.teacherId) {
        const tId = s.teacherId.toString();
        studentCountByTeacher.set(tId, (studentCountByTeacher.get(tId) || 0) + 1);
      }
    });

    const schoolsWithCount = schools.map((school) => {
      const sName = (school.name || '').trim();
      const teacherCount = teacherCountBySchool.get(sName) || 0;
      const tIds = teacherIdsBySchool.get(sName) || [];
      const studentCount = tIds.reduce((sum, tId) => sum + (studentCountByTeacher.get(tId) || 0), 0);

      return {
        ...school,
        _id: school._id.toString(),
        createdAt: school.createdAt ? new Date(school.createdAt).toISOString() : new Date().toISOString(),
        teacherCount,
        studentCount,
      };
    });

    return JSON.parse(JSON.stringify(schoolsWithCount));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    console.error('Error fetching schools:', error);
    return [];
  }
}

/**
 * Membuat Wali Kelas baru oleh Administrator.
 */
export async function createTeacher(data: {
  name: string;
  email: string;
  password?: string;
  schoolName: string;
  className: string;
  role?: 'Wali Kelas' | 'Kepala Sekolah';
}) {
  try {
    await dbConnect();
    await requireAdminAuth();

    const { name, email, password, schoolName, className, role } = data;
    if (!name || !email || !schoolName || !className) {
      throw new Error('Semua field wajib diisi.');
    }

    const trimmedSchool = schoolName.trim();
    await ensureSchoolExists(trimmedSchool);

    const normalizedEmail = email.toLowerCase().trim();
    
    // Cek duplikasi email
    const existing = await Teacher.findOne({ email: normalizedEmail });
    if (existing) {
      throw new Error('Email atau username sudah terdaftar.');
    }

    const rawPassword = password || 'Gurusmart123!';
    const hashedPassword = hashPassword(rawPassword);

    const parsedClasses = className
      ? Array.from(new Set(className.split(/[,/]/).map((s) => s.trim()).filter(Boolean)))
      : [];

    const newTeacher = new Teacher({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      schoolName: trimmedSchool,
      className: parsedClasses[0] || className.trim(),
      classes: parsedClasses.length > 0 ? parsedClasses : [className.trim()],
      activeClass: parsedClasses[0] || className.trim(),
      role: role || 'Wali Kelas',
    });

    await newTeacher.save();

    revalidatePath('/admin/sekolah');
    revalidatePath('/admin/guru');
    revalidatePath('/admin');

    return { 
      success: true, 
      teacher: {
        _id: newTeacher._id.toString(),
        name: newTeacher.name,
        email: newTeacher.email,
        schoolName: newTeacher.schoolName,
        className: newTeacher.className,
        classes: newTeacher.classes,
        role: newTeacher.role,
        isEmailVerified: Boolean(newTeacher.isEmailVerified),
        lastLoginAt: null,
        createdAt: newTeacher.createdAt.toISOString()
      } 
    };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    if (isRedirectError(error)) {
      throw error;
    }
    console.error('Error creating teacher:', error);
    return { success: false, error: error.message || 'Gagal menambahkan wali kelas.' };
  }
}

/**
 * Menambahkan sekolah baru ke dalam sistem.
 */
export async function addSchool(name: string) {
  try {
    await dbConnect();
    await requireAdminAuth();

    if (!name || !name.trim()) {
      throw new Error('Nama sekolah tidak boleh kosong.');
    }

    const trimmed = name.trim();
    // Case-insensitive check with safe regex pattern
    const safePattern = escapeRegExp(trimmed);
    const exists = await School.findOne({ name: { $regex: new RegExp(`^${safePattern}$`, 'i') } });
    if (exists) {
      throw new Error('Nama sekolah sudah terdaftar.');
    }

    const newSchool = await School.create({ name: trimmed });
    revalidatePath('/admin/sekolah');
    revalidatePath('/admin/guru');
    revalidatePath('/admin');
    return { success: true, school: JSON.parse(JSON.stringify(newSchool)) };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    if (isRedirectError(error)) {
      throw error;
    }
    console.error('Error adding school:', error);
    return { success: false, error: error.message || 'Gagal menambahkan sekolah.' };
  }
}

/**
 * Menghapus sekolah jika tidak digunakan oleh guru manapun.
 */
export async function deleteSchool(id: string) {
  try {
    await dbConnect();
    await requireAdminAuth();

    const school = await School.findById(id).lean();
    if (!school) {
      throw new Error('Sekolah tidak ditemukan.');
    }

    // Dapatkan semua email admin
    const adminUsers = await AdminUser.find({}).lean();
    const adminEmails = adminUsers.map((a) => a.username);

    // Blokir jika masih ada guru reguler yang terdaftar dengan sekolah ini
    const isUsed = await Teacher.exists({ 
      schoolName: school.name,
      email: { $nin: adminEmails }
    });
    if (isUsed) {
      throw new Error(`Sekolah "${school.name}" tidak dapat dihapus karena masih digunakan oleh beberapa wali kelas.`);
    }

    await School.findByIdAndDelete(id);

    // Bersihkan referensi nama sekolah ini pada dokumen Teacher (misal akun admin) agar tidak ter-sync kembali
    await Teacher.updateMany(
      { schoolName: school.name },
      { $set: { schoolName: '' } }
    );

    revalidatePath('/admin/sekolah');
    revalidatePath('/admin/guru');
    revalidatePath('/admin');
    return { success: true };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    if (isRedirectError(error)) {
      throw error;
    }
    console.error('Error deleting school:', error);
    return { success: false, error: error.message || 'Gagal menghapus sekolah.' };
  }
}

/**
 * Mengambil data profil pengguna Administrator.
 */
export async function getAdminProfile() {
  try {
    await dbConnect();
    const adminId = await requireAdminAuth();

    const teacher = await Teacher.findById(adminId).lean();
    if (!teacher) {
      throw new Error('Data pengguna admin tidak ditemukan.');
    }

    return JSON.parse(
      JSON.stringify({
        _id: teacher._id.toString(),
        name: teacher.name,
        username: teacher.username || '',
        email: teacher.email,
        createdAt: teacher.createdAt ? new Date(teacher.createdAt).toISOString() : new Date().toISOString(),
      })
    );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    if (isRedirectError(error)) {
      throw error;
    }
    console.error('Error fetching admin profile:', error);
    throw new Error(error.message || 'Gagal mengambil data profil admin.');
  }
}

/**
 * Mengubah profil Administrator (Nama, Username, Email).
 */
export async function updateAdminProfile(data: {
  name: string;
  username: string;
  email: string;
}) {
  try {
    await dbConnect();
    const adminId = await requireAdminAuth();

    const { name, username, email } = data;

    if (!name || name.trim().length < 3) {
      throw new Error('Nama lengkap & gelar minimal 3 karakter.');
    }

    const normalizedUsername = username?.toLowerCase().trim();
    const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;
    if (!normalizedUsername || !USERNAME_REGEX.test(normalizedUsername)) {
      throw new Error('Username hanya boleh berisi huruf, angka, dan garis bawah (_) minimal 3-20 karakter.');
    }

    const normalizedEmail = email?.toLowerCase().trim();
    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      throw new Error('Format email tidak valid.');
    }

    const currentTeacher = await Teacher.findById(adminId);
    if (!currentTeacher) {
      throw new Error('Pengguna admin tidak ditemukan.');
    }

    const oldEmail = currentTeacher.email.toLowerCase().trim();
    const oldUsername = (currentTeacher.username || '').toLowerCase().trim();

    // Cek keunikan username
    const usernameExists = await Teacher.findOne({
      username: normalizedUsername,
      _id: { $ne: adminId },
    });
    if (usernameExists) {
      throw new Error('Username ini sudah digunakan oleh akun lain.');
    }

    // Cek keunikan email
    const emailExists = await Teacher.findOne({
      email: normalizedEmail,
      _id: { $ne: adminId },
    });
    if (emailExists) {
      throw new Error('Email ini sudah terdaftar pada akun lain.');
    }

    // Update Teacher document
    currentTeacher.name = name.trim();
    currentTeacher.username = normalizedUsername;
    currentTeacher.email = normalizedEmail;
    await currentTeacher.save();

    // Sinkronkan data di AdminUser agar sesi admin tetap valid
    await AdminUser.findOneAndUpdate(
      { $or: [{ username: oldEmail }, { username: oldUsername }] },
      { username: normalizedEmail }
    );

    // Perbarui session cookie dengan nama & email baru
    const token = await signSession({
      userId: currentTeacher._id.toString(),
      email: currentTeacher.email,
      name: currentTeacher.name,
      isAdmin: true,
    });

    const cookieStore = await cookies();
    cookieStore.set('session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
    });

    revalidatePath('/admin');
    revalidatePath('/admin/profile');

    return {
      success: true,
      admin: {
        _id: currentTeacher._id.toString(),
        name: currentTeacher.name,
        username: currentTeacher.username,
        email: currentTeacher.email,
      },
    };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    if (isRedirectError(error)) {
      throw error;
    }
    console.error('Error updating admin profile:', error);
    return { success: false, error: error.message || 'Gagal mengubah profil admin.' };
  }
}

