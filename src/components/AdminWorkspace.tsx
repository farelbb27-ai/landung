import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Files,
  ClipboardCheck,
  Table2,
  BarChart3,
  FileDown,
  Sliders,
  Building2,
  KeyRound,
  LogOut,
  Menu,
  X,
  Search,
  Trash2,
  Archive,
  Plus,
  Copy,
  Check,
  Download,
  FileText,
} from 'lucide-react';
import { api } from '../services/api';
import {
  CLASS_OPTIONS,
  INSTRUMENT_ASPECTS,
  INSTRUMENT_INDICATORS,
  SEMESTER_OPTIONS,
  SUBJECT_OPTIONS,
  type ActivityLog,
  type DocumentWithReview,
  type InstrumentSettings,
  type LetterheadConfig,
  type TeacherProfile,
} from '../shared/instrument';
import {
  AspectRadarChart,
  CategoryDistributionChart,
  HorizontalBarChart,
  TrendLineChart,
} from './Charts';
import { ReportView, categoryStyle } from './ReportView';
import {
  exportIndividualReportPdf,
  exportIndividualReportWord,
  exportSchoolRecapPdf,
  exportSchoolRecapWord,
} from '../services/exportReport';
import {
  CODE_GS_TEMPLATE,
  GAS_INSTALLATION_STEPS,
  INDEX_HTML_TEMPLATE,
} from '../services/appsScriptTemplates';

type AdminTab =
  | 'dashboard'
  | 'guru'
  | 'dokumen'
  | 'telaah'
  | 'rekap'
  | 'indikator'
  | 'laporan'
  | 'instrumen'
  | 'kop'
  | 'akun';

interface AdminWorkspaceProps {
  adminName: string;
  letterhead: LetterheadConfig;
  onLetterheadChange: (lh: LetterheadConfig) => void;
  onLogout: () => void;
}

