<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import programService from '../services/program.service';
import StatusBadge from '../components/common/StatusBadge.vue';

import TabDataProgram from '../components/programs/tabs/TabDataProgram.vue';
import TabPemohon from '../components/programs/tabs/TabPemohon.vue';
import TabProposal from '../components/programs/tabs/TabProposal.vue';
import TabPermohonan from '../components/programs/tabs/TabPermohonan.vue';
import TabEvaluasi from '../components/programs/tabs/TabEvaluasi.vue';
import TabTandaTangan from '../components/programs/tabs/TabTandaTangan.vue';
import TabDokumen from '../components/programs/tabs/TabDokumen.vue';

const route = useRoute();
const isFromPublications = computed(() => route.query.from === 'publications');
const authStore = useAuthStore();

const program = ref(null);
const isLoading = ref(true);
const loadError = ref('');
const isNotFound = ref(false);
let latestRequestId = 0;

const stageComponents = {
  'data-program': TabDataProgram,
  pemohon: TabPemohon,
  proposal: TabProposal,
  permohonan: TabPermohonan,
  evaluasi: TabEvaluasi,
  ttd: TabTandaTangan,
  dokumen: TabDokumen,
};

function hasText(value) {
  return value !== null &&
    value !== undefined &&
    String(value).trim() !== '';
}

function hasNumber(value) {
  return value !== null &&
    value !== undefined &&
    String(value).trim() !== '' &&
    Number.isFinite(Number(value));
}

function resolveStatus(complete, partial) {
  if (complete) return 'done';
  if (partial) return 'warning';
  return 'current';
}

