export interface GasInstallationStep {
  step: number;
  title: string;
  description: string;
}

export const GAS_INSTALLATION_STEPS: GasInstallationStep[] = [
  {
    step: 1,
    title: 'Membuat Google Spreadsheet',
    description:
      'Buka Google Drive sekolah, buat Spreadsheet baru dengan nama "Database Telaah PM 2026 - SMPN 1 Cilacap". Salin ID Spreadsheet dari URL (bagian di antara /d/ dan /edit).',
  },
  {
    step: 2,
    title: 'Membuat Proyek Google Apps Script',
    description:
      'Dari menu Spreadsheet, pilih Ekstensi -> Apps Script. Beri nama proyek "Telaah PM 2026 SMPN 1 Cilacap".',
  },
  {
    step: 3,
    title: 'Membuat File Code.gs',
    description:
      'Salin seluruh kode Code.gs yang tersedia di panel ini dan tempelkan ke file Code.gs pada editor Apps Script.',
  },
  {
    step: 4,
    title: 'Membuat File Index.html',
    description:
      'Klik ikon "+" di sebelah Files -> HTML, beri nama "Index", lalu tempelkan seluruh kode Index.html yang disediakan.',
  },
  {
    step: 5,
    title: 'Mengatur ID Spreadsheet',
    description:
      'Buka Project Settings (ikon gerigi) -> Script Properties -> tambahkan properti SPREADSHEET_ID berisi ID Spreadsheet dari Langkah 1.',
  },
  {
    step: 6,
    title: 'Mengatur Folder Google Drive',
    description:
      'Buat folder baru di Google Drive dengan nama "Arsip RPP Pembelajaran Mendalam 2026", salin ID foldernya dari URL, lalu simpan di Script Properties dengan kunci DRIVE_FOLDER_ID.',
  },
  {
    step: 7,
    title: 'Mengatur Konfigurasi API AI',
    description:
      'Tambahkan Script Property GEMINI_API_KEY dengan kunci API Gemini Anda (aman tersimpan di sisi server Apps Script, tidak pernah dikirim ke browser).',
  },
  {
    step: 8,
    title: 'Menjalankan Fungsi Inisialisasi Database',
    description:
      'Di editor Apps Script, pilih fungsi initDatabase pada toolbar lalu klik Run untuk membuat otomatis 10 sheet (DATA_GURU, DATA_DOKUMEN, IDENTITAS_DOKUMEN, HASIL_TELAAH, DETAIL_INDIKATOR, REKAP_NILAI, RIWAYAT_TELAAH, PENGATURAN, KOP_SURAT, LOG_AKTIVITAS).',
  },
  {
    step: 9,
    title: 'Melakukan Otorisasi & Mengaktifkan Drive API',
    description:
      'Pada Services (+), tambahkan Drive API (Advanced Google Service) agar sistem dapat mengekstrak teks PDF/Word melalui Google Docs. Saat menjalankan initDatabase pertama kali, selesaikan dialog otorisasi akun Google.',
  },
  {
    step: 10,
    title: 'Deploy sebagai Web App',
    description:
      'Klik Deploy -> New deployment -> pilih tipe Web app. Atur Execute as: "Me", dan Who has access: "Anyone" (atau "Anyone within domain sekolah"). Salin URL Web App yang dihasilkan.',
  },
  {
    step: 11,
    title: 'Mengatur Akses Pengguna & Sinkronisasi',
    description:
      'Tempelkan URL Web App pada kolom "URL Webhook Google Apps Script" di aplikasi ini agar setiap unggahan dan hasil telaah tersinkronisasi otomatis ke Google Spreadsheet sekolah.',
  },
  {
    step: 12,
    title: 'Menguji Seluruh Fitur Aplikasi',
    description:
      'Uji login Guru & Pengawas, unggah 1 dokumen RPP PDF/Word, verifikasi ke-10 sheet di Spreadsheet terisi otomatis, uji unduh PDF/Word, dan pastikan password admin awal segera diganti.',
  },
];

