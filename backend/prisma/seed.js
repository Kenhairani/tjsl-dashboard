const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

const documentTypesData = [

  {
    kategori: 'SURVEI',
    namaDokumen: 'PROPOSAL TOR',
    urutan: 1,
    isRequired: true,
  },
  {
    kategori: 'SURVEI',
    namaDokumen: 'LFA',
    urutan: 2,
    isRequired: true,
  },
  {
    kategori: 'SURVEI',
    namaDokumen: 'LEMBAR PENGESAHAN PROPOSAL',
    urutan: 3,
    isRequired: true,
  },
  {
    kategori: 'SURVEI',
    namaDokumen: 'RISALAH HASIL SURVEY',
    urutan: 4,
    isRequired: true,
  },
  {
    kategori: 'SURVEI',
    namaDokumen: 'REKOMENDASI DINAS TERKAIT',
    urutan: 5,
    isRequired: true,
  },
  {
    kategori: 'SURVEI',
    namaDokumen: 'EVALUASI PENILAIAN KELAYAKAN',
    urutan: 6,
    isRequired: true,
  },
  {
    kategori: 'SURVEI',
    namaDokumen: 'DOKUMENTASI SURVEY',
    urutan: 7,
    isRequired: true,
  },

  {
    kategori: 'PEMBAYARAN',
    namaDokumen: 'PERJANJIAN KERJASAMA',
    urutan: 8,
    isRequired: true,
  },
  {
    kategori: 'PEMBAYARAN',
    namaDokumen: 'PAKTA INTEGRITAS',
    urutan: 9,
    isRequired: true,
  },
  {
    kategori: 'PEMBAYARAN',
    namaDokumen: 'FORM OBJEK BANTUAN',
    urutan: 10,
    isRequired: true,
  },
  {
    kategori: 'PEMBAYARAN',
    namaDokumen: 'NPWP',
    urutan: 11,
    isRequired: true,
  },
  {
    kategori: 'PEMBAYARAN',
    namaDokumen: 'REKENING',
    urutan: 12,
    isRequired: true,
  },
  {
    kategori: 'PEMBAYARAN',
    namaDokumen: 'KTP',
    urutan: 13,
    isRequired: true,
  },
  {
    kategori: 'PEMBAYARAN',
    namaDokumen: 'BERITA ACARA SERAH TERIMA',
    urutan: 14,
    isRequired: true,
  },
  {
    kategori: 'PEMBAYARAN',
    namaDokumen: 'SURAT PERNYATAAN NON PKP',
    urutan: 15,
    isRequired: true,
  },
  {
    kategori: 'PEMBAYARAN',
    namaDokumen: 'KUITANSI',
    urutan: 16,
    isRequired: true,
  },

  {
    kategori: 'PELAKSANAAN',
    namaDokumen: 'LPJ',
    urutan: 17,
    isRequired: false,
  },
  {
    kategori: 'PELAKSANAAN',
    namaDokumen: 'DOKUMENTASI PELAKSANAAN',
    urutan: 18,
    isRequired: false,
  },

  {
    kategori: 'CEREMONY',
    namaDokumen: 'DOKUMENTASI CEREMONY',
    urutan: 19,
    isRequired: false,
  },
  {
    kategori: 'CEREMONY',
    namaDokumen: 'LAPORAN PELAKSANAAN CEREMONY',
    urutan: 20,
    isRequired: false,
  },

  {
    kategori: 'MONITORING_TAHUN_INI',
    namaDokumen: 'EVALUASI PENILAIAN KEBERHASILAN',
    urutan: 21,
    isRequired: false,
  },
  {
    kategori: 'MONITORING_TAHUN_INI',
    namaDokumen: 'FORM MONITORING PROGRAM',
    urutan: 22,
    isRequired: false,
  },
  {
    kategori: 'MONITORING_TAHUN_INI',
    namaDokumen: 'DOKUMENTASI MONITORING',
    urutan: 23,
    isRequired: false,
  },
  {
    kategori: 'MONITORING_TAHUN_INI',
    namaDokumen: 'TESTIMONI',
    urutan: 24,
    isRequired: false,
  },
  {
    kategori: 'MONITORING_TAHUN_INI',
    namaDokumen: 'NARASI',
    urutan: 25,
    isRequired: false,
  },
  {
    kategori: 'MONITORING_TAHUN_INI',
    namaDokumen: 'PUBLIKASI',
    urutan: 26,
    isRequired: false,
  },

  {
    kategori: 'PENGUKURAN',
    namaDokumen: 'LAPORAN PENGUKURAN DAMPAK SROI',
    urutan: 27,
    isRequired: false,
  },

  {
    kategori: 'MONITORING_TAHUN_BERIKUTNYA',
    namaDokumen:
      'DOKUMENTASI MONITORING TAHUN BERIKUTNYA',
    urutan: 28,
    isRequired: false,
  },
];