export const AdminWorkspace: React.FC<AdminWorkspaceProps> = ({
  adminName,
  letterhead,
  onLetterheadChange,
  onLogout,
}) => {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [items, setItems] = useState<DocumentWithReview[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [instrument, setInstrument] = useState<InstrumentSettings | null>(null);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMapel, setFilterMapel] = useState('ALL');
  const [filterKelas, setFilterKelas] = useState('ALL');
  const [filterSemester, setFilterSemester] = useState('ALL');
  const [filterKategori, setFilterKategori] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');

  // Comparison doc IDs
  const [compareDocA, setCompareDocA] = useState<string>('');
  const [compareDocB, setCompareDocB] = useState<string>('');

  // Teacher modal / form state
  const [showTeacherForm, setShowTeacherForm] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<TeacherProfile | null>(null);
  const [tNama, setTNama] = useState('');
  const [tNip, setTNip] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tMapel, setTMapel] = useState(SUBJECT_OPTIONS[0]);
  const [tKelas, setTKelas] = useState('VII');
  const [tFase, setTFase] = useState('D');
  const [tPassword, setTPassword] = useState('');
  const [teacherMsg, setTeacherMsg] = useState('');

  // Weights draft
  const [weightsDraft, setWeightsDraft] = useState<Record<string, number>>({});
  const [gasUrlDraft, setGasUrlDraft] = useState('');
  const [instMsg, setInstMsg] = useState('');
  const [instErr, setInstErr] = useState('');
  const [gasTestMsg, setGasTestMsg] = useState('');

  // Kop Surat draft
  const [kopDraft, setKopDraft] = useState<LetterheadConfig>(letterhead);
  const [kopMsg, setKopMsg] = useState('');

  // Password change
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [passErr, setPassErr] = useState('');

  // GAS template tab & copy feedback
  const [gasCodeView, setGasCodeView] = useState<'code' | 'index' | 'guide'>('guide');
  const [copiedType, setCopiedType] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [docsRes, ovRes] = await Promise.all([api.getDocuments(), api.adminGetOverview()]);
      setItems(docsRes.items);
      setTeachers(ovRes.teachers);
      setInstrument(ovRes.instrument);
      setWeightsDraft(ovRes.instrument.aspectWeights);
      setGasUrlDraft(ovRes.instrument.gasWebhookUrl || '');
      setKopDraft(ovRes.letterhead);
      onLetterheadChange(ovRes.letterhead);
      setLogs(ovRes.logs);

      const reviewed = docsRes.items.filter((i) => i.review !== null);
      if (docsRes.items.length > 0 && !selectedDocId) {
        setSelectedDocId(docsRes.items[0].document.docId);
      }
      if (reviewed.length >= 1 && !compareDocA) setCompareDocA(reviewed[0].document.docId);
      if (reviewed.length >= 2 && !compareDocB) setCompareDocB(reviewed[1].document.docId);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      const id = it.document.identity;
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const hay = `${id.namaGuru} ${id.mataPelajaran} ${id.materiTopik} ${it.document.fileName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filterMapel !== 'ALL' && id.mataPelajaran !== filterMapel) return false;
      if (filterKelas !== 'ALL' && id.kelas !== filterKelas) return false;
      if (filterSemester !== 'ALL' && id.semester !== filterSemester) return false;
      if (filterStatus !== 'ALL' && it.document.status !== filterStatus) return false;
      if (filterKategori !== 'ALL') {
        if (!it.review || it.review.kategori !== filterKategori) return false;
      }
      return true;
    });
  }, [items, searchQuery, filterMapel, filterKelas, filterSemester, filterKategori, filterStatus]);

  const dashboardMetrics = useMemo(() => {
    const activeDocs = items.filter((it) => it.document.status !== 'Diarsipkan');
    const reviewed = activeDocs.filter((it) => it.review !== null);
    const waiting = activeDocs.filter((it) => it.document.status === 'Menunggu Telaah' || it.document.status === 'Selesai Ditelaah AI');
    const avgSchool =
      reviewed.length > 0
        ? reviewed.reduce((acc, it) => acc + it.review!.nilaiAkhir, 0) / reviewed.length
        : 0;

    const counts = {
      sangatBaik: reviewed.filter((r) => r.review!.kategori === 'Sangat Baik').length,
      baik: reviewed.filter((r) => r.review!.kategori === 'Baik').length,
      cukup: reviewed.filter((r) => r.review!.kategori === 'Cukup').length,
      perluPerbaikan: reviewed.filter((r) => r.review!.kategori === 'Perlu Perbaikan').length,
    };

    const aspectAverages = INSTRUMENT_ASPECTS.map((aspect) => {
      if (reviewed.length === 0) {
        return { aspectName: aspect.name, avgPct: 0 };
      }
      const sum = reviewed.reduce((acc, it) => {
        const found = it.review!.aspectScores.find((a) => a.aspectId === aspect.id);
        return acc + (found ? found.percentage : 0);
      }, 0);
      return { aspectName: aspect.name, avgPct: sum / reviewed.length };
    });

    // Per-teacher average
    const teacherMap = new Map<string, { name: string; scores: number[] }>();
    for (const it of reviewed) {
      const key = it.document.guruId;
      const entry = teacherMap.get(key) || { name: it.document.identity.namaGuru, scores: [] };
      entry.scores.push(it.review!.nilaiAkhir);
      teacherMap.set(key, entry);
    }
    const teacherBars = Array.from(teacherMap.values()).map((t) => ({
      label: t.name,
      value: t.scores.reduce((a, b) => a + b, 0) / t.scores.length,
      subLabel: `${t.scores.length} dok`,
    }));

    // Indicator averages (1..4)
    const indicatorStats = INSTRUMENT_INDICATORS.map((def) => {
      if (reviewed.length === 0) {
        return { ...def, avgScore: 0 };
      }
      const sum = reviewed.reduce((acc, it) => {
        const found = it.review!.indicators.find((x) => x.indicatorId === def.id);
        return acc + (found ? found.skor : 0);
      }, 0);
      return { ...def, avgScore: sum / reviewed.length };
    });

    const sortedIndicators = [...indicatorStats].sort((a, b) => b.avgScore - a.avgScore);
    const strongestIndicators = sortedIndicators.slice(0, 5);
    const weakestIndicators = [...sortedIndicators].reverse().slice(0, 5);

    const trendPoints = [...reviewed]
      .reverse()
      .slice(-10)
      .map((it) => ({
        label: it.document.identity.namaGuru.split(' ')[0],
        score: it.review!.nilaiAkhir,
      }));

    return {
      totalTeachers: teachers.length,
      totalDocs: activeDocs.length,
      reviewedCount: reviewed.length,
      waitingCount: waiting.length,
      avgSchool,
      counts,
      aspectAverages,
      teacherBars,
      indicatorStats,
      strongestIndicators,
      weakestIndicators,
      trendPoints,
    };
  }, [items, teachers]);

  const selectedItem = useMemo(
    () => items.find((it) => it.document.docId === selectedDocId) || items[0] || null,
    [items, selectedDocId]
  );

  const openAddTeacher = () => {
    setEditingTeacher(null);
    setTNama('');
    setTNip('');
    setTEmail('');
    setTMapel(SUBJECT_OPTIONS[0]);
    setTKelas('VII');
    setTFase('D');
    setTPassword('');
    setTeacherMsg('');
    setShowTeacherForm(true);
  };

  const openEditTeacher = (t: TeacherProfile) => {
    setEditingTeacher(t);
    setTNama(t.nama);
    setTNip(t.nip);
    setTEmail(t.email);
    setTMapel(t.mataPelajaran);
    setTKelas(t.kelasDiampu);
    setTFase(t.faseDefault);
    setTPassword('');
    setTeacherMsg('');
    setShowTeacherForm(true);
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherMsg('');
    try {
      if (editingTeacher) {
        await api.adminUpdateTeacher(editingTeacher.guruId, {
          nama: tNama,
          nip: tNip,
          email: tEmail,
          mataPelajaran: tMapel,
          kelasDiampu: tKelas,
          faseDefault: tFase,
          newPassword: tPassword || undefined,
        });
      } else {
        await api.adminCreateTeacher({
          nama: tNama,
          nip: tNip,
          email: tEmail,
          mataPelajaran: tMapel,
          kelasDiampu: tKelas,
          faseDefault: tFase,
          password: tPassword,
        });
      }
      setShowTeacherForm(false);
      await loadAll();
    } catch (err) {
      setTeacherMsg(err instanceof Error ? err.message : 'Gagal menyimpan data guru.');
    }
  };

  const handleSaveInstrument = async () => {
    setInstErr('');
    setInstMsg('');
    try {
      const res = await api.adminUpdateInstrument({
        aspectWeights: weightsDraft,
        gasWebhookUrl: gasUrlDraft,
      });
      setInstrument(res.instrument);
      setInstMsg('Pengaturan bobot instrumen & integrasi Spreadsheet berhasil disimpan.');
      await loadAll();
    } catch (err) {
      setInstErr(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan instrumen.');
    }
  };

  const handleTestGas = async () => {
    setGasTestMsg('Menguji koneksi...');
    try {
      const res = await api.adminTestGasWebhook(gasUrlDraft);
      setGasTestMsg(res.ok ? `Terhubung: ${res.responseText}` : `Respons: ${res.responseText}`);
    } catch (err) {
      setGasTestMsg(err instanceof Error ? err.message : 'Koneksi gagal.');
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      setKopMsg('Ukuran logo maksimal 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setKopDraft((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveKop = async (e: React.FormEvent) => {
    e.preventDefault();
    setKopMsg('');
    try {
      const res = await api.adminUpdateLetterhead(kopDraft);
      onLetterheadChange(res.letterhead);
      setKopMsg('Kop surat dan logo sekolah berhasil disimpan.');
    } catch (err) {
      setKopMsg(err instanceof Error ? err.message : 'Gagal menyimpan kop surat.');
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassErr('');
    setPassMsg('');
    try {
      await api.adminChangePassword(curPass, newPass);
      setCurPass('');
      setNewPass('');
      setPassMsg('Password admin berhasil diperbarui.');
    } catch (err) {
      setPassErr(err instanceof Error ? err.message : 'Gagal mengubah password.');
    }
  };

  const copyToClipboard = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedType(id);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const downloadTextFile = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const totalWeights = INSTRUMENT_ASPECTS.reduce((acc, a) => acc + Number(weightsDraft[a.id] ?? 0), 0);

  const menuItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'guru', label: 'Data Guru', icon: <Users className="w-4 h-4" /> },
    { id: 'dokumen', label: 'Data Dokumen', icon: <Files className="w-4 h-4" /> },
    { id: 'telaah', label: 'Telaah Dokumen', icon: <ClipboardCheck className="w-4 h-4" /> },
    { id: 'rekap', label: 'Rekapitulasi Nilai', icon: <Table2 className="w-4 h-4" /> },
    { id: 'indikator', label: 'Analisis Indikator', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'laporan', label: 'Laporan', icon: <FileDown className="w-4 h-4" /> },
    { id: 'instrumen', label: 'Pengaturan Instrumen', icon: <Sliders className="w-4 h-4" /> },
    { id: 'kop', label: 'Pengaturan Kop Surat', icon: <Building2 className="w-4 h-4" /> },
    { id: 'akun', label: 'Akun & Apps Script', icon: <KeyRound className="w-4 h-4" /> },
  ];

  const reviewedList = items.filter((i) => i.review !== null);
  const itemA = reviewedList.find((i) => i.document.docId === compareDocA) || null;
  const itemB = reviewedList.find((i) => i.document.docId === compareDocB) || null;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex w-64 bg-[#0f294a] text-white flex-col justify-between shrink-0">
        <div>
          <div className="px-5 py-5 border-b border-white/10">
            <p className="text-xs font-medium text-slate-300">Pengawas Sekolah / Admin</p>
            <p className="text-sm font-bold tracking-tight mt-0.5 truncate">{adminName}</p>
            <p className="text-[11px] text-slate-300 truncate">{letterhead.namaSekolah}</p>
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
          <aside className="relative w-64 bg-[#0f294a] text-white flex flex-col justify-between p-3 z-10 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between px-2 py-3 border-b border-white/10 mb-2">
                <span className="text-sm font-bold">Menu Pengawas</span>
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
            <button onClick={onLogout} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold text-slate-200">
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
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => exportSchoolRecapPdf(filteredItems, letterhead)}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0f294a] rounded-lg hover:bg-[#163a66] whitespace-nowrap cursor-pointer"
            >
              Unduh Rekap PDF
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {tab === 'dashboard' && (
            <div className="space-y-6">
              {/* 9 KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Total Guru</p>
                  <p className="text-2xl font-extrabold text-slate-950 tabular-nums mt-1">{dashboardMetrics.totalTeachers}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Dokumen Diunggah</p>
                  <p className="text-2xl font-extrabold text-slate-950 tabular-nums mt-1">{dashboardMetrics.totalDocs}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Sudah Ditelaah</p>
                  <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">{dashboardMetrics.reviewedCount}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Menunggu Konfirmasi</p>
                  <p className="text-2xl font-extrabold text-amber-700 tabular-nums mt-1">{dashboardMetrics.waitingCount}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Rata-rata Sekolah</p>
                  <p className="text-2xl font-extrabold text-[#0f294a] tabular-nums mt-1">
                    {dashboardMetrics.avgSchool.toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
                  <p className="text-xs text-emerald-800">Kategori Sangat Baik</p>
                  <p className="text-xl font-extrabold text-emerald-900 tabular-nums mt-0.5">{dashboardMetrics.counts.sangatBaik}</p>
                </div>
                <div className="bg-sky-50 border border-sky-200 rounded-xl p-3.5">
                  <p className="text-xs text-sky-800">Kategori Baik</p>
                  <p className="text-xl font-extrabold text-sky-900 tabular-nums mt-0.5">{dashboardMetrics.counts.baik}</p>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5">
                  <p className="text-xs text-amber-800">Kategori Cukup</p>
                  <p className="text-xl font-extrabold text-amber-900 tabular-nums mt-0.5">{dashboardMetrics.counts.cukup}</p>
                </div>
                <div className="bg-red-50 border border-red-200 rounded-xl p-3.5">
                  <p className="text-xs text-red-800">Kategori Perlu Perbaikan</p>
                  <p className="text-xl font-extrabold text-red-900 tabular-nums mt-0.5">{dashboardMetrics.counts.perluPerbaikan}</p>
                </div>
              </div>

              {/* 5 Analytics Charts */}
              <div className="grid lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">1. Distribusi Kategori Hasil Telaah</h3>
                  <CategoryDistributionChart counts={dashboardMetrics.counts} />
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">2. Rata-rata Skor Enam Aspek Sekolah</h3>
                  <HorizontalBarChart
                    items={dashboardMetrics.aspectAverages.map((a) => ({
                      label: a.aspectName,
                      value: a.avgPct,
                      unit: '%',
                    }))}
                  />
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">3. Perbandingan Skor Antar Guru</h3>
                  <HorizontalBarChart items={dashboardMetrics.teacherBars} emptyText="Belum ada dokumen guru yang selesai ditelaah." />
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-3">4. Perkembangan Hasil Telaah Terbaru</h3>
                  <TrendLineChart points={dashboardMetrics.trendPoints} />
                </div>
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-emerald-900 mb-3">5a. Indikator Paling Kuat (Skala 1–4)</h3>
                  <HorizontalBarChart
                    items={dashboardMetrics.strongestIndicators.map((ind) => ({
                      label: `${ind.number}. ${ind.text}`,
                      value: ind.avgScore,
                      maxValue: 4,
                      colorClass: 'bg-emerald-600',
                    }))}
                  />
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <h3 className="text-sm font-bold text-red-900 mb-3">5b. Indikator Paling Perlu Ditingkatkan (Skala 1–4)</h3>
                  <HorizontalBarChart
                    items={dashboardMetrics.weakestIndicators.map((ind) => ({
                      label: `${ind.number}. ${ind.text}`,
                      value: ind.avgScore,
                      maxValue: 4,
                      colorClass: 'bg-amber-600',
                    }))}
                  />
                </div>
              </div>

              {/* Search & Filterable Recap Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-4 border-b border-slate-200 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">Tabel Rekapitulasi Hasil Telaah Guru</h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                    <div className="relative lg:col-span-2">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari nama guru, topik, atau file..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <select
                      value={filterMapel}
                      onChange={(e) => setFilterMapel(e.target.value)}
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="ALL">Semua Mapel</option>
                      {SUBJECT_OPTIONS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <select
                      value={filterKelas}
                      onChange={(e) => setFilterKelas(e.target.value)}
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="ALL">Semua Kelas</option>
                      {CLASS_OPTIONS.map((k) => (
                        <option key={k} value={k}>Kelas {k}</option>
                      ))}
                    </select>
                    <select
                      value={filterKategori}
                      onChange={(e) => setFilterKategori(e.target.value)}
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="ALL">Semua Kategori</option>
                      <option value="Sangat Baik">Sangat Baik</option>
                      <option value="Baik">Baik</option>
                      <option value="Cukup">Cukup</option>
                      <option value="Perlu Perbaikan">Perlu Perbaikan</option>
                    </select>
                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="ALL">Semua Status</option>
                      <option value="Selesai Ditelaah AI">Selesai Ditelaah AI</option>
                      <option value="Dikonfirmasi Pengawas">Dikonfirmasi Pengawas</option>
                      <option value="Perlu Revisi">Perlu Revisi</option>
                      <option value="Gagal Dianalisis">Gagal Dianalisis</option>
                    </select>
                  </div>
                </div>

                {loading ? (
                  <p className="p-6 text-xs text-slate-500">Memuat data...</p>
                ) : filteredItems.length === 0 ? (
                  <p className="p-8 text-center text-xs text-slate-500">
                    Belum ada dokumen yang sesuai filter. Guru dapat mengunggah dokumen RPP/Modul Ajar melalui Portal Guru.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
                          <th className="p-3">No</th>
                          <th className="p-3">Nama Guru</th>
                          <th className="p-3">Mata Pelajaran</th>
                          <th className="p-3">Kelas</th>
                          <th className="p-3">Tanggal Upload</th>
                          <th className="p-3">Nilai</th>
                          <th className="p-3">Kategori</th>
                          <th className="p-3">Status</th>
                          <th className="p-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredItems.map((it, idx) => (
                          <tr key={it.document.docId} className="hover:bg-slate-50/70">
                            <td className="p-3 font-mono text-slate-500">{idx + 1}</td>
                            <td className="p-3 font-semibold text-slate-900">{it.document.identity.namaGuru}</td>
                            <td className="p-3 text-slate-700">{it.document.identity.mataPelajaran}</td>
                            <td className="p-3">{it.document.identity.kelas}</td>
                            <td className="p-3 font-mono text-slate-500">
                              {new Date(it.document.createdAt).toLocaleDateString('id-ID')}
                            </td>
                            <td className="p-3 font-mono font-bold tabular-nums">
                              {it.review ? it.review.nilaiAkhir.toFixed(2) : '-'}
                            </td>
                            <td className="p-3">
                              {it.review ? (
                                <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${categoryStyle(it.review.kategori)}`}>
                                  {it.review.kategori}
                                </span>
                              ) : (
                                '-'
                              )}
                            </td>
                            <td className="p-3 text-slate-700">{it.document.status}</td>
                            <td className="p-3 text-right">
                              <button
                                onClick={() => {
                                  setSelectedDocId(it.document.docId);
                                  setTab('telaah');
                                }}
                                className="text-xs font-semibold text-[#0f294a] hover:underline cursor-pointer"
                              >
                                Telaah / Detail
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

          {tab === 'guru' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Manajemen Data Guru SMP Negeri 1 Cilacap</h2>
                  <p className="text-xs text-slate-500">Kelola akun guru pengampu mata pelajaran.</p>
                </div>
                <button
                  onClick={openAddTeacher}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0f294a] rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Guru
                </button>
              </div>

              {showTeacherForm && (
                <form onSubmit={handleSaveTeacher} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">
                    {editingTeacher ? 'Edit Data Guru' : 'Tambah Guru Baru'}
                  </h3>
                  {teacherMsg && <p className="text-xs text-red-700 bg-red-50 p-2 rounded">{teacherMsg}</p>}
                  <div className="grid sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Nama Lengkap & Gelar"
                      value={tNama}
                      onChange={(e) => setTNama(e.target.value)}
                      className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder="NIP (Opsional)"
                      value={tNip}
                      onChange={(e) => setTNip(e.target.value)}
                      className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Email Guru"
                      value={tEmail}
                      onChange={(e) => setTEmail(e.target.value)}
                      className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <select
                      value={tMapel}
                      onChange={(e) => setTMapel(e.target.value)}
                      className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {SUBJECT_OPTIONS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <select
                      value={tKelas}
                      onChange={(e) => setTKelas(e.target.value)}
                      className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {CLASS_OPTIONS.map((k) => (
                        <option key={k} value={k}>Kelas {k}</option>
                      ))}
                    </select>
                    <input
                      type="password"
                      required={!editingTeacher}
                      minLength={4}
                      placeholder={editingTeacher ? 'Password baru (opsional)' : 'Password awal (min 4)'}
                      value={tPassword}
                      onChange={(e) => setTPassword(e.target.value)}
                      className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setShowTeacherForm(false)}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-600 border border-slate-300 rounded-lg cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0f294a] rounded-lg cursor-pointer"
                    >
                      Simpan Data Guru
                    </button>
                  </div>
                </form>
              )}

              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
                      <th className="p-3">ID Guru</th>
                      <th className="p-3">Nama Guru</th>
                      <th className="p-3">NIP</th>
                      <th className="p-3">Email</th>
                      <th className="p-3">Mata Pelajaran</th>
                      <th className="p-3">Kelas</th>
                      <th className="p-3">Dokumen</th>
                      <th className="p-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {teachers.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-6 text-center text-slate-500">
                          Belum ada data guru terdaftar.
                        </td>
                      </tr>
                    ) : (
                      teachers.map((t) => {
                        const docCount = items.filter((i) => i.document.guruId === t.guruId).length;
                        return (
                          <tr key={t.guruId}>
                            <td className="p-3 font-mono text-slate-500">{t.guruId}</td>
                            <td className="p-3 font-semibold text-slate-900">{t.nama}</td>
                            <td className="p-3 font-mono">{t.nip || '-'}</td>
                            <td className="p-3">{t.email}</td>
                            <td className="p-3">{t.mataPelajaran}</td>
                            <td className="p-3">{t.kelasDiampu}</td>
                            <td className="p-3 font-mono tabular-nums">{docCount}</td>
                            <td className="p-3 text-right space-x-2 whitespace-nowrap">
                              <button
                                onClick={() => openEditTeacher(t)}
                                className="text-xs font-semibold text-[#0f294a] hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                onClick={async () => {
                                  await api.adminDeleteTeacher(t.guruId);
                                  await loadAll();
                                }}
                                className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                              >
                                Hapus
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'dokumen' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900">Seluruh Dokumen Masuk ({items.length})</h2>
                <div className="flex gap-2">
                  <select
                    value={filterSemester}
                    onChange={(e) => setFilterSemester(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="ALL">Semua Semester</option>
                    {SEMESTER_OPTIONS.map((sem) => (
                      <option key={sem} value={sem}>Semester {sem}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
                      <th className="p-3">ID &amp; Versi</th>
                      <th className="p-3">Guru</th>
                      <th className="p-3">Nama File</th>
                      <th className="p-3">Mapel / Kelas</th>
                      <th className="p-3">Nilai</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Kelola</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredItems.map((it) => (
                      <tr key={it.document.docId}>
                        <td className="p-3 font-mono">{it.document.docId} (v{it.document.version})</td>
                        <td className="p-3 font-semibold">{it.document.identity.namaGuru}</td>
                        <td className="p-3">{it.document.fileName}</td>
                        <td className="p-3">{it.document.identity.mataPelajaran} · Kls {it.document.identity.kelas}</td>
                        <td className="p-3 font-mono font-bold tabular-nums">
                          {it.review ? it.review.nilaiAkhir.toFixed(2) : '-'}
                        </td>
                        <td className="p-3">{it.document.status}</td>
                        <td className="p-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => {
                              setSelectedDocId(it.document.docId);
                              setTab('telaah');
                            }}
                            className="text-xs font-semibold text-[#0f294a] hover:underline cursor-pointer"
                          >
                            Telaah
                          </button>
                          <button
                            onClick={async () => {
                              await api.adminDeleteOrArchiveDocument(it.document.docId, 'archive');
                              await loadAll();
                            }}
                            title="Arsipkan"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5" />
                            Arsip
                          </button>
                          <button
                            onClick={async () => {
                              await api.adminDeleteOrArchiveDocument(it.document.docId, 'delete');
                              await loadAll();
                            }}
                            title="Hapus Permanen"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'telaah' && (
            <div className="space-y-4">
              <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-2">
                  <span>Pilih Dokumen untuk Ditelaah:</span>
                  <select
                    value={selectedItem?.document.docId || ''}
                    onChange={(e) => setSelectedDocId(e.target.value)}
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {items.map((it) => (
                      <option key={it.document.docId} value={it.document.docId}>
                        {it.document.identity.namaGuru} — {it.document.fileName} (v{it.document.version})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {selectedItem ? (
                <ReportView
                  item={selectedItem}
                  letterhead={letterhead}
                  role="admin"
                  onUpdated={() => void loadAll()}
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
                  Belum ada dokumen untuk ditelaah.
                </div>
              )}
            </div>
          )}

          {tab === 'rekap' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Rekapitulasi &amp; Perbandingan Antardokumen</h2>
                  <p className="text-xs text-slate-500">Bandingkan skor 6 aspek antar dua dokumen dan unduh rekap sekolah.</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => exportSchoolRecapPdf(filteredItems, letterhead)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-red-700 rounded-lg cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Rekap PDF
                  </button>
                  <button
                    onClick={() => exportSchoolRecapWord(filteredItems, letterhead)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0f294a] rounded-lg cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Rekap Word
                  </button>
                </div>
              </div>

              {reviewedList.length >= 2 && itemA?.review && itemB?.review && (
                <div className="bg-white border border-slate-200 rounded-xl p-5 grid lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-6 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">Perbandingan Dua Dokumen</h3>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Dokumen Utama (Biru)</label>
                      <select
                        value={compareDocA}
                        onChange={(e) => setCompareDocA(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        {reviewedList.map((r) => (
                          <option key={r.document.docId} value={r.document.docId}>
                            {r.document.identity.namaGuru} — {r.document.fileName} ({r.review!.nilaiAkhir.toFixed(2)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Dokumen Pembanding (Garis Putus)</label>
                      <select
                        value={compareDocB}
                        onChange={(e) => setCompareDocB(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        {reviewedList.map((r) => (
                          <option key={r.document.docId} value={r.document.docId}>
                            {r.document.identity.namaGuru} — {r.document.fileName} ({r.review!.nilaiAkhir.toFixed(2)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="lg:col-span-6">
                    <AspectRadarChart
                      primary={itemA.review.aspectScores}
                      primaryLabel={`${itemA.document.identity.namaGuru} (${itemA.review.nilaiAkhir.toFixed(2)})`}
                      comparison={itemB.review.aspectScores}
                      comparisonLabel={`${itemB.document.identity.namaGuru} (${itemB.review.nilaiAkhir.toFixed(2)})`}
                    />
                  </div>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
                      <th className="p-3">No</th>
                      <th className="p-3">Nama Guru</th>
                      <th className="p-3">Mapel</th>
                      <th className="p-3">Kelas</th>
                      <th className="p-3">Skor Mentah</th>
                      <th className="p-3">Nilai Akhir</th>
                      <th className="p-3">Kategori</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredItems.map((it, idx) => (
                      <tr key={it.document.docId}>
                        <td className="p-3 font-mono">{idx + 1}</td>
                        <td className="p-3 font-semibold">{it.document.identity.namaGuru}</td>
                        <td className="p-3">{it.document.identity.mataPelajaran}</td>
                        <td className="p-3">{it.document.identity.kelas}</td>
                        <td className="p-3 font-mono tabular-nums">
                          {it.review ? `${it.review.totalSkor} / ${it.review.skorMaksimal}` : '-'}
                        </td>
                        <td className="p-3 font-mono font-bold tabular-nums">
                          {it.review ? it.review.nilaiAkhir.toFixed(2) : '-'}
                        </td>
                        <td className="p-3">{it.review?.kategori || '-'}</td>
                        <td className="p-3">{it.document.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'indikator' && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Analisis Capaian 20 Indikator Pembelajaran Mendalam</h2>
                <p className="text-xs text-slate-500">
                  Rata-rata skor sekolah (skala 1,00–4,00) dari seluruh dokumen yang telah ditelaah.
                </p>
              </div>
              <HorizontalBarChart
                items={dashboardMetrics.indicatorStats.map((ind) => ({
                  label: `${ind.number}. [${ind.aspectName}] ${ind.text}`,
                  value: ind.avgScore,
                  maxValue: 4,
                }))}
              />
            </div>
          )}

          {tab === 'laporan' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Pusat Unduh Laporan Sekolah &amp; Individual</h2>
                  <p className="text-xs text-slate-500">Ekspor resmi format A4 dengan Kop Surat SMP Negeri 1 Cilacap.</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => exportSchoolRecapPdf(filteredItems, letterhead)}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-red-700 rounded-lg cursor-pointer"
                  >
                    Unduh Rekap Sekolah (PDF)
                  </button>
                  <button
                    onClick={() => exportSchoolRecapWord(filteredItems, letterhead)}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0f294a] rounded-lg cursor-pointer"
                  >
                    Unduh Rekap Sekolah (Word)
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {reviewedList.length === 0 ? (
                  <p className="p-8 text-center text-xs text-slate-500">Belum ada laporan individual.</p>
                ) : (
                  reviewedList.map((it) => (
                    <div key={it.document.docId} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {it.document.identity.namaGuru} — {it.document.fileName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {it.document.identity.mataPelajaran} · Nilai {it.review!.nilaiAkhir.toFixed(2)} ({it.review!.kategori})
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => exportIndividualReportPdf(it, letterhead)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-lg cursor-pointer"
                        >
                          PDF
                        </button>
                        <button
                          onClick={() => exportIndividualReportWord(it, letterhead)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0f294a] rounded-lg cursor-pointer"
                        >
                          Word
                        </button>
                        <button
                          onClick={() => {
                            setSelectedDocId(it.document.docId);
                            setTab('telaah');
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                        >
                          Cetak A4
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'instrumen' && instrument && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-3xl space-y-5">
              <div>
                <h2 className="text-base font-bold text-slate-900">Pengaturan Bobot Enam Aspek Penilaian</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Secara default keenam aspek menggunakan bobot proporsional berdasarkan jumlah indikator (total harus tepat 100%).
                </p>
              </div>
              {instErr && <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded-lg">{instErr}</p>}
              {instMsg && <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-3 rounded-lg">{instMsg}</p>}

              <div className="space-y-3">
                {INSTRUMENT_ASPECTS.map((aspect) => (
                  <div key={aspect.id} className="flex items-center justify-between gap-4 border border-slate-200 rounded-lg p-3">
                    <div>
                      <p className="text-xs font-bold text-slate-900">{aspect.code}: {aspect.name}</p>
                      <p className="text-[11px] text-slate-500">{aspect.indicatorCount} indikator · Default {aspect.defaultWeight}%</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        value={weightsDraft[aspect.id] ?? aspect.defaultWeight}
                        onChange={(e) =>
                          setWeightsDraft((prev) => ({ ...prev, [aspect.id]: Number(e.target.value) }))
                        }
                        className="w-20 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg text-right"
                      />
                      <span className="text-xs font-mono text-slate-500">%</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                <p className={`text-xs font-mono font-bold ${Math.abs(totalWeights - 100) < 0.01 ? 'text-emerald-700' : 'text-red-700'}`}>
                  Total Bobot: {totalWeights}% (Harus 100%)
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const def: Record<string, number> = {};
                      INSTRUMENT_ASPECTS.forEach((a) => (def[a.id] = a.defaultWeight));
                      setWeightsDraft(def);
                    }}
                    className="px-3 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                  >
                    Reset Proporsional
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveInstrument}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0f294a] rounded-lg cursor-pointer"
                  >
                    Simpan Pengaturan
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'kop' && (
            <form onSubmit={handleSaveKop} className="bg-white border border-slate-200 rounded-xl p-6 max-w-3xl space-y-4">
              <h2 className="text-base font-bold text-slate-900">Pengaturan Kop Surat &amp; Logo Sekolah</h2>
              {kopMsg && <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-3 rounded-lg">{kopMsg}</p>}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Pemerintah Daerah</label>
                  <input
                    type="text"
                    value={kopDraft.pemerintahDaerah}
                    onChange={(e) => setKopDraft({ ...kopDraft, pemerintahDaerah: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Dinas</label>
                  <input
                    type="text"
                    value={kopDraft.dinas}
                    onChange={(e) => setKopDraft({ ...kopDraft, dinas: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Sekolah</label>
                  <input
                    type="text"
                    value={kopDraft.namaSekolah}
                    onChange={(e) => setKopDraft({ ...kopDraft, namaSekolah: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Telepon</label>
                  <input
                    type="text"
                    value={kopDraft.telepon}
                    onChange={(e) => setKopDraft({ ...kopDraft, telepon: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Sekolah</label>
                  <input
                    type="text"
                    value={kopDraft.alamat}
                    onChange={(e) => setKopDraft({ ...kopDraft, alamat: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Website / Email</label>
                  <input
                    type="text"
                    value={kopDraft.emailWebsite}
                    onChange={(e) => setKopDraft({ ...kopDraft, emailWebsite: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kota Tanda Tangan</label>
                  <input
                    type="text"
                    value={kopDraft.kotaTanggal}
                    onChange={(e) => setKopDraft({ ...kopDraft, kotaTanggal: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Pengawas Sekolah</label>
                  <input
                    type="text"
                    value={kopDraft.namaPengawas}
                    onChange={(e) => setKopDraft({ ...kopDraft, namaPengawas: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIP Pengawas Sekolah</label>
                  <input
                    type="text"
                    value={kopDraft.nipPengawas}
                    onChange={(e) => setKopDraft({ ...kopDraft, nipPengawas: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unggah Logo Sekolah (PNG/JPG)</label>
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="text-xs" />
                </div>
                {kopDraft.logoDataUrl && (
                  <div className="flex items-center gap-3">
                    <img src={kopDraft.logoDataUrl} alt="Pratinjau Logo" className="w-12 h-12 object-contain border rounded" />
                    <button
                      type="button"
                      onClick={() => setKopDraft({ ...kopDraft, logoDataUrl: null })}
                      className="text-xs text-red-700 underline cursor-pointer"
                    >
                      Gunakan Logo Default
                    </button>
                  </div>
                )}
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0f294a] rounded-lg cursor-pointer"
              >
                Simpan Kop Surat
              </button>
            </form>
          )}

          {tab === 'akun' && (
            <div className="space-y-6">
              <div className="grid lg:grid-cols-2 gap-6">
                {/* Change Password */}
                <form onSubmit={handleChangeAdminPassword} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-bold text-slate-900">Ganti Password Pengawas / Admin</h2>
                  {passErr && <p className="text-xs text-red-700 bg-red-50 p-2 rounded">{passErr}</p>}
                  {passMsg && <p className="text-xs text-emerald-800 bg-emerald-50 p-2 rounded">{passMsg}</p>}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Password Saat Ini</label>
                    <input
                      type="password"
                      required
                      value={curPass}
                      onChange={(e) => setCurPass(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Password Baru</label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0f294a] rounded-lg cursor-pointer"
                  >
                    Perbarui Password Admin
                  </button>
                </form>

                {/* Google Apps Script Sync URL */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h2 className="text-sm font-bold text-slate-900">Sinkronisasi Live Google Spreadsheet (Opsional)</h2>
                  <p className="text-xs text-slate-600">
                    Tempelkan URL Web App Google Apps Script (<code>https://script.google.com/macros/s/.../exec</code>) untuk
                    mencerminkan otomatis seluruh 10 sheet ke Google Spreadsheet sekolah.
                  </p>
                  <input
                    type="url"
                    value={gasUrlDraft}
                    onChange={(e) => setGasUrlDraft(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                  {gasTestMsg && <p className="text-xs text-slate-700 bg-slate-100 p-2 rounded">{gasTestMsg}</p>}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleTestGas}
                      className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                    >
                      Uji Koneksi
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveInstrument}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#0f294a] rounded-lg cursor-pointer"
                    >
                      Simpan URL Sinkronisasi
                    </button>
                  </div>
                </div>
              </div>

              {/* Code.gs, Index.html & 12-Step Installation Guide */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Paket Kode Google Apps Script (Code.gs &amp; Index.html) + Panduan Instalasi
                    </h3>
                    <p className="text-xs text-slate-500">
                      Siap dipasang pada Google Spreadsheet dengan 10 sheet otomatis &amp; Drive API.
                    </p>
                  </div>
                  <div className="flex gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      onClick={() => setGasCodeView('guide')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                        gasCodeView === 'guide' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      Panduan 12 Langkah
                    </button>
                    <button
                      onClick={() => setGasCodeView('code')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                        gasCodeView === 'code' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      Code.gs
                    </button>
                    <button
                      onClick={() => setGasCodeView('index')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                        gasCodeView === 'index' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      Index.html
                    </button>
                  </div>
                </div>

                {gasCodeView === 'guide' && (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {GAS_INSTALLATION_STEPS.map((st) => (
                      <div key={st.step} className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50">
                        <p className="text-xs font-mono font-bold text-[#0f294a]">Langkah {st.step}</p>
                        <h4 className="text-xs font-bold text-slate-900 mt-1">{st.title}</h4>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">{st.description}</p>
                      </div>
                    ))}
                  </div>
                )}

                {gasCodeView === 'code' && (
                  <div className="space-y-2">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => copyToClipboard(CODE_GS_TEMPLATE, 'code')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                      >
                        {copiedType === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        Salin Code.gs
                      </button>
                      <button
                        onClick={() => downloadTextFile(CODE_GS_TEMPLATE, 'Code.gs')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0f294a] rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Unduh Code.gs
                      </button>
                    </div>
                    <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-96">
                      {CODE_GS_TEMPLATE}
                    </pre>
                  </div>
                )}

                {gasCodeView === 'index' && (
                  <div className="space-y-2">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => copyToClipboard(INDEX_HTML_TEMPLATE, 'index')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                      >
                        {copiedType === 'index' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        Salin Index.html
                      </button>
                      <button
                        onClick={() => downloadTextFile(INDEX_HTML_TEMPLATE, 'Index.html')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0f294a] rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Unduh Index.html
                      </button>
                    </div>
                    <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-96">
                      {INDEX_HTML_TEMPLATE}
                    </pre>
                  </div>
                )}
              </div>

              {/* Log Aktivitas */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-200">
                  <h3 className="text-sm font-bold text-slate-900">Log Aktivitas Pengguna (LOG_AKTIVITAS)</h3>
                </div>
                <div className="overflow-x-auto max-h-72">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-600">
                        <th className="p-2.5">Waktu</th>
                        <th className="p-2.5">Peran</th>
                        <th className="p-2.5">Pengguna</th>
                        <th className="p-2.5">Aksi</th>
                        <th className="p-2.5">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {logs.map((l) => (
                        <tr key={l.logId}>
                          <td className="p-2.5 font-mono text-slate-500 whitespace-nowrap">
                            {new Date(l.timestamp).toLocaleString('id-ID')}
                          </td>
                          <td className="p-2.5 uppercase font-mono text-[10px]">{l.actorRole}</td>
                          <td className="p-2.5 font-semibold">{l.actorName}</td>
                          <td className="p-2.5 font-mono text-[11px]">{l.action}</td>
                          <td className="p-2.5 text-slate-600">{l.detail}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
