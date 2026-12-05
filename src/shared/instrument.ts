export type UserRole = 'guru' | 'admin';

export type ReviewCategory = 'Sangat Baik' | 'Baik' | 'Cukup' | 'Perlu Perbaikan';

export type DocumentStatus =
  | 'Menunggu Telaah'
  | 'Selesai Ditelaah AI'
  | 'Dikonfirmasi Pengawas'
  | 'Perlu Revisi'
  | 'Gagal Dianalisis'
  | 'Diarsipkan';

export type EvidenceMaturity =
  | 'Tidak ada bukti'
  | 'Bukti ada tetapi belum lengkap'
  | 'Bukti lengkap tetapi belum operasional'
  | 'Bukti lengkap, relevan, dan dapat dilaksanakan';

export interface IndicatorDefinition {
  id: string;
  number: number;
  aspectId: string;
  aspectName: string;
  text: string;
}

export interface AspectDefinition {
  id: string;
  code: string;
  name: string;
  defaultWeight: number;
  indicatorCount: number;
}

export const INSTRUMENT_ASPECTS: AspectDefinition[] = [
  { id: 'A1', code: 'Aspek 1', name: 'Identifikasi Awal', defaultWeight: 15, indicatorCount: 3 },
  { id: 'A2', code: 'Aspek 2', name: 'Desain Pembelajaran', defaultWeight: 20, indicatorCount: 4 },
  { id: 'A3', code: 'Aspek 3', name: 'Kerangka Pembelajaran Mendalam', defaultWeight: 20, indicatorCount: 4 },
  { id: 'A4', code: 'Aspek 4', name: 'Pengalaman Belajar Murid', defaultWeight: 15, indicatorCount: 3 },
  { id: 'A5', code: 'Aspek 5', name: 'Asesmen Pembelajaran', defaultWeight: 15, indicatorCount: 3 },
  { id: 'A6', code: 'Aspek 6', name: 'Keterpaduan dan Kualitas Dokumen', defaultWeight: 15, indicatorCount: 3 },
];

