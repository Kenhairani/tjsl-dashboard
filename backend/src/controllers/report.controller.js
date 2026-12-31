const path = require('path');
const ExcelJS = require('exceljs');
const prisma = require('../config/database');
const { success, error: sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

function parseValidYear(raw) {
  if (raw === undefined || raw === null) return null;
  const cleaned = String(raw).trim();
  if (!/^\d{4}$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  return Number.isInteger(parsed) && parsed >= 1900 && parsed <= 2100 ? parsed : null;
}

function buildReportWhere(query) {
  const { tahun, jenis, status, statusPengajuan, unitPelaksana } = query;
  const where = { isArchived: false };

  const parsedTahun = parseValidYear(tahun);
  if (parsedTahun !== null) {
    where.tahun = parsedTahun;
  }
  if (jenis && String(jenis).trim()) {
    where.jenisProgram = { contains: String(jenis).trim() };
  }
  if (status === 'LENGKAP') where.statusProgram = 'LENGKAP';
  if (status === 'BELUM_LENGKAP') where.statusProgram = { contains: 'BELUM LENGKAP' };
  if (statusPengajuan && String(statusPengajuan).trim()) {
    where.statusPengajuan = String(statusPengajuan).trim();
  }
  if (unitPelaksana && String(unitPelaksana).trim()) {
    where.unitPelaksana = { contains: String(unitPelaksana).trim() };
  }

  return where;
}

const includePreviewRelations = {
  applicant: true,
  proposal: true,
  _count: {
    select: {
      monitorings: true,
    },
  },
};

const includeExportRelations = {
  applicant: true,
  proposal: true,
  request: true,
  impactEvaluation: true,
  signature: true,
  documents: {
    include: {
      documentType: true,
      items: {
        orderBy: [{ uploadedAt: 'desc' }, { id: 'desc' }],
      },
    },
    orderBy: { documentType: { urutan: 'asc' } },
  },
  monitorings: {
    include: {
      petugas: {
        select: { id: true, name: true },
      },
    },
    orderBy: [{ periode: 'asc' }, { tanggalMonitoring: 'asc' }],
  },
};

const toExcelNumber = (value) => {
  if (value === null || value === undefined || value === '') return '';
  const num = Number(value);
  return Number.isFinite(num) ? num : '';
};

const formatDateForExcel = (value) => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date;
};

const formatStoredFilename = (filePath) => {
  if (!filePath) return '';
  const base = path.basename(String(filePath));
  return base.replace(/^\d+-[a-f0-9]+-/i, '') || base;
};

const formatDocumentItem = (item) => {
  const prefix = item.judul ? `[${item.judul}] ` : '';
  if (item.sourceType === 'LINK' && item.externalUrl) return `${prefix}${item.externalUrl}`;
  if (item.sourceType === 'FILE' && item.filePath) {
    return `${prefix}FILE: ${formatStoredFilename(item.filePath)}`;
  }
  if (item.externalUrl) return `${prefix}${item.externalUrl}`;
  if (item.filePath) return `${prefix}FILE: ${formatStoredFilename(item.filePath)}`;
  return `${prefix}TERSEDIA`;
};

const documentValue = (doc) => {
  if (!doc || doc.status !== 'TERSEDIA') return '';
  if (Array.isArray(doc.items) && doc.items.length > 0) {
    return doc.items.map(formatDocumentItem).join('\n');
  }
  if (doc.externalUrl) return doc.externalUrl;
  if (doc.filePath) return `FILE: ${formatStoredFilename(doc.filePath)}`;
  return 'TERSEDIA';
};

const documentColumnKey = (name) => `doc_${String(name)
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '_')
  .replace(/^_|_$/g, '')}`;

function parsePeriodeOrder(periode) {
  const match = String(periode || '').match(/TAHUN_(\d+)_TW_(\d+)/i);
  if (!match) return { year: 99, quarter: 99 };
  return { year: Number(match[1]), quarter: Number(match[2]) };
}

function sortMonitoringsByPeriode(monitorings = []) {
  return [...monitorings].sort((a, b) => {
    const pa = parsePeriodeOrder(a.periode);
    const pb = parsePeriodeOrder(b.periode);
    if (pa.year !== pb.year) return pa.year - pb.year;
    if (pa.quarter !== pb.quarter) return pa.quarter - pb.quarter;
    return (a.id || 0) - (b.id || 0);
  });
}

function formatPeriodeLabel(periode) {
  const match = String(periode || '').match(/TAHUN_(\d+)_TW_(\d+)/i);
  if (!match) return periode || '-';
  return `Tahun ${match[1]} - TW ${match[2]}`;
}

function formatStatusKeberlanjutan(status) {
  const normalized = String(status || '').trim().toUpperCase();
  if (!normalized) return '-';
  const map = {
    BERLANJUT: 'Berlanjut',
    PERLU_PERHATIAN: 'Perlu Perhatian',
    TIDAK_BERLANJUT: 'Tidak Berlanjut',
    BERKEMBANG: 'Berkembang',
    STABIL: 'Stabil',
    MENURUN: 'Menurun',
    BERHENTI: 'Berhenti',
  };
  if (map[normalized]) return map[normalized];
  return normalized
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatMonitoringSupport(monitoring) {
  if (monitoring.dokumenPendukungType === 'LINK' && monitoring.dokumenPendukung) {
    return monitoring.dokumenPendukung;
  }
  if (monitoring.dokumenPendukungType === 'FILE' && monitoring.dokumenPendukungFile) {
    return `FILE: ${formatStoredFilename(monitoring.dokumenPendukungFile)}`;
  }
  if (monitoring.dokumenPendukung) return monitoring.dokumenPendukung;
  if (monitoring.dokumenPendukungFile) {
    return `FILE: ${formatStoredFilename(monitoring.dokumenPendukungFile)}`;
  }
  return '';
}

function styleHeaderRow(sheet) {
  const headerRow = sheet.getRow(1);
  headerRow.height = 28;
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1B5E20' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = {
    from: 'A1',
    to: `${sheet.getColumn(sheet.columns.length).letter}1`,
  };
}

function formatDateStamp(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

const getProgramsReport = asyncHandler(async (req, res) => {
  const programs = await prisma.program.findMany({
    where: buildReportWhere(req.query),
    include: includePreviewRelations,
    orderBy: [{ tahun: 'desc' }, { createdAt: 'desc' }],
  });

  return success(res, 200, 'Data laporan berhasil diambil', programs, {
    total: programs.length,
    filter: req.query,
  });
});

const exportExcel = asyncHandler(async (req, res) => {
  const programs = await prisma.program.findMany({
    where: buildReportWhere(req.query),
    include: includeExportRelations,
    orderBy: [{ tahun: 'desc' }, { createdAt: 'desc' }],
  });

  if (programs.length === 0) {
    return sendError(res, 404, 'Tidak ada data yang cocok dengan filter untuk diexport');
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Dashboard TJSL PLN';
  workbook.created = new Date();

  // =========================================================================
  // SHEET 1: REKAP PROGRAM TJSL + KELENGKAPAN DOKUMEN
  // =========================================================================
  const sheet = workbook.addWorksheet('Rekap Program TJSL');

  const baseColumns = [
    ['No', 'no', 6],
    ['Tahun', 'tahun', 10],
    ['No Surat', 'noSurat', 25],
    ['Jenis Program', 'jenisProgram', 20],
    ['Judul Program', 'judulProgram', 45],
    ['Status Program', 'statusProgram', 28],
    ['Status Pengajuan', 'statusPengajuan', 28],
    ['Unit Pelaksana', 'unitPelaksana', 22],
    ['Pilar Pembangunan', 'pilarPembangunan', 25],
    ['Kegiatan Utama', 'kegiatanUtama', 28],
    ['Sub Kegiatan Utama', 'subKegiatanUtama', 30],
    ['Satuan Ukur', 'satuanUkur', 15],
    ['Jumlah Output', 'jumlahOutput', 15],
    ['PM Laki-Laki', 'pmLakiLaki', 15],
    ['PM Perempuan', 'pmPerempuan', 15],
    ['Lembaga Pemohon', 'lembagaPemohon', 35],
    ['Bulan Realisasi', 'bulanRealisasi', 18],
    ['Nomor Proposal', 'nomorProposal', 25],
    ['Tanggal Proposal', 'tanggalProposal', 18],
    ['Asal Proposal', 'asalProposal', 25],
    ['Tanggal Persetujuan', 'tanggalPersetujuan', 20],
    ['Catatan Tambahan', 'catatanTambahan', 35],
    ['Catatan Tindak Lanjut', 'catatanTindakLanjut', 35],
    ['Nominal Bantuan', 'nominalBantuan', 20],
    ['Nomor Persetujuan', 'nomorPersetujuan', 25],
    ['Tahun Persetujuan', 'tahunPersetujuan', 18],
    ['Nama Pemohon', 'namaPemohon', 30],
    ['Alamat Pemohon', 'alamatPemohon', 40],
    ['NPWP', 'npwp', 22],
    ['Telepon YBS', 'telepon', 18],
    ['Penanggung Jawab', 'penanggungJawab', 30],
    ['NIK', 'nik', 22],
    ['Jabatan PJ', 'jabatanPj', 25],
    ['Jumlah Usulan Bantuan', 'jumlahUsulanBantuan', 22],
    ['Uraian Permohonan', 'uraianPermohonan', 45],
    ['Jenis Program Detail', 'jenisProgramDetail', 25],
    ['Disposisi Atasan/Referensi', 'disposisiReferensi', 35],
    ['Jumlah Bantuan', 'jumlahBantuan', 20],
    ['Termin 1', 'termin1', 20],
    ['Program Induk', 'programInduk', 30],
    ["Sasaran SDG's", 'sasaranSdgs', 30],
    ['Manfaat Beneficiaries', 'manfaatBeneficiaries', 45],
    ['Manfaat PLN/TPB', 'manfaatPlnTpb', 45],
    ['Jabatan TTD', 'jabatanTtd', 25],
    ['Nama TTD', 'namaTtd', 25],
    ['Kota TTD', 'kotaTtd', 20],
    ['Tanggal TTD', 'tanggalTtd', 18],
    ['Jumlah Monitoring', 'jumlahMonitoring', 18],
  ];

  const programIds = programs.map((p) => p.id);
  const rawDocumentTypes = await prisma.documentType.findMany({
    where: {
      OR: [
        { programId: null },
        { programId: { in: programIds } },
      ],
    },
    orderBy: [{ programId: 'asc' }, { urutan: 'asc' }],
  });

  const seenDocKeys = new Set();
  const documentTypes = rawDocumentTypes.filter((type) => {
    const key = documentColumnKey(type.namaDokumen);
    if (seenDocKeys.has(key)) return false;
    seenDocKeys.add(key);
    return true;
  });

  const columns = baseColumns.map(([header, key, width]) => ({ header, key, width }));
  for (const type of documentTypes) {
    columns.push({
      header: `LINK/DOKUMEN - ${type.namaDokumen}`,
      key: documentColumnKey(type.namaDokumen),
      width: 32,
    });
  }
  sheet.columns = columns;
  styleHeaderRow(sheet);

  programs.forEach((p, index) => {
    const row = {
      no: index + 1,
      tahun: toExcelNumber(p.tahun),
      noSurat: p.noSurat || '',
      jenisProgram: p.jenisProgram || '',
      judulProgram: p.judulProgram || '',
      statusProgram: p.statusProgram || '',
      statusPengajuan: p.statusPengajuan || '',
      unitPelaksana: p.unitPelaksana || '',
      pilarPembangunan: p.pilarPembangunan || '',
      kegiatanUtama: p.kegiatanUtama || '',
      subKegiatanUtama: p.subKegiatanUtama || '',
      satuanUkur: p.satuanUkur || '',
      jumlahOutput: toExcelNumber(p.jumlahOutput),
      pmLakiLaki: toExcelNumber(p.pmLakiLaki),
      pmPerempuan: toExcelNumber(p.pmPerempuan),
      lembagaPemohon: p.lembagaPemohon || '',
      bulanRealisasi: p.bulanRealisasi || '',
      nomorProposal: p.proposal?.nomorProposal || '',
      tanggalProposal: formatDateForExcel(p.proposal?.tanggalProposal),
      asalProposal: p.proposal?.asalProposal || '',
      tanggalPersetujuan: formatDateForExcel(p.proposal?.tanggalPersetujuan),
      catatanTambahan: p.proposal?.catatanTambahan || '',
      catatanTindakLanjut: p.proposal?.catatanTindakLanjut || '',
      nominalBantuan: toExcelNumber(p.proposal?.nominalBantuan),
      nomorPersetujuan: p.proposal?.nomorPersetujuan || '',
      tahunPersetujuan: toExcelNumber(p.proposal?.tahunPersetujuan),
      namaPemohon: p.applicant?.namaPemohon || '',
      alamatPemohon: p.applicant?.alamat || '',
      npwp: p.applicant?.npwp ? String(p.applicant.npwp) : '',
      telepon: p.applicant?.telepon ? String(p.applicant.telepon) : '',
      penanggungJawab: p.applicant?.penanggungJawab || '',
      nik: p.applicant?.nik ? String(p.applicant.nik) : '',
      jabatanPj: p.applicant?.jabatanPj || '',
      jumlahUsulanBantuan: toExcelNumber(p.request?.jumlahUsulanBantuan),
      uraianPermohonan: p.request?.uraianPermohonan || '',
      jenisProgramDetail: p.request?.jenisProgramDetail || '',
      disposisiReferensi: p.request?.disposisiReferensi || '',
      jumlahBantuan: toExcelNumber(p.request?.jumlahBantuan),
      termin1: toExcelNumber(p.request?.termin1),
      programInduk: p.impactEvaluation?.programInduk || '',
      sasaranSdgs: p.impactEvaluation?.sasaranSdgs || '',
      manfaatBeneficiaries: p.impactEvaluation?.manfaatBeneficiaries || '',
      manfaatPlnTpb: p.impactEvaluation?.manfaatPlnTpb || '',
      jabatanTtd: p.signature?.jabatanTtd || '',
      namaTtd: p.signature?.namaTtd || '',
      kotaTtd: p.signature?.kotaTtd || '',
      tanggalTtd: formatDateForExcel(p.signature?.tanggalTtd),
      jumlahMonitoring: Array.isArray(p.monitorings) ? p.monitorings.length : 0,
    };

    const byKey = new Map();
    for (const doc of (p.documents || [])) {
      const key = documentColumnKey(doc.documentType.namaDokumen);
      const val = documentValue(doc);
      if (!byKey.has(key)) {
        byKey.set(key, val);
      } else if (val) {
        const prev = byKey.get(key);
        byKey.set(key, prev ? `${prev}\n${val}` : val);
      }
    }

    for (const type of documentTypes) {
      const key = documentColumnKey(type.namaDokumen);
      row[key] = byKey.get(key) || '';
    }

    sheet.addRow(row);
  });

  for (const key of [
    'jumlahOutput',
    'pmLakiLaki',
    'pmPerempuan',
    'nominalBantuan',
    'jumlahUsulanBantuan',
    'jumlahBantuan',
    'termin1',
    'jumlahMonitoring',
  ]) {
    sheet.getColumn(key).numFmt = '#,##0';
  }
  for (const key of ['tanggalProposal', 'tanggalPersetujuan', 'tanggalTtd']) {
    sheet.getColumn(key).numFmt = 'dd mmmm yyyy';
  }
  for (const key of ['npwp', 'telepon', 'nik']) {
    sheet.getColumn(key).numFmt = '@';
  }

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1) {
      row.alignment = { vertical: 'top', wrapText: true };
    }
  });

  // =========================================================================
  // SHEET 2: REKAP MONITORING 5 TAHUN & OMSET
  // =========================================================================
  const monitoringSheet = workbook.addWorksheet('Rekap Monitoring 5 Tahun');
  monitoringSheet.columns = [
    { header: 'No', key: 'no', width: 6 },
    { header: 'Tahun Program', key: 'tahunProgram', width: 14 },
    { header: 'Judul Program', key: 'judulProgram', width: 42 },
    { header: 'Unit Pelaksana', key: 'unitPelaksana', width: 22 },
    { header: 'Lembaga Pemohon', key: 'lembagaPemohon', width: 32 },
    { header: 'Periode Monitoring', key: 'periode', width: 18 },
    { header: 'Tanggal Monitoring', key: 'tanggalMonitoring', width: 18 },
    { header: 'Status Keberlanjutan', key: 'statusKeberlanjutan', width: 22 },
    { header: 'Petugas Monitoring', key: 'petugas', width: 24 },
    { header: 'Output', key: 'output', width: 38 },
    { header: 'Outcome', key: 'outcome', width: 38 },
    { header: 'File Outcome', key: 'fileOutcome', width: 28 },
    { header: 'Omset (Rp)', key: 'omset', width: 20 },
    { header: 'Catatan Keuangan', key: 'catatanKeuangan', width: 35 },
    { header: 'File Keuangan', key: 'fileKeuangan', width: 28 },
    { header: 'Kendala', key: 'kendala', width: 35 },
    { header: 'Tindak Lanjut', key: 'tindakLanjut', width: 35 },
    { header: 'Dokumen Pendukung', key: 'dokumenPendukung', width: 36 },
  ];
  styleHeaderRow(monitoringSheet);

  let monitoringIndex = 0;
  for (const p of programs) {
    const sortedMonitorings = sortMonitoringsByPeriode(p.monitorings || []);
    for (const m of sortedMonitorings) {
      monitoringIndex += 1;
      monitoringSheet.addRow({
        no: monitoringIndex,
        tahunProgram: toExcelNumber(p.tahun),
        judulProgram: p.judulProgram || '',
        unitPelaksana: p.unitPelaksana || '',
        lembagaPemohon: p.lembagaPemohon || '',
        periode: formatPeriodeLabel(m.periode),
        tanggalMonitoring: formatDateForExcel(m.tanggalMonitoring),
        statusKeberlanjutan: formatStatusKeberlanjutan(m.statusKeberlanjutan),
        petugas: m.petugas?.name || '',
        output: m.output || '',
        outcome: m.outcome || '',
        fileOutcome: m.fileOutcome ? `FILE: ${formatStoredFilename(m.fileOutcome)}` : '',
        omset: toExcelNumber(m.omset),
        catatanKeuangan: m.catatanKeuangan || '',
        fileKeuangan: m.fileKeuangan ? `FILE: ${formatStoredFilename(m.fileKeuangan)}` : '',
        kendala: m.kendala || '',
        tindakLanjut: m.tindakLanjut || '',
        dokumenPendukung: formatMonitoringSupport(m),
      });
    }
  }

  if (monitoringIndex === 0) {
    const noteRow = monitoringSheet.addRow({
      judulProgram: 'Belum ada data monitoring untuk program yang sesuai filter.',
    });
    noteRow.font = { italic: true, color: { argb: 'FF64748B' } };
  }

  monitoringSheet.getColumn('omset').numFmt = '#,##0';
  monitoringSheet.getColumn('tanggalMonitoring').numFmt = 'dd mmmm yyyy';
  monitoringSheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1) {
      row.alignment = { vertical: 'top', wrapText: true };
    }
  });

  const safeYear = parseValidYear(req.query.tahun);
  const yearLabel = safeYear !== null ? String(safeYear) : 'Semua';
  const fileName = `Rekap_TJSL_${yearLabel}_${formatDateStamp()}.xlsx`;

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

  await workbook.xlsx.write(res);
  res.end();
});

module.exports = { getProgramsReport, exportExcel };