const stages = computed(() => {
  if (!program.value) return [];

  const p = program.value;
  const docs = p.documents || [];

  const totalDocs = docs.length;
  const availableDocs = docs.filter(
    (d) => d.status === 'TERSEDIA'
  ).length;

  const docsComplete =
    totalDocs > 0 &&
    availableDocs === totalDocs;

  const docsPartial =
    availableDocs > 0 &&
    !docsComplete;

  const dataProgramComplete =
    hasNumber(p.tahun) &&
    hasText(p.jenisProgram) &&
    hasText(p.judulProgram);

  const dataProgramPartial =
    !dataProgramComplete &&
    (hasNumber(p.tahun) || hasText(p.jenisProgram) || hasText(p.judulProgram));

  const applicant = p.applicant || {};

  const applicantComplete =
    hasText(applicant.namaPemohon) &&
    hasText(applicant.alamat) &&
    hasText(applicant.telepon) &&
    hasText(applicant.penanggungJawab);

  const applicantPartial =
    !applicantComplete &&
    (
      hasText(applicant.namaPemohon) ||
      hasText(applicant.alamat) ||
      hasText(applicant.npwp) ||
      hasText(applicant.telepon) ||
      hasText(applicant.penanggungJawab) ||
      hasText(applicant.nik) ||
      hasText(applicant.jabatanPj)
    );

  const proposal = p.proposal || {};

  const proposalComplete =
    hasText(proposal.nomorProposal) &&
    hasText(proposal.tanggalProposal) &&
    hasText(proposal.asalProposal) &&
    hasText(proposal.tanggalPersetujuan) &&
    hasText(proposal.nomorPersetujuan) &&
    hasNumber(proposal.tahunPersetujuan) &&
    hasNumber(proposal.nominalBantuan);

  const proposalPartial =
    !proposalComplete &&
    (
      hasText(proposal.nomorProposal) ||
      hasText(proposal.tanggalProposal) ||
      hasText(proposal.asalProposal) ||
      hasText(proposal.tanggalPersetujuan) ||
      hasText(proposal.nomorPersetujuan) ||
      hasNumber(proposal.tahunPersetujuan) ||
      hasNumber(proposal.nominalBantuan) ||
      hasText(proposal.catatanTambahan) ||
      hasText(proposal.catatanTindakLanjut)
    );

  const request = p.request || {};

  const requestComplete =
    hasNumber(request.jumlahUsulanBantuan) &&
    hasNumber(request.jumlahBantuan) &&
    hasText(request.jenisProgramDetail) &&
    hasText(request.uraianPermohonan);

  const requestPartial =
    !requestComplete &&
    (
      hasNumber(request.jumlahUsulanBantuan) ||
      hasNumber(request.jumlahBantuan) ||
      hasNumber(request.termin1) ||
      hasText(request.jenisProgramDetail) ||
      hasText(request.uraianPermohonan) ||
      hasText(request.disposisiReferensi)
    );

  const evaluation = p.impactEvaluation || {};

  const evaluationComplete =
    hasText(evaluation.programInduk) &&
    hasText(evaluation.sasaranSdgs) &&
    hasText(evaluation.manfaatBeneficiaries) &&
    hasText(evaluation.manfaatPlnTpb);

  const evaluationPartial =
    !evaluationComplete &&
    (
      hasText(evaluation.programInduk) ||
      hasText(evaluation.sasaranSdgs) ||
      hasText(evaluation.manfaatBeneficiaries) ||
      hasText(evaluation.manfaatPlnTpb)
    );

  const signature = p.signature || {};

  const signatureComplete =
    hasText(signature.jabatanTtd) &&
    hasText(signature.namaTtd) &&
    hasText(signature.kotaTtd) &&
    hasText(signature.tanggalTtd);

  const signaturePartial =
    !signatureComplete &&
    (
      hasText(signature.jabatanTtd) ||
      hasText(signature.namaTtd) ||
      hasText(signature.kotaTtd) ||
      hasText(signature.tanggalTtd)
    );

  return [
    {
      key: 'data-program',
      label: 'Data Program',
      complete: dataProgramComplete,
      partial: dataProgramPartial,
      status: resolveStatus(dataProgramComplete, dataProgramPartial),
      meta: dataProgramComplete
        ? 'Identitas program lengkap'
        : dataProgramPartial
          ? 'Identitas program sebagian terisi'
          : 'Lengkapi identitas program',
    },
    {
      key: 'pemohon',
      label: 'Pemohon',
      complete: applicantComplete,
      partial: applicantPartial,
      status: resolveStatus(applicantComplete, applicantPartial),
      meta: applicantComplete
        ? applicant.namaPemohon
        : applicantPartial
          ? 'Data pemohon sebagian terisi'
          : 'Data pemohon belum diisi',
    },
    {
      key: 'proposal',
      label: 'Proposal & Persetujuan',
      complete: proposalComplete,
      partial: proposalPartial,
      status: resolveStatus(proposalComplete, proposalPartial),
      meta: proposalComplete
        ? proposal.nomorProposal
        : proposalPartial
          ? 'Data proposal sebagian terisi'
          : 'Data proposal belum diisi',
    },
    {
      key: 'permohonan',
      label: 'Permohonan & Bantuan',
      complete: requestComplete,
      partial: requestPartial,
      status: resolveStatus(requestComplete, requestPartial),
      meta: requestComplete
        ? 'Data bantuan sudah lengkap'
        : requestPartial
          ? 'Data permohonan sebagian terisi'
          : 'Data permohonan belum diisi',
    },
    {
      key: 'evaluasi',
      label: 'Evaluasi & Dampak',
      complete: evaluationComplete,
      partial: evaluationPartial,
      status: resolveStatus(evaluationComplete, evaluationPartial),
      meta: evaluationComplete
        ? 'Evaluasi sudah lengkap'
        : evaluationPartial
          ? 'Evaluasi sebagian terisi'
          : 'Evaluasi belum diisi',
    },
    {
      key: 'ttd',
      label: 'Tanda Tangan',
      complete: signatureComplete,
      partial: signaturePartial,
      status: resolveStatus(signatureComplete, signaturePartial),
      meta: signatureComplete
        ? signature.namaTtd
        : signaturePartial
          ? 'Data tanda tangan sebagian terisi'
          : 'Data tanda tangan belum diisi',
    },
    {
      key: 'dokumen',
      label: 'Dokumen',
      complete: docsComplete,
      partial: docsPartial,
      status: resolveStatus(docsComplete, docsPartial),
      meta: totalDocs > 0
        ? `${availableDocs} dari ${totalDocs} dokumen tersedia`
        : 'Checklist dokumen belum tersedia',
    },
  ];
});

const doneCount = computed(() => {
  return stages.value.filter(
    (stage) => stage.complete
  ).length;
});

const progressPercent = computed(() => {
  return stages.value.length
    ? Math.round(
        (doneCount.value / stages.value.length) * 100
      )
    : 0;
});

const activeStage = ref('data-program');

const activeComponent = computed(() => {
  return stageComponents[activeStage.value];
});

const activeStageData = computed(() => {
  return stages.value.find(
    (stage) => stage.key === activeStage.value
  );
});

function setInitialStage() {
  if (!stages.value.length) return;

  const firstIncomplete = stages.value.find(
    (stage) => !stage.complete
  );

  activeStage.value = firstIncomplete
    ? firstIncomplete.key
    : stages.value[0].key;
}

function selectStage(stage) {
  activeStage.value = stage.key;
}

