'use client';

import React, { useState, useSyncExternalStore } from 'react';

const emptySubscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

function useIsMounted() {
  return useSyncExternalStore(emptySubscribe, getSnapshot, getServerSnapshot);
}
import {
  Users,
  ArrowRight,
  BookOpen,
  FileText,
  Search,
  Clock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import Link from 'next/link';

export type TrendRange = '7d' | 'week' | '30d';

export interface ActivityTrendItem {
  date: string;
  day: string;
  fullLabel: string;
  jurnal: number;
  presensi: number;
  nilai: number;
  total: number;
}

export interface UsageTrendItem {
  date: string;
  day: string;
  fullLabel: string;
  login: number;
  presensi: number;
  siswa: number;
  total: number;
}

export interface ClassStudentCount {
  className: string;
  count: number;
}

export interface ClassAttendanceRate {
  className: string;
  rate: number | null;
  total: number;
}

export interface ClassJournalCount {
  className: string;
  count: number;
}

export interface ClassGradeCount {
  className: string;
  count: number;
}

interface TeacherStat {
  id: string;
  name: string;
  email: string;
  schoolName: string;
  className: string;
  classes?: string[];
  classStudentCounts?: ClassStudentCount[];
  classAttendanceRates?: ClassAttendanceRate[];
  classJournalCounts?: ClassJournalCount[];
  classGradeCounts?: ClassGradeCount[];
  studentCount: number;
  journalCount?: number;
  gradeCount?: number;
  attendanceRate?: number;
  totalAttendance?: number;
  lastLoginAt?: string | null;
  lastActivityAt?: string | null;
  createdAt: string;
}

interface SchoolStat {
  _id: string;
  name: string;
  teacherCount: number;
  studentCount: number;
  createdAt: string;
}

interface AttendanceBreakdown {
  hadir: number;
  sakit: number;
  izin: number;
  alfa: number;
  total: number;
  hadirPct: number;
  sakitPct: number;
  izinPct: number;
  alfaPct: number;
}

interface RecentJournal {
  id: string;
  teacherName: string;
  schoolName: string;
  className: string;
  subject: string;
  material: string;
  date: string;
}

type ActivityType = 'jurnal' | 'presensi' | 'nilai' | 'siswa' | 'feedback' | 'login';

interface RecentActivity {
  id: string;
  type: ActivityType;
  teacherName: string;
  schoolName: string;
  className: string;
  title: string;
  description: string;
  date: string;
}

interface AdminDashboardClientProps {
  stats: {
    teacherCount: number;
    schoolCount: number;
    studentCount: number;
    totalJournalCount?: number;
    totalGradeCount?: number;
    overallAttendanceRate?: number;
    attendanceBreakdown?: AttendanceBreakdown;
    recentJournals?: RecentJournal[];
    recentActivities?: RecentActivity[];
    teacherStats: TeacherStat[];
    activityTrend?: ActivityTrendItem[];
    activityTrendByRange?: Record<TrendRange, ActivityTrendItem[]>;
    usageTrendByRange?: Record<TrendRange, UsageTrendItem[]>;
  };
  schools: SchoolStat[];
}

export default function AdminDashboardClient({
  stats,
  schools,
}: AdminDashboardClientProps) {
  const mounted = useIsMounted();
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [expandedTeacherIds, setExpandedTeacherIds] = useState<string[]>([]);
  const [activityRange, setActivityRange] = useState<TrendRange>('7d');
  const [usageRange, setUsageRange] = useState<TrendRange>('7d');
  const [usageMetric, setUsageMetric] = useState<
    'all' | 'login' | 'presensi' | 'siswa'
  >('all');

  const toggleExpandTeacher = (teacherId: string) => {
    setExpandedTeacherIds((prev) =>
      prev.includes(teacherId)
        ? prev.filter((id) => id !== teacherId)
        : [...prev, teacherId],
    );
  };

  if (!mounted) {
    return (
      <div className='space-y-6'>
        <div className='h-10 w-48 bg-slate-200 rounded animate-pulse' />
        <div className='grid gap-4 sm:grid-cols-4'>
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className='h-28 bg-white border border-slate-200 rounded-2xl animate-pulse'
            />
          ))}
        </div>
        <div className='h-96 bg-white border border-slate-200 rounded-2xl animate-pulse' />
      </div>
    );
  }

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(d);
    } catch {
      return dateStr;
    }
  };

  const formatLastLogin = (dateStr?: string | null) => {
    if (!dateStr) return null;
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return null;
      return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(d);
    } catch {
      return null;
    }
  };

  // Filtered teachers list based on search term
  const filteredTeacherStats = stats.teacherStats.filter((teacher) => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return true;
    const matchesClass =
      (teacher.classes &&
        teacher.classes.some((c) => c.toLowerCase().includes(q))) ||
      teacher.className.toLowerCase().includes(q);
    return (
      teacher.name.toLowerCase().includes(q) ||
      teacher.email.toLowerCase().includes(q) ||
      teacher.schoolName.toLowerCase().includes(q) ||
      matchesClass
    );
  });

  // Pagination for Statistik & Pemantauan Guru
  const totalTeachers = filteredTeacherStats.length;
  const totalPages = Math.max(1, Math.ceil(totalTeachers / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalTeachers);
  const paginatedTeacherStats = filteredTeacherStats.slice(
    startIndex,
    endIndex,
  );

  const handleTeacherSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
  };

  const rangeOptions: Array<{ value: TrendRange; label: string; totalLabel: string; subtitle: string }> = [
    { value: '7d', label: '7 Hari', totalLabel: 'Total 7 Hari', subtitle: '7 Hari Terakhir' },
    { value: 'week', label: 'Minggu Ini', totalLabel: 'Total Minggu Ini', subtitle: 'Minggu Ini (Sen–Min)' },
    { value: '30d', label: 'Sebulan', totalLabel: 'Total 30 Hari', subtitle: '30 Hari Terakhir' },
  ];

  const activeActivityRangeMeta =
    rangeOptions.find((r) => r.value === activityRange) || rangeOptions[0];
  const activeUsageRangeMeta =
    rangeOptions.find((r) => r.value === usageRange) || rangeOptions[0];

  // Activity trend metrics berdasarkan filter range
  const trendData =
    stats.activityTrendByRange?.[activityRange] || stats.activityTrend || [];
  const totalTrendSelected = trendData.reduce((acc, curr) => acc + curr.total, 0);
  const peakDay =
    trendData.length > 0
      ? [...trendData].sort((a, b) => b.total - a.total)[0]
      : null;
  const peakDayLabel = peakDay
    ? activityRange === '30d'
      ? peakDay.date
      : peakDay.day
    : '-';
  const peakDayTotal = peakDay ? peakDay.total : 0;

  // Usage trend metrics (Login, Pengisian Presensi, Pengisian Data Siswa)
  const usageTrendData = stats.usageTrendByRange?.[usageRange] || [];
  const getUsageItemValue = (item: UsageTrendItem) => {
    if (usageMetric === 'login') return item.login;
    if (usageMetric === 'presensi') return item.presensi;
    if (usageMetric === 'siswa') return item.siswa;
    return item.total;
  };
  const totalUsageSelected = usageTrendData.reduce(
    (acc, curr) => acc + getUsageItemValue(curr),
    0,
  );
  const usagePeakDay =
    usageTrendData.length > 0
      ? [...usageTrendData].sort(
          (a, b) => getUsageItemValue(b) - getUsageItemValue(a),
        )[0]
      : null;
  const usagePeakLabel = usagePeakDay
    ? usageRange === '30d'
      ? usagePeakDay.date
      : usagePeakDay.day
    : '-';
  const usagePeakTotal = usagePeakDay ? getUsageItemValue(usagePeakDay) : 0;

  const usageMetricOptions: Array<{
    value: 'all' | 'login' | 'presensi' | 'siswa';
    label: string;
    unit: string;
  }> = [
    { value: 'all', label: 'Semua', unit: 'Aktivitas' },
    { value: 'login', label: 'Login', unit: 'Login' },
    { value: 'presensi', label: 'Presensi', unit: 'Presensi' },
    { value: 'siswa', label: 'Data Siswa', unit: 'Siswa' },
  ];
  const activeUsageMetricMeta =
    usageMetricOptions.find((m) => m.value === usageMetric) ||
    usageMetricOptions[0];

  // Statistik sekolah diurutkan dari guru terbanyak lalu siswa terbanyak
  const sortedSchools = [...schools].sort((a, b) => {
    const teacherDiff = (b.teacherCount || 0) - (a.teacherCount || 0);
    if (teacherDiff !== 0) return teacherDiff;
    const studentDiff = (b.studentCount || 0) - (a.studentCount || 0);
    if (studentDiff !== 0) return studentDiff;
    return a.name.localeCompare(b.name, 'id-ID');
  });

  // Gabungan semua aktivitas terkini (Jurnal KBM, Presensi, Nilai, Data Siswa, Feedback, Login)
  const recentActivities: RecentActivity[] =
    stats.recentActivities && stats.recentActivities.length > 0
      ? stats.recentActivities
      : (stats.recentJournals || []).map((j) => ({
          id: j.id,
          type: 'jurnal' as const,
          teacherName: j.teacherName,
          schoolName: j.schoolName,
          className: j.className,
          title: j.subject,
          description: j.material,
          date: j.date,
        }));

  const activityBadgeConfig: Record<
    ActivityType,
    { label: string; badgeClass: string; hoverClass: string }
  > = {
    jurnal: {
      label: 'Jurnal KBM',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      hoverClass: 'hover:border-emerald-300 hover:bg-emerald-50/30',
    },
    presensi: {
      label: 'Presensi',
      badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
      hoverClass: 'hover:border-teal-300 hover:bg-teal-50/30',
    },
    nilai: {
      label: 'Nilai',
      badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
      hoverClass: 'hover:border-sky-300 hover:bg-sky-50/30',
    },
    siswa: {
      label: 'Data Siswa',
      badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
      hoverClass: 'hover:border-violet-300 hover:bg-violet-50/30',
    },
    feedback: {
      label: 'Feedback',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      hoverClass: 'hover:border-amber-300 hover:bg-amber-50/30',
    },
    login: {
      label: 'Login',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      hoverClass: 'hover:border-slate-300 hover:bg-slate-100/60',
    },
  };

  return (
    <div className='space-y-8'>
      {/* Header */}
      <div>
        <h1 className='text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight'>
          Dashboard Administrator
        </h1>
        <p className='text-xs sm:text-sm text-slate-500 font-medium mt-1'>
          Ikhtisar operasional, tren aktivitas wali kelas, presensi, dan sekolah
          terdaftar di seluruh sistem.
        </p>
      </div>

      {/* 2-Column Section for Statistik Sekolah & Aktivitas Terkini */}
      <div className='grid gap-6 md:grid-cols-2'>
        {/* Statistik Sekolah */}
        <Card className='bg-white border-slate-200/80 rounded-2xl shadow-xs flex flex-col justify-between'>
          <div>
            <CardHeader className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-6 pb-4'>
              <div>
                <CardTitle className='text-md font-bold text-slate-900'>
                  Statistik Sekolah
                </CardTitle>
                <CardDescription className='text-xs text-slate-500 mt-1'>
                  Diurutkan berdasarkan jumlah guru dan siswa terbanyak.
                </CardDescription>
              </div>
              <Link
                href='/admin/sekolah'
                className='flex items-center gap-1.5 text-xs text-emerald-700 hover:text-emerald-800 font-bold transition-colors shrink-0'
              >
                <span>Kelola Sekolah</span>
                <ArrowRight className='h-3.5 w-3.5' />
              </Link>
            </CardHeader>
            <CardContent className='px-6 pb-6'>
              {sortedSchools.length > 0 ? (
                <div className='overflow-x-auto max-h-[260px] overflow-y-auto min-w-0 max-w-full pr-1'>
                  <table className='w-full text-left text-xs text-slate-700 border-collapse'>
                    <thead>
                      <tr className='border-b border-slate-200/80 text-slate-700 uppercase tracking-wider text-[10px] font-bold'>
                        <th className='py-2.5 px-2'>Nama Sekolah</th>
                        <th className='py-2.5 px-2 text-center'>Guru</th>
                        <th className='py-2.5 px-2 text-right'>Siswa</th>
                      </tr>
                    </thead>
                    <tbody className='divide-y divide-slate-100'>
                      {sortedSchools.map((school) => (
                        <tr
                          key={school._id}
                          className='hover:bg-slate-50/80 transition-colors group'
                        >
                          <td className='py-2.5 px-2 font-bold text-slate-900 truncate max-w-[150px]'>
                            {school.name}
                          </td>
                          <td className='py-2.5 px-2 text-center font-medium'>
                            {school.teacherCount || 0} Guru
                          </td>
                          <td className='py-2.5 px-2 text-right font-bold text-emerald-700'>
                            {school.studentCount || 0} Siswa
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className='flex flex-col items-center justify-center py-8 text-slate-400 text-xs'>
                  Belum ada sekolah terdaftar.
                </div>
              )}
            </CardContent>
          </div>
        </Card>

        {/* Aktivitas Terkini */}
        <Card className='bg-white border-slate-200/80 rounded-2xl shadow-xs flex flex-col justify-between'>
          <div>
            <CardHeader className='flex flex-row items-center justify-between p-6 pb-4'>
              <div>
                <CardTitle className='text-md font-bold text-slate-900 flex items-center gap-2'>
                  <span>Aktivitas Terkini</span>
                </CardTitle>
                <CardDescription className='text-xs text-slate-500 mt-1'>
                  Aktivitas terbaru wali kelas: Jurnal KBM, Presensi, Nilai, Data
                  Siswa, Feedback, dan Login.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className='px-6 pb-6'>
              {recentActivities.length > 0 ? (
                <div className='space-y-2.5 max-h-[260px] overflow-y-auto pr-1'>
                  {recentActivities.map((activity) => {
                    const badge =
                      activityBadgeConfig[activity.type] ||
                      activityBadgeConfig.jurnal;

                    return (
                      <div
                        key={activity.id}
                        className={cn(
                          'p-2.5 bg-slate-50 border border-slate-200/90 rounded-xl transition-colors',
                          badge.hoverClass,
                        )}
                      >
                        <div className='flex items-center justify-between gap-2 mb-1'>
                          <div className='flex items-center gap-1.5 min-w-0'>
                            <span
                              className={cn(
                                'px-1.5 py-0.5 border rounded text-[9px] font-bold uppercase tracking-wider shrink-0',
                                badge.badgeClass,
                              )}
                            >
                              {badge.label}
                            </span>
                            <span className='font-bold text-xs text-slate-900 truncate'>
                              {activity.teacherName}
                            </span>
                            {activity.className &&
                              activity.className !== '-' && (
                                <span className='bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0'>
                                  {activity.className}
                                </span>
                              )}
                          </div>
                          <span className='text-[10px] text-slate-500 flex items-center gap-1 shrink-0 whitespace-nowrap'>
                            <Clock className='h-3 w-3 text-slate-400' />
                            {formatDate(activity.date)}
                          </span>
                        </div>
                        <p className='text-xs text-slate-700 font-semibold truncate'>
                          {activity.title} &bull;{' '}
                          <span className='font-normal text-slate-600'>
                            {activity.description}
                          </span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className='flex flex-col items-center justify-center py-8 text-slate-400 text-xs'>
                  Belum ada aktivitas terbaru.
                </div>
              )}
            </CardContent>
          </div>
        </Card>
      </div>

      <div className='grid gap-6 md:grid-cols-2'>
        {/* Section Grafik Tren Aktivitas Wali Kelas */}
        <Card className='bg-white border-slate-200/80 rounded-2xl shadow-xs'>
          <CardHeader className='flex flex-col items-stretch gap-3 p-6 pb-2'>
            <div className='flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 w-full'>
              <div className='min-w-0 flex-1'>
                <CardTitle className='text-md font-bold text-slate-900 flex items-center gap-2'>
                  <span>
                    Tren Aktivitas Wali Kelas ({activeActivityRangeMeta.subtitle})
                  </span>
                </CardTitle>
                <CardDescription className='text-xs text-slate-500 mt-1'>
                  Grafik penginputan Jurnal KBM, Presensi Siswa, dan Nilai
                  Akademik oleh seluruh wali kelas.
                </CardDescription>
              </div>

              <div className='inline-flex items-center rounded-xl bg-slate-100 p-0.5 border border-slate-200/80 shrink-0 self-start sm:ml-auto'>
                {rangeOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type='button'
                    onClick={() => setActivityRange(opt.value)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap',
                      activityRange === opt.value
                        ? 'bg-white text-emerald-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900',
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className='flex items-center gap-2 flex-nowrap overflow-x-auto w-full'>
              <div className='bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 flex items-center gap-2 whitespace-nowrap shrink-0'>
                <span className='text-[10px] font-bold text-slate-500 uppercase tracking-wider'>
                  {activeActivityRangeMeta.totalLabel}
                </span>
                <span className='text-xs font-black text-slate-900'>
                  {totalTrendSelected} Aktivitas
                </span>
              </div>
              <div className='bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 flex items-center gap-2 whitespace-nowrap shrink-0'>
                <span className='text-[10px] font-bold text-emerald-700 uppercase tracking-wider'>
                  Puncak
                </span>
                <span className='text-xs font-black text-emerald-800'>
                  {peakDayLabel} ({peakDayTotal})
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className='p-6 pt-2'>
            <div className='h-[280px] w-full pt-4'>
              <ResponsiveContainer width='100%' height='100%'>
                <AreaChart
                  data={trendData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id='colorJurnal'
                      x1='0'
                      y1='0'
                      x2='0'
                      y2='1'
                    >
                      <stop offset='5%' stopColor='#059669' stopOpacity={0.4} />
                      <stop offset='95%' stopColor='#059669' stopOpacity={0} />
                    </linearGradient>
                    <linearGradient
                      id='colorPresensi'
                      x1='0'
                      y1='0'
                      x2='0'
                      y2='1'
                    >
                      <stop offset='5%' stopColor='#0d9488' stopOpacity={0.4} />
                      <stop offset='95%' stopColor='#0d9488' stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id='colorNilai' x1='0' y1='0' x2='0' y2='1'>
                      <stop offset='5%' stopColor='#0284c7' stopOpacity={0.4} />
                      <stop offset='95%' stopColor='#0284c7' stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray='3 3'
                    vertical={false}
                    stroke='#e2e8f0'
                  />
                  <XAxis
                    dataKey={activityRange === '30d' ? 'date' : 'fullLabel'}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={16}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                    }}
                    labelStyle={{
                      fontWeight: 'bold',
                      color: '#0f172a',
                      marginBottom: '4px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    iconType='circle'
                    wrapperStyle={{ paddingTop: '12px', fontSize: '11px' }}
                  />
                  <Area
                    type='monotone'
                    dataKey='jurnal'
                    name='Jurnal KBM'
                    stroke='#059669'
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill='url(#colorJurnal)'
                  />
                  <Area
                    type='monotone'
                    dataKey='presensi'
                    name='Presensi Siswa'
                    stroke='#0d9488'
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill='url(#colorPresensi)'
                  />
                  <Area
                    type='monotone'
                    dataKey='nilai'
                    name='Input Nilai'
                    stroke='#0284c7'
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill='url(#colorNilai)'
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Section Grafik Tren Login, Pengisian Presensi & Data Siswa */}
        <Card className='bg-white border-slate-200/80 rounded-2xl shadow-xs'>
          <CardHeader className='flex flex-col items-stretch gap-3 p-6 pb-2'>
            <div className='flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 w-full'>
              <div className='min-w-0 flex-1'>
                <CardTitle className='text-md font-bold text-slate-900 flex items-center gap-2'>
                  <span>Tren Login, Presensi & Data Siswa</span>
                </CardTitle>
                <CardDescription className='text-xs text-slate-500 mt-1'>
                  Grafik login guru, pengisian data presensi, dan penambahan data
                  siswa ({activeUsageRangeMeta.subtitle}).
                </CardDescription>
              </div>

              <div className='inline-flex items-center rounded-xl bg-slate-100 p-0.5 border border-slate-200/80 shrink-0 self-start sm:ml-auto'>
                {rangeOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type='button'
                    onClick={() => setUsageRange(opt.value)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap',
                      usageRange === opt.value
                        ? 'bg-white text-emerald-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900',
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className='flex flex-wrap items-center justify-between gap-2 w-full'>
              <div className='inline-flex items-center gap-1 flex-wrap'>
                {usageMetricOptions.map((m) => (
                  <button
                    key={m.value}
                    type='button'
                    onClick={() => setUsageMetric(m.value)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap',
                      usageMetric === m.value
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900',
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className='flex items-center gap-2 flex-nowrap overflow-x-auto'>
                <div className='bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 flex items-center gap-2 whitespace-nowrap shrink-0'>
                  <span className='text-[10px] font-bold text-slate-500 uppercase tracking-wider'>
                    Total
                  </span>
                  <span className='text-xs font-black text-slate-900'>
                    {totalUsageSelected} {activeUsageMetricMeta.unit}
                  </span>
                </div>
                <div className='bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 flex items-center gap-2 whitespace-nowrap shrink-0'>
                  <span className='text-[10px] font-bold text-emerald-700 uppercase tracking-wider'>
                    Puncak
                  </span>
                  <span className='text-xs font-black text-emerald-800'>
                    {usagePeakLabel} ({usagePeakTotal})
                  </span>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className='p-6 pt-2'>
            <div className='h-[280px] w-full pt-4'>
              <ResponsiveContainer width='100%' height='100%'>
                <BarChart
                  data={usageTrendData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray='3 3'
                    vertical={false}
                    stroke='#e2e8f0'
                  />
                  <XAxis
                    dataKey={usageRange === '30d' ? 'date' : 'fullLabel'}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={16}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                    }}
                    labelStyle={{
                      fontWeight: 'bold',
                      color: '#0f172a',
                      marginBottom: '4px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend
                    iconType='circle'
                    wrapperStyle={{ paddingTop: '12px', fontSize: '11px' }}
                  />
                  {(usageMetric === 'all' || usageMetric === 'login') && (
                    <Bar
                      dataKey='login'
                      name='Login Guru'
                      fill='#6366f1'
                      radius={[4, 4, 0, 0]}
                    />
                  )}
                  {(usageMetric === 'all' || usageMetric === 'presensi') && (
                    <Bar
                      dataKey='presensi'
                      name='Data Presensi'
                      fill='#0d9488'
                      radius={[4, 4, 0, 0]}
                    />
                  )}
                  {(usageMetric === 'all' || usageMetric === 'siswa') && (
                    <Bar
                      dataKey='siswa'
                      name='Data Siswa'
                      fill='#059669'
                      radius={[4, 4, 0, 0]}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detail & Statistik Wali Kelas (Guru) dengan Search Bar */}
      <Card className='bg-white border-slate-200/80 rounded-2xl shadow-xs'>
        <CardHeader className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between p-6 pb-4'>
          <div>
            <CardTitle className='text-md font-bold text-slate-900 flex items-center gap-2'>
              <span>Statistik & Pemantauan Guru</span>
            </CardTitle>
            <CardDescription className='text-xs text-slate-500 mt-1'>
              Ringkasan aktivitas pembelajaran, tingkat kehadiran siswa, jurnal,
              dan rekap nilai kelas.
            </CardDescription>
          </div>
          <div className='flex items-center gap-3 w-full sm:w-auto'>
            {/* Search input for teachers */}
            <div className='relative flex-1 sm:w-64'>
              <Search className='absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400' />
              <input
                type='text'
                placeholder='Cari guru, sekolah, kelas...'
                value={searchTerm}
                onChange={(e) => handleTeacherSearchChange(e.target.value)}
                className='w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-slate-300 focus:bg-white transition-colors'
              />
              {searchTerm && (
                <button
                  type='button'
                  onClick={() => handleTeacherSearchChange('')}
                  aria-label='Hapus pencarian'
                  className='absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer'
                >
                  <X className='h-3.5 w-3.5' />
                </button>
              )}
            </div>
            <Link
              href='/admin/guru'
              className='flex items-center gap-1.5 text-xs text-emerald-700 hover:text-emerald-800 font-bold transition-colors shrink-0'
            >
              <span>Kelola Guru</span>
              <ArrowRight className='h-3.5 w-3.5' />
            </Link>
          </div>
        </CardHeader>
        <CardContent className='space-y-6 px-6 pb-6'>
          {/* Tabel Statistik Wali Kelas */}
          {paginatedTeacherStats.length > 0 ? (
            <div className='rounded-xl border border-slate-200 overflow-hidden'>
              <div className='overflow-x-auto min-w-0 max-w-full'>
                <table className='w-full min-w-[880px] text-left text-sm text-slate-700 border-collapse'>
                  <thead>
                    <tr className='bg-slate-50 border-b border-slate-200 text-slate-700 text-[11px] font-bold uppercase tracking-wider'>
                      <th className='py-3 px-4'>Nama Guru</th>
                      <th className='py-3 px-4'>Sekolah / Kelas</th>
                      <th className='py-3 px-4'>Aktivitas Terakhir</th>
                      <th className='py-3 px-4 text-center'>Siswa</th>
                      <th className='py-3 px-4 text-center'>Tingkat Kehadiran</th>
                      <th className='py-3 px-4 text-center'>Jurnal</th>
                      <th className='py-3 px-4 text-center'>Nilai</th>
                      <th className='py-3 px-4 text-center'>Rincian</th>
                    </tr>
                  </thead>
                  <tbody className='divide-y divide-slate-100'>
                    {paginatedTeacherStats.map((teacher) => {
                    const rate = teacher.attendanceRate ?? 0;
                    const hasAttendance = (teacher.totalAttendance ?? 0) > 0;
                    const isExpanded = expandedTeacherIds.includes(teacher.id);

                    const teacherClasses =
                      teacher.classes && teacher.classes.length > 0
                        ? teacher.classes
                        : [teacher.className || '-'];

                    const isMultiClass = teacherClasses.length > 1;

                    let rateBadgeClass =
                      'bg-slate-100 text-slate-600 border-slate-200';
                    if (hasAttendance) {
                      if (rate >= 85) {
                        rateBadgeClass =
                          'bg-emerald-50 text-emerald-700 border-emerald-200';
                      } else if (rate >= 70) {
                        rateBadgeClass =
                          'bg-amber-50 text-amber-700 border-amber-200';
                      } else {
                        rateBadgeClass =
                          'bg-rose-50 text-rose-700 border-rose-200';
                      }
                    }

                    const teacherClassesData = teacherClasses.map((clsName) => {
                      const sCount =
                        teacher.classStudentCounts?.find(
                          (c) => c.className === clsName,
                        )?.count ?? 0;
                      const attData = teacher.classAttendanceRates?.find(
                        (c) => c.className === clsName,
                      );
                      const jCount =
                        teacher.classJournalCounts?.find(
                          (c) => c.className === clsName,
                        )?.count ?? 0;
                      const gCount =
                        teacher.classGradeCounts?.find(
                          (c) => c.className === clsName,
                        )?.count ?? 0;

                      return {
                        className: clsName,
                        studentCount: sCount,
                        attendanceRate: attData?.rate ?? null,
                        journalCount: jCount,
                        gradeCount: gCount,
                      };
                    });

                    return (
                      <React.Fragment key={teacher.id}>
                        <tr
                          className={cn(
                            'hover:bg-slate-50/80 transition-colors group',
                            isExpanded && 'bg-slate-50/50',
                          )}
                        >
                          <td className='py-3.5 px-4'>
                            <div className='flex flex-col'>
                              <span className='font-bold text-slate-900 group-hover:text-emerald-700 transition-colors'>
                                {teacher.name}
                              </span>
                              <span className='text-xs text-slate-500 font-medium'>
                                {teacher.email}
                              </span>
                            </div>
                          </td>
                          <td className='py-3.5 px-4'>
                            <div className='flex flex-col gap-1 items-start'>
                              <span className='text-slate-800 font-semibold text-xs'>
                                {teacher.schoolName}
                              </span>
                              <div className='flex flex-wrap gap-1 items-center'>
                                {teacherClasses.length > 0 ? (
                                  <>
                                    {teacherClasses
                                      .slice(0, 2)
                                      .map((cls, idx) => (
                                        <span
                                          key={idx}
                                          className='bg-emerald-50 border border-emerald-200/90 text-emerald-800 px-2 py-0.5 rounded text-[11px] font-mono font-bold'
                                        >
                                          Kelas {cls}
                                        </span>
                                      ))}
                                    {teacherClasses.length > 2 && (
                                      <span
                                        className='bg-slate-100 border border-slate-200 text-slate-600 px-1.5 py-0.5 rounded text-[10px] font-medium cursor-help'
                                        title={`Semua Kelas (${teacherClasses.length}): ${teacherClasses.map((c) => `Kelas ${c}`).join(', ')}`}
                                      >
                                        +{teacherClasses.length - 2} kelas
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <span className='bg-slate-100 border border-slate-200 text-slate-700 px-2 py-0.5 rounded text-[11px] font-mono font-medium'>
                                    Kelas -
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className='py-3.5 px-4'>
                            {formatLastLogin(
                              teacher.lastActivityAt || teacher.lastLoginAt,
                            ) ? (
                              <div className='flex items-center gap-1.5 text-xs text-slate-700 font-medium whitespace-nowrap'>
                                <Clock className='h-3.5 w-3.5 text-emerald-600 shrink-0' />
                                <span>
                                  {formatLastLogin(
                                    teacher.lastActivityAt ||
                                      teacher.lastLoginAt,
                                  )}
                                </span>
                              </div>
                            ) : (
                              <span className='inline-flex items-center text-[11px] text-slate-400 italic bg-slate-50 px-2 py-0.5 rounded border border-slate-200/60 whitespace-nowrap'>
                                Belum ada aktivitas
                              </span>
                            )}
                          </td>
                          <td className='py-3.5 px-4 text-center'>
                            <div className='inline-flex items-center gap-1.5'>
                              <span className='inline-flex items-center gap-1 text-xs font-extrabold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200'>
                                <Users className='h-3.5 w-3.5 text-emerald-600' />
                                {teacher.studentCount} Siswa
                              </span>
                              {isMultiClass && (
                                <span
                                  className='bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold px-1.5 py-0.5 rounded cursor-help'
                                  title={teacherClassesData
                                    .map(
                                      (c) =>
                                        `Kelas ${c.className}: ${c.studentCount} siswa`,
                                    )
                                    .join('\n')}
                                >
                                  {teacherClasses.length} Kelas
                                </span>
                              )}
                            </div>
                          </td>
                          <td className='py-3.5 px-4 text-center'>
                            {hasAttendance ? (
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg border ${rateBadgeClass}`}
                              >
                                {rate}% Hadir
                              </span>
                            ) : (
                              <span className='text-xs text-slate-400 italic'>
                                Belum Ada Log
                              </span>
                            )}
                          </td>
                          <td className='py-3.5 px-4 text-center'>
                            <span className='inline-flex items-center gap-1.5 text-xs text-slate-700 font-semibold bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg'>
                              <BookOpen className='h-3.5 w-3.5 text-teal-600' />
                              {teacher.journalCount || 0}
                            </span>
                          </td>
                          <td className='py-3.5 px-4 text-center'>
                            <span className='inline-flex items-center gap-1.5 text-xs text-slate-700 font-semibold bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg'>
                              <FileText className='h-3.5 w-3.5 text-emerald-600' />
                              {teacher.gradeCount || 0}
                            </span>
                          </td>
                          <td className='py-3.5 px-4 text-center'>
                            {isMultiClass ? (
                              <button
                                type='button'
                                onClick={() => toggleExpandTeacher(teacher.id)}
                                className={cn(
                                  'inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer',
                                  isExpanded
                                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200/90 hover:bg-emerald-100/90',
                                )}
                              >
                                <span>{isExpanded ? 'Tutup' : 'Rincian'}</span>
                                <ChevronDown
                                  className={cn(
                                    'h-3.5 w-3.5 transition-transform duration-200',
                                    isExpanded && 'rotate-180',
                                  )}
                                />
                              </button>
                            ) : (
                              <span className='text-[11px] text-slate-400 font-medium'>
                                1 Kelas
                              </span>
                            )}
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className='bg-slate-50/80 border-b border-slate-200'>
                            <td colSpan={8} className='p-3 sm:p-4 pl-4 sm:pl-8'>
                              <div className='bg-white border border-slate-200/90 rounded-xl p-3.5 sm:p-4 shadow-sm space-y-3'>
                                <div className='flex items-center justify-between border-b border-slate-100 pb-2.5'>
                                  <div className='flex items-center gap-2'>
                                    <div className='p-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700'>
                                      <Layers className='h-4 w-4' />
                                    </div>
                                    <div>
                                      <h4 className='text-xs font-bold text-slate-900'>
                                        Rincian Statistik Per Kelas —{' '}
                                        {teacher.name}
                                      </h4>
                                      <p className='text-[11px] text-slate-500'>
                                        {teacher.schoolName} • Total{' '}
                                        {teacherClasses.length} Kelas
                                      </p>
                                    </div>
                                  </div>
                                  <span className='text-xs font-extrabold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg'>
                                    Total {teacher.studentCount} Siswa
                                  </span>
                                </div>

                                <div className='overflow-x-auto rounded-lg border border-slate-200/80'>
                                  <table className='w-full text-left text-xs'>
                                    <thead>
                                      <tr className='bg-slate-50 text-[10px] font-bold text-slate-600 uppercase tracking-wider border-b border-slate-200'>
                                        <th className='py-2.5 px-3.5'>
                                          Nama Kelas
                                        </th>
                                        <th className='py-2.5 px-3.5 text-center'>
                                          Jumlah Siswa
                                        </th>
                                        <th className='py-2.5 px-3.5 text-center'>
                                          Tingkat Kehadiran
                                        </th>
                                        <th className='py-2.5 px-3.5 text-center'>
                                          Jurnal Mengajar
                                        </th>
                                        <th className='py-2.5 px-3.5 text-center'>
                                          Input Nilai
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody className='divide-y divide-slate-100 text-slate-700'>
                                      {teacherClassesData.map((clsData) => (
                                        <tr
                                          key={clsData.className}
                                          className='hover:bg-slate-50/70 transition-colors'
                                        >
                                          <td className='py-2.5 px-3.5 font-bold text-slate-900 font-mono'>
                                            <span className='bg-emerald-50 border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded text-[11px] font-bold'>
                                              Kelas {clsData.className}
                                            </span>
                                          </td>
                                          <td className='py-2.5 px-3.5 text-center'>
                                            <span className='inline-flex items-center gap-1 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md text-[11px] font-bold text-slate-800'>
                                              <Users className='h-3 w-3 text-emerald-600' />
                                              {clsData.studentCount} Siswa
                                            </span>
                                          </td>
                                          <td className='py-2.5 px-3.5 text-center'>
                                            {clsData.attendanceRate !== null ? (
                                              <span className='inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md text-[11px] font-bold'>
                                                {clsData.attendanceRate}% Hadir
                                              </span>
                                            ) : (
                                              <span className='text-slate-400 italic text-[11px]'>
                                                Belum Ada Log
                                              </span>
                                            )}
                                          </td>
                                          <td className='py-2.5 px-3.5 text-center'>
                                            <span className='inline-flex items-center gap-1 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md text-[11px] font-semibold text-slate-700'>
                                              <BookOpen className='h-3 w-3 text-teal-600' />
                                              {clsData.journalCount} Entri
                                            </span>
                                          </td>
                                          <td className='py-2.5 px-3.5 text-center'>
                                            <span className='inline-flex items-center gap-1 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md text-[11px] font-semibold text-slate-700'>
                                              <FileText className='h-3 w-3 text-emerald-600' />
                                              {clsData.gradeCount} Nilai
                                            </span>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
              </div>

              {/* Pagination Footer */}
              <div className='flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 bg-slate-50/40 text-xs text-slate-600'>
                <div className='flex items-center gap-3'>
                  <span>
                    Menampilkan{' '}
                    <strong className='text-slate-900 font-bold'>
                      {startIndex + 1}–{endIndex}
                    </strong>{' '}
                    dari{' '}
                    <strong className='text-slate-900 font-bold'>
                      {totalTeachers}
                    </strong>{' '}
                    guru
                  </span>
                  <div className='flex items-center gap-1.5 border-l border-slate-200 pl-3'>
                    <span className='text-slate-500'>Tampilkan:</span>
                    <select
                      value={pageSize}
                      onChange={(e) =>
                        handlePageSizeChange(Number(e.target.value))
                      }
                      aria-label='Jumlah data per halaman'
                      className='bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-semibold text-slate-700 focus:outline-none focus:border-slate-400 cursor-pointer'
                    >
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                    </select>
                  </div>
                </div>

                <div className='flex items-center gap-1'>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                    className='h-8 px-2.5 rounded-lg border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold gap-1 cursor-pointer disabled:opacity-40'
                  >
                    <ChevronLeft className='h-3.5 w-3.5' />
                    <span className='hidden sm:inline'>Sebelumnya</span>
                  </Button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                    (page) => (
                      <Button
                        key={page}
                        type='button'
                        variant={page === safePage ? 'default' : 'outline'}
                        size='sm'
                        onClick={() => setCurrentPage(page)}
                        className={`h-8 w-8 p-0 rounded-lg text-xs font-bold cursor-pointer ${
                          page === safePage
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-2xs'
                            : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        {page}
                      </Button>
                    ),
                  )}

                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    disabled={safePage >= totalPages}
                    className='h-8 px-2.5 rounded-lg border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold gap-1 cursor-pointer disabled:opacity-40'
                  >
                    <span className='hidden sm:inline'>Berikutnya</span>
                    <ChevronRight className='h-3.5 w-3.5' />
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className='flex flex-col items-center justify-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl'>
              <span className='text-emerald-700 font-bold mb-1'>
                {searchTerm
                  ? 'Tidak ada guru yang cocok dengan pencarian'
                  : 'Belum Ada Wali Kelas'}
              </span>
              {searchTerm
                ? 'Coba ubah kata kunci pencarian Anda.'
                : 'Wali kelas yang mendaftar akan muncul di sini beserta statistiknya.'}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
