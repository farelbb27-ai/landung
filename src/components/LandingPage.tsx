import React, { useState } from 'react';
import {
  BookOpenCheck,
  FileCheck2,
  GraduationCap,
  ShieldCheck,
  ClipboardCheck,
  ArrowRight,
} from 'lucide-react';
import { INSTRUMENT_ASPECTS, SCORE_RUBRIC, type LetterheadConfig } from '../shared/instrument';

interface LandingPageProps {
  letterhead: LetterheadConfig;
  onOpenAuth: (role: 'guru' | 'admin') => void;
}

const DEFAULT_CREST = '/src/assets/images/smpn1_cilacap_emblem_1796483765926.jpg';
const HERO_PHOTO = '/src/assets/images/hero_campus_learning_1796483765814.jpg';

export const LandingPage: React.FC<LandingPageProps> = ({ letterhead, onOpenAuth }) => {
  const [crestError, setCrestError] = useState(false);
  const [heroError, setHeroError] = useState(false);

  const logoSrc = letterhead.logoDataUrl || DEFAULT_CREST;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#beranda"
            className="text-base font-bold tracking-tight text-[#0f294a] whitespace-nowrap shrink-0"
          >
            Telaah PM 2026
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#alur" className="hover:text-[#0f294a] transition-colors whitespace-nowrap shrink-0">
              Alur Telaah
            </a>
            <a href="#instrumen" className="hover:text-[#0f294a] transition-colors whitespace-nowrap shrink-0">
              6 Aspek
            </a>
            <a href="#rubrik" className="hover:text-[#0f294a] transition-colors whitespace-nowrap shrink-0">
              Rubrik Skor
            </a>
            <a href="#peran" className="hover:text-[#0f294a] transition-colors whitespace-nowrap shrink-0">
              Akses Portal
            </a>
          </nav>

          <div className="shrink-0">
            <button
              onClick={() => onOpenAuth('guru')}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0f294a] rounded-lg hover:bg-[#163a66] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Masuk Portal Guru
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Institutional Hero Section */}
        <section id="beranda" className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-6 py-12 lg:py-16 grid lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <div className="flex items-center gap-4 mb-6">
                {!crestError ? (
                  <img
                    src={logoSrc}
                    alt={`Logo ${letterhead.namaSekolah}`}
                    referrerPolicy="no-referrer"
                    onError={() => setCrestError(true)}
                    className="w-16 h-16 rounded-lg object-contain border border-slate-200 bg-white p-1 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-lg bg-[#0f294a] text-white flex items-center justify-center shrink-0">
                    <GraduationCap className="w-8 h-8" />
                  </div>
                )}
                <div>
                  <p className="text-xs font-semibold tracking-wide text-[#0f294a]">
                    {letterhead.pemerintahDaerah}
                  </p>
                  <p className="text-sm font-bold text-slate-900">{letterhead.namaSekolah}</p>
                  <p className="text-xs text-slate-500">
                    {letterhead.dinas} · Jenjang SMP · Tahun 2026
                  </p>
                </div>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-slate-950 leading-[1.15] text-balance mb-4">
                Telaah Dokumen Perencanaan Pembelajaran Mendalam 2026
              </h1>

              <p className="text-base text-slate-600 leading-relaxed max-w-2xl mb-8">
                Sistem evaluasi objektif dan pendampingan RPP atau Modul Ajar bagi Guru dan Pengawas Sekolah
                SMP Negeri 1 Cilacap. Setiap indikator dinilai berbasis bukti tertulis dalam dokumen dengan
                rekomendasi perbaikan operasional serta laporan resmi siap cetak.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => onOpenAuth('guru')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0f294a] rounded-lg hover:bg-[#163a66] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <GraduationCap className="w-4 h-4" />
                  Login Guru
                </button>
                <button
                  onClick={() => onOpenAuth('admin')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#0f294a] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Login Pengawas / Admin
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 flex">
              {!heroError ? (
                <div className="relative w-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={HERO_PHOTO}
                    alt="Suasana kolaborasi belajar murid di kelas SMP Negeri 1 Cilacap"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroError(true)}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-5 text-white">
                    <p className="text-xs font-medium text-slate-200">
                      Instrumen Baku Pembelajaran Mendalam 2026
                    </p>
                    <p className="text-sm font-semibold mt-0.5">
                      6 Aspek Evaluasi · 20 Indikator Terukur · Pendampingan Pengawas
                    </p>
                  </div>
                </div>
              ) : (
                <div className="w-full min-h-[280px] rounded-xl border border-slate-200 bg-gradient-to-br from-[#0f294a] to-[#1e4976] text-white p-6 flex flex-col justify-between">
                  <BookOpenCheck className="w-10 h-10 text-amber-300" />
                  <div>
                    <p className="text-lg font-bold">SMP Negeri 1 Cilacap</p>
                    <p className="text-sm text-slate-200 mt-1">
                      Evaluasi dokumen perencanaan pembelajaran berbasis bukti autentik dan refleksi Murid.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 4-column summary strip */}
          <div className="max-w-7xl mx-auto px-6 pb-10">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-200 pt-8">
              <div>
                <p className="text-xs text-slate-500">Instrumen Resmi</p>
                <p className="text-xl font-bold text-slate-950 tabular-nums mt-1">6 Aspek · 20 Indikator</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Skor Maksimal</p>
                <p className="text-xl font-bold text-slate-950 tabular-nums mt-1">80 Poin (Skala 1–4)</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Format Dokumen</p>
                <p className="text-xl font-bold text-slate-950 mt-1">PDF &amp; Word (.docx)</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Keluaran Laporan</p>
                <p className="text-xl font-bold text-slate-950 mt-1">PDF, Word &amp; Cetak A4</p>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow Section */}
        <section id="alur" className="max-w-7xl mx-auto px-6 py-14">
          <div className="max-w-2xl mb-8">
            <h2 className="text-2xl font-bold text-slate-950">Alur Telaah Berbasis Bukti Dokumen</h2>
            <p className="text-sm text-slate-600 mt-1.5">
              Penilaian hanya didasarkan pada bukti tertulis yang ditemukan dalam RPP atau Modul Ajar yang diunggah.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <p className="text-xs font-mono font-semibold text-[#0f294a] mb-2">01. Unggah &amp; Ekstraksi</p>
              <h3 className="text-base font-bold text-slate-900 mb-2">Identifikasi Isi Dokumen</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Guru mengisi identitas dokumen dan mengunggah berkas PDF atau Word. Sistem membaca isi dokumen secara utuh dan melengkapi metadata pembelajaran.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <p className="text-xs font-mono font-semibold text-[#0f294a] mb-2">02. Pencocokan 20 Indikator</p>
              <h3 className="text-base font-bold text-slate-900 mb-2">Bukti Verbatim &amp; Rekomendasi</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Sistem mengekstrak kutipan bukti nyata untuk setiap indikator, menilai keterlaksanaan operasional, dan merumuskan contoh perbaikan konkret.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <p className="text-xs font-mono font-semibold text-[#0f294a] mb-2">03. Validasi Pengawas &amp; Revisi</p>
              <h3 className="text-base font-bold text-slate-900 mb-2">Pendampingan Berkelanjutan</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Pengawas mengonfirmasi atau mengoreksi skor, menambahkan catatan pembinaan, dan guru dapat mengunggah revisi untuk membandingkan peningkatan nilai.
              </p>
            </div>
          </div>
        </section>

        {/* 6 Aspects Section */}
        <section id="instrumen" className="bg-white border-y border-slate-200">
          <div className="max-w-7xl mx-auto px-6 py-14">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="text-2xl font-bold text-slate-950">Enam Aspek Instrumen Pembelajaran Mendalam 2026</h2>
                <p className="text-sm text-slate-600 mt-1.5">
                  Bobot proporsional default berdasarkan jumlah indikator, dapat disesuaikan oleh Pengawas Sekolah.
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500">Total 20 Indikator · Skor Maksimal 80</span>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {INSTRUMENT_ASPECTS.map((aspect) => (
                <div key={aspect.id} className="border border-slate-200 rounded-xl p-5 bg-slate-50/50">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                    <span className="font-semibold text-[#0f294a]">{aspect.code}</span>
                    <span className="font-mono tabular-nums">
                      {aspect.indicatorCount} Indikator · Bobot {aspect.defaultWeight}%
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{aspect.name}</h3>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Rubric & Role Entry */}
        <section id="rubrik" className="max-w-7xl mx-auto px-6 py-14 grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-xl font-bold text-slate-950 mb-4">Kriteria Penilaian Skala 1–4 &amp; Kategori Nilai Akhir</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-2.5 pr-4">Skor</th>
                    <th className="py-2.5 pr-4">Kriteria</th>
                    <th className="py-2.5">Ketentuan Bukti Dokumen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[4, 3, 2, 1].map((s) => (
                    <tr key={s}>
                      <td className="py-3 pr-4 font-mono font-bold text-slate-900 tabular-nums">{s}</td>
                      <td className="py-3 pr-4 font-semibold text-slate-800 whitespace-nowrap">
                        {SCORE_RUBRIC[s].label}
                      </td>
                      <td className="py-3 text-slate-600">{SCORE_RUBRIC[s].description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                <p className="font-bold text-emerald-800 tabular-nums">86 – 100</p>
                <p className="text-emerald-700 mt-0.5">Sangat Baik</p>
              </div>
              <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200">
                <p className="font-bold text-sky-800 tabular-nums">76 – 85,99</p>
                <p className="text-sky-700 mt-0.5">Baik</p>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                <p className="font-bold text-amber-800 tabular-nums">60 – 75,99</p>
                <p className="text-amber-700 mt-0.5">Cukup</p>
              </div>
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200">
                <p className="font-bold text-red-800 tabular-nums">0 – 59,99</p>
                <p className="text-red-700 mt-0.5">Perlu Perbaikan</p>
              </div>
            </div>
          </div>

          <div id="peran" className="lg:col-span-5 flex flex-col gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 text-[#0f294a] mb-2">
                  <FileCheck2 className="w-5 h-5" />
                  <h3 className="text-lg font-bold">Portal Guru</h3>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Unggah RPP/Modul Ajar, pantau skor per indikator, unduh laporan PDF/Word resmi, dan kirim revisi dokumen untuk melihat perkembangan hasil telaah.
                </p>
              </div>
              <button
                onClick={() => onOpenAuth('guru')}
                className="mt-5 inline-flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#0f294a] rounded-lg hover:bg-[#163a66] transition-colors cursor-pointer"
              >
                <span>Masuk sebagai Guru</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5 text-[#0f294a] mb-2">
                  <ClipboardCheck className="w-5 h-5" />
                  <h3 className="text-lg font-bold">Portal Pengawas Sekolah / Admin</h3>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Pantau rekapitulasi sekolah, koreksi dan konfirmasi hasil telaah AI, atur bobot instrumen serta kop surat, dan sinkronkan ke Google Spreadsheet.
                </p>
              </div>
              <button
                onClick={() => onOpenAuth('admin')}
                className="mt-5 inline-flex items-center justify-between w-full px-4 py-2.5 text-sm font-semibold text-[#0f294a] bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <span>Masuk sebagai Pengawas / Admin</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200 py-6">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>{letterhead.namaSekolah} · {letterhead.alamat}</p>
          <p>Instrumen Telaah Dokumen Perencanaan Pembelajaran Mendalam 2026</p>
        </div>
      </footer>
    </div>
  );
};
