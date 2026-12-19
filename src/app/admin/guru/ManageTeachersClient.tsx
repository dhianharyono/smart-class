'use client';

import React, { useState } from 'react';
import {
  updateTeacher,
  deleteTeacher,
  createTeacher,
} from '@/actions/adminActions';
import { toast } from 'sonner';
import {
  Search,
  Edit2,
  Trash2,
  School,
  X,
  AlertTriangle,
  AlertCircle,
  Loader2,
  Calendar,
  Plus,
  Eye,
  EyeOff,
  Clock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

interface Teacher {
  _id: string;
  name: string;
  email: string;
  schoolName?: string;
  className?: string;
  classes?: string[];
  role?: 'Wali Kelas' | 'Kepala Sekolah';
  isEmailVerified?: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
}

interface ManageTeachersClientProps {
  initialTeachers: Teacher[];
  schools: Array<{ _id: string; name: string }>;
}

export default function ManageTeachersClient({
  initialTeachers,
  schools,
}: ManageTeachersClientProps) {
  const [teachers, setTeachers] = useState<Teacher[]>(initialTeachers);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSchoolFilter, setSelectedSchoolFilter] = useState('');
  const [selectedEmailStatusFilter, setSelectedEmailStatusFilter] = useState<
    'all' | 'verified' | 'unverified'
  >('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal states
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);

  // Edit Form states
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editSchool, setEditSchool] = useState('');
  const [editClass, setEditClass] = useState('');
  const [editRole, setEditRole] = useState<'Wali Kelas' | 'Kepala Sekolah'>(
    'Wali Kelas',
  );
  const [editIsEmailVerified, setEditIsEmailVerified] = useState(false);

  // Create Form states
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newSchool, setNewSchool] = useState('');
  const [newClass, setNewClass] = useState('');
  const [newRole, setNewRole] = useState<'Wali Kelas' | 'Kepala Sekolah'>(
    'Wali Kelas',
  );
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [loading, setLoading] = useState(false);

  // Search, School & Email Status Filter (default urut dari Terakhir Login terbaru)
  const filteredTeachers = teachers
    .filter((t) => {
      const query = searchQuery.toLowerCase();
      const teacherClasses =
        Array.isArray(t.classes) && t.classes.length > 0
          ? t.classes
          : t.className
            ? [t.className]
            : [];
      const matchesClass = teacherClasses.some((c) =>
        c.toLowerCase().includes(query),
      );
      const matchesSearch =
        t.name.toLowerCase().includes(query) ||
        t.email.toLowerCase().includes(query) ||
        (t.schoolName || '').toLowerCase().includes(query) ||
        matchesClass;

      const matchesSchool =
        !selectedSchoolFilter || t.schoolName === selectedSchoolFilter;

      const matchesEmailStatus =
        selectedEmailStatusFilter === 'all' ||
        (selectedEmailStatusFilter === 'verified'
          ? Boolean(t.isEmailVerified)
          : !t.isEmailVerified);

      return matchesSearch && matchesSchool && matchesEmailStatus;
    })
    .sort((a, b) => {
      const timeA = a.lastLoginAt ? new Date(a.lastLoginAt).getTime() : 0;
      const timeB = b.lastLoginAt ? new Date(b.lastLoginAt).getTime() : 0;
      if (timeB !== timeA) return timeB - timeA;
      return a.name.localeCompare(b.name, 'id-ID');
    });

  // Pagination
  const totalItems = filteredTeachers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedTeachers = filteredTeachers.slice(startIndex, endIndex);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleSchoolFilterChange = (value: string) => {
    setSelectedSchoolFilter(value === '__ALL__' ? '' : value);
    setCurrentPage(1);
  };

  const handleEmailStatusFilterChange = (
    value: 'all' | 'verified' | 'unverified',
  ) => {
    setSelectedEmailStatusFilter(value);
    setCurrentPage(1);
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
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

  const openEditModal = (teacher: Teacher) => {
    setSelectedTeacher(teacher);
    setEditName(teacher.name);
    setEditEmail(teacher.email);
    setEditSchool(teacher.schoolName || '');
    setEditClass(
      teacher.classes && teacher.classes.length > 0
        ? teacher.classes.join(', ')
        : teacher.className || '',
    );
    setEditRole(teacher.role || 'Wali Kelas');
    setEditIsEmailVerified(Boolean(teacher.isEmailVerified));
    setIsEditOpen(true);
  };

  const openDeleteModal = (teacher: Teacher) => {
    setSelectedTeacher(teacher);
    setIsDeleteOpen(true);
  };

  const openCreateModal = () => {
    setNewName('');
    setNewEmail('');
    setNewPassword('');
    setNewSchool(schools.length > 0 ? schools[0].name : '');
    setNewClass('');
    setNewRole('Wali Kelas');
    setShowNewPassword(false);
    setIsCreateOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newEmail || !newSchool || !newClass) {
      toast.error('Nama, Email, Sekolah, dan Kelas wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const res = await createTeacher({
        name: newName,
        email: newEmail,
        password: newPassword || undefined,
        schoolName: newSchool,
        className: newClass,
        role: newRole,
      });

      if (res.success && res.teacher) {
        toast.success(`Guru/Wali kelas "${newName}" berhasil ditambahkan.`);
        setTeachers((prev) => [res.teacher as Teacher, ...prev]);
        setIsCreateOpen(false);
      } else {
        toast.error(res.error || 'Gagal menambahkan wali kelas.');
      }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      toast.error(err.message || 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeacher) return;
    if (!editName || !editEmail || !editSchool) {
      toast.error('Nama, Email, dan Sekolah wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const res = await updateTeacher(selectedTeacher._id, {
        name: editName,
        email: editEmail,
        schoolName: editSchool,
        className: editClass,
        role: editRole,
        isEmailVerified: editIsEmailVerified,
      });

      if (res.success) {
        toast.success('Data guru berhasil diubah.');
        const parsedEditClasses = editClass
          ? Array.from(
              new Set(
                editClass
                  .split(/[,/]/)
                  .map((s) => s.trim())
                  .filter(Boolean),
              ),
            )
          : [];
        setTeachers((prev) =>
          prev.map((t) =>
            t._id === selectedTeacher._id
              ? {
                  ...t,
                  name: editName,
                  email: editEmail,
                  schoolName: editSchool,
                  className: parsedEditClasses[0] || editClass,
                  classes:
                    parsedEditClasses.length > 0
                      ? parsedEditClasses
                      : editClass
                        ? [editClass]
                        : [],
                  role: editRole,
                  isEmailVerified: editIsEmailVerified,
                }
              : t,
          ),
        );
        setIsEditOpen(false);
      } else {
        toast.error(res.error || 'Gagal mengubah data guru.');
      }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      toast.error(err.message || 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!selectedTeacher) return;
    setLoading(true);
    try {
      const res = await deleteTeacher(selectedTeacher._id);
      if (res.success) {
        toast.success(
          `Akun ${selectedTeacher.name} dan seluruh data kelas berhasil dihapus.`,
        );
        setTeachers((prev) =>
          prev.filter((t) => t._id !== selectedTeacher._id),
        );
        setIsDeleteOpen(false);
      } else {
        toast.error(res.error || 'Gagal menghapus data.');
      }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      toast.error(err.message || 'Terjadi kesalahan.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className='space-y-6'>
      {/* Header */}
      <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4'>
        <div>
          <h2 className='text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900'>
            Kelola Guru
          </h2>
          <p className='text-slate-600 text-xs sm:text-sm mt-1'>
            Daftar, tambah, edit profil kelas/sekolah, dan hapus akun guru
            beserta data mereka di database.
          </p>
        </div>
        <Button
          onClick={openCreateModal}
          className='bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl cursor-pointer text-xs font-semibold py-2.5 px-4 flex items-center justify-center gap-2 w-full sm:w-auto shadow-xs transition-all duration-200'
        >
          <Plus className='h-4 w-4' />
          <span>Tambah Guru</span>
        </Button>
      </div>

      {/* Unified Filter + Table + Pagination Card */}
      <Card className='bg-white border-slate-200/80 rounded-2xl shadow-xs overflow-hidden py-0 gap-0'>
        {/* Top Compact Search & Filter Toolbar */}
        <div className='flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 border-b border-slate-100'>
          {/* Compact Search Input */}
          <div className='relative w-full sm:w-64 md:w-72 shrink-0'>
            <div className='absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400'>
              <Search className='h-4 w-4' />
            </div>
            <input
              type='text'
              placeholder='Cari guru, email, kelas...'
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className='w-full pl-10 pr-8 h-9 bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:border-slate-300 focus:bg-white focus:outline-none rounded-xl text-xs font-medium transition-all'
            />
            {searchQuery && (
              <button
                type='button'
                onClick={() => handleSearchChange('')}
                aria-label='Hapus pencarian'
                className='absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer'
              >
                <X className='h-3.5 w-3.5' />
              </button>
            )}
          </div>

          {/* Right: Compact Dropdown Filters */}
          <div className='flex flex-wrap items-center gap-2 lg:justify-end'>
            <Select
              value={selectedSchoolFilter || '__ALL__'}
              onValueChange={(val) => val && handleSchoolFilterChange(val)}
            >
              <SelectTrigger className='h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer w-fit'>
                <SelectValue placeholder='Semua Sekolah'>
                  {selectedSchoolFilter || 'Semua Sekolah'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className='bg-white border-slate-200 text-slate-900 rounded-xl'>
                <SelectItem value='__ALL__'>Semua Sekolah</SelectItem>
                {schools.map((s) => (
                  <SelectItem key={s._id} value={s.name}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={selectedEmailStatusFilter}
              onValueChange={(val) =>
                val &&
                handleEmailStatusFilterChange(
                  val as 'all' | 'verified' | 'unverified',
                )
              }
            >
              <SelectTrigger className='h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer w-fit'>
                <SelectValue placeholder='Semua Status Email'>
                  {selectedEmailStatusFilter === 'all'
                    ? 'Semua Status Email'
                    : selectedEmailStatusFilter === 'verified'
                      ? 'Terverifikasi'
                      : 'Belum Verifikasi'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className='bg-white border-slate-200 text-slate-900 rounded-xl'>
                <SelectItem value='all'>Semua Status Email</SelectItem>
                <SelectItem value='verified'>Terverifikasi</SelectItem>
                <SelectItem value='unverified'>Belum Verifikasi</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <CardContent className='p-0'>
          {paginatedTeachers.length > 0 ? (
            <>
              <div className='overflow-x-auto min-w-0 max-w-full'>
                <table className='w-full min-w-[950px] text-left text-sm text-slate-700 border-collapse'>
                  <thead>
                    <tr className='border-b border-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider bg-slate-50'>
                      <th className='py-3.5 px-6'>Nama Guru / Email</th>
                      <th className='py-3.5 px-6'>Sekolah</th>
                      <th className='py-3.5 px-6'>Kelas</th>
                      <th className='py-3.5 px-6 text-center'>Status Email</th>
                      <th className='py-3.5 px-6'>Terakhir Login</th>
                      <th className='py-3.5 px-6'>Tanggal Terdaftar</th>
                      <th className='py-3.5 px-6 text-center'>Aksi</th>
                    </tr>
                  </thead>
                  <tbody className='divide-y divide-slate-100'>
                    {paginatedTeachers.map((teacher) => {
                    const teacherClasses =
                      teacher.classes && teacher.classes.length > 0
                        ? teacher.classes
                        : teacher.className
                          ? [teacher.className]
                          : [];

                    return (
                      <tr
                        key={teacher._id}
                        className='hover:bg-slate-50/80 transition-colors group'
                      >
                        <td className='py-4 px-6'>
                          <div className='flex flex-col'>
                            <span className='font-bold text-slate-900 group-hover:text-emerald-700 transition-colors'>
                              {teacher.name}
                            </span>
                            <div className='flex items-center gap-2 mt-0.5'>
                              <span className='text-xs text-slate-500 font-medium'>
                                {teacher.email}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className='py-4 px-6 text-slate-800 font-medium'>
                          <div className='flex items-center gap-2'>
                            <School className='h-4 w-4 text-slate-400' />
                            <span>{teacher.schoolName || '-'}</span>
                          </div>
                        </td>
                        <td className='py-4 px-6'>
                          <div className='flex flex-wrap gap-1 items-center'>
                            {teacherClasses.length > 0 ? (
                              <>
                                {teacherClasses.slice(0, 2).map((cls, idx) => (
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
                              <span className='bg-slate-100 border border-slate-200 text-slate-500 px-2 py-0.5 rounded text-[11px] font-mono font-medium'>
                                Kelas -
                              </span>
                            )}
                          </div>
                        </td>
                        <td className='py-4 px-6 text-center whitespace-nowrap'>
                          {teacher.isEmailVerified ? (
                            <span className='inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200'>
                              <CheckCircle2 className='h-3.5 w-3.5 text-emerald-600' />
                              <span>Terverifikasi</span>
                            </span>
                          ) : (
                            <span className='inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200'>
                              <AlertCircle className='h-3.5 w-3.5 text-amber-600' />
                              <span>Belum Verifikasi</span>
                            </span>
                          )}
                        </td>
                        <td className='py-4 px-6 text-slate-600 text-xs font-medium'>
                          {formatLastLogin(teacher.lastLoginAt) ? (
                            <div className='flex items-center gap-1.5 whitespace-nowrap'>
                              <Clock className='h-3.5 w-3.5 text-slate-400 shrink-0' />
                              <span>{formatLastLogin(teacher.lastLoginAt)}</span>
                            </div>
                          ) : (
                            <span className='text-slate-400 italic text-[11px] whitespace-nowrap'>
                              Belum pernah login
                            </span>
                          )}
                        </td>
                        <td className='py-4 px-6 text-slate-500 text-xs font-medium'>
                          <div className='flex items-center gap-1.5 whitespace-nowrap'>
                            <Calendar className='h-3.5 w-3.5' />
                            <span>
                              {new Date(teacher.createdAt).toLocaleDateString(
                                'id-ID',
                                {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                },
                              )}
                            </span>
                          </div>
                        </td>
                        <td className='py-4 px-6 text-center'>
                          <div className='flex justify-center items-center gap-2'>
                            <Button
                              variant='ghost'
                              size='icon'
                              onClick={() => openEditModal(teacher)}
                              className='h-8 w-8 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-200 rounded-xl cursor-pointer'
                            >
                              <Edit2 className='h-3.5 w-3.5' />
                            </Button>
                            <Button
                              variant='ghost'
                              size='icon'
                              onClick={() => openDeleteModal(teacher)}
                              className='h-8 w-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-xl cursor-pointer'
                            >
                              <Trash2 className='h-3.5 w-3.5' />
                            </Button>
                          </div>
                        </td>
                      </tr>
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
                      {totalItems}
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
            </>
          ) : (
            <div className='flex flex-col items-center justify-center py-16 text-slate-400 text-xs gap-1 px-6'>
              <AlertCircle className='h-8 w-8 text-slate-300' />
              <span className='font-bold text-slate-700'>
                Tidak ada wali kelas ditemukan.
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Modal Custom Overlay */}
      {isEditOpen && selectedTeacher && (
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4'>
          <div className='bg-white border border-slate-200 w-full max-w-md rounded-2xl shadow-2xl p-6 relative animate-in zoom-in-95 duration-200 text-slate-900'>
            <button
              onClick={() => setIsEditOpen(false)}
              className='absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer'
            >
              <X className='h-5 w-5' />
            </button>
            <h3 className='text-lg font-bold text-slate-900 mb-4'>
              Edit Profil Wali Kelas
            </h3>
            <form onSubmit={handleEditSubmit} className='space-y-4'>
              <div className='space-y-1'>
                <label className='text-[10px] font-bold text-slate-500 tracking-wider uppercase'>
                  Nama Lengkap
                </label>
                <input
                  type='text'
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  disabled={loading}
                  className='w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 text-slate-900 disabled:opacity-50'
                />
              </div>
              <div className='space-y-1'>
                <label className='text-[10px] font-bold text-slate-500 tracking-wider uppercase'>
                  Email
                </label>
                <input
                  type='email'
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  required
                  disabled={loading}
                  className='w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 text-slate-900 disabled:opacity-50'
                />
              </div>
              <div className='space-y-1'>
                <label className='text-[10px] font-bold text-slate-500 tracking-wider uppercase'>
                  Peran (Role)
                </label>
                <select
                  value={editRole}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  onChange={(e) => setEditRole(e.target.value as any)}
                  required
                  disabled={loading}
                  className='w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 text-slate-900 disabled:opacity-50 cursor-pointer font-medium'
                >
                  <option
                    value='Wali Kelas'
                    className='bg-white text-slate-900'
                  >
                    Wali Kelas
                  </option>
                  <option
                    value='Kepala Sekolah'
                    className='bg-white text-slate-900'
                  >
                    Kepala Sekolah
                  </option>
                </select>
              </div>
              <div className='grid grid-cols-2 gap-4'>
                <div className='space-y-1'>
                  <label className='text-[10px] font-bold text-slate-500 tracking-wider uppercase'>
                    Sekolah
                  </label>
                  <select
                    value={editSchool}
                    onChange={(e) => setEditSchool(e.target.value)}
                    required
                    disabled={loading}
                    className='w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 text-slate-900 disabled:opacity-50 cursor-pointer font-medium'
                  >
                    <option value='' disabled>
                      Pilih Sekolah
                    </option>
                    {schools.map((s) => (
                      <option
                        key={s._id}
                        value={s.name}
                        className='bg-white text-slate-900'
                      >
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className='space-y-1'>
                  <div>
                    <label className='block text-xs font-semibold text-slate-700 mb-1'>
                      Nama Kelas{' '}
                      <span className='text-slate-400'>(misal: 5A, 5B)</span>{' '}
                      <span className='text-rose-500'>*</span>
                    </label>
                    <input
                      type='text'
                      required
                      value={editClass}
                      onChange={(e) => setEditClass(e.target.value)}
                      placeholder='Contoh: 5A, 5B'
                      className='w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 text-slate-900 disabled:opacity-50'
                    />
                  </div>
                </div>
              </div>

              <div className='flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl'>
                <div>
                  <label className='text-xs font-bold text-slate-800 block'>
                    Status Verifikasi Email
                  </label>
                  <p className='text-[11px] text-slate-500'>
                    {editIsEmailVerified
                      ? 'Email sudah terverifikasi'
                      : 'Email belum terverifikasi'}
                  </p>
                </div>
                <button
                  type='button'
                  onClick={() => setEditIsEmailVerified((prev) => !prev)}
                  className={cn(
                    'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none',
                    editIsEmailVerified ? 'bg-emerald-600' : 'bg-slate-300',
                  )}
                >
                  <span
                    className={cn(
                      'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out',
                      editIsEmailVerified ? 'translate-x-5' : 'translate-x-0',
                    )}
                  />
                </button>
              </div>

              <div className='pt-2 flex justify-end gap-3'>
                <Button
                  type='button'
                  variant='ghost'
                  onClick={() => setIsEditOpen(false)}
                  disabled={loading}
                  className='rounded-xl border border-slate-200 hover:bg-slate-100 cursor-pointer text-xs font-semibold'
                >
                  Batal
                </Button>
                <Button
                  type='submit'
                  disabled={loading}
                  className='bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl cursor-pointer text-xs font-semibold flex items-center gap-1.5 shadow-xs'
                >
                  {loading ? (
                    <>
                      <Loader2 className='h-3 w-3 animate-spin' />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Perubahan</span>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal Custom Overlay */}
      {isDeleteOpen && selectedTeacher && (
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4'>
          <div className='bg-white border border-slate-200 w-full max-w-md rounded-2xl shadow-2xl p-6 relative animate-in zoom-in-95 duration-200 text-slate-900'>
            <button
              onClick={() => setIsDeleteOpen(false)}
              className='absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer'
            >
              <X className='h-5 w-5' />
            </button>

            <div className='flex items-center gap-3 text-rose-600 mb-4'>
              <div className='p-2 rounded-xl bg-rose-50 border border-rose-200'>
                <AlertTriangle className='h-5 w-5' />
              </div>
              <h3 className='text-lg font-bold text-slate-900'>
                Hapus Akun Guru?
              </h3>
            </div>

            <div className='space-y-3 mb-6'>
              <p className='text-sm text-slate-700'>
                Apakah Anda yakin ingin menghapus akun guru{' '}
                <strong className='text-slate-900'>
                  {selectedTeacher.name}
                </strong>
                ?
              </p>
              <div className='p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 space-y-1'>
                <p className='font-bold text-rose-800'>
                  ⚠️ PENTING: Tindakan ini bersifat permanen!
                </p>
                <p>
                  Menghapus akun ini juga akan menghapus secara bersih data
                  berikut dari database:
                </p>
                <ul className='list-disc list-inside mt-1 space-y-0.5 text-slate-600 font-medium'>
                  <li>Semua data Siswa di kelas tersebut</li>
                  <li>Semua histori Absensi Kelas</li>
                  <li>Semua rekam Nilai Akademik</li>
                </ul>
              </div>
            </div>

            <div className='flex justify-end gap-3'>
              <Button
                type='button'
                variant='ghost'
                onClick={() => setIsDeleteOpen(false)}
                disabled={loading}
                className='rounded-xl border border-slate-200 hover:bg-slate-100 cursor-pointer text-xs font-semibold'
              >
                Batal
              </Button>
              <Button
                onClick={handleDeleteConfirm}
                disabled={loading}
                className='bg-rose-600 hover:bg-rose-700 text-white rounded-xl cursor-pointer text-xs font-semibold flex items-center gap-1.5 shadow-xs'
              >
                {loading ? (
                  <>
                    <Loader2 className='h-3 w-3 animate-spin' />
                    <span>Menghapus...</span>
                  </>
                ) : (
                  <span>Ya, Hapus Permanen</span>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Create Modal Custom Overlay */}
      {isCreateOpen && (
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4'>
          <div className='bg-white border border-slate-200 w-full max-w-md rounded-2xl shadow-2xl p-6 relative animate-in zoom-in-95 duration-200 text-slate-900'>
            <button
              onClick={() => setIsCreateOpen(false)}
              className='absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer'
            >
              <X className='h-5 w-5' />
            </button>
            <h3 className='text-lg font-bold text-slate-900 mb-4'>
              Tambah Wali Kelas Baru
            </h3>

            {schools.length === 0 ? (
              <div className='text-center py-6 text-slate-600 text-sm space-y-3'>
                <p>⚠️ Tidak ada sekolah terdaftar di sistem.</p>
                <p className='text-xs text-slate-500'>
                  Harap tambahkan sekolah terlebih dahulu di halaman Kelola
                  Sekolah sebelum membuat wali kelas.
                </p>
                <Button
                  onClick={() => setIsCreateOpen(false)}
                  className='bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs py-2 px-4 cursor-pointer font-semibold'
                >
                  Tutup
                </Button>
              </div>
            ) : (
              <form onSubmit={handleCreateSubmit} className='space-y-4'>
                <div className='space-y-1'>
                  <label className='text-[10px] font-bold text-slate-500 tracking-wider uppercase'>
                    Nama Lengkap & Gelar
                  </label>
                  <input
                    type='text'
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    required
                    placeholder='Nama Lengkap & Gelar'
                    disabled={loading}
                    className='w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 text-slate-900 placeholder-slate-400 disabled:opacity-50'
                  />
                </div>

                <div className='space-y-1'>
                  <label className='text-[10px] font-bold text-slate-500 tracking-wider uppercase'>
                    Email / Username
                  </label>
                  <input
                    type='text'
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    required
                    placeholder='Email atau Username wali kelas'
                    disabled={loading}
                    className='w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 text-slate-900 placeholder-slate-400 disabled:opacity-50'
                  />
                </div>

                <div className='space-y-1'>
                  <label className='text-[10px] font-bold text-slate-500 tracking-wider uppercase'>
                    Peran (Role)
                  </label>
                  <select
                    value={newRole}
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    onChange={(e) => setNewRole(e.target.value as any)}
                    required
                    disabled={loading}
                    className='w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 text-slate-900 disabled:opacity-50 cursor-pointer font-medium'
                  >
                    <option
                      value='Wali Kelas'
                      className='bg-white text-slate-900'
                    >
                      Wali Kelas
                    </option>
                    <option
                      value='Kepala Sekolah'
                      className='bg-white text-slate-900'
                    >
                      Kepala Sekolah
                    </option>
                  </select>
                </div>

                <div className='space-y-1'>
                  <label className='text-[10px] font-bold text-slate-500 tracking-wider uppercase'>
                    Kata Sandi
                  </label>
                  <div className='relative'>
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder='Kosongkan untuk default: Gurusmart123!'
                      disabled={loading}
                      className='w-full pl-3 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 text-slate-900 placeholder-slate-400 disabled:opacity-50'
                    />
                    <button
                      type='button'
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className='absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer'
                    >
                      {showNewPassword ? (
                        <EyeOff className='h-4 w-4' />
                      ) : (
                        <Eye className='h-4 w-4' />
                      )}
                    </button>
                  </div>
                </div>

                <div className='grid grid-cols-2 gap-4'>
                  <div className='space-y-1'>
                    <label className='text-[10px] font-bold text-slate-500 tracking-wider uppercase'>
                      Sekolah
                    </label>
                    <select
                      value={newSchool}
                      onChange={(e) => setNewSchool(e.target.value)}
                      required
                      disabled={loading}
                      className='w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 text-slate-900 disabled:opacity-50 cursor-pointer font-medium'
                    >
                      {schools.map((s) => (
                        <option
                          key={s._id}
                          value={s.name}
                          className='bg-white text-slate-900'
                        >
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className='space-y-1'>
                    <label className='block text-xs font-semibold text-slate-700 mb-1'>
                      Nama Kelas{' '}
                      <span className='text-slate-400 font-normal'>
                        (misal: 5A, 5B)
                      </span>{' '}
                      <span className='text-rose-500'>*</span>
                    </label>
                    <input
                      type='text'
                      value={newClass}
                      onChange={(e) => setNewClass(e.target.value)}
                      required
                      placeholder='Contoh: 5A, 5B'
                      disabled={loading}
                      className='w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 text-slate-900 placeholder-slate-400 disabled:opacity-50'
                    />
                  </div>
                </div>

                <div className='pt-2 flex justify-end gap-3'>
                  <Button
                    type='button'
                    variant='ghost'
                    onClick={() => setIsCreateOpen(false)}
                    disabled={loading}
                    className='rounded-xl border border-slate-200 hover:bg-slate-100 cursor-pointer text-xs font-semibold'
                  >
                    Batal
                  </Button>
                  <Button
                    type='submit'
                    disabled={loading}
                    className='bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl cursor-pointer text-xs font-semibold flex items-center gap-1.5 shadow-xs'
                  >
                    {loading ? (
                      <>
                        <Loader2 className='h-3 w-3 animate-spin' />
                        <span>Menyimpan...</span>
                      </>
                    ) : (
                      <span>Tambahkan Guru</span>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
