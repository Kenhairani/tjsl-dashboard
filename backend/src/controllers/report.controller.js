const ExcelJS = require('exceljs');
const prisma = require('../config/database');
const { success, error: sendError } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');

function buildReportWhere(query) {
  const { tahun, jenis, status, statusPengajuan, unitPelaksana } = query;
  const where = { isArchived: false };

  if (tahun) {
    const parsedTahun = parseInt(String(tahun).trim(), 10);
    if (!Number.isNaN(parsedTahun)) {
      where.tahun = parsedTahun;
    }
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

const includeReportRelations = {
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
};

const formatDateForExcel = (value) => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date;
};

const formatDocumentItem = (item) => {
  const prefix = item.judul ? `[${item.judul}] ` : '';
  if (item.sourceType === 'LINK' && item.externalUrl) return `${prefix}${item.externalUrl}`;
  if (item.sourceType === 'FILE' && item.filePath) return `${prefix}FILE: ${item.filePath}`;
  if (item.externalUrl) return `${prefix}${item.externalUrl}`;
  if (item.filePath) return `${prefix}FILE: ${item.filePath}`;
  return `${prefix}TERSEDIA`;
};

const documentValue = (doc) => {
  if (!doc || doc.status !== 'TERSEDIA') return '';
  if (Array.isArray(doc.items) && doc.items.length > 0) {
    return doc.items.map(formatDocumentItem).join('\n');
  }
  if (doc.externalUrl) return doc.externalUrl;
  if (doc.filePath) return `FILE: ${doc.filePath}`;
  return 'TERSEDIA';
};

const documentColumnKey = (name) => `doc_${String(name)
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '_')
  .replace(/^_|_$/g, '')}`;

async function fetchReportPrograms(query) {
  return prisma.program.findMany({
    where: buildReportWhere(query),
    include: includeReportRelations,
    orderBy: [{ tahun: 'desc' }, { createdAt: 'desc' }],
  });
}

const getProgramsReport = asyncHandler(async (req, res) => {
  const programs = await fetchReportPrograms(req.query);
  return success(res, 200, 'Data laporan berhasil diambil', programs, {
    total: programs.length,
    filter: req.query,
  });
});

const exportExcel = asyncHandler(async (req, res) => {
  const programs = await fetchReportPrograms(req.query);

  if (programs.length === 0) {
    return sendError(res, 404, 'Tidak ada data yang cocok dengan filter untuk diexport');
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Dashboard TJSL PLN';
  workbook.created = new Date();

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
  ];

  const rawDocumentTypes = await prisma.documentType.findMany({
    orderBy: { urutan: 'asc' },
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

  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = {
    type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B5E20' },
  };
  sheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = { from: 'A1', to: `${sheet.getColumn(sheet.columns.length).letter}1` };

  programs.forEach((p, index) => {
    const row = {
      no: index + 1,
      tahun: p.tahun,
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
      jumlahOutput: p.jumlahOutput ?? '',
      pmLakiLaki: p.pmLakiLaki ?? '',
      pmPerempuan: p.pmPerempuan ?? '',
      lembagaPemohon: p.lembagaPemohon || '',
      bulanRealisasi: p.bulanRealisasi || '',
      nomorProposal: p.proposal?.nomorProposal || '',
      tanggalProposal: formatDateForExcel(p.proposal?.tanggalProposal),
      asalProposal: p.proposal?.asalProposal || '',
      tanggalPersetujuan: formatDateForExcel(p.proposal?.tanggalPersetujuan),
      catatanTambahan: p.proposal?.catatanTambahan || '',
      catatanTindakLanjut: p.proposal?.catatanTindakLanjut || '',
      nominalBantuan: p.proposal?.nominalBantuan ?? '',
      nomorPersetujuan: p.proposal?.nomorPersetujuan || '',
      tahunPersetujuan: p.proposal?.tahunPersetujuan ?? '',
      namaPemohon: p.applicant?.namaPemohon || '',
      alamatPemohon: p.applicant?.alamat || '',
      npwp: p.applicant?.npwp ? String(p.applicant.npwp) : '',
      telepon: p.applicant?.telepon ? String(p.applicant.telepon) : '',
      penanggungJawab: p.applicant?.penanggungJawab || '',
      nik: p.applicant?.nik ? String(p.applicant.nik) : '',
      jabatanPj: p.applicant?.jabatanPj || '',
      jumlahUsulanBantuan: p.request?.jumlahUsulanBantuan ?? '',
      uraianPermohonan: p.request?.uraianPermohonan || '',
      jenisProgramDetail: p.request?.jenisProgramDetail || '',
      disposisiReferensi: p.request?.disposisiReferensi || '',
      jumlahBantuan: p.request?.jumlahBantuan ?? '',
      termin1: p.request?.termin1 ?? '',
      programInduk: p.impactEvaluation?.programInduk || '',
      sasaranSdgs: p.impactEvaluation?.sasaranSdgs || '',
      manfaatBeneficiaries: p.impactEvaluation?.manfaatBeneficiaries || '',
      manfaatPlnTpb: p.impactEvaluation?.manfaatPlnTpb || '',
      jabatanTtd: p.signature?.jabatanTtd || '',
      namaTtd: p.signature?.namaTtd || '',
      kotaTtd: p.signature?.kotaTtd || '',
      tanggalTtd: formatDateForExcel(p.signature?.tanggalTtd),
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

  for (const key of ['nominalBantuan', 'jumlahUsulanBantuan', 'jumlahBantuan', 'termin1']) {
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

  const fileName = `Rekap_TJSL_${req.query.tahun || 'Semua'}_${Date.now()}.xlsx`;
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

  await workbook.xlsx.write(res);
  res.end();
});

module.exports = { getProgramsReport, exportExcel };