export const CODE_GS_TEMPLATE = `/**
 * TELAAH DOKUMEN PERENCANAAN PEMBELAJARAN MENDALAM 2026
 * SMP NEGERI 1 CILACAP
 * Backend Google Apps Script (Code.gs)
 */

const SHEET_NAMES = {
  GURU: 'DATA_GURU',
  DOKUMEN: 'DATA_DOKUMEN',
  IDENTITAS: 'IDENTITAS_DOKUMEN',
  HASIL: 'HASIL_TELAAH',
  DETAIL: 'DETAIL_INDIKATOR',
  REKAP: 'REKAP_NILAI',
  RIWAYAT: 'RIWAYAT_TELAAH',
  PENGATURAN: 'PENGATURAN',
  KOP: 'KOP_SURAT',
  LOG: 'LOG_AKTIVITAS',
};

function getConfig_() {
  const props = PropertiesService.getScriptProperties();
  return {
    spreadsheetId: props.getProperty('SPREADSHEET_ID'),
    folderId: props.getProperty('DRIVE_FOLDER_ID'),
    geminiApiKey: props.getProperty('GEMINI_API_KEY'),
  };
}

function getSpreadsheet_() {
  const { spreadsheetId } = getConfig_();
  if (spreadsheetId) {
    return SpreadsheetApp.openById(spreadsheetId);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function initDatabase() {
  const ss = getSpreadsheet_();
  const schemas = {
    DATA_GURU: ['guruId', 'nama', 'nip', 'email', 'mataPelajaran', 'kelasDiampu', 'faseDefault', 'createdAt'],
    DATA_DOKUMEN: ['docId', 'guruId', 'parentDocId', 'version', 'fileName', 'driveFileId', 'driveUrl', 'status', 'createdAt', 'updatedAt'],
    IDENTITAS_DOKUMEN: ['docId', 'namaGuru', 'nip', 'mataPelajaran', 'kelas', 'fase', 'semester', 'tahunPelajaran', 'materiTopik', 'alokasiWaktu', 'capaianPembelajaran', 'tujuanPembelajaran', 'namaSekolah', 'tanggalPengiriman', 'namaFile'],
    HASIL_TELAAH: ['reviewId', 'docId', 'guruId', 'version', 'reviewedAt', 'reviewedBy', 'totalSkor', 'skorMaksimal', 'nilaiAkhir', 'kategori', 'kelebihanJson', 'perbaikanJson', 'rekomendasiJson', 'kesimpulanUmum', 'catatanPengawas', 'isSupervisorConfirmed'],
    DETAIL_INDIKATOR: ['reviewId', 'docId', 'indicatorId', 'number', 'aspectId', 'aspectName', 'indicatorText', 'skor', 'kriteria', 'statusBukti', 'buktiDokumen', 'analisisKesesuaian', 'kekurangan', 'rekomendasiPerbaikan', 'contohPerbaikanKonkret'],
    REKAP_NILAI: ['docId', 'namaGuru', 'mataPelajaran', 'kelas', 'semester', 'tanggalUpload', 'nilaiAkhir', 'kategori', 'status', 'updatedAt'],
    RIWAYAT_TELAAH: ['riwayatId', 'docId', 'parentDocId', 'version', 'guruId', 'nilaiAkhir', 'kategori', 'tanggal', 'catatan'],
    PENGATURAN: ['key', 'value', 'updatedAt'],
    KOP_SURAT: ['key', 'value', 'updatedAt'],
    LOG_AKTIVITAS: ['logId', 'timestamp', 'actorRole', 'actorName', 'action', 'detail'],
  };

  Object.keys(schemas).forEach(function (name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.appendRow(schemas[name]);
      sheet.getRange(1, 1, 1, schemas[name].length).setFontWeight('bold').setBackground('#0f172a').setFontColor('#ffffff');
      sheet.setFrozenRows(1);
    }
  });

  logActivity_('system', 'System', 'INIT_DATABASE', 'Inisialisasi 10 sheet basis data selesai.');
  return { ok: true, message: '10 sheet berhasil diinisialisasi.' };
}

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Telaah Dokumen Pembelajaran Mendalam 2026 - SMPN 1 Cilacap')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Webhook sinkronisasi otomatis dari aplikasi Web SMP Negeri 1 Cilacap
 * Menggunakan LockService agar aman terhadap akses bersamaan oleh banyak guru.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const payload = JSON.parse(e.postData.contents);
    const ss = getSpreadsheet_();

    if (payload.type === 'SYNC_DOCUMENT_REVIEW') {
      upsertRow_(ss.getSheetByName(SHEET_NAMES.DATA_GURU), 0, payload.teacherRow);
      upsertRow_(ss.getSheetByName(SHEET_NAMES.DOKUMEN), 0, payload.docRow);
      upsertRow_(ss.getSheetByName(SHEET_NAMES.IDENTITAS), 0, payload.identityRow);
      if (payload.reviewRow) {
        upsertRow_(ss.getSheetByName(SHEET_NAMES.HASIL), 0, payload.reviewRow);
      }
      if (payload.rekapRow) {
        upsertRow_(ss.getSheetByName(SHEET_NAMES.REKAP), 0, payload.rekapRow);
      }
      if (payload.riwayatRow) {
        ss.getSheetByName(SHEET_NAMES.RIWAYAT).appendRow(payload.riwayatRow);
      }
      if (Array.isArray(payload.indicatorRows)) {
        const detailSheet = ss.getSheetByName(SHEET_NAMES.DETAIL);
        payload.indicatorRows.forEach(function (row) {
          detailSheet.appendRow(row);
        });
      }
      logActivity_('system', 'Webhook Sync', 'SYNC_DOCUMENT_REVIEW', 'Doc ID: ' + payload.docRow[0]);
      return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
    }

    if (payload.type === 'SYNC_TEACHER') {
      upsertRow_(ss.getSheetByName(SHEET_NAMES.GURU), 0, payload.teacherRow);
      return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
    }

    if (payload.type === 'PING') {
      return ContentService.createTextOutput(JSON.stringify({ ok: true, message: 'Terhubung ke Google Spreadsheet SMPN 1 Cilacap' })).setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Tipe sinkronisasi tidak dikenal' })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: err.message })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Unggah dokumen langsung dari Apps Script UI ke Google Drive dan ekstraksi teks
 */
function uploadAndAnalyzeFromGas(base64Data, fileName, mimeType, formIdentity) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const cfg = getConfig_();
    const bytes = Utilities.base64Decode(base64Data);
    const blob = Utilities.newBlob(bytes, mimeType, fileName);
    const folder = cfg.folderId ? DriveApp.getFolderById(cfg.folderId) : DriveApp.getRootFolder();
    const driveFile = folder.createFile(blob);

    // Ekstraksi teks dokumen via Google Drive OCR / Konversi Docs
    const tempDoc = Drive.Files.copy(
      { title: 'TEMP_EXTRACT_' + fileName, mimeType: MimeType.GOOGLE_DOCS },
      driveFile.getId(),
      { convert: true }
    );
    const extractedText = DocumentApp.openById(tempDoc.id).getBody().getText();
    DriveApp.getFileById(tempDoc.id).setTrashed(true);

    if (!extractedText || extractedText.trim().length < 50) {
      return { ok: false, status: 'Gagal Dianalisis', error: 'Dokumen tidak dapat dibaca atau kosong.' };
    }

    const aiResult = callGeminiDeepLearning_(cfg.geminiApiKey, extractedText, formIdentity);
    return {
      ok: true,
      driveFileId: driveFile.getId(),
      driveUrl: driveFile.getUrl(),
      analysis: aiResult,
    };
  } finally {
    lock.releaseLock();
  }
}

function callGeminiDeepLearning_(apiKey, documentText, identity) {
  if (!apiKey) throw new Error('GEMINI_API_KEY belum diatur di Script Properties.');
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey);
  const prompt = 'Anda adalah Pengawas Sekolah & Ahli Evaluasi Pembelajaran Mendalam 2026 SMP Negeri 1 Cilacap.\\n' +
    'Telaah dokumen RPP/Modul Ajar berikut terhadap 20 indikator resmi. Jangan mengarang kutipan; jika tidak ditemukan tulis "Bukti belum ditemukan dalam dokumen" dan beri skor 1.\\n\\n' +
    'Identitas: ' + JSON.stringify(identity) + '\\n\\nIsi Dokumen:\\n' + documentText.slice(0, 35000);

  const response = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  });
  return JSON.parse(response.getContentText());
}

function upsertRow_(sheet, keyColIndex, newRow) {
  if (!sheet || !newRow) return;
  const data = sheet.getDataRange().getValues();
  const targetId = String(newRow[keyColIndex]);
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][keyColIndex]) === targetId) {
      sheet.getRange(i + 1, 1, 1, newRow.length).setValues([newRow]);
      return;
    }
  }
  sheet.appendRow(newRow);
}

function logActivity_(role, actor, action, detail) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_NAMES.LOG);
  if (sheet) {
    sheet.appendRow([Utilities.getUuid(), new Date().toISOString(), role, actor, action, detail]);
  }
}
`;