export const INSTRUMENT_INDICATORS: IndicatorDefinition[] = [
  // ASPEK 1. IDENTIFIKASI AWAL
  {
    id: 'I01',
    number: 1,
    aspectId: 'A1',
    aspectName: 'Identifikasi Awal',
    text: 'Kesiapan dan karakteristik Murid dijelaskan, meliputi pengetahuan awal, minat, dan kebutuhan.',
  },
  {
    id: 'I02',
    number: 2,
    aspectId: 'A1',
    aspectName: 'Identifikasi Awal',
    text: 'Karakteristik materi dianalisis, meliputi jenis pengetahuan, relevansi, nilai, dan karakter.',
  },
  {
    id: 'I03',
    number: 3,
    aspectId: 'A1',
    aspectName: 'Identifikasi Awal',
    text: 'Dimensi Profil Lulusan dipilih dan relevan dengan capaian pembelajaran.',
  },

  // ASPEK 2. DESAIN PEMBELAJARAN
  {
    id: 'I04',
    number: 4,
    aspectId: 'A2',
    aspectName: 'Desain Pembelajaran',
    text: 'Capaian Pembelajaran ditulis sesuai fase.',
  },
  {
    id: 'I05',
    number: 5,
    aspectId: 'A2',
    aspectName: 'Desain Pembelajaran',
    text: 'Topik relevan, kontekstual, dan lintas disiplin.',
  },
  {
    id: 'I06',
    number: 6,
    aspectId: 'A2',
    aspectName: 'Desain Pembelajaran',
    text: 'Tujuan Pembelajaran menggunakan kata kerja operasional yang terukur dan bermakna.',
  },
  {
    id: 'I07',
    number: 7,
    aspectId: 'A2',
    aspectName: 'Desain Pembelajaran',
    text: 'Praktik pedagogis yang dipilih mendukung prinsip Pembelajaran Mendalam, seperti inkuiri, proyek, masalah, dan kolaboratif.',
  },

  // ASPEK 3. KERANGKA PEMBELAJARAN MENDALAM
  {
    id: 'I08',
    number: 8,
    aspectId: 'A3',
    aspectName: 'Kerangka Pembelajaran Mendalam',
    text: 'Praktik Pedagogis: strategi mengajar berorientasi pada pengalaman autentik dan HOTS.',
  },
  {
    id: 'I09',
    number: 9,
    aspectId: 'A3',
    aspectName: 'Kerangka Pembelajaran Mendalam',
    text: 'Kemitraan Pembelajaran: adanya kolaborasi dengan guru lain, orang tua, atau mitra eksternal.',
  },
  {
    id: 'I10',
    number: 10,
    aspectId: 'A3',
    aspectName: 'Kerangka Pembelajaran Mendalam',
    text: 'Lingkungan Pembelajaran: integrasi ruang fisik, virtual, dan budaya belajar.',
  },
  {
    id: 'I11',
    number: 11,
    aspectId: 'A3',
    aspectName: 'Kerangka Pembelajaran Mendalam',
    text: 'Pemanfaatan Digital: penggunaan teknologi dalam perencanaan, pelaksanaan, dan asesmen.',
  },

  // ASPEK 4. PENGALAMAN BELAJAR MURID
  {
    id: 'I12',
    number: 12,
    aspectId: 'A4',
    aspectName: 'Pengalaman Belajar Murid',
    text: 'Langkah-langkah pembelajaran memuat tahap memahami, mengaplikasi, dan merefleksi serta termuat secara tertulis di RPP.',
  },
  {
    id: 'I13',
    number: 13,
    aspectId: 'A4',
    aspectName: 'Pengalaman Belajar Murid',
    text: 'Setiap tahap mencerminkan prinsip berkesadaran (mindful), bermakna (meaningful), dan menggembirakan (joyful) serta termuat secara tertulis di RPP.',
  },
  {
    id: 'I14',
    number: 14,
    aspectId: 'A4',
    aspectName: 'Pengalaman Belajar Murid',
    text: 'Aktivitas Murid mencerminkan olah pikir, olah hati, olah rasa, dan olah raga.',
  },

  // ASPEK 5. ASESMEN PEMBELAJARAN
  {
    id: 'I15',
    number: 15,
    aspectId: 'A5',
    aspectName: 'Asesmen Pembelajaran',
    text: 'Asesmen awal, proses, dan akhir dirancang sesuai prinsip assessment as learning, assessment for learning, dan assessment of learning.',
  },
  {
    id: 'I16',
    number: 16,
    aspectId: 'A5',
    aspectName: 'Asesmen Pembelajaran',
    text: 'Instrumen asesmen autentik dan mendukung refleksi diri Murid.',
  },
  {
    id: 'I17',
    number: 17,
    aspectId: 'A5',
    aspectName: 'Asesmen Pembelajaran',
    text: 'Pemanfaatan teknologi digital dalam asesmen.',
  },

  // ASPEK 6. KETERPADUAN DAN KUALITAS DOKUMEN
  {
    id: 'I18',
    number: 18,
    aspectId: 'A6',
    aspectName: 'Keterpaduan dan Kualitas Dokumen',
    text: 'Konsistensi antara tujuan, pengalaman belajar, dan asesmen.',
  },
  {
    id: 'I19',
    number: 19,
    aspectId: 'A6',
    aspectName: 'Keterpaduan dan Kualitas Dokumen',
    text: 'Kebermaknaan pembelajaran untuk kehidupan nyata Murid.',
  },
  {
    id: 'I20',
    number: 20,
    aspectId: 'A6',
    aspectName: 'Keterpaduan dan Kualitas Dokumen',
    text: 'Inovasi dan kreativitas guru dalam mendesain pembelajaran.',
  },
];

export const SCORE_RUBRIC: Record<number, { label: string; description: string }> = {
  4: { label: 'Sangat Baik', description: 'Indikator tertulis jelas, lengkap, relevan, dan operasional' },
  3: { label: 'Baik', description: 'Indikator tertulis dan relevan, tetapi masih perlu sedikit penyempurnaan' },
  2: { label: 'Cukup', description: 'Indikator disebutkan, tetapi belum jelas atau belum operasional' },
  1: { label: 'Perlu Perbaikan', description: 'Indikator tidak ditemukan atau tidak menunjukkan bukti yang memadai' },
};

export const SUBJECT_OPTIONS = [
  'Pendidikan Agama dan Budi Pekerti',
  'Pendidikan Pancasila',
  'Bahasa Indonesia',
  'Matematika',
  'Ilmu Pengetahuan Alam (IPA)',
  'Ilmu Pengetahuan Sosial (IPS)',
  'Bahasa Inggris',
  'Pendidikan Jasmani, Olahraga, dan Kesehatan (PJOK)',
  'Informatika',
  'Seni Budaya dan Prakarya',
  'Bahasa Jawa',
  'Bimbingan Konseling (BK)',
];

export const CLASS_OPTIONS = ['VII', 'VIII', 'IX'];
export const SEMESTER_OPTIONS = ['Ganjil', 'Genap'];

export interface TeacherProfile {
  guruId: string;
  nama: string;
  nip: string;
  email: string;
  mataPelajaran: string;
  kelasDiampu: string;
  faseDefault: string;
  createdAt: string;
}

export interface DocumentIdentity {
  docId: string;
  namaGuru: string;
  nip: string;
  mataPelajaran: string;
  kelas: string;
  fase: string;
  semester: string;
  tahunPelajaran: string;
  materiTopik: string;
  alokasiWaktu: string;
  capaianPembelajaran: string;
  tujuanPembelajaran: string;
  namaSekolah: string;
  tanggalPengiriman: string;
  namaFile: string;
}