async function loadProgram({ keepStage = false, silent = false } = {}) {
  const requestId = ++latestRequestId;

  if (!silent) {
    isLoading.value = true;
    loadError.value = '';
    isNotFound.value = false;
  }

  try {
    const response =
      await programService.getProgramById(
        route.params.id
      );

    if (requestId !== latestRequestId) return;

    program.value = response.data?.data || null;

    if (!program.value && !silent) {
      isNotFound.value = true;
      loadError.value = 'Program tidak ditemukan';
      return;
    }

    if (!keepStage) {
      setInitialStage();
    }
  } catch (err) {
    if (requestId !== latestRequestId) return;

    if (!silent) {
      isNotFound.value = err.response?.status === 404;
      loadError.value = isNotFound.value
        ? 'Program tidak ditemukan'
        : 'Gagal memuat detail program';
    }
  } finally {
    if (!silent && requestId === latestRequestId) {
      isLoading.value = false;
    }
  }
}

async function handleStageSaved() {
  const savedStage = activeStage.value;

  await loadProgram({
    keepStage: true,
    silent: true,
  });

  const updatedStage = stages.value.find(
    (stage) => stage.key === savedStage
  );

  if (updatedStage?.complete) {
    const currentIndex = stages.value.findIndex(
      (stage) => stage.key === savedStage
    );

    const nextStage =
      stages.value[currentIndex + 1];

    if (nextStage) {
      activeStage.value = nextStage.key;
    }
  }
}

watch(
  () => route.params.id,
  (newId, oldId) => {
    if (newId && newId !== oldId) {
      loadProgram();
    }
  }
);

onMounted(() => {
  loadProgram();
});
</script>

<template>
  <div class="page">
    <p
      v-if="isLoading"
      class="state-text"
    >
      Memuat detail program...
    </p>

    <div
      v-else-if="loadError"
      class="error-block"
    >
      <svg
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        stroke="var(--color-danger-600)"
        stroke-width="1.5"
      >
        <circle
          cx="12"
          cy="12"
          r="10"
        />
        <path d="M12 8v5M12 16h.01" />
      </svg>

      <p class="error-title">
        Data belum dapat dimuat
      </p>

      <p class="error-desc">
        {{ loadError }}
      </p>

      <button
        v-if="!isNotFound"
        type="button"
        class="btn-secondary"
        @click="loadProgram()"
      >
        Coba Lagi
      </button>

      <router-link
        v-else
        :to="isFromPublications ? '/publications' : '/programs'"
        class="btn-secondary"
      >
        Kembali
      </router-link>
    </div>

    <template v-else-if="program">
      <header class="page-header">
        <router-link
          :to="isFromPublications ? '/publications' : '/programs'"
          class="breadcrumb"
        >
          {{ isFromPublications ? '← Kembali ke Publikasi & Dokumentasi' : '← Kembali ke Program TJSL' }}
        </router-link>

        <div class="header-row">
          <h1>
            {{ program.judulProgram }}
          </h1>

          <StatusBadge
            :status="program.statusProgram"
          />
        </div>

        <p class="header-meta">
          {{ program.tahun }}
          ·
          {{ program.jenisProgram }}
          ·
          {{ program.unitPelaksana || '-' }}
        </p>
      </header>

      <div class="progress-summary">
        <div class="progress-track">
          <div
            class="progress-fill"
            :style="{
              width: `${progressPercent}%`
            }"
          ></div>
        </div>

        <span class="progress-label">
          {{ doneCount }}
          dari
          {{ stages.length }}
          tahap selesai
          ({{ progressPercent }}%)
        </span>
      </div>

      <div class="workflow-layout">
        <nav class="stepper">
          <button
            v-for="(stage, idx) in stages"
            :key="stage.key"
            type="button"
            class="step-item"
            :class="[
              `status-${stage.status}`,
              {
                active:
                  activeStage === stage.key
              }
            ]"
            @click="selectStage(stage)"
          >
            <span class="step-icon">
              <svg
                v-if="stage.status === 'done'"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                stroke-width="2.5"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>

              <svg
                v-else-if="stage.status === 'warning'"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                stroke-width="2.5"
              >
                <path d="M12 9v4M12 17h.01" />
              </svg>

              <span
                v-else
                class="dot"
              ></span>
            </span>

            <span class="step-body">
              <span class="step-label">
                {{ idx + 1 }}.
                {{ stage.label }}
              </span>

              <span class="step-meta">
                {{ stage.meta }}
              </span>
            </span>
          </button>
        </nav>

        <section class="stage-panel">
          <div class="stage-panel-header">
            <h3>
              {{ activeStageData?.label }}
            </h3>

            <span
              class="stage-status-badge"
              :class="`status-${activeStageData?.status}`"
            >
              <template v-if="activeStageData?.status === 'done'">
                Lengkap
              </template>
              <template v-else-if="activeStageData?.status === 'warning'">
                Sebagian Lengkap
              </template>
              <template v-else>
                Belum Diisi
              </template>
            </span>
          </div>

          <component
            :is="activeComponent"
            :program="program"
            :is-admin="authStore.isAdmin"
            @saved="handleStageSaved"
          />
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.state-text {
  color: var(--color-ink-500);
  padding: var(--space-5);
}

