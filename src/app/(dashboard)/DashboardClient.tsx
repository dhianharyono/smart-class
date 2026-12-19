'use client';

import React, { useState, useSyncExternalStore } from 'react';

const emptySubscribe = () => () => { };
const getSnapshot = () => true;
const getServerSnapshot = () => false;

function useIsMounted() {
  return useSyncExternalStore(emptySubscribe, getSnapshot, getServerSnapshot);
}
import Link from 'next/link';
import {
  Users,
  AlertTriangle,
  AlertCircle,
  BookMarked,
  Home,
  CalendarCheck2,
  CheckCircle2,
  Sparkles,
  LayoutGrid,
  Plus,
  CalendarClock,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  CartesianGrid,
  Legend,
} from 'recharts';

interface DashboardClientProps {
  stats: {
    studentCount: number;
    monthlyAttendanceRate: number;
    totalAttendanceLogs?: number;
    lowGradeCount: number;
    lowGradeNotifications: Array<{
      gradeId: string;
      studentName: string;
      nis: string;
      className: string;
      subject: string;
      category: string;
      score: number;
    }>;
    attendanceBreakdown: {
      Hadir: number;
      Sakit: number;
      Izin: number;
      Alfa: number;
    };
    attendanceChartData: Array<{ name: string; value: number; color: string }>;
    journalMonthlyStats?: Array<{
      month: string;
      Pertemuan: number;
      Sakit: number;
      Izin: number;
      Alpha: number;
    }>;
    recentJournals?: Array<{
      id: string;
      date: string;
      meetingNo: number;
      subject: string;
      material: string;
      learningActivity: string;
      absentS: number;
      absentI: number;
      absentA: number;
      notes: string;
    }>;
    totalJournalEntries?: number;
    enabledMenus?: string[];
    kkm: number;
  };
}