export interface IndicatorReview {
  indicatorId: string;
  number: number;
  aspectId: string;
  aspectName: string;
  indicatorText: string;
  skor: 1 | 2 | 3 | 4;
  kriteria: ReviewCategory;
  statusBukti: EvidenceMaturity;
  buktiDokumen: string;
  analisisKesesuaian: string;
  kekurangan: string;
  rekomendasiPerbaikan: string;
  contohPerbaikanKonkret: string;
}

export interface AspectScoreSummary {
  aspectId: string;
  aspectName: string;
  rawScore: number;
  maxScore: number;
  percentage: number;
  weight: number;
  weightedContribution: number;
}

export interface ReviewResult {
  reviewId: string;
  docId: string;
  guruId: string;
  version: number;
  reviewedAt: string;
  updatedAt: string;
  reviewedBy: string;
  totalSkor: number;
  skorMaksimal: number;
  nilaiAkhir: number;
  kategori: ReviewCategory;
  aspectScores: AspectScoreSummary[];
  indicators: IndicatorReview[];
  kelebihanDokumen: string[];
  aspekPerluDiperbaiki: string[];
  rekomendasiUtama: string[];
  kesimpulanUmum: string;
  catatanPengawas: string;
  isSupervisorConfirmed: boolean;
}

export interface DocumentRecord {
  docId: string;
  guruId: string;
  parentDocId: string | null;
  version: number;
  fileName: string;
  fileMimeType: string;
  fileSizeBytes: number;
  storedFileName: string;
  extractedTextPreview: string;
  status: DocumentStatus;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
  identity: DocumentIdentity;
  reviewId: string | null;
}

export interface DocumentWithReview {
  document: DocumentRecord;
  review: ReviewResult | null;
}

export interface LetterheadConfig {
  pemerintahDaerah: string;
  dinas: string;
  namaSekolah: string;
  alamat: string;
  telepon: string;
  emailWebsite: string;
  kotaTanggal: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  namaPengawas: string;
  nipPengawas: string;
  logoDataUrl: string | null;
}

export interface InstrumentSettings {
  aspectWeights: Record<string, number>;
  gasWebhookUrl: string;
  indicatorOverrides: Record<string, string>;
}

export interface ActivityLog {
  logId: string;
  timestamp: string;
  actorRole: UserRole | 'system';
  actorName: string;
  action: string;
  detail: string;
}

export function getCategoryFromScore(nilaiAkhir: number): ReviewCategory {
  if (nilaiAkhir >= 86) return 'Sangat Baik';
  if (nilaiAkhir >= 76) return 'Baik';
  if (nilaiAkhir >= 60) return 'Cukup';
  return 'Perlu Perbaikan';
}

export function getCriterionFromIndicatorScore(skor: number): ReviewCategory {
  if (skor >= 4) return 'Sangat Baik';
  if (skor === 3) return 'Baik';
  if (skor === 2) return 'Cukup';
  return 'Perlu Perbaikan';
}

export function computeReviewScores(
  indicators: IndicatorReview[],
  aspectWeights: Record<string, number>
): {
  totalSkor: number;
  skorMaksimal: number;
  nilaiAkhir: number;
  kategori: ReviewCategory;
  aspectScores: AspectScoreSummary[];
} {
  let totalSkor = 0;
  let totalWeight = 0;

  for (const aspect of INSTRUMENT_ASPECTS) {
    totalWeight += aspectWeights[aspect.id] ?? aspect.defaultWeight;
  }
  const normFactor = totalWeight > 0 ? 100 / totalWeight : 1;

  let nilaiAkhirRaw = 0;
  const aspectScores: AspectScoreSummary[] = INSTRUMENT_ASPECTS.map((aspect) => {
    const items = indicators.filter((ind) => ind.aspectId === aspect.id);
    const rawScore = items.reduce((acc, item) => acc + item.skor, 0);
    const maxScore = aspect.indicatorCount * 4;
    const ratio = maxScore > 0 ? rawScore / maxScore : 0;
    const weight = (aspectWeights[aspect.id] ?? aspect.defaultWeight) * normFactor;
    const weightedContribution = Number((ratio * weight).toFixed(2));
    totalSkor += rawScore;
    nilaiAkhirRaw += ratio * weight;

    return {
      aspectId: aspect.id,
      aspectName: aspect.name,
      rawScore,
      maxScore,
      percentage: Number((ratio * 100).toFixed(2)),
      weight: Number(weight.toFixed(2)),
      weightedContribution,
    };
  });

  const nilaiAkhir = Number(nilaiAkhirRaw.toFixed(2));
  return {
    totalSkor,
    skorMaksimal: 80,
    nilaiAkhir,
    kategori: getCategoryFromScore(nilaiAkhir),
    aspectScores,
  };
}
