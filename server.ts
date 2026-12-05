import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import mammoth from 'mammoth';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  INSTRUMENT_ASPECTS,
  INSTRUMENT_INDICATORS,
  computeReviewScores,
  getCriterionFromIndicatorScore,
  type ActivityLog,
  type DocumentIdentity,
  type DocumentRecord,
  type EvidenceMaturity,
  type IndicatorReview,
  type InstrumentSettings,
  type LetterheadConfig,
  type ReviewResult,
  type TeacherProfile,
  type UserRole,
} from './src/shared/instrument.ts';

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'db.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface StoredTeacher extends TeacherProfile {
  passwordHash: string;
}

interface DatabaseSchema {
  DATA_GURU: StoredTeacher[];
  DATA_DOKUMEN: DocumentRecord[];
  IDENTITAS_DOKUMEN: DocumentIdentity[];
  HASIL_TELAAH: ReviewResult[];
  DETAIL_INDIKATOR: Array<IndicatorReview & { reviewId: string; docId: string }>;
  REKAP_NILAI: Array<{
    docId: string;
    guruId: string;
    namaGuru: string;
    mataPelajaran: string;
    kelas: string;
    semester: string;
    tanggalUpload: string;
    nilaiAkhir: number;
    kategori: string;
    status: string;
    updatedAt: string;
  }>;
  RIWAYAT_TELAAH: Array<{
    riwayatId: string;
    docId: string;
    parentDocId: string | null;
    version: number;
    guruId: string;
    nilaiAkhir: number;
    kategori: string;
    tanggal: string;
    catatan: string;
  }>;
  PENGATURAN: {
    adminPasswordHash: string | null;
    instrument: InstrumentSettings;
  };
  KOP_SURAT: LetterheadConfig;
  LOG_AKTIVITAS: ActivityLog[];
}

function defaultAspectWeights(): Record<string, number> {
  const weights: Record<string, number> = {};
  for (const aspect of INSTRUMENT_ASPECTS) {
    weights[aspect.id] = aspect.defaultWeight;
  }
  return weights;
}

function createInitialDb(): DatabaseSchema {
  return {
    DATA_GURU: [],
    DATA_DOKUMEN: [],
    IDENTITAS_DOKUMEN: [],
    HASIL_TELAAH: [],
    DETAIL_INDIKATOR: [],
    REKAP_NILAI: [],
    RIWAYAT_TELAAH: [],
    PENGATURAN: {
      adminPasswordHash: null,
      instrument: {
        aspectWeights: defaultAspectWeights(),
        gasWebhookUrl: '',
        indicatorOverrides: {},
      },
    },
    KOP_SURAT: {
      pemerintahDaerah: 'PEMERINTAH KABUPATEN CILACAP',
      dinas: 'DINAS PENDIDIKAN DAN KEBUDAYAAN',
      namaSekolah: 'SMP NEGERI 1 CILACAP',
      alamat: 'Jl. Jend. Ahmad Yani No. 15, Cilacap, Jawa Tengah 53212',
      telepon: '(0282) 533015',
      emailWebsite: 'smpn1cilacap.sch.id · info@smpn1cilacap.sch.id',
      kotaTanggal: 'Cilacap',
      namaKepalaSekolah: 'Kepala SMP Negeri 1 Cilacap',
      nipKepalaSekolah: 'NIP. -',
      namaPengawas: 'Pengawas Pembina SMP Negeri 1 Cilacap',
      nipPengawas: 'NIP. -',
      logoDataUrl: null,
    },
    LOG_AKTIVITAS: [],
  };
}

function loadDb(): DatabaseSchema {
  if (!fs.existsSync(DB_PATH)) {
    const init = createInitialDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(init, null, 2), 'utf8');
    return init;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const base = createInitialDb();
    return {
      ...base,
      ...parsed,
      PENGATURAN: {
        ...base.PENGATURAN,
        ...(parsed.PENGATURAN || {}),
        instrument: {
          ...base.PENGATURAN.instrument,
          ...(parsed.PENGATURAN?.instrument || {}),
          aspectWeights: {
            ...defaultAspectWeights(),
            ...(parsed.PENGATURAN?.instrument?.aspectWeights || {}),
          },
        },
      },
      KOP_SURAT: {
        ...base.KOP_SURAT,
        ...(parsed.KOP_SURAT || {}),
      },
    };
  } catch {
    const init = createInitialDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(init, null, 2), 'utf8');
    return init;
  }
}

let writeQueue: Promise<unknown> = Promise.resolve();

function withDbWrite<T>(mutator: (db: DatabaseSchema) => Promise<T> | T): Promise<T> {
  const next = writeQueue.then(async () => {
    const db = loadDb();
    const result = await mutator(db);
    const tmpPath = `${DB_PATH}.${crypto.randomUUID()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
    return result;
  });
  writeQueue = next.catch(() => undefined);
  return next;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

interface SessionPayload {
  role: UserRole;
  guruId?: string;
  name: string;
  exp: number;
}

function signToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

interface AuthenticatedRequest extends Request {
  user?: SessionPayload;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk terlebih dahulu.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const session = verifyToken(token);
  if (!session) {
    res.status(401).json({ error: 'Sesi kedaluwarsa atau tidak valid. Silakan masuk kembali.' });
    return;
  }
  req.user = session;
  next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Akses ditolak. Fitur ini khusus Pengawas Sekolah / Admin.' });
    return;
  }
  next();
}

function appendLog(
  db: DatabaseSchema,
  actorRole: UserRole | 'system',
  actorName: string,
  action: string,
  detail: string
) {
  db.LOG_AKTIVITAS.unshift({
    logId: `LOG-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    timestamp: new Date().toISOString(),
    actorRole,
    actorName,
    action,
    detail,
  });
  if (db.LOG_AKTIVITAS.length > 500) {
    db.LOG_AKTIVITAS = db.LOG_AKTIVITAS.slice(0, 500);
  }
}

function sanitizeTeacher(t: StoredTeacher): TeacherProfile {
  return {
    guruId: t.guruId,
    nama: t.nama,
    nip: t.nip,
    email: t.email,
    mataPelajaran: t.mataPelajaran,
    kelasDiampu: t.kelasDiampu,
    faseDefault: t.faseDefault,
    createdAt: t.createdAt,
  };
}

function isAllowedGasWebhookUrl(rawUrl: string): boolean {
  if (!rawUrl.trim()) return true;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'script.google.com' || host === 'script.googleusercontent.com';
  } catch {
    return false;
  }
}

async function syncToGoogleAppsScript(
  webhookUrl: string,
  payload: Record<string, unknown>
): Promise<void> {
  if (!webhookUrl || !isAllowedGasWebhookUrl(webhookUrl)) return;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeout);
  } catch {
    // Non-blocking external spreadsheet mirror
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum tersedia di konfigurasi server (Secrets).');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractLegacyDocStrings(buffer: Buffer): string {
  const raw = buffer.toString('latin1');
  const matches = raw.match(/[\x20-\x7E\u00A0-\u00FF\n\r\t]{6,}/g) || [];
  return matches.join(' ').replace(/\s+/g, ' ').trim();
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === '.pdf' || ext === '.docx' || ext === '.doc') {
      cb(null, true);
    } else {
      cb(new Error('Format file harus PDF (.pdf) atau Microsoft Word (.docx / .doc).'));
    }
  },
});