function formatActivityLines(text?: string): string[] {
  if (!text || !text.trim()) return [];
  const trimmed = text.trim();

  // If text contains newline characters, split by newline
  if (trimmed.includes('\n')) {
    return trimmed
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  // If text does not contain newlines, but contains multiple bullets like "- item1 - item2"
  if (/(?<!^)\s+[-•*]\s+/.test(trimmed)) {
    return trimmed
      .split(/\s+[-•*]\s+/)
      .map((item) => {
        const clean = item.trim();
        if (
          clean.startsWith('-') ||
          clean.startsWith('•') ||
          clean.startsWith('*')
        ) {
          return clean;
        }
        return `- ${clean}`;
      })
      .filter((line) => line.length > 0);
  }

  return [trimmed];
}

export default function DashboardClient({ stats }: DashboardClientProps) {
  const mounted = useIsMounted();
  const [kkm] = useState<number>(stats.kkm);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [teachingSlots, setTeachingSlots] = useState<any[]>([]);

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem('smart_class_jadwal_mengajar');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTeachingSlots(parsed);
          return;
        }
      }
      setTeachingSlots([
        { id: 'slot-1', day: 'Senin', period: 1, startTime: '07:15', endTime: '07:55', className: '5A', subject: 'Matematika', room: 'Ruang Teori' },
        { id: 'slot-2', day: 'Senin', period: 2, startTime: '07:55', endTime: '08:35', className: '5A', subject: 'Matematika', room: 'Ruang Teori' },
        { id: 'slot-3', day: 'Selasa', period: 3, startTime: '08:35', endTime: '09:15', className: '5A', subject: 'IPA', room: 'Laboratorium' },
        { id: 'slot-4', day: 'Rabu', period: 2, startTime: '07:55', endTime: '08:35', className: '5A', subject: 'Bahasa Indonesia', room: 'Ruang Teori' },
        { id: 'slot-5', day: 'Kamis', period: 4, startTime: '09:30', endTime: '10:10', className: '5A', subject: 'Pendidikan Pancasila', room: 'Ruang Teori' },
        { id: 'slot-6', day: 'Jumat', period: 1, startTime: '07:15', endTime: '07:55', className: '5A', subject: 'Bahasa Inggris', room: 'Ruang Multimedia' },
      ]);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (e) { }
  }, []);

  if (!mounted) {
    return (
      <div className='space-y-6'>
        <div className='h-10 w-48 bg-slate-200 rounded animate-pulse' />
        <div className='grid gap-4 md:grid-cols-4'>
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className='h-28 bg-slate-200 rounded-2xl animate-pulse'
            />
          ))}
        </div>
        <div className='grid gap-6 md:grid-cols-3'>
          <div className='h-96 md:col-span-2 bg-slate-200 rounded-2xl animate-pulse' />
          <div className='h-96 bg-slate-200 rounded-2xl animate-pulse' />
        </div>
      </div>
    );
  }

  // Format currency helper
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const formatIDR = (num: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(num);
  };

  const enabled = stats.enabledMenus || [
    '/',
    '/kelas',
    '/jadwal-mengajar',
    '/siswa',
    '/absensi',
    '/nilai',
    '/jurnal',
  ];

  const isSiswaEnabled = enabled.includes('/siswa');
  const isAbsensiEnabled =
    enabled.includes('/siswa') || enabled.includes('/absensi');
  const isNilaiEnabled = enabled.includes('/nilai');
  const isJurnalEnabled = enabled.includes('/jurnal');
  const isJadwalEnabled = enabled.includes('/jadwal-mengajar');

  const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const currentDayIndex = new Date().getDay();
  const currentDayName = dayNames[currentDayIndex];
  const todaySlots = teachingSlots
    .filter((s) => s.day === currentDayName)
    .sort((a, b) => a.period - b.period);

  const statCards = [
    {
      title: 'Total Siswa',
      value: stats.studentCount,
      description: 'Siswa aktif terdaftar',
      icon: Users,
      color:
        'from-emerald-50 to-teal-50/30 text-emerald-700 border-emerald-200/70',
      visible: isSiswaEnabled,
    },
    {
      title: 'Rata-rata Kehadiran',
      value: `${stats.monthlyAttendanceRate}%`,
      description: 'Kehadiran bulan ini',
      icon: CalendarCheck2,
      color: 'from-blue-50 to-indigo-50/30 text-blue-700 border-blue-200/70',
      visible: isAbsensiEnabled,
    },
    {
      title: 'Jadwal Hari Ini',
      value: `${todaySlots.length} Sesi`,
      description: `${teachingSlots.length} JP Beban Mingguan (JJM)`,
      icon: CalendarClock,
      color: 'from-sky-50 to-cyan-50/30 text-sky-700 border-sky-200/70',
      visible: isJadwalEnabled,
    },
    {
      title: 'Evaluasi Nilai',
      value: stats.lowGradeCount,
      description: `Siswa di bawah KKM < ${kkm}`,
      icon: AlertTriangle,
      color: 'from-rose-50 to-red-50/30 text-rose-700 border-rose-200/70',
      visible: isNilaiEnabled,
    },
    {
      title: 'Rekap Jurnal',
      value: `${stats.totalJournalEntries || 0} Sesi`,
      description: 'Agenda KBM tercatat',
      icon: BookMarked,
      color:
        'from-purple-50 to-indigo-50/30 text-purple-700 border-purple-200/70',
      visible: isJurnalEnabled,
    },
  ].filter((c) => c.visible);

  const gridColsClass =
    {
      1: 'grid-cols-1',
      2: 'grid-cols-1 sm:grid-cols-2',
      3: 'grid-cols-1 sm:grid-cols-3',
      4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
      5: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5',
    }[statCards.length] || 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5';

  return (
    <div className='space-y-8 animate-fade-in'>
      {/* Header */}
      <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
        <div>
          <h2 className='text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900'>
            Dashboard Utama
          </h2>
          <p className='text-slate-600 text-sm mt-1'>
            Ringkasan performa akademik, jadwal mengajar tatap muka, presensi harian, dan jurnal KBM Anda.
          </p>
        </div>
        <Link href='/'>
          <Button
            variant='outline'
            className='border-slate-200 bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-900 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 self-start sm:self-auto cursor-pointer shadow-xs'
          >
            <Home className='h-4 w-4 text-emerald-600' />
            <span>Halaman Utama</span>
          </Button>
        </Link>
      </div>


      {/* Empty State – when no modules are active */}
      {statCards.length === 0 &&
        !isAbsensiEnabled &&
        !isJurnalEnabled &&
        !isNilaiEnabled && (
          <div className='flex flex-col items-center justify-center py-20 text-center gap-5 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50'>
            <div className='flex h-20 w-20 items-center justify-center rounded-2xl bg-white border border-slate-200 shadow-xs text-slate-300'>
              <LayoutGrid className='h-10 w-10' />
            </div>
            <div className='space-y-1.5 max-w-sm'>
              <h3 className='text-base font-extrabold text-slate-800'>
                Belum Ada Modul Aktif
              </h3>
              <p className='text-sm text-slate-500 leading-relaxed'>
                Anda belum mengaktifkan modul apapun pada dashboard. Aktifkan
                modul yang ingin ditampilkan melalui halaman pengaturan.
              </p>
            </div>
            <Link href='/settings'>
              <Button className='bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold gap-2 shadow-xs'>
                <Sparkles className='h-4 w-4' />
                Kelola Menu Modul
              </Button>
            </Link>
          </div>
        )}

      {/* Grid Stats */}
      {statCards.length > 0 && (
        <div className={`grid gap-4 ${gridColsClass}`}>
          {statCards.map((card, i) => {
            const Icon = card.icon;
            return (
              <div
                key={i}
                className={`bg-white border backdrop-blur-sm shadow-xs rounded-2xl p-4 sm:p-4.5 flex flex-col justify-between relative overflow-hidden transition-all duration-200 hover:shadow-sm bg-gradient-to-b ${card.color}`}
              >
                <div className='flex items-center justify-between gap-2 mb-3'>
                  <span className='text-xs font-extrabold uppercase tracking-wider text-slate-500/90 truncate'>
                    {card.title}
                  </span>
                  <div className='p-2 rounded-xl bg-white/90 border border-slate-200/80 shadow-2xs shrink-0'>
                    <Icon className='h-4 w-4' />
                  </div>
                </div>
                <div>
                  <div className='text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mb-1 leading-none'>
                    {card.value}
                  </div>
                  <p className='text-[11px] text-slate-500 font-medium truncate'>
                    {card.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Row 1: Jadwal Mengajar Hari Ini (2 col) & Distribusi Kehadiran (1 col) */}
      {(isJadwalEnabled || isAbsensiEnabled) && (
        <div className='grid gap-6 md:grid-cols-3 items-stretch'>
          {/* Jadwal Mengajar Hari Ini Card (Revamped Simple List) */}
          {isJadwalEnabled && (
            <Card
              className={`bg-white border-slate-200/80 rounded-2xl shadow-xs overflow-hidden flex flex-col py-0 gap-0 ${isAbsensiEnabled ? 'md:col-span-2' : 'md:col-span-3'}`}
            >
              <CardHeader className='flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:px-5 sm:py-4 border-b border-slate-100'>
                <div className='flex items-center gap-3 min-w-0'>
                  <div className='p-2.5 rounded-xl bg-sky-50 border border-sky-100 text-sky-600 shrink-0'>
                    <CalendarClock className='h-5 w-5' />
                  </div>
                  <div className='min-w-0'>
                    <CardTitle className='text-base font-bold text-slate-900 flex items-center gap-2 flex-wrap'>
                      <span>Jadwal Mengajar Hari Ini</span>
                      <span className='px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-sky-100 text-sky-800'>
                        {currentDayName}
                      </span>
                    </CardTitle>
                    <CardDescription className='text-xs text-slate-500 mt-0.5'>
                      {todaySlots.length > 0
                        ? `${todaySlots.length} sesi tatap muka dijadwalkan hari ini`
                        : `Tidak ada sesi mengajar tatap muka untuk hari ${currentDayName}`}
                    </CardDescription>
                  </div>
                </div>
                <Link href='/jadwal-mengajar' className='shrink-0'>
                  <Button
                    variant='outline'
                    size='sm'
                    className='text-xs font-semibold rounded-xl border-slate-200 hover:bg-slate-50 gap-1.5 h-8.5 cursor-pointer'
                  >
                    <span>Kelola Jadwal</span>
                    <ArrowRight className='h-3.5 w-3.5 text-slate-400' />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className='px-4 sm:px-5 py-3 flex-1'>
                {todaySlots.length > 0 ? (
                  <div className='divide-y divide-slate-100'>
                    {todaySlots.map((slot) => (
                      <div
                        key={slot.id}
                        className='flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 hover:bg-slate-50/70 -mx-2 px-2 rounded-xl transition-colors'
                      >
                        <div className='flex items-center gap-3 min-w-0 flex-1'>
                          <div className='flex flex-col items-center justify-center w-14 py-1.5 rounded-xl bg-sky-50/90 border border-sky-100 text-sky-700 shrink-0'>
                            <span className='text-[10px] font-extrabold uppercase leading-none'>
                              Jam {slot.period}
                            </span>
                            <span className='text-[10px] font-semibold text-sky-600/80 tabular-nums mt-1 leading-none'>
                              {slot.startTime}
                            </span>
                          </div>
                          <div className='min-w-0 flex-1'>
                            <p className='text-sm font-bold text-slate-900 truncate'>
                              {slot.subject}
                            </p>
                            <p className='text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 truncate'>
                              <Clock className='h-3 w-3 text-slate-400 shrink-0' />
                              <span className='tabular-nums'>
                                {slot.startTime} - {slot.endTime}
                              </span>
                              {slot.room && (
                                <>
                                  <span className='text-slate-300'>•</span>
                                  <span className='truncate'>{slot.room}</span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>
                        <span className='px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-bold shrink-0'>
                          Kelas {slot.className}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className='flex flex-col sm:flex-row items-center justify-between gap-3 py-5 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-center sm:text-left'>
                    <div className='flex items-center gap-3'>
                      <div className='p-2 rounded-lg bg-white border border-slate-200 text-slate-400 shrink-0 hidden sm:block'>
                        <Clock className='h-4 w-4' />
                      </div>
                      <p className='text-xs text-slate-600 font-medium'>
                        Tidak ada agenda jam mengajar tatap muka untuk hari ini ({currentDayName}). Anda dapat memeriksa atau mengatur jadwal mingguan Anda.
                      </p>
                    </div>
                    <Link href='/jadwal-mengajar' className='shrink-0'>
                      <Button
                        size='sm'
                        className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl h-8 px-3 cursor-pointer shadow-xs'
                      >
                        Buka Jadwal Mingguan
                      </Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Distribusi Kehadiran Pie Chart */}
          {isAbsensiEnabled && (
            <Card
              className={`bg-white border-slate-200/80 rounded-2xl shadow-xs flex flex-col justify-between py-0 gap-0 ${isJadwalEnabled ? 'md:col-span-1' : 'md:col-span-3'}`}
            >
              <CardHeader className='p-4 sm:px-5 sm:py-4 border-b border-slate-100'>
                <div className='flex items-center justify-between gap-2'>
                  <div className='min-w-0'>
                    <CardTitle className='text-base font-bold text-slate-900'>
                      Distribusi Kehadiran
                    </CardTitle>
                    <CardDescription className='text-xs text-slate-500 mt-0.5'>
                      Rincian status presensi bulan ini
                    </CardDescription>
                  </div>
                  <div className='p-2 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 shrink-0'>
                    <CalendarCheck2 className='h-4.5 w-4.5' />
                  </div>
                </div>
              </CardHeader>
              <CardContent className='p-4 sm:p-5 pt-3 flex flex-col justify-between flex-1 gap-4'>
                {stats.attendanceBreakdown.Hadir +
                  stats.attendanceBreakdown.Sakit +
                  stats.attendanceBreakdown.Izin +
                  stats.attendanceBreakdown.Alfa >
                  0 ? (
                  <>
                    <div className='h-44 sm:h-48 relative flex items-center justify-center my-auto'>
                      <ResponsiveContainer width='100%' height='100%'>
                        <PieChart
                          margin={{ top: 0, bottom: 0, left: 0, right: 0 }}
                        >
                          <Pie
                            data={stats.attendanceChartData}
                            cx='50%'
                            cy='50%'
                            innerRadius={52}
                            outerRadius={70}
                            paddingAngle={3}
                            dataKey='value'
                          >
                            {stats.attendanceChartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#ffffff',
                              borderColor: '#e2e8f0',
                              borderRadius: '12px',
                              boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                            }}
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            formatter={(value: any, name: any) => [
                              `${value} Log Kehadiran`,
                              name,
                            ]}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      {/* Central text displaying Rate */}
                      <div className='absolute inset-0 flex flex-col items-center justify-center pointer-events-none'>
                        <span className='text-2xl font-black text-slate-900 leading-none'>
                          {stats.monthlyAttendanceRate}%
                        </span>
                        <span className='text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-1'>
                          Hadir
                        </span>
                      </div>
                    </div>

                    {/* Attendance Breakdown Pills */}
                    <div className='grid grid-cols-4 gap-1.5 border-t border-slate-100 pt-3 text-center'>
                      <div className='bg-emerald-50/70 border border-emerald-100/80 rounded-xl p-1.5'>
                        <p className='text-xs font-black text-emerald-700 leading-tight'>
                          {stats.attendanceBreakdown.Hadir}
                        </p>
                        <p className='text-[10px] text-slate-500 font-medium mt-0.5'>
                          Hadir
                        </p>
                      </div>
                      <div className='bg-blue-50/70 border border-blue-100/80 rounded-xl p-1.5'>
                        <p className='text-xs font-black text-blue-700 leading-tight'>
                          {stats.attendanceBreakdown.Sakit}
                        </p>
                        <p className='text-[10px] text-slate-500 font-medium mt-0.5'>
                          Sakit
                        </p>
                      </div>
                      <div className='bg-amber-50/70 border border-amber-100/80 rounded-xl p-1.5'>
                        <p className='text-xs font-black text-amber-700 leading-tight'>
                          {stats.attendanceBreakdown.Izin}
                        </p>
                        <p className='text-[10px] text-slate-500 font-medium mt-0.5'>
                          Izin
                        </p>
                      </div>
                      <div className='bg-rose-50/70 border border-rose-100/80 rounded-xl p-1.5'>
                        <p className='text-xs font-black text-rose-700 leading-tight'>
                          {stats.attendanceBreakdown.Alfa}
                        </p>
                        <p className='text-[10px] text-slate-500 font-medium mt-0.5'>
                          Alfa
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className='flex flex-col items-center justify-center py-7 text-center gap-2.5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 my-auto px-4'>
                    <div className='p-3 rounded-2xl bg-blue-50 border border-blue-100 text-blue-500 shadow-xs'>
                      <CalendarCheck2 className='h-6 w-6' />
                    </div>
                    <div>
                      <p className='text-xs font-bold text-slate-800'>
                        Belum Ada Data Presensi Bulan Ini
                      </p>
                      <p className='text-[11px] text-slate-500 mt-1 max-w-xs leading-relaxed font-medium'>
                        Mulai catat presensi harian siswa untuk melihat
                        statistik & distribusi kehadiran.
                      </p>
                    </div>
                    <Link href='/absensi'>
                      <Button
                        size='sm'
                        className='bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl h-8.5 px-3.5 gap-1.5 shadow-xs cursor-pointer mt-1'
                      >
                        <Plus className='h-3.5 w-3.5' />
                        Input Presensi Sekarang
                      </Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Row 2: Agenda KBM & Jurnal Pembelajaran Terkini */}
      {isJurnalEnabled && (
        <Card className='bg-white border-slate-200/80 rounded-2xl shadow-xs overflow-hidden flex flex-col justify-between py-0 gap-0'>
          <CardHeader className='flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 border-b border-slate-100'>
            <div className='flex items-center gap-3'>
              <div>
                <CardTitle className='text-base font-bold text-slate-900'>
                  Agenda KBM & Jurnal Pembelajaran Terkini
                </CardTitle>
                <CardDescription className='text-xs text-slate-500 mt-0.5'>
                  Daftar riwayat agenda mengajar tatap muka dan rekapitulasi absensi siswa terbaru
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className='p-4 sm:p-5 flex-1 flex flex-col justify-between'>
            {stats.recentJournals && stats.recentJournals.length > 0 ? (
              <div className='space-y-3'>
                <div className='overflow-x-auto rounded-xl border border-slate-200/80'>
                  <table className='w-full text-left text-xs text-slate-700'>
                    <thead className='bg-slate-50 border-b border-slate-200/80 text-slate-500 font-bold uppercase text-[10px] tracking-wider'>
                      <tr>
                        <th className='py-3 px-4'>Pertemuan & Tanggal</th>
                        <th className='py-3 px-4'>
                          Mata Pelajaran & Materi
                        </th>
                        <th className='py-3 px-4 text-center'>
                          Absensi (S / I / A)
                        </th>
                        <th className='py-3 px-4'>Kegiatan & Catatan</th>
                      </tr>
                    </thead>
                    <tbody className='divide-y divide-slate-100 bg-white font-medium'>
                      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                      {stats.recentJournals.map((j: any) => {
                        const activityLines = formatActivityLines(
                          j.learningActivity || j.notes,
                        );
                        const hasSeparateNotes =
                          Boolean(j.notes) &&
                          Boolean(j.learningActivity) &&
                          j.notes.trim() !== j.learningActivity.trim();
                        const notesLines = hasSeparateNotes
                          ? formatActivityLines(j.notes)
                          : [];

                        return (
                          <tr
                            key={j.id}
                            className='hover:bg-slate-50/80 transition-colors'
                          >
                            <td className='py-3.5 px-4 whitespace-nowrap align-top'>
                              <div className='flex items-center gap-2'>
                                <span className='px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[10px] font-extrabold shrink-0'>
                                  Sesi {j.meetingNo}
                                </span>
                                <span className='text-slate-900 font-bold'>
                                  {j.date}
                                </span>
                              </div>
                            </td>
                            <td className='py-3.5 px-4 align-top'>
                              <div>
                                <p className='font-bold text-slate-900'>
                                  {j.subject}
                                </p>
                                <p className='text-slate-500 text-[11px] mt-0.5 whitespace-pre-line break-words max-w-xs'>
                                  {j.material}
                                </p>
                              </div>
                            </td>
                            <td className='py-3.5 px-4 text-center whitespace-nowrap align-top'>
                              <div className='inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-bold'>
                                <span className='text-amber-600'>
                                  S: {j.absentS}
                                </span>
                                <span className='text-slate-300'>•</span>
                                <span className='text-blue-600'>
                                  I: {j.absentI}
                                </span>
                                <span className='text-slate-300'>•</span>
                                <span className='text-rose-600'>
                                  A: {j.absentA}
                                </span>
                              </div>
                            </td>
                            <td className='py-3.5 px-4 align-top min-w-[200px] max-w-md'>
                              {activityLines.length === 0 &&
                                notesLines.length === 0 ? (
                                <span className='text-slate-400 text-[11px]'>
                                  -
                                </span>
                              ) : (
                                <div className='space-y-1.5 text-[11px] leading-relaxed'>
                                  {activityLines.length > 0 && (
                                    <div className='space-y-1 text-slate-700 font-medium'>
                                      {activityLines.map((line, idx) => (
                                        <div
                                          key={idx}
                                          className='break-words whitespace-pre-line'
                                        >
                                          {line}
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  {notesLines.length > 0 && (
                                    <div className='pt-1 border-t border-slate-100 text-slate-500 space-y-0.5'>
                                      <span className='font-bold text-[10px] uppercase tracking-wider text-slate-400 block'>
                                        Catatan:
                                      </span>
                                      {notesLines.map((line, idx) => (
                                        <div
                                          key={idx}
                                          className='italic break-words whitespace-pre-line'
                                        >
                                          {line}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className='flex flex-col items-center justify-center py-8 text-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 my-auto'>
                <div className='p-2.5 rounded-xl bg-white border border-slate-200 text-slate-400 shadow-2xs'>
                  <BookMarked className='h-6 w-6' />
                </div>
                <p className='text-xs font-bold text-slate-700 mt-1'>
                  Belum Ada Catatan Jurnal Mengajar
                </p>
                <p className='text-[11px] text-slate-400 max-w-xs leading-relaxed'>
                  Catatan jurnal kegiatan mengajar dan KBM guru akan
                  tersusun rapi di tabel rekap ini.
                </p>
                <Link href='/jurnal' className='mt-2'>
                  <Button
                    size='sm'
                    className='bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs px-4 h-9 cursor-pointer shadow-xs'
                  >
                    Buat Jurnal Baru
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Row 3: Statistik Pertemuan & Ketidakhadiran (2 col) & Notifikasi Evaluasi Akademik (1 col) */}
      {((isJurnalEnabled &&
        stats.journalMonthlyStats &&
        stats.journalMonthlyStats.length > 0) ||
        isNilaiEnabled) && (() => {
        const showJournalChart =
          isJurnalEnabled &&
          Boolean(
            stats.journalMonthlyStats && stats.journalMonthlyStats.length > 0,
          );

        return (
          <div className='grid gap-6 md:grid-cols-3 items-stretch'>
            {/* Monthly Journal Meetings & Absence Analytics Chart */}
            {showJournalChart && (
              <Card
                className={`bg-white border-slate-200/80 rounded-2xl shadow-xs flex flex-col justify-between overflow-hidden py-0 gap-0 ${isNilaiEnabled ? 'md:col-span-2' : 'md:col-span-3'}`}
              >
                <CardHeader className='flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 border-b border-slate-100'>
                  <div className='min-w-0 flex-1'>
                    <CardTitle className='text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2'>
                      <span>
                        Statistik Pertemuan & Ketidakhadiran Siswa Per Bulan
                      </span>
                    </CardTitle>
                    <CardDescription className='text-xs text-slate-500 mt-0.5'>
                      Grafik intensitas agenda harian mengajar guru dan
                      rekapitulasi absensi per bulan
                    </CardDescription>
                  </div>
                  <div className='text-left sm:text-right text-xs bg-emerald-50/80 sm:bg-transparent p-2.5 sm:p-0 rounded-xl border border-emerald-100 sm:border-none shrink-0'>
                    <span className='text-slate-500 inline sm:block font-medium mr-1 sm:mr-0'>
                      Total Agenda Jurnal:
                    </span>
                    <span className='text-emerald-700 font-extrabold text-xs sm:text-sm'>
                      {stats.totalJournalEntries || 0} Pertemuan
                    </span>
                  </div>
                </CardHeader>
                <CardContent className='h-72 sm:h-80 p-4 sm:p-5 pt-4 flex-1'>
                  <ResponsiveContainer width='100%' height='100%'>
                    <BarChart
                      data={stats.journalMonthlyStats}
                      margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray='3 3'
                        stroke='#f1f5f9'
                        vertical={false}
                      />
                      <XAxis
                        dataKey='month'
                        stroke='#64748b'
                        fontSize={10}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke='#64748b'
                        fontSize={10}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e2e8f0',
                          borderRadius: '12px',
                          fontSize: '12px',
                          boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                        }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: '10px', paddingTop: '8px' }}
                      />
                      <Bar
                        dataKey='Pertemuan'
                        fill='#047857'
                        radius={[4, 4, 0, 0]}
                        name='Sesi Pertemuan'
                      />
                      <Bar
                        dataKey='Sakit'
                        fill='#b45309'
                        radius={[4, 4, 0, 0]}
                        name='Sakit (S)'
                      />
                      <Bar
                        dataKey='Izin'
                        fill='#1d4ed8'
                        radius={[4, 4, 0, 0]}
                        name='Izin (I)'
                      />
                      <Bar
                        dataKey='Alpha'
                        fill='#be123c'
                        radius={[4, 4, 0, 0]}
                        name='Alpha (A)'
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            {/* Notifications Alert Center */}
            {isNilaiEnabled && (
              <div
                className={`flex flex-col ${showJournalChart ? 'md:col-span-1' : 'md:col-span-3'}`}
              >
                {stats.lowGradeNotifications.length > 0 ? (
                  <Card className='bg-white border-slate-200/80 rounded-2xl shadow-xs flex-1 flex flex-col overflow-hidden py-0 gap-0'>
                    <CardHeader className='flex flex-row items-start gap-3 p-4 sm:p-5 border-b border-slate-100'>
                      <div className='p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 shrink-0 mt-0.5'>
                        <AlertCircle className='h-4.5 w-4.5' />
                      </div>
                      <div className='min-w-0 flex-1'>
                        <CardTitle className='text-sm sm:text-base font-bold text-slate-900 leading-snug'>
                          Notifikasi Evaluasi Akademik
                        </CardTitle>
                        <CardDescription className='text-xs text-slate-500 mt-0.5'>
                          Siswa dengan nilai di bawah KKM (&lt; {kkm})
                        </CardDescription>
                      </div>
                    </CardHeader>
                    <CardContent className='p-4 sm:p-5 flex-1 flex flex-col justify-between'>
                      <div className='divide-y divide-slate-100'>
                        {stats.lowGradeNotifications.map((notif) => (
                          <div
                            key={notif.gradeId}
                            className='flex items-center justify-between py-2.5 first:pt-0 last:pb-0 gap-3 group'
                          >
                            <div className='min-w-0 flex-1'>
                              <span className='text-xs sm:text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors duration-150 block truncate'>
                                {notif.studentName}
                              </span>
                              <span className='text-[11px] text-slate-500 font-medium block truncate mt-0.5'>
                                {notif.subject} ({notif.category}) • Kelas {notif.className}
                              </span>
                            </div>
                            <span className='text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full shrink-0 tabular-nums'>
                              Skor: {notif.score}
                            </span>
                          </div>
                        ))}
                      </div>
                      <Link href='/nilai' className='mt-4 pt-3 border-t border-slate-100 block'>
                        <Button
                          variant='outline'
                          size='sm'
                          className='w-full text-xs font-semibold rounded-xl border-slate-200 hover:bg-slate-50 gap-1.5 h-8.5 cursor-pointer'
                        >
                          <span>Lihat Semua Nilai</span>
                          <ArrowRight className='h-3.5 w-3.5 text-slate-400' />
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                ) : (
                  <Card className='bg-gradient-to-br from-emerald-50/90 via-teal-50/40 to-white border-emerald-200/80 rounded-2xl shadow-xs flex-1 flex flex-col justify-center p-5'>
                    <div className='flex flex-col items-center text-center gap-3'>
                      <div className='p-3 rounded-2xl bg-emerald-100/80 border border-emerald-200/80 text-emerald-700'>
                        <CheckCircle2 className='h-6 w-6' />
                      </div>
                      <div>
                        <h3 className='text-sm sm:text-base font-extrabold text-slate-900'>
                          Seluruh Siswa Lulus KKM (≥ {kkm})
                        </h3>
                        <p className='text-xs text-slate-500 mt-1 leading-relaxed'>
                          Tidak ada siswa dengan nilai di bawah standar saat ini. Seluruh pencapaian akademis dalam kondisi baik.
                        </p>
                      </div>
                      <span className='inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/80 text-emerald-800 text-xs font-bold border border-emerald-200/80 shadow-2xs'>
                        <CheckCircle2 className='h-3.5 w-3.5 text-emerald-600' />
                        Evaluasi Aman
                      </span>
                    </div>
                  </Card>
                )}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
