import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  UploadCloud,
  FileSearch,
  History,
  FileDown,
  UserCog,
  LogOut,
  Menu,
  X,
  FileText,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../services/api';
import {
  CLASS_OPTIONS,
  SEMESTER_OPTIONS,
  SUBJECT_OPTIONS,
  type DocumentRecord,
  type DocumentWithReview,
  type LetterheadConfig,
  type TeacherProfile,
} from '../shared/instrument';
import { TrendLineChart } from './Charts';
import { ReportView, categoryStyle } from './ReportView';
import { exportIndividualReportPdf, exportIndividualReportWord } from '../services/exportReport';

type GuruTab = 'dashboard' | 'upload' | 'hasil' | 'riwayat' | 'unduh' | 'profil';

interface GuruWorkspaceProps {
  teacher: TeacherProfile;
  letterhead: LetterheadConfig;
  onTeacherUpdate: (t: TeacherProfile) => void;
  onLogout: () => void;
}

export const GuruWorkspace: React.FC<GuruWorkspaceProps> = ({
  teacher,
  letterhead,
  onTeacherUpdate,
  onLogout,
}) => {
  const [tab, setTab] = useState<GuruTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [items, setItems] = useState<DocumentWithReview[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);

  // Upload state
  const [parentDocId, setParentDocId] = useState<string>('');
  const [namaGuru, setNamaGuru] = useState(teacher.nama);
  const [nip, setNip] = useState(teacher.nip);
  const [mataPelajaran, setMataPelajaran] = useState(teacher.mataPelajaran);
  const [kelas, setKelas] = useState(teacher.kelasDiampu || 'VII');
  const [fase, setFase] = useState(teacher.faseDefault || 'D');
  const [semester, setSemester] = useState('Ganjil');
  const [tahunPelajaran, setTahunPelajaran] = useState('2025/2026');
  const [materiTopik, setMateriTopik] = useState('');
  const [alokasiWaktu, setAlokasiWaktu] = useState('');
  const [capaianPembelajaran, setCapaianPembelajaran] = useState('');
  const [tujuanPembelajaran, setTujuanPembelajaran] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');

  // Profile state
  const [profNama, setProfNama] = useState(teacher.nama);
  const [profNip, setProfNip] = useState(teacher.nip);
  const [profMapel, setProfMapel] = useState(teacher.mataPelajaran);
  const [profKelas, setProfKelas] = useState(teacher.kelasDiampu);
  const [profFase, setProfFase] = useState(teacher.faseDefault);
  const [profPass, setProfPass] = useState('');
  const [profMsg, setProfMsg] = useState('');
  const [profErr, setProfErr] = useState('');
  const [savingProf, setSavingProf] = useState(false);

  const loadDocuments = async () => {
    setLoadingDocs(true);
    try {
      const res = await api.getDocuments();
      setItems(res.items);
      if (res.items.length > 0 && !selectedDocId) {
        setSelectedDocId(res.items[0].document.docId);
      }
    } catch {
      // handled gracefully
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    void loadDocuments();
  }, []);

  const reviewedItems = useMemo(() => items.filter((it) => it.review !== null), [items]);

  const stats = useMemo(() => {
    const scores = reviewedItems.map((it) => it.review!.nilaiAkhir);
    const latest = scores[0] ?? null;
    const avg = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
    return {
      totalDocs: items.length,
      reviewedCount: reviewedItems.length,
      latestScore: latest,
      avgScore: avg,
      latestRecommendations: reviewedItems[0]?.review?.rekomendasiUtama || [],
    };
  }, [items, reviewedItems]);

  const trendPoints = useMemo(() => {
    return [...reviewedItems]
      .reverse()
      .map((it) => ({
        label: `v${it.document.version} (${new Date(it.document.createdAt).toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
        })})`,
        score: it.review!.nilaiAkhir,
      }));
  }, [reviewedItems]);

  const selectedItem = useMemo(
    () => items.find((it) => it.document.docId === selectedDocId) || reviewedItems[0] || items[0] || null,
    [items, reviewedItems, selectedDocId]
  );

  const previousVersionItem = useMemo(() => {
    if (!selectedItem || !selectedItem.document.parentDocId) return null;
    const familyId = selectedItem.document.parentDocId;
    const family = items
      .filter(
        (it) =>
          (it.document.docId === familyId || it.document.parentDocId === familyId) &&
          it.document.version < selectedItem.document.version &&
          it.review !== null
      )
      .sort((a, b) => b.document.version - a.document.version);
    return family[0] || null;
  }, [items, selectedItem]);

  const handleStartRevision = (doc: DocumentRecord) => {
    const rootId = doc.parentDocId || doc.docId;
    setParentDocId(rootId);
    setMataPelajaran(doc.identity.mataPelajaran);
    setKelas(doc.identity.kelas);
    setFase(doc.identity.fase);
    setSemester(doc.identity.semester);
    setTahunPelajaran(doc.identity.tahunPelajaran);
    setMateriTopik(doc.identity.materiTopik);
    setAlokasiWaktu(doc.identity.alokasiWaktu);
    setCapaianPembelajaran(doc.identity.capaianPembelajaran);
    setTujuanPembelajaran(doc.identity.tujuanPembelajaran);
    setSelectedFile(null);
    setUploadError('');
    setUploadSuccess('');
    setTab('upload');
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Pilih file PDF atau Microsoft Word (.docx) terlebih dahulu.');
      return;
    }
    setUploadError('');
    setUploadSuccess('');
    setAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('namaGuru', namaGuru);
      formData.append('nip', nip);
      formData.append('mataPelajaran', mataPelajaran);
      formData.append('kelas', kelas);
      formData.append('fase', fase);
      formData.append('semester', semester);
      formData.append('tahunPelajaran', tahunPelajaran);
      formData.append('materiTopik', materiTopik);
      formData.append('alokasiWaktu', alokasiWaktu);
      formData.append('capaianPembelajaran', capaianPembelajaran);
      formData.append('tujuanPembelajaran', tujuanPembelajaran);
      if (parentDocId) formData.append('parentDocId', parentDocId);

      const res = await api.analyzeDocument(formData);
      await loadDocuments();
      setSelectedDocId(res.document.docId);
      setSelectedFile(null);
      setParentDocId('');
      setUploadSuccess(`Dokumen selesai ditelaah. Nilai Akhir: ${res.review.nilaiAkhir.toFixed(2)} (${res.review.kategori}).`);
      setTab('hasil');
    } catch (err) {
      await loadDocuments();
      setUploadError(err instanceof Error ? err.message : 'Gagal menganalisis dokumen.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProf(true);
    setProfErr('');
    setProfMsg('');
    try {
      const res = await api.updateTeacherProfile({
        nama: profNama,
        nip: profNip,
        mataPelajaran: profMapel,
        kelasDiampu: profKelas,
        faseDefault: profFase,
        newPassword: profPass || undefined,
      });
      onTeacherUpdate(res.teacher);
      setProfPass('');
      setProfMsg('Profil guru berhasil diperbarui.');
    } catch (err) {
      setProfErr(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSavingProf(false);
    }
  };

  const menuItems: Array<{ id: GuruTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'upload', label: 'Upload Dokumen', icon: <UploadCloud className="w-4 h-4" /> },
    { id: 'hasil', label: 'Hasil Telaah', icon: <FileSearch className="w-4 h-4" /> },
    { id: 'riwayat', label: 'Riwayat Telaah', icon: <History className="w-4 h-4" /> },
    { id: 'unduh', label: 'Unduh Laporan', icon: <FileDown className="w-4 h-4" /> },
    { id: 'profil', label: 'Profil', icon: <UserCog className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar Desktop */}
      <aside className="no-print hidden lg:flex w-64 bg-[#0f294a] text-white flex-col justify-between shrink-0">
        <div>
          <div className="px-5 py-5 border-b border-white/10">
            <p className="text-xs font-medium text-slate-300">Portal Guru · SMPN 1 Cilacap</p>
            <p className="text-sm font-bold tracking-tight mt-0.5 truncate">{teacher.nama}</p>
            <p className="text-[11px] text-slate-300 truncate">{teacher.mataPelajaran}</p>
          </div>
          <nav className="p-3 space-y-1">
            {menuItems.map((m) => (
              <button
                key={m.id}
                onClick={() => setTab(m.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  tab === m.id ? 'bg-white text-[#0f294a]' : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {m.icon}
                <span>{m.label}</span>
              </button>
            ))}
          </nav>
        </div>
        <div className="p-3 border-t border-white/10">
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 bg-[#0f294a] text-white flex flex-col justify-between p-3 z-10">
            <div>
              <div className="flex items-center justify-between px-2 py-3 border-b border-white/10 mb-2">
                <span className="text-sm font-bold">Menu Guru</span>
                <button onClick={() => setMobileMenuOpen(false)} className="p-1 text-slate-200">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {menuItems.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setTab(m.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold ${
                      tab === m.id ? 'bg-white text-[#0f294a]' : 'text-slate-200'
                    }`}
                  >
                    {m.icon}
                    <span>{m.label}</span>
                  </button>
                ))}
              </nav>
            </div>
            <button
              onClick={onLogout}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold text-slate-200"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
              aria-label="Buka menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-sm font-bold text-slate-900 truncate">
              {menuItems.find((m) => m.id === tab)?.label} · {letterhead.namaSekolah}
            </h1>
          </div>
          <button
            onClick={() => {
              setParentDocId('');
              setTab('upload');
            }}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0f294a] rounded-lg hover:bg-[#163a66] whitespace-nowrap shrink-0 cursor-pointer"
          >
            + Upload RPP Baru
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          {tab === 'dashboard' && (
            <div className="space-y-6">
              {/* Teacher Identity & KPI Strip */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">Identitas Guru Pengampu</p>
                  <h2 className="text-lg font-bold text-slate-950 mt-0.5">{teacher.nama}</h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    NIP: <span className="font-mono">{teacher.nip || '-'}</span> · {teacher.mataPelajaran} · Kelas{' '}
                    {teacher.kelasDiampu} (Fase {teacher.faseDefault})
                  </p>
                </div>
                <button
                  onClick={() => setTab('upload')}
                  className="px-4 py-2.5 text-xs font-semibold text-white bg-[#0f294a] rounded-lg hover:bg-[#163a66] shrink-0 cursor-pointer"
                >
                  Unggah Dokumen RPP / Modul Ajar
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Dokumen Dikirim</p>
                  <p className="text-2xl font-extrabold text-slate-950 tabular-nums mt-1">{stats.totalDocs}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Selesai Ditelaah</p>
                  <p className="text-2xl font-extrabold text-slate-950 tabular-nums mt-1">{stats.reviewedCount}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Nilai Terakhir</p>
                  <p className="text-2xl font-extrabold text-[#0f294a] tabular-nums mt-1">
                    {stats.latestScore !== null ? stats.latestScore.toFixed(2) : '-'}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Rata-rata Nilai</p>
                  <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
                    {stats.avgScore !== null ? stats.avgScore.toFixed(2) : '-'}
                  </p>
                </div>
              </div>

              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">Grafik Perkembangan Hasil Telaah</h3>
                  <TrendLineChart points={trendPoints} />
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">Rekomendasi Perbaikan Terkini</h3>
                  {stats.latestRecommendations.length > 0 ? (
                    <ol className="list-decimal pl-4 space-y-2 text-xs text-slate-700 leading-relaxed">
                      {stats.latestRecommendations.map((rec, i) => (
                        <li key={i}>{rec}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      Unggah dokumen RPP/Modul Ajar pertama Anda untuk mendapatkan rekomendasi spesifik berbasis instrumen Pembelajaran Mendalam 2026.
                    </p>
                  )}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">Status Dokumen Terbaru</h3>
                  <button onClick={() => setTab('riwayat')} className="text-xs font-semibold text-[#0f294a] cursor-pointer">
                    Lihat Semua Riwayat
                  </button>
                </div>
                {loadingDocs ? (
                  <p className="p-6 text-xs text-slate-500">Memuat daftar dokumen...</p>
                ) : items.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-sm font-semibold text-slate-800">Belum ada dokumen yang diunggah</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Klik tombol "Upload RPP Baru" untuk memulai telaah otomatis berbasis bukti dokumen.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
                          <th className="p-3">Nama Dokumen</th>
                          <th className="p-3">Kelas / Materi</th>
                          <th className="p-3">Tanggal</th>
                          <th className="p-3">Nilai</th>
                          <th className="p-3">Status</th>
                          <th className="p-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {items.slice(0, 5).map((it) => (
                          <tr key={it.document.docId} className="hover:bg-slate-50/70">
                            <td className="p-3 font-medium text-slate-900">
                              {it.document.fileName} <span className="text-slate-400 font-mono">v{it.document.version}</span>
                            </td>
                            <td className="p-3 text-slate-600">
                              Kelas {it.document.identity.kelas} · {it.document.identity.materiTopik || '-'}
                            </td>
                            <td className="p-3 font-mono text-slate-500">
                              {new Date(it.document.createdAt).toLocaleDateString('id-ID')}
                            </td>
                            <td className="p-3 font-mono font-bold tabular-nums">
                              {it.review ? it.review.nilaiAkhir.toFixed(2) : '-'}
                            </td>
                            <td className="p-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${
                                  it.review ? categoryStyle(it.review.kategori) : 'bg-red-50 text-red-700 border-red-200'
                                }`}
                              >
                                {it.document.status}
                              </span>
                            </td>
                            <td className="p-3 text-right">
                              <button
                                onClick={() => {
                                  setSelectedDocId(it.document.docId);
                                  setTab('hasil');
                                }}
                                className="text-xs font-semibold text-[#0f294a] hover:underline cursor-pointer"
                              >
                                Buka Telaah
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'upload' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-4xl">
              <div className="border-b border-slate-200 pb-4 mb-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-950">
                    {parentDocId ? 'Unggah Dokumen Perbaikan (Revisi)' : 'Unggah Dokumen RPP / Modul Ajar'}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Format yang didukung: PDF (.pdf) atau Microsoft Word (.docx). Sistem akan mengekstrak isi dokumen dan menilai 20 indikator secara objektif.
                  </p>
                </div>
                {parentDocId && (
                  <button
                    type="button"
                    onClick={() => setParentDocId('')}
                    className="text-xs font-semibold text-slate-600 border border-slate-300 px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    Batalkan Mode Revisi
                  </button>
                )}
              </div>

              {uploadError && (
                <div className="mb-4 p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{uploadError}</span>
                </div>
              )}

              {uploadSuccess && (
                <div className="mb-4 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{uploadSuccess}</span>
                </div>
              )}

              <form onSubmit={handleUploadSubmit} className="space-y-4">
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">1. Nama Guru *</label>
                    <input
                      type="text"
                      required
                      value={namaGuru}
                      onChange={(e) => setNamaGuru(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">2. NIP (Opsional)</label>
                    <input
                      type="text"
                      value={nip}
                      onChange={(e) => setNip(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">3. Mata Pelajaran *</label>
                    <select
                      value={mataPelajaran}
                      onChange={(e) => setMataPelajaran(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {SUBJECT_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">4. Kelas *</label>
                    <select
                      value={kelas}
                      onChange={(e) => setKelas(e.target.value)}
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
                    <label className="block text-xs font-semibold text-slate-700 mb-1">5. Fase Pembelajaran *</label>
                    <input
                      type="text"
                      required
                      value={fase}
                      onChange={(e) => setFase(e.target.value)}
                      placeholder="D"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">6. Semester *</label>
                    <select
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {SEMESTER_OPTIONS.map((sem) => (
                        <option key={sem} value={sem}>
                          {sem}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">7. Tahun Pelajaran *</label>
                    <input
                      type="text"
                      required
                      value={tahunPelajaran}
                      onChange={(e) => setTahunPelajaran(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">8. Materi / Topik</label>
                    <input
                      type="text"
                      value={materiTopik}
                      onChange={(e) => setMateriTopik(e.target.value)}
                      placeholder="Akan dilengkapi otomatis dari dokumen jika kosong"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">9. Alokasi Waktu</label>
                    <input
                      type="text"
                      value={alokasiWaktu}
                      onChange={(e) => setAlokasiWaktu(e.target.value)}
                      placeholder="Misal: 2 x 40 menit"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      10. Capaian Pembelajaran (Opsional, diekstrak dari dokumen bila kosong)
                    </label>
                    <textarea
                      rows={2}
                      value={capaianPembelajaran}
                      onChange={(e) => setCapaianPembelajaran(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      11. Tujuan Pembelajaran (Opsional, diekstrak dari dokumen bila kosong)
                    </label>
                    <textarea
                      rows={2}
                      value={tujuanPembelajaran}
                      onChange={(e) => setTujuanPembelajaran(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center bg-slate-50/70">
                  <UploadCloud className="w-8 h-8 text-[#0f294a] mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-800">
                    {selectedFile ? selectedFile.name : 'Pilih Berkas RPP / Modul Ajar (PDF atau Word)'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Ukuran maksimal 15 MB (.pdf, .docx)</p>
                  <label className="inline-block mt-3 px-4 py-2 text-xs font-semibold text-[#0f294a] bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer">
                    Pilih File Dokumen
                    <input
                      type="file"
                      accept=".pdf,.docx,.doc"
                      className="hidden"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={analyzing}
                    className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0f294a] rounded-lg hover:bg-[#163a66] disabled:opacity-60 cursor-pointer"
                  >
                    {analyzing ? 'Membaca Dokumen & Menilai 20 Indikator...' : 'Kirim & Telaah Otomatis'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {tab === 'hasil' && (
            <div>
              {selectedItem ? (
                <ReportView
                  item={selectedItem}
                  previousItem={previousVersionItem}
                  letterhead={letterhead}
                  role="guru"
                  onRequestRevision={handleStartRevision}
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                  <p className="text-sm font-semibold text-slate-800">Belum ada hasil telaah</p>
                  <p className="text-xs text-slate-500 mt-1">Silakan unggah dokumen RPP/Modul Ajar Anda terlebih dahulu.</p>
                </div>
              )}
            </div>
          )}

          {tab === 'riwayat' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">Riwayat Dokumen &amp; Revisi</h2>
                <span className="text-xs font-mono text-slate-500">{items.length} dokumen</span>
              </div>
              {items.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-500">Belum ada riwayat dokumen yang dikirim.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
                        <th className="p-3">ID &amp; Versi</th>
                        <th className="p-3">Nama File</th>
                        <th className="p-3">Mapel / Kelas</th>
                        <th className="p-3">Tanggal Kirim</th>
                        <th className="p-3">Nilai Akhir</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Tindakan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {items.map((it) => (
                        <tr key={it.document.docId} className="hover:bg-slate-50/70">
                          <td className="p-3 font-mono text-slate-700">
                            {it.document.docId} · v{it.document.version}
                          </td>
                          <td className="p-3 font-medium text-slate-900">{it.document.fileName}</td>
                          <td className="p-3 text-slate-600">
                            {it.document.identity.mataPelajaran} · Kls {it.document.identity.kelas}
                          </td>
                          <td className="p-3 font-mono text-slate-500">
                            {new Date(it.document.createdAt).toLocaleDateString('id-ID')}
                          </td>
                          <td className="p-3 font-mono font-bold tabular-nums">
                            {it.review ? `${it.review.nilaiAkhir.toFixed(2)} (${it.review.kategori})` : '-'}
                          </td>
                          <td className="p-3">{it.document.status}</td>
                          <td className="p-3 text-right space-x-2 whitespace-nowrap">
                            <button
                              onClick={() => {
                                setSelectedDocId(it.document.docId);
                                setTab('hasil');
                              }}
                              className="text-xs font-semibold text-[#0f294a] hover:underline cursor-pointer"
                            >
                              Detail
                            </button>
                            <button
                              onClick={() => handleStartRevision(it.document)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:underline cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              Revisi
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'unduh' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-base font-bold text-slate-900">Pusat Unduh Laporan Resmi (PDF, Word &amp; Cetak)</h2>
              </div>
              {reviewedItems.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-500">Belum ada laporan hasil telaah yang siap diunduh.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {reviewedItems.map((it) => (
                    <div
                      key={it.document.docId}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {it.document.fileName} (v{it.document.version})
                        </p>
                        <p className="text-xs text-slate-500">
                          {it.document.identity.materiTopik} · Nilai{' '}
                          <span className="font-mono font-semibold text-slate-800">
                            {it.review!.nilaiAkhir.toFixed(2)}
                          </span>{' '}
                          ({it.review!.kategori})
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => exportIndividualReportPdf(it, letterhead)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-lg cursor-pointer"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          PDF
                        </button>
                        <button
                          onClick={() => exportIndividualReportWord(it, letterhead)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0f294a] rounded-lg cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Word
                        </button>
                        <button
                          onClick={() => {
                            setSelectedDocId(it.document.docId);
                            setTab('hasil');
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                        >
                          Buka &amp; Cetak
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'profil' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-xl">
              <h2 className="text-base font-bold text-slate-900 mb-4">Profil Guru &amp; Keamanan Akun</h2>
              {profErr && <p className="mb-3 text-xs text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-lg">{profErr}</p>}
              {profMsg && <p className="mb-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-2.5 rounded-lg">{profMsg}</p>}
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap &amp; Gelar</label>
                  <input
                    type="text"
                    required
                    value={profNama}
                    onChange={(e) => setProfNama(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIP (Opsional)</label>
                  <input
                    type="text"
                    value={profNip}
                    onChange={(e) => setProfNip(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mata Pelajaran</label>
                  <select
                    value={profMapel}
                    onChange={(e) => setProfMapel(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {SUBJECT_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas Diampu</label>
                    <select
                      value={profKelas}
                      onChange={(e) => setProfKelas(e.target.value)}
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
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Fase</label>
                    <input
                      type="text"
                      value={profFase}
                      onChange={(e) => setProfFase(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ganti Password Baru (Kosongkan jika tidak diubah)
                  </label>
                  <input
                    type="password"
                    minLength={4}
                    value={profPass}
                    onChange={(e) => setProfPass(e.target.value)}
                    placeholder="Minimal 4 karakter"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingProf}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0f294a] rounded-lg hover:bg-[#163a66] disabled:opacity-60 cursor-pointer"
                >
                  {savingProf ? 'Menyimpan...' : 'Simpan Profil'}
                </button>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
