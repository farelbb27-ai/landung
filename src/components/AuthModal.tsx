import React, { useState } from 'react';
import { X, Lock, GraduationCap, ShieldCheck } from 'lucide-react';
import { api, setAuthToken } from '../services/api';
import { CLASS_OPTIONS, SUBJECT_OPTIONS, type TeacherProfile, type UserRole } from '../shared/instrument';

interface AuthModalProps {
  role: UserRole;
  adminConfigured: boolean;
  onClose: () => void;
  onSuccess: (payload: { role: UserRole; name: string; teacher?: TeacherProfile }) => void;
  onAdminConfiguredChange: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  role,
  adminConfigured,
  onClose,
  onSuccess,
  onAdminConfiguredChange,
}) => {
  const [guruMode, setGuruMode] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Admin state
  const [adminPassword, setAdminPassword] = useState('');

  // Guru login state
  const [identifier, setIdentifier] = useState('');
  const [guruPassword, setGuruPassword] = useState('');

  // Guru register state
  const [nama, setNama] = useState('');
  const [nip, setNip] = useState('');
  const [email, setEmail] = useState('');
  const [mataPelajaran, setMataPelajaran] = useState(SUBJECT_OPTIONS[0]);
  const [kelasDiampu, setKelasDiampu] = useState('VII');
  const [faseDefault, setFaseDefault] = useState('D');
  const [regPassword, setRegPassword] = useState('');

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = adminConfigured
        ? await api.loginAdmin(adminPassword)
        : await api.setupAdmin(adminPassword);
      setAuthToken(res.token);
      if (!adminConfigured) onAdminConfiguredChange();
      onSuccess({ role: 'admin', name: res.name });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk sebagai Admin.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuruLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.loginTeacher(identifier, guruPassword);
      setAuthToken(res.token);
      onSuccess({ role: 'guru', name: res.teacher.nama, teacher: res.teacher });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke akun Guru.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuruRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.registerTeacher({
        nama,
        nip,
        email,
        mataPelajaran,
        kelasDiampu,
        faseDefault,
        password: regPassword,
      });
      setAuthToken(res.token);
      onSuccess({ role: 'guru', name: res.teacher.nama, teacher: res.teacher });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftarkan akun Guru.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-xl overflow-hidden">
        <div className="px-6 py-4 bg-[#0f294a] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {role === 'admin' ? <ShieldCheck className="w-5 h-5" /> : <GraduationCap className="w-5 h-5" />}
            <h2 className="text-base font-bold">
              {role === 'admin' ? 'Portal Pengawas Sekolah / Admin' : 'Portal Guru SMPN 1 Cilacap'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          {role === 'admin' ? (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              {!adminConfigured && (
                <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                  <p className="font-bold">Aktivasi Pertama Kali Akun Pengawas / Admin</p>
                  <p>
                    Tetapkan password awal admin (misalnya <span className="font-mono font-semibold">1234</span> untuk
                    konfigurasi awal, lalu wajib diganti di menu Pengaturan Akun).
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {adminConfigured ? 'Password Pengawas / Admin' : 'Buat Password Awal Admin'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Masukkan password..."
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f294a]/20 focus:border-[#0f294a]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0f294a] rounded-lg hover:bg-[#163a66] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loading
                  ? 'Memproses...'
                  : adminConfigured
                    ? 'Masuk Dashboard Pengawas'
                    : 'Aktifkan & Masuk Dashboard'}
              </button>
            </form>
          ) : (
            <div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg mb-5">
                <button
                  type="button"
                  onClick={() => {
                    setGuruMode('login');
                    setError('');
                  }}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    guruMode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Masuk Akun Guru
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGuruMode('register');
                    setError('');
                  }}
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    guruMode === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Daftar Guru Baru
                </button>
              </div>

              {guruMode === 'login' ? (
                <form onSubmit={handleGuruLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email atau NIP</label>
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="contoh: guru@smpn1cilacap.sch.id"
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f294a]/20 focus:border-[#0f294a]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
                    <input
                      type="password"
                      required
                      value={guruPassword}
                      onChange={(e) => setGuruPassword(e.target.value)}
                      placeholder="Masukkan password..."
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0f294a]/20 focus:border-[#0f294a]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0f294a] rounded-lg hover:bg-[#163a66] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {loading ? 'Memverifikasi...' : 'Masuk ke Portal Guru'}
                  </button>
                  <p className="text-xs text-slate-500 text-center">
                    Belum memiliki akun? Pilih tab <strong className="text-slate-700">Daftar Guru Baru</strong> di atas.
                  </p>
                </form>
              ) : (
                <form onSubmit={handleGuruRegister} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap &amp; Gelar *</label>
                    <input
                      type="text"
                      required
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      placeholder="Nama lengkap guru"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">NIP (Opsional)</label>
                      <input
                        type="text"
                        value={nip}
                        onChange={(e) => setNip(e.target.value)}
                        placeholder="1985..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@sekolah.sch.id"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mata Pelajaran *</label>
                    <select
                      value={mataPelajaran}
                      onChange={(e) => setMataPelajaran(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {SUBJECT_OPTIONS.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas Diampu</label>
                      <select
                        value={kelasDiampu}
                        onChange={(e) => setKelasDiampu(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {CLASS_OPTIONS.map((k) => (
                          <option key={k} value={k}>
                            Kelas {k}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Fase Pembelajaran</label>
                      <input
                        type="text"
                        required
                        value={faseDefault}
                        onChange={(e) => setFaseDefault(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Password Akun *</label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Minimal 4 karakter"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0f294a] rounded-lg hover:bg-[#163a66] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {loading ? 'Mendaftarkan...' : 'Daftar & Masuk Portal'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
