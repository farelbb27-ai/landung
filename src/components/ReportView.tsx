import React, { useState } from 'react';
import {
  FileDown,
  Printer,
  FileText,
  Download,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ArrowLeft,
  Save,
} from 'lucide-react';
import { AspectRadarChart, HorizontalBarChart } from './Charts';
import {
  SCORE_RUBRIC,
  type DocumentRecord,
  type DocumentWithReview,
  type LetterheadConfig,
  type UserRole,
} from '../shared/instrument';
import { exportIndividualReportPdf, exportIndividualReportWord } from '../services/exportReport';
import { api } from '../services/api';

interface ReportViewProps {
  item: DocumentWithReview;
  previousItem?: DocumentWithReview | null;
  letterhead: LetterheadConfig;
  role: UserRole;
  onBack?: () => void;
  onRequestRevision?: (doc: DocumentRecord) => void;
  onUpdated?: (updated: DocumentWithReview) => void;
}

const DEFAULT_CREST = '/src/assets/images/smpn1_cilacap_emblem_1796483765926.jpg';

export function categoryStyle(category: string): string {
  switch (category) {
    case 'Sangat Baik':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'Baik':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'Cukup':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    default:
      return 'bg-red-50 text-red-800 border-red-200';
  }
}

export const ReportView: React.FC<ReportViewProps> = ({
  item,
  previousItem = null,
  letterhead,
  role,
  onBack,
  onRequestRevision,
  onUpdated,
}) => {
  const { document: docRecord, review } = item;
  const [editingSupervisor, setEditingSupervisor] = useState(false);
  const [scoresDraft, setScoresDraft] = useState<Record<string, 1 | 2 | 3 | 4>>(() => {
    const init: Record<string, 1 | 2 | 3 | 4> = {};
    review?.indicators.forEach((ind) => {
      init[ind.indicatorId] = ind.skor;
    });
    return init;
  });
  const [notesDraft, setNotesDraft] = useState(review?.catatanPengawas || '');
  const [conclusionDraft, setConclusionDraft] = useState(review?.kesimpulanUmum || '');
  const [statusDraft, setStatusDraft] = useState<DocumentRecord['status']>(docRecord.status);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saveErr, setSaveErr] = useState('');

  if (!review) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
        <AlertTriangle className="w-10 h-10 text-red-600 mx-auto mb-3" />
        <h3 className="text-lg font-bold text-slate-900">Dokumen Gagal Dianalisis</h3>
        <p className="text-sm text-slate-600 mt-2 max-w-lg mx-auto">
          {docRecord.failureReason || 'Dokumen tidak dapat dibaca sehingga skor otomatis tidak diberikan.'}
        </p>
        {onBack && (
          <button
            onClick={onBack}
            className="mt-5 px-4 py-2 text-sm font-semibold text-white bg-[#0f294a] rounded-lg cursor-pointer"
          >
            Kembali
          </button>
        )}
      </div>
    );
  }

  const handleSaveSupervisorReview = async () => {
    setSaving(true);
    setSaveErr('');
    setSaveMsg('');
    try {
      const updated = await api.adminUpdateReview(docRecord.docId, {
        indicatorScores: scoresDraft,
        catatanPengawas: notesDraft,
        kesimpulanUmum: conclusionDraft,
        status: statusDraft,
        isSupervisorConfirmed: statusDraft === 'Dikonfirmasi Pengawas',
      });
      setSaveMsg('Hasil telaah dan catatan pengawas berhasil disimpan.');
      setEditingSupervisor(false);
      onUpdated?.(updated);
    } catch (err) {
      setSaveErr(err instanceof Error ? err.message : 'Gagal menyimpan koreksi pengawas.');
    } finally {
      setSaving(false);
    }
  };

  const formattedDate = new Date(review.updatedAt).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const deltaScore =
    previousItem?.review ? Number((review.nilaiAkhir - previousItem.review.nilaiAkhir).toFixed(2)) : null;

  return (
    <div className="space-y-5">
      {/* Action Toolbar (Hidden in Print) */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali
            </button>
          )}
          <div>
            <p className="text-sm font-bold text-slate-900">{docRecord.fileName}</p>
            <p className="text-xs text-slate-500">
              Versi {docRecord.version} · {docRecord.status} · ID {docRecord.docId}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => api.downloadOriginalFile(docRecord.docId, docRecord.fileName)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            File Asli
          </button>
          <button
            onClick={() => exportIndividualReportPdf(item, letterhead)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            Unduh PDF
          </button>
          <button
            onClick={() => exportIndividualReportWord(item, letterhead)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0f294a] rounded-lg hover:bg-[#163a66] cursor-pointer whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            Unduh Word
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak A4
          </button>

          {role === 'guru' && onRequestRevision && (
            <button
              onClick={() => onRequestRevision(docRecord)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 bg-amber-100 border border-amber-300 rounded-lg hover:bg-amber-200 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Unggah Perbaikan
            </button>
          )}

          {role === 'admin' && (
            <button
              onClick={() => setEditingSupervisor((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-900 bg-emerald-100 border border-emerald-300 rounded-lg hover:bg-emerald-200 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {editingSupervisor ? 'Tutup Mode Koreksi' : 'Telaah & Koreksi Pengawas'}
            </button>
          )}
        </div>
      </div>

      {/* Supervisor Inline Correction Panel */}
      {role === 'admin' && editingSupervisor && (
        <div className="no-print bg-white border border-slate-300 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Panel Telaah Ulang &amp; Konfirmasi Pengawas Sekolah</h3>
              <p className="text-xs text-slate-500">
                Hasil AI merupakan rekomendasi awal. Pengawas dapat menyesuaikan skor indikator (1–4) dan menambahkan catatan pembinaan.
              </p>
            </div>
            <button
              onClick={handleSaveSupervisorReview}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan & Konfirmasi'}
            </button>
          </div>

          {saveErr && <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-lg">{saveErr}</p>}
          {saveMsg && (
            <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-2.5 rounded-lg">
              {saveMsg}
            </p>
          )}

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status Telaah Dokumen</label>
              <select
                value={statusDraft}
                onChange={(e) => setStatusDraft(e.target.value as DocumentRecord['status'])}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Menunggu Telaah">Menunggu Telaah</option>
                <option value="Selesai Ditelaah AI">Selesai Ditelaah AI</option>
                <option value="Dikonfirmasi Pengawas">Dikonfirmasi Pengawas</option>
                <option value="Perlu Revisi">Perlu Revisi</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan Pembinaan Pengawas</label>
              <textarea
                rows={2}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Tuliskan arahan atau catatan penguatan untuk guru..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Kesimpulan Umum Pengawas</label>
            <textarea
              rows={2}
              value={conclusionDraft}
              onChange={(e) => setConclusionDraft(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="border-t border-slate-200 pt-3">
            <p className="text-xs font-bold text-slate-800 mb-2">Koreksi Cepat Skor 20 Indikator (Skala 1–4):</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {review.indicators.map((ind) => (
                <div key={ind.indicatorId} className="border border-slate-200 rounded-lg p-2.5 bg-slate-50">
                  <p className="text-[11px] font-semibold text-slate-700 line-clamp-2 mb-1.5">
                    {ind.number}. {ind.indicatorText}
                  </p>
                  <select
                    value={scoresDraft[ind.indicatorId] || ind.skor}
                    onChange={(e) =>
                      setScoresDraft((prev) => ({
                        ...prev,
                        [ind.indicatorId]: Number(e.target.value) as 1 | 2 | 3 | 4,
                      }))
                    }
                    className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white font-semibold"
                  >
                    {[4, 3, 2, 1].map((val) => (
                      <option key={val} value={val}>
                        Skor {val} · {SCORE_RUBRIC[val].label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* A4 Official Printable Report Sheet */}
      <article className="print-container bg-white border border-slate-200 rounded-xl p-6 sm:p-10 max-w-5xl mx-auto space-y-6">
        {/* Kop Surat */}
        <header className="border-b-4 border-double border-slate-900 pb-4 flex items-center gap-4">
          <img
            src={letterhead.logoDataUrl || DEFAULT_CREST}
            alt="Logo Sekolah"
            referrerPolicy="no-referrer"
            className="w-16 h-16 sm:w-20 sm:h-20 object-contain shrink-0"
          />
          <div className="flex-1 text-center">
            <p className="text-xs sm:text-sm font-bold tracking-wide text-slate-800 uppercase">
              {letterhead.pemerintahDaerah}
            </p>
            <p className="text-xs sm:text-sm font-bold tracking-wide text-slate-800 uppercase">
              {letterhead.dinas}
            </p>
            <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-slate-950 uppercase mt-0.5">
              {letterhead.namaSekolah}
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-600 mt-1">
              {letterhead.alamat} · Telp. {letterhead.telepon} · {letterhead.emailWebsite}
            </p>
          </div>
        </header>

        <div className="text-center">
          <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-slate-950">
            HASIL TELAAH DOKUMEN PERENCANAAN PEMBELAJARAN MENDALAM TAHUN 2026
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            ID Dokumen: <span className="font-mono">{docRecord.docId}</span> · Versi {docRecord.version} · Tanggal Telaah:{' '}
            {formattedDate}
          </p>
        </div>

        {/* 1. Identitas Dokumen (14 Fields) */}
        <section className="print-break-inside-avoid">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#0f294a] mb-2">
            1. Identitas Dokumen Perencanaan Pembelajaran
          </h3>
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-xs border-collapse">
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="bg-slate-50 font-semibold p-2.5 w-40">Nama Guru</td>
                  <td className="p-2.5">{docRecord.identity.namaGuru}</td>
                  <td className="bg-slate-50 font-semibold p-2.5 w-40">Mata Pelajaran</td>
                  <td className="p-2.5">{docRecord.identity.mataPelajaran}</td>
                </tr>
                <tr>
                  <td className="bg-slate-50 font-semibold p-2.5">NIP</td>
                  <td className="p-2.5 font-mono">{docRecord.identity.nip || '-'}</td>
                  <td className="bg-slate-50 font-semibold p-2.5">Kelas / Fase</td>
                  <td className="p-2.5">
                    Kelas {docRecord.identity.kelas} · Fase {docRecord.identity.fase}
                  </td>
                </tr>
                <tr>
                  <td className="bg-slate-50 font-semibold p-2.5">Semester / Tahun</td>
                  <td className="p-2.5">
                    {docRecord.identity.semester} · {docRecord.identity.tahunPelajaran}
                  </td>
                  <td className="bg-slate-50 font-semibold p-2.5">Alokasi Waktu</td>
                  <td className="p-2.5">{docRecord.identity.alokasiWaktu || '-'}</td>
                </tr>
                <tr>
                  <td className="bg-slate-50 font-semibold p-2.5">Materi / Topik</td>
                  <td className="p-2.5">{docRecord.identity.materiTopik || '-'}</td>
                  <td className="bg-slate-50 font-semibold p-2.5">Tanggal Pengiriman</td>
                  <td className="p-2.5">
                    {new Date(docRecord.identity.tanggalPengiriman).toLocaleDateString('id-ID')}
                  </td>
                </tr>
                <tr>
                  <td className="bg-slate-50 font-semibold p-2.5">Nama Sekolah</td>
                  <td className="p-2.5">{docRecord.identity.namaSekolah}</td>
                  <td className="bg-slate-50 font-semibold p-2.5">Nama File</td>
                  <td className="p-2.5 font-mono break-all">{docRecord.identity.namaFile}</td>
                </tr>
                <tr>
                  <td className="bg-slate-50 font-semibold p-2.5">Capaian Pembelajaran</td>
                  <td colSpan={3} className="p-2.5">
                    {docRecord.identity.capaianPembelajaran || '-'}
                  </td>
                </tr>
                <tr>
                  <td className="bg-slate-50 font-semibold p-2.5">Tujuan Pembelajaran</td>
                  <td colSpan={3} className="p-2.5">
                    {docRecord.identity.tujuanPembelajaran || '-'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. Ringkasan Nilai & Grafik Aspek */}
        <section className="print-break-inside-avoid grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#0f294a]">
              2. Ringkasan Hasil Penilaian &amp; Skor Enam Aspek
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <div className="border border-slate-200 rounded-lg p-3.5">
                <p className="text-[11px] text-slate-500">Total Skor</p>
                <p className="text-2xl font-extrabold text-slate-950 tabular-nums mt-0.5">
                  {review.totalSkor}
                  <span className="text-xs font-normal text-slate-500"> / {review.skorMaksimal}</span>
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3.5">
                <p className="text-[11px] text-slate-500">Nilai Akhir</p>
                <p className="text-2xl font-extrabold text-[#0f294a] tabular-nums mt-0.5">
                  {review.nilaiAkhir.toFixed(2)}
                </p>
                {deltaScore !== null && (
                  <p className={`text-[11px] font-mono mt-0.5 ${deltaScore >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {deltaScore >= 0 ? `+${deltaScore.toFixed(2)}` : deltaScore.toFixed(2)} dr versi sblmnya
                  </p>
                )}
              </div>
              <div className={`border rounded-lg p-3.5 ${categoryStyle(review.kategori)}`}>
                <p className="text-[11px] opacity-80">Kategori Hasil</p>
                <p className="text-base font-extrabold mt-1">{review.kategori}</p>
                <p className="text-[11px] mt-0.5">{docRecord.status}</p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg p-4">
              <HorizontalBarChart
                items={review.aspectScores.map((a) => ({
                  label: `${a.aspectName} (Skor ${a.rawScore}/${a.maxScore} · Bobot ${a.weight.toFixed(0)}%)`,
                  value: a.percentage,
                  unit: '%',
                }))}
              />
            </div>
          </div>

          <div className="lg:col-span-5 border border-slate-200 rounded-lg p-4">
            <p className="text-xs font-bold text-slate-800 text-center mb-2">
              {previousItem?.review
                ? 'Perbandingan Sebelum vs Sesudah Perbaikan'
                : 'Profil Kekuatan Enam Aspek'}
            </p>
            <AspectRadarChart
              primary={review.aspectScores}
              primaryLabel={`Versi ${docRecord.version} (${review.nilaiAkhir.toFixed(2)})`}
              comparison={previousItem?.review?.aspectScores || null}
              comparisonLabel={
                previousItem?.review
                  ? `Versi ${previousItem.document.version} (${previousItem.review.nilaiAkhir.toFixed(2)})`
                  : undefined
              }
            />
          </div>
        </section>

        {/* 3. Tabel Hasil Telaah 20 Indikator */}
        <section>
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#0f294a] mb-2">
            3. Hasil Telaah 20 Indikator, Bukti Dokumen &amp; Rekomendasi Perbaikan
          </h3>
          <div className="border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#0f294a] text-white text-left">
                  <th className="p-2.5 w-10 text-center">No</th>
                  <th className="p-2.5 w-52">Aspek &amp; Indikator</th>
                  <th className="p-2.5 w-24 text-center">Skor</th>
                  <th className="p-2.5 w-56">Bukti Ditemukan</th>
                  <th className="p-2.5">Analisis, Kekurangan &amp; Rekomendasi Perbaikan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {review.indicators.map((ind) => (
                  <tr key={ind.indicatorId} className="align-top print-break-inside-avoid">
                    <td className="p-2.5 text-center font-mono font-bold text-slate-700">{ind.number}</td>
                    <td className="p-2.5">
                      <p className="text-[11px] font-semibold text-[#0f294a]">{ind.aspectName}</p>
                      <p className="text-slate-800 mt-0.5 leading-snug">{ind.indicatorText}</p>
                    </td>
                    <td className="p-2.5 text-center">
                      <span
                        className={`inline-block px-2 py-1 rounded border text-[11px] font-bold tabular-nums ${categoryStyle(ind.kriteria)}`}
                      >
                        {ind.skor} · {ind.kriteria}
                      </span>
                      <p className="text-[10px] text-slate-500 mt-1">{ind.statusBukti}</p>
                    </td>
                    <td className="p-2.5 bg-slate-50/60">
                      <p className="text-slate-700 italic leading-relaxed">"{ind.buktiDokumen}"</p>
                    </td>
                    <td className="p-2.5 space-y-1.5 leading-relaxed">
                      <p>
                        <strong className="text-slate-800">Analisis:</strong>{' '}
                        <span className="text-slate-700">{ind.analisisKesesuaian}</span>
                      </p>
                      <p>
                        <strong className="text-red-800">Kekurangan:</strong>{' '}
                        <span className="text-slate-700">{ind.kekurangan}</span>
                      </p>
                      <p>
                        <strong className="text-[#0f294a]">Rekomendasi:</strong>{' '}
                        <span className="text-slate-800">{ind.rekomendasiPerbaikan}</span>
                      </p>
                      {ind.contohPerbaikanKonkret && ind.contohPerbaikanKonkret !== '-' && (
                        <p className="text-emerald-900 bg-emerald-50/70 border border-emerald-200 rounded p-1.5">
                          <strong>Contoh Perbaikan:</strong> {ind.contohPerbaikanKonkret}
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. Kelebihan, Rekomendasi & Catatan Pengawas */}
        <section className="print-break-inside-avoid grid md:grid-cols-2 gap-4">
          <div className="border border-slate-200 rounded-lg p-4">
            <h4 className="text-xs font-bold uppercase text-emerald-800 mb-2">4. Kelebihan Dokumen</h4>
            <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700">
              {review.kelebihanDokumen.map((k, idx) => (
                <li key={idx}>{k}</li>
              ))}
            </ul>
          </div>
          <div className="border border-slate-200 rounded-lg p-4">
            <h4 className="text-xs font-bold uppercase text-amber-800 mb-2">5. Aspek yang Perlu Diperbaiki</h4>
            <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700">
              {review.aspekPerluDiperbaiki.map((p, idx) => (
                <li key={idx}>{p}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="print-break-inside-avoid border border-slate-200 rounded-lg p-4 space-y-3">
          <div>
            <h4 className="text-xs font-bold uppercase text-[#0f294a] mb-1">6. Rekomendasi Prioritas Perbaikan</h4>
            <ol className="list-decimal pl-4 space-y-1 text-xs text-slate-700">
              {review.rekomendasiUtama.map((r, idx) => (
                <li key={idx}>{r}</li>
              ))}
            </ol>
          </div>
          <div className="border-t border-slate-200 pt-3">
            <h4 className="text-xs font-bold uppercase text-[#0f294a] mb-1">7. Kesimpulan Umum</h4>
            <p className="text-xs text-slate-700 leading-relaxed">{review.kesimpulanUmum}</p>
          </div>
          <div className="border-t border-slate-200 pt-3">
            <h4 className="text-xs font-bold uppercase text-[#0f294a] mb-1">8. Ruang Catatan Pengawas Sekolah</h4>
            <p className="text-xs text-slate-800 min-h-[36px] whitespace-pre-wrap">
              {review.catatanPengawas || 'Belum ada catatan tambahan pengawas.'}
            </p>
          </div>
        </section>

        {/* Kolom Tanda Tangan */}
        <footer className="print-break-inside-avoid pt-4 grid grid-cols-2 gap-8 text-xs text-slate-800">
          <div>
            <p className="mb-1">Mengetahui / Guru Mata Pelajaran,</p>
            <div className="h-16" />
            <p className="font-bold underline">{docRecord.identity.namaGuru}</p>
            <p className="font-mono text-[11px]">NIP. {docRecord.identity.nip || '-'}</p>
          </div>
          <div className="text-left sm:pl-16">
            <p className="mb-1">
              {letterhead.kotaTanggal}, {formattedDate}
            </p>
            <p className="mb-1">Pengawas Sekolah,</p>
            <div className="h-16" />
            <p className="font-bold underline">{letterhead.namaPengawas}</p>
            <p className="font-mono text-[11px]">{letterhead.nipPengawas || 'NIP. -'}</p>
          </div>
        </footer>
      </article>
    </div>
  );
};