async function seedDocumentTypes() {

  for (const item of documentTypesData) {

    const existing =
      await prisma.documentType.findFirst({
        where: {
          urutan: item.urutan,
        },
      });

    if (existing) {

      await prisma.documentType.update({
        where: {
          id: existing.id,
        },
        data: item,
      });

    } else {

      await prisma.documentType.create({
        data: item,
      });

    }
  }

  const allTypes =
    await prisma.documentType.findMany({
      select: {
        id: true,
      },
      orderBy: {
        urutan: 'asc',
      },
    });

  const programs =
    await prisma.program.findMany({
      select: {
        id: true,
      },
    });

  let createdChecklist = 0;

  for (const program of programs) {

    const existingDocs =
      await prisma.document.findMany({
        where: {
          programId: program.id,
        },
        select: {
          documentTypeId: true,
        },
      });

    const existingIds =
      new Set(
        existingDocs.map(
          (doc) => doc.documentTypeId
        )
      );

    const missing =
      allTypes
        .filter(
          (type) =>
            !existingIds.has(type.id)
        )
        .map(
          (type) => ({
            programId: program.id,
            documentTypeId: type.id,
            status: 'BELUM_ADA',
          })
        );

    if (missing.length > 0) {

      await prisma.document.createMany({
        data: missing,
      });

      createdChecklist +=
        missing.length;
    }
  }

  console.log(
    `${allTypes.length} jenis dokumen siap. ` +
    `${createdChecklist} checklist dokumen ` +
    `ditambahkan untuk program lama.`
  );
}

async function main() {

  await prisma.auditLog.deleteMany({});

  console.log(
    'Audit Log lama berhasil dikosongkan.'
  );

  const saltRounds = 10;

  const adminEmail =
    'tjsl.uip3bs@gmail.com';

  const legacyAdminEmail =
    'admin@tjsl-pln.local';

  const adminPassword =
    await bcrypt.hash(
      'Admin123!',
      saltRounds
    );

  const userEmail =
    'user@tjsl-pln.local';

  const userPassword =
    await bcrypt.hash(
      'User123!',
      saltRounds
    );

  let admin =
    await prisma.user.findUnique({
      where: {
        email: adminEmail,
      },
    });

  if (!admin) {

    const legacyAdmin =
      await prisma.user.findUnique({
        where: {
          email: legacyAdminEmail,
        },
      });

    if (legacyAdmin) {

      admin =
        await prisma.user.update({

          where: {
            id: legacyAdmin.id,
          },

          data: {

            name:
              legacyAdmin.name ||
              'Admin TJSL',

            email:
              adminEmail,

            role:
              'ADMIN',

            isActive:
              true,

            passwordHash:
              adminPassword,

            mustChangePassword:
              false,

            failedLoginAttempts:
              0,

            lockedUntil:
              null,
          },
        });

      console.log(
        'Akun Admin lama berhasil ' +
        'diubah ke email baru.'
      );

    }

    else {

      admin =
        await prisma.user.create({

          data: {

            name:
              'Admin TJSL',

            email:
              adminEmail,

            passwordHash:
              adminPassword,

            role:
              'ADMIN',

            isActive:
              true,

            mustChangePassword:
              false,

            failedLoginAttempts:
              0,

            lockedUntil:
              null,
          },
        });

      console.log(
        'Akun Admin baru berhasil dibuat.'
      );
    }

  }

  else {

    admin =
      await prisma.user.update({

        where: {
          id: admin.id,
        },

        data: {

          role:
            'ADMIN',

          isActive:
            true,

          passwordHash:
            adminPassword,

          mustChangePassword:
            false,

          failedLoginAttempts:
            0,

          lockedUntil:
            null,
        },
      });

    console.log(
      'Akun Admin sudah tersedia dan ' +
      'berhasil diperbarui.'
    );
  }

  const oldAdmin =
    await prisma.user.findUnique({
      where: {
        email: legacyAdminEmail,
      },
    });

  if (
    oldAdmin &&
    oldAdmin.id !== admin.id
  ) {

    await prisma.user.update({

      where: {
        id: oldAdmin.id,
      },

      data: {

        role:
          'USER',

        isActive:
          false,
      },
    });

    console.log(
      'Akun admin lama yang tersisa ' +
      'dinonaktifkan.'
    );
  }

  let user =
    await prisma.user.findUnique({
      where: {
        email: userEmail,
      },
    });

  if (!user) {

    user =
      await prisma.user.create({

        data: {

          name:
            'User TJSL',

          email:
            userEmail,

          passwordHash:
            userPassword,

          role:
            'USER',

          isActive:
            true,

          mustChangePassword:
            false,

          failedLoginAttempts:
            0,

          lockedUntil:
            null,
        },
      });

  } else {

    user =
      await prisma.user.update({

        where: {
          id: user.id,
        },

        data: {

          role:
            'USER',

          isActive:
            true,

          passwordHash:
            userPassword,

          mustChangePassword:
            false,

          failedLoginAttempts:
            0,

          lockedUntil:
            null,
        },
      });
  }

  console.log('');
  console.log(
    '=========================================='
  );
  console.log(
    '       SEED DASHBOARD TJSL SELESAI'
  );
  console.log(
    '=========================================='
  );

  console.log('');

  console.log(
    'ADMIN'
  );

  console.log(
    `Email    : ${admin.email}`
  );

  console.log(
    'Password : Admin123!'
  );

  console.log('');

  console.log(
    'USER'
  );

  console.log(
    `Email    : ${user.email}`
  );

  console.log(
    'Password : User123!'
  );

  console.log('');

  console.log(
    'PENTING: Password di atas adalah '
    + 'password development/testing.'
  );

  console.log(
    'Untuk penggunaan perusahaan, '
    + 'gunakan password yang kuat dan '
    + 'jangan membagikan password.'
  );

  console.log('');

  await seedDocumentTypes();
}

main()

  .catch((error) => {

    console.error(
      'Seed gagal:'
    );

    console.error(error);

    process.exit(1);
  })

  .finally(
    async () => {

      await prisma.$disconnect();

    }
  );