export const INDEX_HTML_TEMPLATE = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Telaah Dokumen Pembelajaran Mendalam 2026 — SMP Negeri 1 Cilacap</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; background: #f8fafc; color: #0f172a; }
    header { background: #0f294a; color: #ffffff; padding: 18px 28px; display: flex; justify-content: space-between; align-items: center; }
    .container { max-width: 1120px; margin: 28px auto; padding: 0 20px; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 24px; margin-bottom: 20px; }
    .btn { background: #0f294a; color: #ffffff; border: none; padding: 10px 18px; border-radius: 6px; cursor: pointer; font-weight: 600; }
    .btn:disabled { opacity: 0.6; cursor: wait; }
    input, select, textarea { width: 100%; padding: 9px 12px; border: 1px solid #cbd5e1; border-radius: 6px; margin-top: 6px; box-sizing: border-box; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 14px; }
    th, td { border: 1px solid #e2e8f0; padding: 10px; text-align: left; }
    th { background: #f1f5f9; }
  </style>
</head>
<body>
  <header>
    <div>
      <strong>TELAAH DOKUMEN PERENCANAAN PEMBELAJARAN MENDALAM 2026</strong><br />
      <small>SMP Negeri 1 Cilacap — Portal Google Apps Script</small>
    </div>
  </header>
  <div class="container">
    <div class="card">
      <h2>Unggah RPP / Modul Ajar ke Google Drive &amp; Spreadsheet</h2>
      <div class="grid">
        <div><label>Nama Guru<input id="namaGuru" required /></label></div>
        <div><label>Mata Pelajaran<input id="mapel" required /></label></div>
        <div><label>Kelas<select id="kelas"><option>VII</option><option>VIII</option><option>IX</option></select></label></div>
        <div><label>Fase<input id="fase" value="D" /></label></div>
      </div>
      <div style="margin-top: 16px;">
        <label>File RPP / Modul Ajar (PDF / Word)
          <input type="file" id="fileInput" accept=".pdf,.doc,.docx" />
        </label>
      </div>
      <div style="margin-top: 16px;">
        <button id="submitBtn" class="btn" onclick="kirimDokumen()">Kirim &amp; Analisis Dokumen</button>
      </div>
      <p id="statusMsg"></p>
    </div>
  </div>
  <script>
    function kirimDokumen() {
      const file = document.getElementById('fileInput').files[0];
      if (!file) { alert('Pilih file PDF atau Word terlebih dahulu.'); return; }
      const btn = document.getElementById('submitBtn');
      const status = document.getElementById('statusMsg');
      btn.disabled = true;
      status.textContent = 'Mengunggah ke Google Drive dan menelaah dokumen...';
      const reader = new FileReader();
      reader.onload = function (ev) {
        const base64 = ev.target.result.split(',')[1];
        const identity = {
          namaGuru: document.getElementById('namaGuru').value,
          mataPelajaran: document.getElementById('mapel').value,
          kelas: document.getElementById('kelas').value,
          fase: document.getElementById('fase').value,
        };
        google.script.run
          .withSuccessHandler(function (res) {
            btn.disabled = false;
            status.textContent = res.ok ? 'Berhasil disimpan ke Drive & dianalisis.' : res.error;
          })
          .withFailureHandler(function (err) {
            btn.disabled = false;
            status.textContent = 'Terjadi kesalahan: ' + err.message;
          })
          .uploadAndAnalyzeFromGas(base64, file.name, file.type, identity);
      };
      reader.readAsDataURL(file);
    }
  </script>
</body>
</html>
`;
