import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { DocumentWithReview, LetterheadConfig } from '../shared/instrument';

function formatIdDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportIndividualReportPdf(item: DocumentWithReview, letterhead: LetterheadConfig) {
  const { document: docRecord, review } = item;
  if (!review) return;

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();

  // Kop Surat
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text(letterhead.pemerintahDaerah.toUpperCase(), pageW / 2, 14, { align: 'center' });
  pdf.text(letterhead.dinas.toUpperCase(), pageW / 2, 19, { align: 'center' });
  pdf.setFontSize(13);
  pdf.text(letterhead.namaSekolah.toUpperCase(), pageW / 2, 25, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.text(`${letterhead.alamat} | Telp. ${letterhead.telepon} | ${letterhead.emailWebsite}`, pageW / 2, 30, {
    align: 'center',
  });
  pdf.setLineWidth(0.7);
  pdf.line(14, 33, pageW - 14, 33);
  pdf.setLineWidth(0.2);
  pdf.line(14, 34, pageW - 14, 34);

  // Title
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text('HASIL TELAAH DOKUMEN PERENCANAAN PEMBELAJARAN MENDALAM TAHUN 2026', pageW / 2, 41, {
    align: 'center',
  });

  // Identity table
  const id = docRecord.identity;
  autoTable(pdf, {
    startY: 45,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 1.8 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 42 }, 2: { fontStyle: 'bold', cellWidth: 38 } },
    body: [
      ['Nama Guru', id.namaGuru, 'Mata Pelajaran', id.mataPelajaran],
      ['NIP', id.nip || '-', 'Kelas / Fase', `${id.kelas} / Fase ${id.fase}`],
      ['Semester / Tahun', `${id.semester} / ${id.tahunPelajaran}`, 'Alokasi Waktu', id.alokasiWaktu || '-'],
      ['Materi / Topik', id.materiTopik || '-', 'Tanggal Pengiriman', formatIdDate(id.tanggalPengiriman)],
      ['Nama Sekolah', id.namaSekolah, 'Nama File', id.namaFile],
      ['Capaian Pembelajaran', { content: id.capaianPembelajaran || '-', colSpan: 3 }],
      ['Tujuan Pembelajaran', { content: id.tujuanPembelajaran || '-', colSpan: 3 }],
    ],
  });

  // Score Summary
  const afterIdY = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  autoTable(pdf, {
    startY: afterIdY,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2 },
    headStyles: { fillColor: [15, 41, 74] },
    head: [['Ringkasan Penilaian', 'Perolehan', 'Keterangan']],
    body: [
      ['Total Skor Indikator', `${review.totalSkor} / ${review.skorMaksimal}`, '20 Indikator (Skala 1–4)'],
      ['Nilai Akhir', `${review.nilaiAkhir.toFixed(2)} / 100.00`, `Kategori: ${review.kategori}`],
      ['Status Penelaahan', docRecord.status, review.reviewedBy],
    ],
  });

  // Aspect Scores
  const afterSumY = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  autoTable(pdf, {
    startY: afterSumY,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 1.8 },
    headStyles: { fillColor: [15, 41, 74] },
    head: [['Aspek Penilaian', 'Skor Mentah', 'Persentase', 'Bobot (%)', 'Kontribusi Nilai']],
    body: review.aspectScores.map((a) => [
      a.aspectName,
      `${a.rawScore} / ${a.maxScore}`,
      `${a.percentage.toFixed(2)}%`,
      `${a.weight.toFixed(0)}%`,
      a.weightedContribution.toFixed(2),
    ]),
  });

  // 20 Indicators table
  const afterAspY = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  autoTable(pdf, {
    startY: afterAspY,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak' },
    headStyles: { fillColor: [15, 41, 74] },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 38 },
      2: { cellWidth: 12, halign: 'center' },
      3: { cellWidth: 42 },
      4: { cellWidth: 42 },
      5: { cellWidth: 40 },
    },
    head: [['No', 'Aspek & Indikator', 'Skor', 'Bukti Dokumen', 'Analisis & Kekurangan', 'Rekomendasi & Contoh']],
    body: review.indicators.map((ind) => [
      String(ind.number),
      `${ind.aspectName}\n${ind.indicatorText}`,
      `${ind.skor}\n(${ind.kriteria})`,
      `[${ind.statusBukti}]\n${ind.buktiDokumen}`,
      `Analisis: ${ind.analisisKesesuaian}\nKekurangan: ${ind.kekurangan}`,
      `Rekomendasi: ${ind.rekomendasiPerbaikan}\nContoh: ${ind.contohPerbaikanKonkret}`,
    ]),
  });

  // Summary narratives & Signatures
  const afterIndY = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  autoTable(pdf, {
    startY: afterIndY,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 41, 74] },
    head: [['Bagian Evaluasi', 'Uraian']],
    body: [
      ['Kelebihan Dokumen', review.kelebihanDokumen.map((k, i) => `${i + 1}. ${k}`).join('\n') || '-'],
      ['Aspek Perlu Diperbaiki', review.aspekPerluDiperbaiki.map((p, i) => `${i + 1}. ${p}`).join('\n') || '-'],
      ['Rekomendasi Utama', review.rekomendasiUtama.map((r, i) => `${i + 1}. ${r}`).join('\n') || '-'],
      ['Kesimpulan Umum', review.kesimpulanUmum || '-'],
      ['Catatan Pengawas Sekolah', review.catatanPengawas || 'Belum ada catatan tambahan pengawas.'],
    ],
  });

  let sigY = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
  if (sigY > 255) {
    pdf.addPage();
    sigY = 25;
  }

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text(`${letterhead.kotaTanggal}, ${formatIdDate(review.updatedAt)}`, pageW - 72, sigY);
  pdf.text('Guru Mata Pelajaran,', 22, sigY + 7);
  pdf.text('Pengawas Sekolah,', pageW - 72, sigY + 7);

  pdf.setFont('helvetica', 'bold');
  pdf.text(id.namaGuru, 22, sigY + 26);
  pdf.text(letterhead.namaPengawas, pageW - 72, sigY + 26);

  pdf.setFont('helvetica', 'normal');
  pdf.text(`NIP. ${id.nip || '-'}`, 22, sigY + 31);
  pdf.text(letterhead.nipPengawas || 'NIP. -', pageW - 72, sigY + 31);

  const safeName = id.namaGuru.replace(/[^a-zA-Z0-9_-]+/g, '_');
  pdf.save(`Hasil_Telaah_PM2026_${safeName}_v${docRecord.version}.pdf`);
}