.error-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-8);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  text-align: center;
}

.error-title {
  font-weight: 600;
  color: var(--color-ink-900);
  margin: 0;
}

.error-desc {
  font-size: var(--text-sm);
  color: var(--color-ink-500);
  margin: 0 0 var(--space-2);
}

.btn-secondary {
  padding: var(--space-2) var(--space-5);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-700);
  cursor: pointer;
  text-decoration: none;
}

.breadcrumb {
  font-size: var(--text-sm);
  color: var(--color-primary-600);
  font-weight: 500;
}

.header-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  margin-top: var(--space-2);
  flex-wrap: wrap;
}

.header-row h1 {
  margin: 0;
  font-size: var(--text-2xl);
  word-break: break-word;
}

.header-meta {
  margin: var(--space-1) 0 0;
  color: var(--color-ink-500);
  font-size: var(--text-sm);
}

.progress-summary {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-4) var(--space-5);
}

.progress-track {
  flex: 1;
  height: 8px;
  background: var(--color-ink-100);
  border-radius: 999px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: var(--color-success-600);
  transition: width var(--transition-base);
}

.progress-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-700);
  white-space: nowrap;
}

.workflow-layout {
  display: grid;
  grid-template-columns: 280px 1fr;
  gap: var(--space-5);
  align-items: start;
}

.workflow-layout > * {
  min-width: 0;
}

.stepper {
  display: flex;
  flex-direction: column;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-2);
  gap: 2px;
}

.step-item {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-3);
  background: none;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  text-align: left;
  cursor: pointer;
  width: 100%;
  box-sizing: border-box;
}

.step-item:hover {
  background: var(--color-surface-muted);
}

.step-item.active {
  background: var(--color-primary-50);
}

.step-icon {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 1px;
  border: 2px solid var(--color-ink-300);
}

.status-done .step-icon {
  background: var(--color-success-600);
  border-color: var(--color-success-600);
}

.status-warning .step-icon {
  background: var(--color-warning-600);
  border-color: var(--color-warning-600);
}

.status-current .step-icon {
  border-color: var(--color-primary-600);
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-primary-600);
}

.step-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.step-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-900);
}

.step-meta {
  font-size: var(--text-xs);
  color: var(--color-ink-500);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stage-panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
}

.stage-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  flex-wrap: wrap;
  margin-bottom: var(--space-5);
  padding-bottom: var(--space-4);
  border-bottom: 1px solid var(--color-border);
}

.stage-panel-header h3 {
  margin: 0;
  font-size: var(--text-lg);
}

.stage-status-badge {
  font-size: var(--text-xs);
  font-weight: 700;
  padding: 4px 12px;
  border-radius: 999px;
  white-space: nowrap;
}

.stage-status-badge.status-done {
  background: var(--color-success-100);
  color: var(--color-success-600);
}

.stage-status-badge.status-warning {
  background: var(--color-warning-100);
  color: var(--color-warning-600);
}

.stage-status-badge.status-current {
  background: var(--color-primary-100);
  color: var(--color-primary-700);
}

@media (max-width: 900px) {
  .workflow-layout {
    grid-template-columns: 1fr;
  }

  .stepper {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    padding: 10px;
  }

  .step-item {
    min-width: 0;
    padding: 10px;
    border-color: var(--color-surface-muted);
    background: var(--color-surface-muted);
  }

  .step-item.active {
    border-color: var(--color-primary-500);
    background: var(--color-primary-50);
  }

  .step-item:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
}

@media (max-width: 640px) {
  .header-row h1 {
    font-size: var(--text-xl);
  }

  .progress-summary {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    padding: var(--space-3) var(--space-4);
  }

  .progress-label {
    font-size: var(--text-xs);
    white-space: normal;
  }

  .step-item {
    gap: 8px;
    padding: 8px 10px;
    align-items: center;
  }

  .step-label {
    font-size: 12px;
    line-height: 1.25;
  }

  .step-meta {
    display: none;
  }

  .stage-panel {
    padding: var(--space-4);
  }
}
</style>