async function analyzeDocumentWithGemini(params: {
  fileBuffer: Buffer;
  fileName: string;
  mimeType: string;
  extractedText: string | null;
  isPdf: boolean;
  formIdentity: DocumentIdentity;
  indicatorOverrides: Record<string, string>;
}): Promise<{
  isReadableDocument: boolean;
  unreadableReason: string;
  extractedMetadata: {
    materiTopik: string;
    alokasiWaktu: string;
    capaianPembelajaran: string;
    tujuanPembelajaran: string;
  };
  indicators: IndicatorReview[];
  kelebihanDokumen: string[];
  aspekPerluDiperbaiki: string[];
  rekomendasiUtama: string[];
  kesimpulanUmum: string;
}> {
  const ai = getGeminiClient();

  const indicatorListText = INSTRUMENT_INDICATORS.map((ind) => {
    const customText = params.indicatorOverrides[ind.id] || ind.text;
    return `${ind.number}. [${ind.id}] (${ind.aspectName}) ${customText}`;
  }).join('\n');

  const systemInstruction = `Anda adalah Ahli Evaluasi Kurikulum Nasional dan Pengawas Sekolah profesional untuk SMP Negeri 1 Cilacap yang menelaah dokumen RPP / Modul Ajar berdasarkan Instrumen Pembelajaran Mendalam (PM) Tahun 2026.

ATURAN KETAT PENILAIAN & KEJUJURAN BUKTI:
1. Pertama, periksa apakah dokumen benar-benar dapat dibaca dan merupakan dokumen perencanaan pembelajaran (RPP/Modul Ajar) atau dokumen teks pembelajaran yang bermakna. Jika file kosong, rusak, hasil scan buram yang tidak terbaca, atau sama sekali tidak memuat isi teks yang dapat ditelaah, setel isReadableDocument = false dan jelaskan alasannya di unreadableReason.
2. Evaluasi seluruh 20 indikator secara objektif HANYA berdasarkan bukti tertulis yang benar-benar ada di dalam dokumen unggahan.
3. DILARANG KERAS mengarang, memalsukan, atau berhalusinasi kutipan/isi RPP yang tidak ada di dokumen.
4. Jangan memberikan skor tinggi hanya karena istilah tertentu (misalnya "mindful", "meaningful", "joyful", "HOTS") muncul sekilas tanpa penjelasan operasional.
5. Jika bukti indikator tidak ditemukan di dokumen, WAJIB menuliskan "Bukti belum ditemukan dalam dokumen" pada field buktiDokumen, setel statusBukti = "Tidak ada bukti", dan berikan skor = 1.
6. Bedakan ketelitian skor 1-4:
   - Skor 4 (Sangat Baik): Indikator tertulis jelas, lengkap, relevan, dan operasional. statusBukti = "Bukti lengkap, relevan, dan dapat dilaksanakan".
   - Skor 3 (Baik): Indikator tertulis dan relevan, tetapi masih perlu sedikit penyempurnaan. statusBukti = "Bukti lengkap tetapi belum operasional" atau "Bukti lengkap, relevan, dan dapat dilaksanakan".
   - Skor 2 (Cukup): Indikator disebutkan, tetapi belum jelas atau belum operasional. statusBukti = "Bukti ada tetapi belum lengkap".
   - Skor 1 (Perlu Perbaikan): Indikator tidak ditemukan atau tidak menunjukkan bukti memadai. statusBukti = "Tidak ada bukti".
7. Gunakan istilah "Murid" (bukan siswa/peserta didik) secara konsisten dalam seluruh analisis, rekomendasi, dan kesimpulan berbahasa Indonesia baku.
8. Ekstrak metadata tambahan dari isi dokumen (materi/topik, alokasi waktu, capaian pembelajaran, tujuan pembelajaran) jika tercantum di dokumen untuk melengkapi identitas.`;

  const promptText = `Lakukan telaah mendalam terhadap dokumen RPP/Modul Ajar berikut.

IDENTITAS FORMULIR GURU:
- Nama Guru: ${params.formIdentity.namaGuru}
- Mata Pelajaran: ${params.formIdentity.mataPelajaran}
- Kelas / Fase: ${params.formIdentity.kelas} / ${params.formIdentity.fase}
- Semester / Tahun Pelajaran: ${params.formIdentity.semester} / ${params.formIdentity.tahunPelajaran}
- Materi/Topik (input awal): ${params.formIdentity.materiTopik || '(Belum diisi)'}
- Alokasi Waktu (input awal): ${params.formIdentity.alokasiWaktu || '(Belum diisi)'}
- Capaian Pembelajaran (input awal): ${params.formIdentity.capaianPembelajaran || '(Belum diisi)'}
- Tujuan Pembelajaran (input awal): ${params.formIdentity.tujuanPembelajaran || '(Belum diisi)'}

DAFTAR 20 INDIKATOR INSTRUMEN PEMBELAJARAN MENDALAM 2026:
${indicatorListText}

${
  params.isPdf
    ? 'Dokumen terlampir dalam format PDF. Bacalah seluruh halaman PDF dengan cermat dan berikan evaluasi JSON terstruktur untuk seluruh 20 indikator (I01 sampai I20).'
    : `ISI TEKS DOKUMEN (${params.fileName}):\n\n${(params.extractedText || '').slice(0, 80000)}`
}`;

  const parts = params.isPdf
    ? [
        {
          inlineData: {
            mimeType: 'application/pdf',
            data: params.fileBuffer.toString('base64'),
          },
        },
        { text: promptText },
      ]
    : [{ text: promptText }];

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isReadableDocument: { type: Type.BOOLEAN },
          unreadableReason: { type: Type.STRING },
          extractedMetadata: {
            type: Type.OBJECT,
            properties: {
              materiTopik: { type: Type.STRING },
              alokasiWaktu: { type: Type.STRING },
              capaianPembelajaran: { type: Type.STRING },
              tujuanPembelajaran: { type: Type.STRING },
            },
            required: ['materiTopik', 'alokasiWaktu', 'capaianPembelajaran', 'tujuanPembelajaran'],
          },
          indicators: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                indicatorId: { type: Type.STRING },
                skor: { type: Type.INTEGER },
                statusBukti: { type: Type.STRING },
                buktiDokumen: { type: Type.STRING },
                analisisKesesuaian: { type: Type.STRING },
                kekurangan: { type: Type.STRING },
                rekomendasiPerbaikan: { type: Type.STRING },
                contohPerbaikanKonkret: { type: Type.STRING },
              },
              required: [
                'indicatorId',
                'skor',
                'statusBukti',
                'buktiDokumen',
                'analisisKesesuaian',
                'kekurangan',
                'rekomendasiPerbaikan',
                'contohPerbaikanKonkret',
              ],
            },
          },
          kelebihanDokumen: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          aspekPerluDiperbaiki: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          rekomendasiUtama: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          kesimpulanUmum: { type: Type.STRING },
        },
        required: [
          'isReadableDocument',
          'unreadableReason',
          'extractedMetadata',
          'indicators',
          'kelebihanDokumen',
          'aspekPerluDiperbaiki',
          'rekomendasiUtama',
          'kesimpulanUmum',
        ],
      },
    },
  });

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new Error('Model AI tidak mengembalikan respons analisis.');
  }

  const parsed = JSON.parse(rawJson) as {
    isReadableDocument: boolean;
    unreadableReason: string;
    extractedMetadata: {
      materiTopik: string;
      alokasiWaktu: string;
      capaianPembelajaran: string;
      tujuanPembelajaran: string;
    };
    indicators: Array<{
      indicatorId: string;
      skor: number;
      statusBukti: string;
      buktiDokumen: string;
      analisisKesesuaian: string;
      kekurangan: string;
      rekomendasiPerbaikan: string;
      contohPerbaikanKonkret: string;
    }>;
    kelebihanDokumen: string[];
    aspekPerluDiperbaiki: string[];
    rekomendasiUtama: string[];
    kesimpulanUmum: string;
  };

  const normalizedIndicators: IndicatorReview[] = INSTRUMENT_INDICATORS.map((def) => {
    const found =
      parsed.indicators.find((item) => item.indicatorId === def.id) ||
      parsed.indicators[def.number - 1];

    const rawScore = found ? Math.min(4, Math.max(1, Math.round(found.skor))) : 1;
    const skor = rawScore as 1 | 2 | 3 | 4;
    const bukti = found?.buktiDokumen?.trim() || 'Bukti belum ditemukan dalam dokumen';
    const validMaturities: EvidenceMaturity[] = [
      'Tidak ada bukti',
      'Bukti ada tetapi belum lengkap',
      'Bukti lengkap tetapi belum operasional',
      'Bukti lengkap, relevan, dan dapat dilaksanakan',
    ];
    const statusBukti = validMaturities.includes(found?.statusBukti as EvidenceMaturity)
      ? (found?.statusBukti as EvidenceMaturity)
      : skor === 1
        ? 'Tidak ada bukti'
        : skor === 2
          ? 'Bukti ada tetapi belum lengkap'
          : skor === 3
            ? 'Bukti lengkap tetapi belum operasional'
            : 'Bukti lengkap, relevan, dan dapat dilaksanakan';

    return {
      indicatorId: def.id,
      number: def.number,
      aspectId: def.aspectId,
      aspectName: def.aspectName,
      indicatorText: params.indicatorOverrides[def.id] || def.text,
      skor,
      kriteria: getCriterionFromIndicatorScore(skor),
      statusBukti,
      buktiDokumen: bukti,
      analisisKesesuaian:
        found?.analisisKesesuaian?.trim() ||
        'Analisis kesesuaian belum dapat dirumuskan dari dokumen.',
      kekurangan:
        found?.kekurangan?.trim() ||
        (skor === 4 ? 'Tidak ditemukan kekurangan yang signifikan.' : 'Indikator belum terpenuhi secara operasional.'),
      rekomendasiPerbaikan:
        found?.rekomendasiPerbaikan?.trim() ||
        (skor === 4 ? 'Pertahankan kualitas perencanaan yang sudah baik.' : 'Lengkapi dokumen dengan bukti tertulis yang operasional bagi Murid.'),
      contohPerbaikanKonkret:
        found?.contohPerbaikanKonkret?.trim() || '-',
    };
  });

  return {
    isReadableDocument: Boolean(parsed.isReadableDocument),
    unreadableReason: parsed.unreadableReason || '',
    extractedMetadata: parsed.extractedMetadata,
    indicators: normalizedIndicators,
    kelebihanDokumen: parsed.kelebihanDokumen || [],
    aspekPerluDiperbaiki: parsed.aspekPerluDiperbaiki || [],
    rekomendasiUtama: parsed.rekomendasiUtama || [],
    kesimpulanUmum: parsed.kesimpulanUmum || '',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Public bootstrap / school branding status
  app.get('/api/public/bootstrap', (_req, res) => {
    const db = loadDb();
    const envPasscode = (process.env.ADMIN_INITIAL_PASSWORD || '').trim();
    const adminConfigured = Boolean(db.PENGATURAN.adminPasswordHash || envPasscode);
    res.json({
      adminConfigured,
      letterhead: db.KOP_SURAT,
      aspectWeights: db.PENGATURAN.instrument.aspectWeights,
      indicatorOverrides: db.PENGATURAN.instrument.indicatorOverrides,
    });
  });

  // Admin first-run setup (when neither env passcode nor DB hash exists)
  app.post('/api/auth/admin/setup', async (req, res) => {
    const { password } = req.body as { password?: string };
    if (!password || password.trim().length < 4) {
      res.status(400).json({ error: 'Password admin minimal 4 karakter.' });
      return;
    }
    try {
      const token = await withDbWrite((db) => {
        const envPasscode = (process.env.ADMIN_INITIAL_PASSWORD || '').trim();
        if (db.PENGATURAN.adminPasswordHash || envPasscode) {
          throw new Error('ALREADY_CONFIGURED');
        }
        db.PENGATURAN.adminPasswordHash = hashPassword(password.trim());
        appendLog(db, 'admin', 'Pengawas Sekolah', 'ADMIN_SETUP', 'Aktivasi awal password Pengawas / Admin.');
        return signToken({
          role: 'admin',
          name: db.KOP_SURAT.namaPengawas || 'Pengawas Sekolah',
          exp: Date.now() + 12 * 60 * 60 * 1000,
        });
      });
      res.json({ token, role: 'admin', name: 'Pengawas Sekolah' });
    } catch (err) {
      if (err instanceof Error && err.message === 'ALREADY_CONFIGURED') {
        res.status(409).json({ error: 'Password admin sudah dikonfigurasi. Silakan masuk melalui formulir login.' });
        return;
      }
      res.status(500).json({ error: 'Gagal menyimpan konfigurasi admin.' });
    }
  });

  // Admin login
  app.post('/api/auth/admin/login', async (req, res) => {
    const { password } = req.body as { password?: string };
    if (!password) {
      res.status(400).json({ error: 'Masukkan password pengawas / admin.' });
      return;
    }
    const db = loadDb();
    const envPasscode = (process.env.ADMIN_INITIAL_PASSWORD || '').trim();

    let isValid = false;
    if (db.PENGATURAN.adminPasswordHash) {
      isValid = verifyPassword(password.trim(), db.PENGATURAN.adminPasswordHash);
    } else if (envPasscode) {
      const a = Buffer.from(password.trim());
      const b = Buffer.from(envPasscode);
      isValid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else {
      res.status(400).json({ error: 'Akun admin belum diaktivasi. Lakukan aktivasi awal terlebih dahulu.' });
      return;
    }

    if (!isValid) {
      res.status(401).json({ error: 'Password pengawas / admin tidak sesuai.' });
      return;
    }

    await withDbWrite((draft) => {
      appendLog(draft, 'admin', draft.KOP_SURAT.namaPengawas || 'Pengawas Sekolah', 'ADMIN_LOGIN', 'Pengawas masuk ke sistem.');
    });

    const token = signToken({
      role: 'admin',
      name: db.KOP_SURAT.namaPengawas || 'Pengawas Sekolah',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
    res.json({ token, role: 'admin', name: db.KOP_SURAT.namaPengawas || 'Pengawas Sekolah' });
  });

  // Teacher registration
  app.post('/api/auth/teacher/register', async (req, res) => {
    const { nama, nip, email, mataPelajaran, kelasDiampu, faseDefault, password } = req.body as {
      nama?: string;
      nip?: string;
      email?: string;
      mataPelajaran?: string;
      kelasDiampu?: string;
      faseDefault?: string;
      password?: string;
    };

    if (!nama?.trim() || !email?.trim() || !mataPelajaran?.trim() || !password || password.length < 4) {
      res.status(400).json({ error: 'Nama, email, mata pelajaran, dan password (minimal 4 karakter) wajib diisi.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    try {
      const result = await withDbWrite((db) => {
        const exists = db.DATA_GURU.find(
          (g) => g.email.toLowerCase() === normalizedEmail || (nip?.trim() && g.nip === nip.trim())
        );
        if (exists) {
          throw new Error('DUPLICATE_TEACHER');
        }
        const guruId = `GRU-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
        const newTeacher: StoredTeacher = {
          guruId,
          nama: nama.trim(),
          nip: (nip || '').trim(),
          email: normalizedEmail,
          mataPelajaran: mataPelajaran.trim(),
          kelasDiampu: (kelasDiampu || 'VII').trim(),
          faseDefault: (faseDefault || 'D').trim(),
          passwordHash: hashPassword(password),
          createdAt: new Date().toISOString(),
        };
        db.DATA_GURU.push(newTeacher);
        appendLog(db, 'guru', newTeacher.nama, 'TEACHER_REGISTER', `Pendaftaran akun guru (${newTeacher.mataPelajaran}).`);
        return {
          teacher: sanitizeTeacher(newTeacher),
          webhookUrl: db.PENGATURAN.instrument.gasWebhookUrl,
        };
      });

      if (result.webhookUrl) {
        void syncToGoogleAppsScript(result.webhookUrl, {
          type: 'SYNC_TEACHER',
          teacherRow: [
            result.teacher.guruId,
            result.teacher.nama,
            result.teacher.nip,
            result.teacher.email,
            result.teacher.mataPelajaran,
            result.teacher.kelasDiampu,
            result.teacher.faseDefault,
            result.teacher.createdAt,
          ],
        });
      }

      const token = signToken({
        role: 'guru',
        guruId: result.teacher.guruId,
        name: result.teacher.nama,
        exp: Date.now() + 12 * 60 * 60 * 1000,
      });
      res.json({ token, role: 'guru', teacher: result.teacher });
    } catch (err) {
      if (err instanceof Error && err.message === 'DUPLICATE_TEACHER') {
        res.status(409).json({ error: 'Email atau NIP sudah terdaftar. Silakan masuk menggunakan akun Anda.' });
        return;
      }
      res.status(500).json({ error: 'Gagal mendaftarkan akun guru.' });
    }
  });

  // Teacher login
  app.post('/api/auth/teacher/login', async (req, res) => {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    if (!identifier?.trim() || !password) {
      res.status(400).json({ error: 'Masukkan Email/NIP dan password.' });
      return;
    }
    const key = identifier.trim().toLowerCase();
    const db = loadDb();
    const teacher = db.DATA_GURU.find(
      (g) => g.email.toLowerCase() === key || (g.nip && g.nip.toLowerCase() === key)
    );
    if (!teacher || !verifyPassword(password, teacher.passwordHash)) {
      res.status(401).json({ error: 'Email/NIP atau password guru tidak sesuai.' });
      return;
    }

    await withDbWrite((draft) => {
      appendLog(draft, 'guru', teacher.nama, 'TEACHER_LOGIN', 'Guru masuk ke portal telaah.');
    });

    const token = signToken({
      role: 'guru',
      guruId: teacher.guruId,
      name: teacher.nama,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });
    res.json({ token, role: 'guru', teacher: sanitizeTeacher(teacher) });
  });

  // Current session info
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    if (req.user?.role === 'admin') {
      res.json({ role: 'admin', name: req.user.name });
      return;
    }
    const teacher = db.DATA_GURU.find((g) => g.guruId === req.user?.guruId);
    if (!teacher) {
      res.status(404).json({ error: 'Profil guru tidak ditemukan.' });
      return;
    }
    res.json({ role: 'guru', teacher: sanitizeTeacher(teacher) });
  });

  // Teacher profile update
  app.put('/api/teacher/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== 'guru' || !req.user.guruId) {
      res.status(403).json({ error: 'Akses khusus akun guru.' });
      return;
    }
    const { nama, nip, mataPelajaran, kelasDiampu, faseDefault, newPassword } = req.body as {
      nama?: string;
      nip?: string;
      mataPelajaran?: string;
      kelasDiampu?: string;
      faseDefault?: string;
      newPassword?: string;
    };
    const guruId = req.user.guruId;
    const updated = await withDbWrite((db) => {
      const teacher = db.DATA_GURU.find((g) => g.guruId === guruId);
      if (!teacher) return null;
      if (nama?.trim()) teacher.nama = nama.trim();
      if (nip !== undefined) teacher.nip = nip.trim();
      if (mataPelajaran?.trim()) teacher.mataPelajaran = mataPelajaran.trim();
      if (kelasDiampu?.trim()) teacher.kelasDiampu = kelasDiampu.trim();
      if (faseDefault?.trim()) teacher.faseDefault = faseDefault.trim();
      if (newPassword && newPassword.trim().length >= 4) {
        teacher.passwordHash = hashPassword(newPassword.trim());
      }
      appendLog(db, 'guru', teacher.nama, 'PROFILE_UPDATE', 'Memperbarui profil guru.');
      return sanitizeTeacher(teacher);
    });
    if (!updated) {
      res.status(404).json({ error: 'Guru tidak ditemukan.' });
      return;
    }
    res.json({ teacher: updated });
  });

  // Upload and analyze document (Guru or Admin)
  app.post(
    '/api/documents/analyze',
    requireAuth,
    (req, res, next) => {
      upload.single('file')(req, res, (err) => {
        if (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal membaca file unggahan.' });
          return;
        }
        next();
      });
    },
    async (req: AuthenticatedRequest, res) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'File dokumen RPP/Modul Ajar (PDF atau Word) wajib diunggah.' });
          return;
        }
        const body = req.body as Record<string, string>;
        const targetGuruId =
          req.user?.role === 'admin' && body.guruId ? body.guruId : req.user?.guruId;

        if (!targetGuruId) {
          res.status(400).json({ error: 'Identitas guru pengirim tidak valid.' });
          return;
        }

        const ext = path.extname(req.file.originalname).toLowerCase();
        const isPdf = ext === '.pdf';
        let extractedText: string | null = null;

        if (isPdf) {
          const header = req.file.buffer.subarray(0, 5).toString('ascii');
          if (!header.startsWith('%PDF') || req.file.buffer.length < 300) {
            res.status(422).json({
              error: 'File PDF rusak, kosong, atau bukan berkas PDF yang valid sehingga tidak dapat dianalisis.',
              status: 'Gagal Dianalisis',
            });
            return;
          }
        } else if (ext === '.docx') {
          try {
            const result = await mammoth.extractRawText({ buffer: req.file.buffer });
            extractedText = (result.value || '').trim();
          } catch {
            res.status(422).json({
              error: 'Berkas Word (.docx) tidak dapat dibaca atau rusak.',
              status: 'Gagal Dianalisis',
            });
            return;
          }
          if (!extractedText || extractedText.length < 40) {
            res.status(422).json({
              error: 'Dokumen Word kosong atau tidak memiliki teks yang dapat dibaca untuk ditelaah.',
              status: 'Gagal Dianalisis',
            });
            return;
          }
        } else if (ext === '.doc') {
          extractedText = extractLegacyDocStrings(req.file.buffer);
          if (!extractedText || extractedText.length < 100) {
            res.status(422).json({
              error:
                'Format .doc biner lama tidak dapat diekstrak dengan sempurna. Silakan simpan ulang dokumen sebagai .docx atau .pdf terlebih dahulu.',
              status: 'Gagal Dianalisis',
            });
            return;
          }
        }

        const dbSnapshot = loadDb();
        const teacher = dbSnapshot.DATA_GURU.find((g) => g.guruId === targetGuruId);
        const nowIso = new Date().toISOString();
        const docId = `DOC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
        const parentDocId = body.parentDocId?.trim() || null;

        let version = 1;
        if (parentDocId) {
          const family = dbSnapshot.DATA_DOKUMEN.filter(
            (d) => d.docId === parentDocId || d.parentDocId === parentDocId
          );
          if (req.user?.role === 'guru') {
            const ownsParent = family.some((d) => d.guruId === targetGuruId);
            if (!ownsParent) {
              res.status(403).json({ error: 'Anda tidak memiliki akses untuk merevisi dokumen ini.' });
              return;
            }
          }
          version = family.length + 1;
        }

        const initialIdentity: DocumentIdentity = {
          docId,
          namaGuru: (body.namaGuru || teacher?.nama || req.user?.name || '').trim(),
          nip: (body.nip ?? teacher?.nip ?? '').trim(),
          mataPelajaran: (body.mataPelajaran || teacher?.mataPelajaran || '').trim(),
          kelas: (body.kelas || teacher?.kelasDiampu || 'VII').trim(),
          fase: (body.fase || teacher?.faseDefault || 'D').trim(),
          semester: (body.semester || 'Ganjil').trim(),
          tahunPelajaran: (body.tahunPelajaran || '2025/2026').trim(),
          materiTopik: (body.materiTopik || '').trim(),
          alokasiWaktu: (body.alokasiWaktu || '').trim(),
          capaianPembelajaran: (body.capaianPembelajaran || '').trim(),
          tujuanPembelajaran: (body.tujuanPembelajaran || '').trim(),
          namaSekolah: dbSnapshot.KOP_SURAT.namaSekolah || 'SMP Negeri 1 Cilacap',
          tanggalPengiriman: nowIso,
          namaFile: req.file.originalname,
        };

        if (!initialIdentity.namaGuru || !initialIdentity.mataPelajaran) {
          res.status(400).json({ error: 'Nama guru dan mata pelajaran wajib diisi.' });
          return;
        }

        // Persist uploaded file securely on disk
        const storedFileName = `${docId}${ext}`;
        const targetPath = path.resolve(UPLOAD_DIR, storedFileName);
        if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
          res.status(400).json({ error: 'Nama file tidak valid.' });
          return;
        }
        fs.writeFileSync(targetPath, req.file.buffer);

        // Run AI evaluation
        const aiAnalysis = await analyzeDocumentWithGemini({
          fileBuffer: req.file.buffer,
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
          extractedText,
          isPdf,
          formIdentity: initialIdentity,
          indicatorOverrides: dbSnapshot.PENGATURAN.instrument.indicatorOverrides,
        });

        if (!aiAnalysis.isReadableDocument) {
          const failedDoc: DocumentRecord = {
            docId,
            guruId: targetGuruId,
            parentDocId,
            version,
            fileName: req.file.originalname,
            fileMimeType: req.file.mimetype,
            fileSizeBytes: req.file.size,
            storedFileName,
            extractedTextPreview: extractedText ? extractedText.slice(0, 600) : '',
            status: 'Gagal Dianalisis',
            failureReason: aiAnalysis.unreadableReason || 'Dokumen tidak dapat dibaca atau bukan dokumen perencanaan pembelajaran.',
            createdAt: nowIso,
            updatedAt: nowIso,
            identity: initialIdentity,
            reviewId: null,
          };

          await withDbWrite((db) => {
            db.DATA_DOKUMEN.unshift(failedDoc);
            db.IDENTITAS_DOKUMEN.unshift(initialIdentity);
            appendLog(
              db,
              req.user?.role || 'guru',
              initialIdentity.namaGuru,
              'ANALYZE_FAILED',
              `${req.file?.originalname}: ${failedDoc.failureReason}`
            );
          });

          res.status(422).json({
            error: failedDoc.failureReason,
            status: 'Gagal Dianalisis',
            document: failedDoc,
          });
          return;
        }

        // Enrich identity fields from document if teacher left them empty
        const finalIdentity: DocumentIdentity = {
          ...initialIdentity,
          materiTopik: initialIdentity.materiTopik || aiAnalysis.extractedMetadata.materiTopik || '-',
          alokasiWaktu: initialIdentity.alokasiWaktu || aiAnalysis.extractedMetadata.alokasiWaktu || '-',
          capaianPembelajaran:
            initialIdentity.capaianPembelajaran || aiAnalysis.extractedMetadata.capaianPembelajaran || '-',
          tujuanPembelajaran:
            initialIdentity.tujuanPembelajaran || aiAnalysis.extractedMetadata.tujuanPembelajaran || '-',
        };

        const reviewId = `REV-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

        const saved = await withDbWrite((db) => {
          const scoreCalc = computeReviewScores(
            aiAnalysis.indicators,
            db.PENGATURAN.instrument.aspectWeights
          );

          const review: ReviewResult = {
            reviewId,
            docId,
            guruId: targetGuruId,
            version,
            reviewedAt: nowIso,
            updatedAt: nowIso,
            reviewedBy: 'Sistem AI Telaah PM 2026 (Menunggu Konfirmasi Pengawas)',
            totalSkor: scoreCalc.totalSkor,
            skorMaksimal: scoreCalc.skorMaksimal,
            nilaiAkhir: scoreCalc.nilaiAkhir,
            kategori: scoreCalc.kategori,
            aspectScores: scoreCalc.aspectScores,
            indicators: aiAnalysis.indicators,
            kelebihanDokumen: aiAnalysis.kelebihanDokumen,
            aspekPerluDiperbaiki: aiAnalysis.aspekPerluDiperbaiki,
            rekomendasiUtama: aiAnalysis.rekomendasiUtama,
            kesimpulanUmum: aiAnalysis.kesimpulanUmum,
            catatanPengawas: '',
            isSupervisorConfirmed: false,
          };

          const docRecord: DocumentRecord = {
            docId,
            guruId: targetGuruId,
            parentDocId,
            version,
            fileName: req.file!.originalname,
            fileMimeType: req.file!.mimetype,
            fileSizeBytes: req.file!.size,
            storedFileName,
            extractedTextPreview: extractedText ? extractedText.slice(0, 800) : 'Dokumen PDF (dianalisis langsung)',
            status: 'Selesai Ditelaah AI',
            createdAt: nowIso,
            updatedAt: nowIso,
            identity: finalIdentity,
            reviewId,
          };

          db.DATA_DOKUMEN.unshift(docRecord);
          db.IDENTITAS_DOKUMEN.unshift(finalIdentity);
          db.HASIL_TELAAH.unshift(review);

          for (const ind of review.indicators) {
            db.DETAIL_INDIKATOR.push({ ...ind, reviewId, docId });
          }

          db.REKAP_NILAI.unshift({
            docId,
            guruId: targetGuruId,
            namaGuru: finalIdentity.namaGuru,
            mataPelajaran: finalIdentity.mataPelajaran,
            kelas: finalIdentity.kelas,
            semester: finalIdentity.semester,
            tanggalUpload: nowIso,
            nilaiAkhir: review.nilaiAkhir,
            kategori: review.kategori,
            status: docRecord.status,
            updatedAt: nowIso,
          });

          db.RIWAYAT_TELAAH.unshift({
            riwayatId: `RIW-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
            docId,
            parentDocId,
            version,
            guruId: targetGuruId,
            nilaiAkhir: review.nilaiAkhir,
            kategori: review.kategori,
            tanggal: nowIso,
            catatan: version > 1 ? `Revisi ke-${version} ditelaah otomatis AI` : 'Telaah awal otomatis AI',
          });

          appendLog(
            db,
            req.user?.role || 'guru',
            finalIdentity.namaGuru,
            'DOCUMENT_ANALYZED',
            `Dokumen ${docRecord.fileName} (v${version}) selesai ditelaah AI. Nilai: ${review.nilaiAkhir.toFixed(2)} (${review.kategori}).`
          );

          return {
            document: docRecord,
            review,
            teacher,
            webhookUrl: db.PENGATURAN.instrument.gasWebhookUrl,
          };
        });

        if (saved.webhookUrl) {
          void syncToGoogleAppsScript(saved.webhookUrl, {
            type: 'SYNC_DOCUMENT_REVIEW',
            teacherRow: saved.teacher
              ? [
                  saved.teacher.guruId,
                  saved.teacher.nama,
                  saved.teacher.nip,
                  saved.teacher.email,
                  saved.teacher.mataPelajaran,
                  saved.teacher.kelasDiampu,
                  saved.teacher.faseDefault,
                  saved.teacher.createdAt,
                ]
              : [targetGuruId, finalIdentity.namaGuru, finalIdentity.nip, '', finalIdentity.mataPelajaran, finalIdentity.kelas, finalIdentity.fase, nowIso],
            docRow: [
              saved.document.docId,
              saved.document.guruId,
              saved.document.parentDocId || '',
              saved.document.version,
              saved.document.fileName,
              saved.document.storedFileName,
              '',
              saved.document.status,
              saved.document.createdAt,
              saved.document.updatedAt,
            ],
            identityRow: [
              finalIdentity.docId,
              finalIdentity.namaGuru,
              finalIdentity.nip,
              finalIdentity.mataPelajaran,
              finalIdentity.kelas,
              finalIdentity.fase,
              finalIdentity.semester,
              finalIdentity.tahunPelajaran,
              finalIdentity.materiTopik,
              finalIdentity.alokasiWaktu,
              finalIdentity.capaianPembelajaran,
              finalIdentity.tujuanPembelajaran,
              finalIdentity.namaSekolah,
              finalIdentity.tanggalPengiriman,
              finalIdentity.namaFile,
            ],
            reviewRow: [
              saved.review.reviewId,
              saved.review.docId,
              saved.review.guruId,
              saved.review.version,
              saved.review.reviewedAt,
              saved.review.reviewedBy,
              saved.review.totalSkor,
              saved.review.skorMaksimal,
              saved.review.nilaiAkhir,
              saved.review.kategori,
              JSON.stringify(saved.review.kelebihanDokumen),
              JSON.stringify(saved.review.aspekPerluDiperbaiki),
              JSON.stringify(saved.review.rekomendasiUtama),
              saved.review.kesimpulanUmum,
              saved.review.catatanPengawas,
              saved.review.isSupervisorConfirmed,
            ],
            rekapRow: [
              saved.document.docId,
              finalIdentity.namaGuru,
              finalIdentity.mataPelajaran,
              finalIdentity.kelas,
              finalIdentity.semester,
              nowIso,
              saved.review.nilaiAkhir,
              saved.review.kategori,
              saved.document.status,
              nowIso,
            ],
            riwayatRow: [
              `RIW-${saved.document.docId}`,
              saved.document.docId,
              saved.document.parentDocId || '',
              saved.document.version,
              saved.document.guruId,
              saved.review.nilaiAkhir,
              saved.review.kategori,
              nowIso,
              'Telaah otomatis AI',
            ],
            indicatorRows: saved.review.indicators.map((ind) => [
              saved.review.reviewId,
              saved.document.docId,
              ind.indicatorId,
              ind.number,
              ind.aspectId,
              ind.aspectName,
              ind.indicatorText,
              ind.skor,
              ind.kriteria,
              ind.statusBukti,
              ind.buktiDokumen,
              ind.analisisKesesuaian,
              ind.kekurangan,
              ind.rekomendasiPerbaikan,
              ind.contohPerbaikanKonkret,
            ]),
          });
        }

        res.json({ document: saved.document, review: saved.review });
      } catch (err) {
        console.error('Analyze error:', err);
        const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat menganalisis dokumen.';
        res.status(500).json({ error: message });
      }
    }
  );

  // List documents & reviews (Guru sees own; Admin sees all)
  app.get('/api/documents', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const docs =
      req.user?.role === 'admin'
        ? db.DATA_DOKUMEN
        : db.DATA_DOKUMEN.filter((d) => d.guruId === req.user?.guruId);

    const payload = docs.map((doc) => ({
      document: doc,
      review: doc.reviewId ? db.HASIL_TELAAH.find((r) => r.reviewId === doc.reviewId) || null : null,
    }));
    res.json({ items: payload });
  });

  // Download original uploaded file (ownership verified)
  app.get('/api/documents/:docId/download', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDb();
    const doc = db.DATA_DOKUMEN.find((d) => d.docId === req.params.docId);
    if (!doc) {
      res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
      return;
    }
    if (req.user?.role !== 'admin' && doc.guruId !== req.user?.guruId) {
      res.status(403).json({ error: 'Anda tidak memiliki izin mengakses dokumen ini.' });
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, doc.storedFileName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Berkas asli tidak ditemukan di penyimpanan server.' });
      return;
    }
    res.download(resolved, doc.fileName);
  });

  // Admin: Supervisor review override / confirmation / status update
  app.put('/api/admin/reviews/:docId', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { docId } = req.params;
    const {
      indicatorScores,
      catatanPengawas,
      kesimpulanUmum,
      status,
      isSupervisorConfirmed,
    } = req.body as {
      indicatorScores?: Record<string, 1 | 2 | 3 | 4>;
      catatanPengawas?: string;
      kesimpulanUmum?: string;
      status?: DocumentRecord['status'];
      isSupervisorConfirmed?: boolean;
    };

    try {
      const updated = await withDbWrite((db) => {
        const doc = db.DATA_DOKUMEN.find((d) => d.docId === docId);
        if (!doc) throw new Error('NOT_FOUND');
        const review = db.HASIL_TELAAH.find((r) => r.reviewId === doc.reviewId);
        if (!review) throw new Error('REVIEW_NOT_FOUND');

        if (indicatorScores) {
          review.indicators = review.indicators.map((ind) => {
            const newScore = indicatorScores[ind.indicatorId];
            if (newScore && newScore >= 1 && newScore <= 4) {
              return {
                ...ind,
                skor: newScore,
                kriteria: getCriterionFromIndicatorScore(newScore),
              };
            }
            return ind;
          });
        }

        const recalculated = computeReviewScores(
          review.indicators,
          db.PENGATURAN.instrument.aspectWeights
        );
        review.totalSkor = recalculated.totalSkor;
        review.nilaiAkhir = recalculated.nilaiAkhir;
        review.kategori = recalculated.kategori;
        review.aspectScores = recalculated.aspectScores;
        if (catatanPengawas !== undefined) review.catatanPengawas = catatanPengawas;
        if (kesimpulanUmum !== undefined) review.kesimpulanUmum = kesimpulanUmum;
        if (isSupervisorConfirmed !== undefined) review.isSupervisorConfirmed = isSupervisorConfirmed;
        review.reviewedBy = `${db.KOP_SURAT.namaPengawas || 'Pengawas Sekolah'} (Dikonfirmasi Pengawas)`;
        review.updatedAt = new Date().toISOString();

        if (status) {
          doc.status = status;
        } else if (isSupervisorConfirmed) {
          doc.status = 'Dikonfirmasi Pengawas';
        }
        doc.updatedAt = review.updatedAt;

        const rekap = db.REKAP_NILAI.find((r) => r.docId === doc.docId);
        if (rekap) {
          rekap.nilaiAkhir = review.nilaiAkhir;
          rekap.kategori = review.kategori;
          rekap.status = doc.status;
          rekap.updatedAt = review.updatedAt;
        }

        // Sync detail rows
        db.DETAIL_INDIKATOR = db.DETAIL_INDIKATOR.filter((d) => d.reviewId !== review.reviewId);
        for (const ind of review.indicators) {
          db.DETAIL_INDIKATOR.push({ ...ind, reviewId: review.reviewId, docId: doc.docId });
        }

        db.RIWAYAT_TELAAH.unshift({
          riwayatId: `RIW-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          docId: doc.docId,
          parentDocId: doc.parentDocId,
          version: doc.version,
          guruId: doc.guruId,
          nilaiAkhir: review.nilaiAkhir,
          kategori: review.kategori,
          tanggal: review.updatedAt,
          catatan: `Telaah pengawas (${doc.status}): ${catatanPengawas ? catatanPengawas.slice(0, 100) : 'Skor & status diperbarui.'}`,
        });

        appendLog(
          db,
          'admin',
          req.user?.name || 'Pengawas Sekolah',
          'SUPERVISOR_REVIEW',
          `Memperbarui hasil telaah ${doc.fileName} -> Nilai ${review.nilaiAkhir.toFixed(2)} (${doc.status}).`
        );

        return { document: doc, review };
      });
      res.json(updated);
    } catch (err) {
      if (err instanceof Error && (err.message === 'NOT_FOUND' || err.message === 'REVIEW_NOT_FOUND')) {
        res.status(404).json({ error: 'Dokumen atau hasil telaah tidak ditemukan.' });
        return;
      }
      res.status(500).json({ error: 'Gagal menyimpan telaah pengawas.' });
    }
  });

  // Admin: Archive or Delete document
  app.delete('/api/admin/documents/:docId', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { docId } = req.params;
    const mode = req.query.mode === 'archive' ? 'archive' : 'delete';
    await withDbWrite((db) => {
      const doc = db.DATA_DOKUMEN.find((d) => d.docId === docId);
      if (!doc) return;
      if (mode === 'archive') {
        doc.status = 'Diarsipkan';
        doc.updatedAt = new Date().toISOString();
        const rekap = db.REKAP_NILAI.find((r) => r.docId === docId);
        if (rekap) rekap.status = 'Diarsipkan';
        appendLog(db, 'admin', req.user?.name || 'Admin', 'ARCHIVE_DOCUMENT', `Mengarsipkan dokumen ${doc.fileName}.`);
      } else {
        const resolved = path.resolve(UPLOAD_DIR, doc.storedFileName);
        if (resolved.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(resolved)) {
          fs.unlinkSync(resolved);
        }
        db.DATA_DOKUMEN = db.DATA_DOKUMEN.filter((d) => d.docId !== docId);
        db.IDENTITAS_DOKUMEN = db.IDENTITAS_DOKUMEN.filter((d) => d.docId !== docId);
        db.HASIL_TELAAH = db.HASIL_TELAAH.filter((r) => r.docId !== docId);
        db.DETAIL_INDIKATOR = db.DETAIL_INDIKATOR.filter((r) => r.docId !== docId);
        db.REKAP_NILAI = db.REKAP_NILAI.filter((r) => r.docId !== docId);
        appendLog(db, 'admin', req.user?.name || 'Admin', 'DELETE_DOCUMENT', `Menghapus dokumen ${doc.fileName}.`);
      }
    });
    res.json({ ok: true });
  });

  // Admin: Teachers management
  app.get('/api/admin/teachers', requireAuth, requireAdmin, (_req, res) => {
    const db = loadDb();
    res.json({ teachers: db.DATA_GURU.map(sanitizeTeacher) });
  });

  app.post('/api/admin/teachers', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { nama, nip, email, mataPelajaran, kelasDiampu, faseDefault, password } = req.body as {
      nama?: string;
      nip?: string;
      email?: string;
      mataPelajaran?: string;
      kelasDiampu?: string;
      faseDefault?: string;
      password?: string;
    };
    if (!nama?.trim() || !email?.trim() || !mataPelajaran?.trim() || !password || password.length < 4) {
      res.status(400).json({ error: 'Nama, email, mata pelajaran, dan password minimal 4 karakter wajib diisi.' });
      return;
    }
    try {
      const teacher = await withDbWrite((db) => {
        const exists = db.DATA_GURU.find((g) => g.email.toLowerCase() === email.trim().toLowerCase());
        if (exists) throw new Error('DUPLICATE');
        const created: StoredTeacher = {
          guruId: `GRU-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          nama: nama.trim(),
          nip: (nip || '').trim(),
          email: email.trim().toLowerCase(),
          mataPelajaran: mataPelajaran.trim(),
          kelasDiampu: (kelasDiampu || 'VII').trim(),
          faseDefault: (faseDefault || 'D').trim(),
          passwordHash: hashPassword(password),
          createdAt: new Date().toISOString(),
        };
        db.DATA_GURU.push(created);
        appendLog(db, 'admin', req.user?.name || 'Admin', 'ADD_TEACHER', `Menambahkan data guru: ${created.nama}.`);
        return sanitizeTeacher(created);
      });
      res.json({ teacher });
    } catch (err) {
      if (err instanceof Error && err.message === 'DUPLICATE') {
        res.status(409).json({ error: 'Email guru sudah terdaftar.' });
        return;
      }
      res.status(500).json({ error: 'Gagal menambahkan guru.' });
    }
  });

  app.put('/api/admin/teachers/:guruId', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { guruId } = req.params;
    const { nama, nip, email, mataPelajaran, kelasDiampu, faseDefault, newPassword } = req.body as {
      nama?: string;
      nip?: string;
      email?: string;
      mataPelajaran?: string;
      kelasDiampu?: string;
      faseDefault?: string;
      newPassword?: string;
    };
    const updated = await withDbWrite((db) => {
      const t = db.DATA_GURU.find((g) => g.guruId === guruId);
      if (!t) return null;
      if (nama?.trim()) t.nama = nama.trim();
      if (nip !== undefined) t.nip = nip.trim();
      if (email?.trim()) t.email = email.trim().toLowerCase();
      if (mataPelajaran?.trim()) t.mataPelajaran = mataPelajaran.trim();
      if (kelasDiampu?.trim()) t.kelasDiampu = kelasDiampu.trim();
      if (faseDefault?.trim()) t.faseDefault = faseDefault.trim();
      if (newPassword && newPassword.trim().length >= 4) {
        t.passwordHash = hashPassword(newPassword.trim());
      }
      appendLog(db, 'admin', req.user?.name || 'Admin', 'UPDATE_TEACHER', `Memperbarui data guru: ${t.nama}.`);
      return sanitizeTeacher(t);
    });
    if (!updated) {
      res.status(404).json({ error: 'Data guru tidak ditemukan.' });
      return;
    }
    res.json({ teacher: updated });
  });

  app.delete('/api/admin/teachers/:guruId', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { guruId } = req.params;
    await withDbWrite((db) => {
      const target = db.DATA_GURU.find((g) => g.guruId === guruId);
      db.DATA_GURU = db.DATA_GURU.filter((g) => g.guruId !== guruId);
      if (target) {
        appendLog(db, 'admin', req.user?.name || 'Admin', 'DELETE_TEACHER', `Menghapus data guru: ${target.nama}.`);
      }
    });
    res.json({ ok: true });
  });

  // Admin: Letterhead settings
  app.put('/api/admin/letterhead', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const payload = req.body as Partial<LetterheadConfig>;
    const updated = await withDbWrite((db) => {
      db.KOP_SURAT = {
        ...db.KOP_SURAT,
        ...payload,
      };
      appendLog(db, 'admin', req.user?.name || 'Admin', 'UPDATE_LETTERHEAD', 'Memperbarui kop surat dan logo sekolah.');
      return db.KOP_SURAT;
    });
    res.json({ letterhead: updated });
  });

  // Admin: Instrument & GAS Webhook settings
  app.put('/api/admin/instrument', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { aspectWeights, gasWebhookUrl, indicatorOverrides } = req.body as Partial<InstrumentSettings>;
    if (gasWebhookUrl !== undefined && !isAllowedGasWebhookUrl(gasWebhookUrl)) {
      res.status(400).json({
        error: 'URL Webhook Google Apps Script harus menggunakan protokol HTTPS dari domain script.google.com.',
      });
      return;
    }
    if (aspectWeights) {
      const total = Object.values(aspectWeights).reduce((a, b) => a + Number(b || 0), 0);
      if (Math.abs(total - 100) > 0.01) {
        res.status(400).json({ error: `Total bobot keenam aspek harus tepat 100% (saat ini ${total}%).` });
        return;
      }
    }

    const updated = await withDbWrite((db) => {
      if (aspectWeights) db.PENGATURAN.instrument.aspectWeights = aspectWeights;
      if (gasWebhookUrl !== undefined) db.PENGATURAN.instrument.gasWebhookUrl = gasWebhookUrl.trim();
      if (indicatorOverrides) db.PENGATURAN.instrument.indicatorOverrides = indicatorOverrides;

      // Recalculate existing unconfirmed or all reviews when weights change
      if (aspectWeights) {
        for (const rev of db.HASIL_TELAAH) {
          const calc = computeReviewScores(rev.indicators, db.PENGATURAN.instrument.aspectWeights);
          rev.totalSkor = calc.totalSkor;
          rev.nilaiAkhir = calc.nilaiAkhir;
          rev.kategori = calc.kategori;
          rev.aspectScores = calc.aspectScores;
          const rekap = db.REKAP_NILAI.find((rk) => rk.docId === rev.docId);
          if (rekap) {
            rekap.nilaiAkhir = calc.nilaiAkhir;
            rekap.kategori = calc.kategori;
          }
        }
      }
      appendLog(db, 'admin', req.user?.name || 'Admin', 'UPDATE_INSTRUMENT', 'Memperbarui bobot instrumen / integrasi Spreadsheet.');
      return db.PENGATURAN.instrument;
    });
    res.json({ instrument: updated });
  });

  // Admin: Get full settings & activity logs
  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
    const db = loadDb();
    res.json({
      teachers: db.DATA_GURU.map(sanitizeTeacher),
      instrument: db.PENGATURAN.instrument,
      letterhead: db.KOP_SURAT,
      logs: db.LOG_AKTIVITAS.slice(0, 100),
      history: db.RIWAYAT_TELAAH,
    });
  });

  // Admin: Change password
  app.post('/api/admin/change-password', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };
    if (!currentPassword || !newPassword || newPassword.trim().length < 4) {
      res.status(400).json({ error: 'Password lama dan password baru (minimal 4 karakter) wajib diisi.' });
      return;
    }
    const db = loadDb();
    const envPasscode = (process.env.ADMIN_INITIAL_PASSWORD || '').trim();
    let validCurrent = false;
    if (db.PENGATURAN.adminPasswordHash) {
      validCurrent = verifyPassword(currentPassword.trim(), db.PENGATURAN.adminPasswordHash);
    } else if (envPasscode) {
      const a = Buffer.from(currentPassword.trim());
      const b = Buffer.from(envPasscode);
      validCurrent = a.length === b.length && crypto.timingSafeEqual(a, b);
    }
    if (!validCurrent) {
      res.status(401).json({ error: 'Password admin saat ini tidak sesuai.' });
      return;
    }
    await withDbWrite((draft) => {
      draft.PENGATURAN.adminPasswordHash = hashPassword(newPassword.trim());
      appendLog(draft, 'admin', req.user?.name || 'Admin', 'CHANGE_PASSWORD', 'Mengganti password akun Pengawas / Admin.');
    });
    res.json({ ok: true });
  });

  // Admin: Test Google Apps Script webhook connection
  app.post('/api/admin/test-gas', requireAuth, requireAdmin, async (req, res) => {
    const { url } = req.body as { url?: string };
    if (!url || !isAllowedGasWebhookUrl(url)) {
      res.status(400).json({ error: 'URL harus HTTPS dan berasal dari domain script.google.com.' });
      return;
    }
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(url.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'PING' }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const text = await response.text();
      res.json({ ok: response.ok, responseText: text.slice(0, 300) });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Gagal menghubungi Web App Google Apps Script.',
      });
    }
  });

  // Serve Vite or built static assets
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server berjalan pada http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