export async function exportIndividualReportWord(
  item: DocumentWithReview,
  letterhead: LetterheadConfig
) {
  const { document: docRecord, review } = item;
  if (!review) return;
  const id = docRecord.identity;

  const cellBorder = {
    top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  };

  const makeRow = (cells: string[], header = false) =>
    new TableRow({
      children: cells.map(
        (text) =>
          new TableCell({
            borders: cellBorder,
            shading: header ? { fill: '0F294A' } : undefined,
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text,
                    bold: header,
                    color: header ? 'FFFFFF' : '0F172A',
                    size: header ? 18 : 17,
                  }),
                ],
              }),
            ],
          })
      ),
    });

  const wordDoc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: letterhead.pemerintahDaerah.toUpperCase(), bold: true, size: 22 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: letterhead.dinas.toUpperCase(), bold: true, size: 22 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: letterhead.namaSekolah.toUpperCase(), bold: true, size: 28 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: `${letterhead.alamat} · Telp. ${letterhead.telepon} · ${letterhead.emailWebsite}`,
                size: 16,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 240, after: 200 },
            children: [
              new TextRun({
                text: 'HASIL TELAAH DOKUMEN PERENCANAAN PEMBELAJARAN MENDALAM TAHUN 2026',
                bold: true,
                size: 22,
              }),
            ],
          }),

          new Paragraph({
            spacing: { before: 120, after: 80 },
            children: [new TextRun({ text: 'A. Identitas Dokumen', bold: true, size: 20 })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeRow(['Nama Guru', id.namaGuru, 'Mata Pelajaran', id.mataPelajaran]),
              makeRow(['NIP', id.nip || '-', 'Kelas / Fase', `${id.kelas} / Fase ${id.fase}`]),
              makeRow(['Semester / Tahun', `${id.semester} / ${id.tahunPelajaran}`, 'Alokasi Waktu', id.alokasiWaktu || '-']),
              makeRow(['Materi / Topik', id.materiTopik || '-', 'Tanggal Pengiriman', formatIdDate(id.tanggalPengiriman)]),
              makeRow(['Nama Sekolah', id.namaSekolah, 'Nama File', id.namaFile]),
              makeRow(['Capaian Pembelajaran', id.capaianPembelajaran || '-', 'Tujuan Pembelajaran', id.tujuanPembelajaran || '-']),
            ],
          }),

          new Paragraph({
            spacing: { before: 220, after: 80 },
            children: [new TextRun({ text: 'B. Ringkasan Hasil Penilaian', bold: true, size: 20 })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeRow(['Komponen Penilaian', 'Hasil', 'Keterangan'], true),
              makeRow(['Total Skor Perolehan', `${review.totalSkor} / ${review.skorMaksimal}`, '20 Indikator (Skala 1–4)']),
              makeRow(['Nilai Akhir', `${review.nilaiAkhir.toFixed(2)}`, `Kategori: ${review.kategori}`]),
              makeRow(['Status Telaah', docRecord.status, review.reviewedBy]),
            ],
          }),

          new Paragraph({
            spacing: { before: 220, after: 80 },
            children: [new TextRun({ text: 'C. Ringkasan Skor Per Aspek', bold: true, size: 20 })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeRow(['Aspek Penilaian', 'Skor', 'Persentase', 'Bobot', 'Kontribusi'], true),
              ...review.aspectScores.map((a) =>
                makeRow([
                  a.aspectName,
                  `${a.rawScore}/${a.maxScore}`,
                  `${a.percentage.toFixed(2)}%`,
                  `${a.weight.toFixed(0)}%`,
                  a.weightedContribution.toFixed(2),
                ])
              ),
            ],
          }),

          new Paragraph({
            spacing: { before: 220, after: 80 },
            children: [new TextRun({ text: 'D. Hasil Telaah 20 Indikator', bold: true, size: 20 })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              makeRow(['No', 'Aspek & Indikator', 'Skor', 'Bukti Dokumen', 'Kekurangan & Rekomendasi'], true),
              ...review.indicators.map((ind) =>
                makeRow([
                  String(ind.number),
                  `${ind.aspectName}: ${ind.indicatorText}`,
                  `${ind.skor} (${ind.kriteria})`,
                  `[${ind.statusBukti}] ${ind.buktiDokumen}`,
                  `Analisis: ${ind.analisisKesesuaian}\nKekurangan: ${ind.kekurangan}\nRekomendasi: ${ind.rekomendasiPerbaikan}\nContoh: ${ind.contohPerbaikanKonkret}`,
                ])
              ),
            ],
          }),

          new Paragraph({
            spacing: { before: 220, after: 60 },
            children: [new TextRun({ text: 'E. Kelebihan, Rekomendasi & Catatan Pengawas', bold: true, size: 20 })],
          }),
          new Paragraph({
            children: [new TextRun({ text: 'Kelebihan Dokumen:', bold: true, size: 18 })],
          }),
          ...review.kelebihanDokumen.map(
            (k, idx) => new Paragraph({ children: [new TextRun({ text: `${idx + 1}. ${k}`, size: 18 })] })
          ),
          new Paragraph({
            spacing: { before: 120 },
            children: [new TextRun({ text: 'Rekomendasi Perbaikan Utama:', bold: true, size: 18 })],
          }),
          ...review.rekomendasiUtama.map(
            (r, idx) => new Paragraph({ children: [new TextRun({ text: `${idx + 1}. ${r}`, size: 18 })] })
          ),
          new Paragraph({
            spacing: { before: 120 },
            children: [new TextRun({ text: `Kesimpulan Umum: ${review.kesimpulanUmum}`, size: 18 })],
          }),
          new Paragraph({
            spacing: { before: 120 },
            children: [
              new TextRun({
                text: `Catatan Pengawas Sekolah: ${review.catatanPengawas || '-'}`,
                size: 18,
              }),
            ],
          }),

          new Paragraph({
            spacing: { before: 320 },
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: `${letterhead.kotaTanggal}, ${formatIdDate(review.updatedAt)}`,
                size: 18,
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 120 },
            children: [
              new TextRun({
                text: `Guru Mata Pelajaran: ${id.namaGuru} (NIP. ${id.nip || '-'})     |     Pengawas Sekolah: ${letterhead.namaPengawas} (${letterhead.nipPengawas || 'NIP. -'})`,
                size: 18,
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  const safeName = id.namaGuru.replace(/[^a-zA-Z0-9_-]+/g, '_');
  triggerBlobDownload(blob, `Hasil_Telaah_PM2026_${safeName}_v${docRecord.version}.docx`);
}

export function exportSchoolRecapPdf(items: DocumentWithReview[], letterhead: LetterheadConfig) {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text(`${letterhead.pemerintahDaerah} · ${letterhead.namaSekolah}`, pageW / 2, 14, { align: 'center' });
  pdf.setFontSize(11);
  pdf.text('REKAPITULASI HASIL TELAAH DOKUMEN PERENCANAAN PEMBELAJARAN MENDALAM 2026', pageW / 2, 21, {
    align: 'center',
  });

  autoTable(pdf, {
    startY: 28,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2 },
    headStyles: { fillColor: [15, 41, 74] },
    head: [['No', 'Nama Guru', 'Mata Pelajaran', 'Kelas', 'Materi/Topik', 'Tanggal Upload', 'Nilai Akhir', 'Kategori', 'Status']],
    body: items.map((item, idx) => [
      String(idx + 1),
      item.document.identity.namaGuru,
      item.document.identity.mataPelajaran,
      `${item.document.identity.kelas} (${item.document.identity.semester})`,
      item.document.identity.materiTopik || '-',
      formatIdDate(item.document.createdAt),
      item.review ? item.review.nilaiAkhir.toFixed(2) : '-',
      item.review ? item.review.kategori : '-',
      item.document.status,
    ]),
  });

  pdf.save(`Rekap_Telaah_PM2026_${letterhead.namaSekolah.replace(/\s+/g, '_')}.pdf`);
}

export async function exportSchoolRecapWord(items: DocumentWithReview[], letterhead: LetterheadConfig) {
  const cellBorder = {
    top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
    right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  };
  const row = (cells: string[], header = false) =>
    new TableRow({
      children: cells.map(
        (text) =>
          new TableCell({
            borders: cellBorder,
            shading: header ? { fill: '0F294A' } : undefined,
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text,
                    bold: header,
                    color: header ? 'FFFFFF' : '0F172A',
                    size: 17,
                  }),
                ],
              }),
            ],
          })
      ),
    });

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: letterhead.namaSekolah.toUpperCase(), bold: true, size: 26 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: 'REKAPITULASI HASIL TELAAH DOKUMEN PEMBELAJARAN MENDALAM 2026',
                bold: true,
                size: 20,
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              row(['No', 'Nama Guru', 'Mata Pelajaran', 'Kelas', 'Tanggal', 'Nilai', 'Kategori', 'Status'], true),
              ...items.map((item, idx) =>
                row([
                  String(idx + 1),
                  item.document.identity.namaGuru,
                  item.document.identity.mataPelajaran,
                  item.document.identity.kelas,
                  formatIdDate(item.document.createdAt),
                  item.review ? item.review.nilaiAkhir.toFixed(2) : '-',
                  item.review ? item.review.kategori : '-',
                  item.document.status,
                ])
              ),
            ],
          }),
        ],
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `Rekap_Telaah_PM2026_${letterhead.namaSekolah.replace(/\s+/g, '_')}.docx`);
}
