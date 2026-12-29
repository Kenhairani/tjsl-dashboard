<script setup>
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue';
import { useAuthStore } from '../stores/auth';
import { useToast } from '../composables/useToast';
import userService from '../services/user.service';
import { formatDate } from '../utils/format';
import ConfirmDialog from '../components/common/ConfirmDialog.vue';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const authStore = useAuthStore();
const toast = useToast();
const users = ref([]);
const isLoading = ref(true);
const loadError = ref('');

const showCreateForm = ref(false);
const isSubmitting = ref(false);
const isUpdatingStatus = ref(false);
const isResettingPassword = ref(false);
const newUser = reactive({ name: '', email: '', role: 'USER' });

const createdResult = ref(null);
const statusTarget = ref(null);
const resetTarget = ref(null);
const resetResult = ref(null);

let latestRequestId = 0;

function isCurrentUser(user) {
  return authStore.user?.id != null && user?.id != null && authStore.user.id === user.id;
}

function resetNewUserForm() {
  newUser.name = '';
  newUser.email = '';
  newUser.role = 'USER';
}

function openCreateForm() {
  if (!authStore.isAdmin) return;
  resetNewUserForm();
  showCreateForm.value = true;
}

function closeCreateForm() {
  if (isSubmitting.value) return;
  showCreateForm.value = false;
  resetNewUserForm();
}

async function loadUsers() {
  const requestId = ++latestRequestId;
  isLoading.value = true;
  loadError.value = '';

  try {
    const response = await userService.getUsers();
    if (requestId !== latestRequestId) return;
    users.value = Array.isArray(response.data?.data) ? response.data.data : [];
  } catch (err) {
    if (requestId !== latestRequestId) return;
    users.value = [];
    loadError.value = err.response?.data?.message || 'Gagal memuat daftar pengguna';
    toast.error(loadError.value);
  } finally {
    if (requestId === latestRequestId) {
      isLoading.value = false;
    }
  }
}

async function handleCreateUser() {
  if (!authStore.isAdmin || isSubmitting.value) return;

  const payload = {
    name: newUser.name.trim(),
    email: newUser.email.trim().toLowerCase(),
    role: newUser.role,
  };

  if (!payload.name) {
    toast.error('Nama wajib diisi');
    return;
  }

  if (!payload.email) {
    toast.error('Email wajib diisi');
    return;
  }

  if (!EMAIL_REGEX.test(payload.email)) {
    toast.error('Format email tidak valid');
    return;
  }

  if (!['USER', 'ADMIN'].includes(payload.role)) {
    toast.error('Role tidak valid');
    return;
  }

  isSubmitting.value = true;
  try {
    const response = await userService.createUser(payload);
    const data = response.data?.data;

    showCreateForm.value = false;
    resetNewUserForm();

    if (data?.temporaryPassword) {
      createdResult.value = {
        user: data.user || { name: payload.name, email: payload.email },
        temporaryPassword: data.temporaryPassword,
      };
    } else {
      toast.success(`Akun ${payload.name} berhasil dibuat`);
    }

    loadUsers();
  } catch (err) {
    const firstFieldError =
      err.response?.data?.errors?.[0]?.message ||
      err.response?.data?.data?.[0]?.message;

    toast.error(
      firstFieldError ||
        err.response?.data?.message ||
        'Gagal membuat akun baru',
    );
  } finally {
    isSubmitting.value = false;
  }
}

function askStatus(user) {
  if (!authStore.isAdmin || isUpdatingStatus.value || isResettingPassword.value) return;
  if (isCurrentUser(user)) {
    toast.error('Anda tidak dapat menonaktifkan akun sendiri');
    return;
  }
  statusTarget.value = user;
}

function cancelStatus() {
  if (isUpdatingStatus.value) return;
  statusTarget.value = null;
}

function askReset(user) {
  if (!authStore.isAdmin || isUpdatingStatus.value || isResettingPassword.value) return;
  if (isCurrentUser(user)) {
    toast.error('Gunakan menu Ubah Password untuk mengganti password akun sendiri');
    return;
  }
  resetTarget.value = user;
}

function cancelReset() {
  if (isResettingPassword.value) return;
  resetTarget.value = null;
}

async function confirmStatus() {
  if (!authStore.isAdmin || isUpdatingStatus.value || !statusTarget.value) return;

  const target = statusTarget.value;
  const nextActive = !target.isActive;

  isUpdatingStatus.value = true;
  try {
    await userService.setUserActive(target.id, nextActive);
    toast.success(`Akun ${target.name || '-'} berhasil ${nextActive ? 'diaktifkan' : 'dinonaktifkan'}`);
    statusTarget.value = null;
    loadUsers();
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal mengubah status akun');
    statusTarget.value = null;
  } finally {
    isUpdatingStatus.value = false;
  }
}

async function confirmReset() {
  if (!authStore.isAdmin || isResettingPassword.value || !resetTarget.value) return;

  const target = resetTarget.value;

  isResettingPassword.value = true;
  try {
    const response = await userService.resetPassword(target.id);
    const temporaryPassword = response.data?.data?.temporaryPassword;

    resetTarget.value = null;

    if (temporaryPassword) {
      resetResult.value = {
        user: target,
        temporaryPassword,
      };
    } else {
      toast.success(`Password ${target.name || 'pengguna'} berhasil direset`);
    }

    loadUsers();
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal mereset password');
    resetTarget.value = null;
  } finally {
    isResettingPassword.value = false;
  }
}

async function copyToClipboard(text, fallbackMessage) {
  if (!text) {
    toast.error('Password sementara tidak tersedia');
    return;
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      toast.success('Password berhasil disalin');
      return;
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);

    if (copied) {
      toast.success('Password berhasil disalin');
    } else {
      toast.error(fallbackMessage);
    }
  } catch {
    toast.error(fallbackMessage);
  }
}

function copyPassword() {
  return copyToClipboard(
    createdResult.value?.temporaryPassword,
    'Gagal menyalin, silakan salin manual',
  );
}

function copyResetPassword() {
  return copyToClipboard(
    resetResult.value?.temporaryPassword,
    'Gagal menyalin password, silakan salin manual',
  );
}

onMounted(loadUsers);
onBeforeUnmount(() => {
  latestRequestId += 1;
});
</script>

<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h1>Kelola Pengguna</h1>
        <p class="page-subtitle">Buat dan kelola akun untuk tim Divisi TJSL.</p>
      </div>
      <button v-if="authStore.isAdmin" type="button" class="btn-primary" @click="openCreateForm">
        + Tambah Pengguna
      </button>
    </header>

    <div class="table-card">
      <p v-if="isLoading" class="state-text">Memuat daftar pengguna...</p>

      <div v-else-if="loadError" class="error-state">
        <p class="error-title">Gagal Memuat Daftar Pengguna</p>
        <p class="error-desc">{{ loadError }}</p>
        <button type="button" class="btn-secondary" @click="loadUsers">Coba Lagi</button>
      </div>

      <template v-else>
        <!-- Tampilan Tabel (Desktop) -->
        <div class="table-wrapper desktop-only">
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Wajib Ganti Password</th>
                <th>Dibuat</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="users.length === 0">
                <td colspan="7" class="state-text">Belum ada pengguna terdaftar.</td>
              </tr>
              <template v-else>
                <tr v-for="u in users" :key="u.id">
                  <td class="cell-wrap">
                    {{ u.name || '-' }}
                    <span v-if="isCurrentUser(u)" class="self-badge">Anda</span>
                  </td>
                  <td class="cell-email">{{ u.email || '-' }}</td>
                  <td>
                    <span class="role-badge" :class="u.role === 'ADMIN' ? 'role--admin' : 'role--user'">
                      {{ u.role || '-' }}
                    </span>
                  </td>
                  <td>
                    <span :class="u.isActive ? 'status-ok' : 'status-off'">
                      {{ u.isActive ? 'Aktif' : 'Nonaktif' }}
                    </span>
                  </td>
                  <td>{{ u.mustChangePassword ? 'Ya' : 'Tidak' }}</td>
                  <td>{{ u.createdAt ? formatDate(u.createdAt) : '-' }}</td>
                  <td>
                    <span v-if="isCurrentUser(u)" class="self-note">Akun aktif Anda</span>
                    <div v-else class="action-stack">
                      <button
                        type="button"
                        class="link-btn"
                        :class="u.isActive ? 'link-btn--danger' : 'link-btn--success'"
                        :disabled="isUpdatingStatus || isResettingPassword"
                        @click="askStatus(u)"
                      >
                        {{ u.isActive ? 'Nonaktifkan' : 'Aktifkan' }}
                      </button>
                      <button
                        type="button"
                        class="link-btn"
                        :disabled="isUpdatingStatus || isResettingPassword"
                        @click="askReset(u)"
                      >
                        Reset Password
                      </button>
                    </div>
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>

        <!-- Tampilan Kartu (Mobile) -->
        <div class="mobile-cards mobile-only">
          <p v-if="users.length === 0" class="state-text">Belum ada pengguna terdaftar.</p>
          <template v-else>
            <article
              v-for="u in users"
              :key="`m-${u.id}`"
              class="user-card"
            >
              <div class="user-card-top">
                <span class="role-badge" :class="u.role === 'ADMIN' ? 'role--admin' : 'role--user'">
                  {{ u.role || '-' }}
                </span>
                <span class="user-card-status" :class="u.isActive ? 'status-ok' : 'status-off'">
                  {{ u.isActive ? 'Aktif' : 'Nonaktif' }}
                </span>
              </div>

              <div class="user-card-identity">
                <h3 class="user-card-name">
                  {{ u.name || '-' }}
                  <span v-if="isCurrentUser(u)" class="self-badge">Anda</span>
                </h3>
                <p class="user-card-email">{{ u.email || '-' }}</p>
              </div>

              <dl class="user-card-grid">
                <div>
                  <dt>Wajib Ganti Password</dt>
                  <dd>{{ u.mustChangePassword ? 'Ya' : 'Tidak' }}</dd>
                </div>
                <div>
                  <dt>Dibuat</dt>
                  <dd>{{ u.createdAt ? formatDate(u.createdAt) : '-' }}</dd>
                </div>
              </dl>

              <div class="user-card-actions">
                <span v-if="isCurrentUser(u)" class="self-note">Akun aktif Anda</span>
                <template v-else>
                  <button
                    type="button"
                    class="card-action-btn"
                    :class="u.isActive ? 'card-action-btn--danger' : 'card-action-btn--success'"
                    :disabled="isUpdatingStatus || isResettingPassword"
                    @click="askStatus(u)"
                  >
                    {{ u.isActive ? 'Nonaktifkan' : 'Aktifkan' }}
                  </button>
                  <button
                    type="button"
                    class="card-action-btn"
                    :disabled="isUpdatingStatus || isResettingPassword"
                    @click="askReset(u)"
                  >
                    Reset Password
                  </button>
                </template>
              </div>
            </article>
          </template>
        </div>
      </template>
    </div>

    <Teleport to="body">
      <div v-if="showCreateForm" class="overlay" @click.self="closeCreateForm">
        <form
          class="modal"
          role="dialog"
          aria-modal="true"
          novalidate
          autocomplete="off"
          @submit.prevent="handleCreateUser"
        >
          <h3>Tambah Pengguna Baru</h3>
          <p class="modal-hint">
            Password sementara akan dibuat otomatis secara acak, dan hanya ditampilkan sekali
            setelah akun berhasil dibuat.
          </p>

          <label class="field">
            <span class="field-label">Nama</span>
            <input v-model="newUser.name" type="text" autocomplete="off" :disabled="isSubmitting" />
          </label>
          <label class="field">
            <span class="field-label">Email</span>
            <input v-model="newUser.email" type="email" autocomplete="off" :disabled="isSubmitting" />
          </label>
          <label class="field">
            <span class="field-label">Role</span>
            <select v-model="newUser.role" :disabled="isSubmitting">
              <option value="USER">User</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>

          <div class="modal-actions">
            <button type="button" class="btn-secondary" :disabled="isSubmitting" @click="closeCreateForm">
              Batal
            </button>
            <button type="submit" class="btn-primary" :disabled="isSubmitting">
              {{ isSubmitting ? 'Membuat...' : 'Buat Akun' }}
            </button>
          </div>
        </form>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="createdResult" class="overlay">
        <div class="modal" role="dialog" aria-modal="true">
          <h3>Akun Berhasil Dibuat</h3>
          <p class="modal-hint">
            Sampaikan kredensial ini ke <strong>{{ createdResult.user?.name || '-' }}</strong> lewat jalur aman.
            Password ini tidak akan ditampilkan lagi setelah jendela ini ditutup.
          </p>

          <div class="credential-box">
            <div class="credential-row">
              <span>Email</span>
              <strong>{{ createdResult.user?.email || '-' }}</strong>
            </div>
            <div class="credential-row">
              <span>Password Sementara</span>
              <strong class="password-text">{{ createdResult.temporaryPassword }}</strong>
            </div>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-secondary" @click="copyPassword">Salin Password</button>
            <button type="button" class="btn-primary" @click="createdResult = null">Selesai</button>
          </div>
        </div>
      </div>
    </Teleport>

    <ConfirmDialog
      :show="!!statusTarget"
      :title="statusTarget?.isActive ? 'Nonaktifkan Pengguna' : 'Aktifkan Pengguna'"
      :message="`Akun &quot;${statusTarget?.name || '-'}&quot; akan ${statusTarget?.isActive ? 'dinonaktifkan dan tidak dapat login' : 'diaktifkan kembali'}.`"
      :confirm-label="statusTarget?.isActive ? 'Nonaktifkan' : 'Aktifkan'"
      :danger="!!statusTarget?.isActive"
      @confirm="confirmStatus"
      @cancel="cancelStatus"
    />

    <ConfirmDialog
      :show="!!resetTarget"
      title="Reset Password"
      :message="`Password ${resetTarget?.name || '-'} akan dibuat ulang. Pengguna wajib mengganti password saat login berikutnya.`"
      confirm-label="Reset Password"
      @confirm="confirmReset"
      @cancel="cancelReset"
    />

    <Teleport to="body">
      <div v-if="resetResult" class="overlay">
        <div class="modal" role="dialog" aria-modal="true">
          <h3>Password Berhasil Direset</h3>
          <p class="modal-hint">Password sementara hanya ditampilkan sekali. Sampaikan melalui jalur aman.</p>
          <div class="credential-box">
            <div class="credential-row">
              <span>Email</span>
              <strong>{{ resetResult.user?.email || '-' }}</strong>
            </div>
            <div class="credential-row">
              <span>Password Sementara</span>
              <strong class="password-text">{{ resetResult.temporaryPassword }}</strong>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn-secondary" @click="copyResetPassword">Salin Password</button>
            <button type="button" class="btn-primary" @click="resetResult = null">Selesai</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: var(--space-4);
}

.page-header h1 {
  font-size: var(--text-2xl);
}

.page-subtitle {
  margin: var(--space-1) 0 0;
  color: var(--color-ink-500);
  font-size: var(--text-sm);
}

.btn-primary {
  padding: var(--space-3) var(--space-5);
  background: var(--color-primary-600);
  color: white;
  border: none;
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-700);
}

.table-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: var(--space-5);
}

.table-wrapper {
  overflow-x: auto;
}

.mobile-only {
  display: none;
}

.state-text {
  color: var(--color-ink-500);
  text-align: center;
  padding: var(--space-6);
  margin: 0;
}

.error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-6) var(--space-4);
  text-align: center;
}

.error-title {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 600;
  color: var(--color-ink-700);
}

.error-desc {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-ink-500);
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--text-sm);
}

th {
  text-align: left;
  padding: var(--space-3);
  background: var(--color-surface-muted);
  color: var(--color-ink-500);
  font-weight: 600;
  font-size: var(--text-xs);
  text-transform: uppercase;
  white-space: nowrap;
}

td {
  padding: var(--space-3);
  border-bottom: 1px solid var(--color-border);
}

.cell-wrap {
  word-break: break-word;
}

.cell-email {
  word-break: break-all;
}

.self-badge {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 7px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 999px;
  background: var(--color-ink-100, #e5e7eb);
  color: var(--color-ink-700);
  vertical-align: middle;
}

.self-note {
  font-size: var(--text-xs);
  color: var(--color-ink-500);
  font-style: italic;
}

.role-badge {
  font-size: var(--text-xs);
  font-weight: 600;
  padding: var(--space-1) var(--space-2);
  border-radius: 999px;
}

.role--admin {
  background: var(--color-accent-100);
  color: var(--color-accent-600);
}

.role--user {
  background: var(--color-primary-100);
  color: var(--color-primary-700);
}

.status-ok {
  color: var(--color-success-600);
  font-weight: 600;
}

.status-off {
  color: var(--color-ink-500);
}

.action-stack {
  display: flex;
  flex-direction: column;
  gap: 5px;
  align-items: flex-start;
}

.link-btn {
  background: none;
  border: none;
  padding: 0;
  font-size: var(--text-sm);
  font-weight: 500;
  cursor: pointer;
}

.link-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.link-btn--success {
  color: #14845c;
}

.link-btn--danger {
  color: var(--color-danger-600);
}

/* Mobile Card Styles */
.mobile-cards {
  flex-direction: column;
  gap: 12px;
}

.user-card {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 14px;
  background: var(--color-surface);
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
}

.user-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.user-card-status {
  font-size: var(--text-xs);
}

.user-card-identity {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.user-card-name {
  margin: 0;
  font-size: var(--text-base);
  font-weight: 700;
  color: var(--color-ink-900);
  word-break: break-word;
}

.user-card-email {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-ink-500);
  word-break: break-all;
}

.user-card-grid {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
  padding-top: 8px;
  border-top: 1px solid var(--color-surface-muted);
}

.user-card-grid dt {
  font-size: 11px;
  font-weight: 600;
  color: var(--color-ink-500);
  margin-bottom: 2px;
}

.user-card-grid dd {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-ink-900);
}

.user-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--color-surface-muted);
}

.card-action-btn {
  padding: 7px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-surface-muted);
  color: var(--color-ink-700);
  font-size: var(--text-xs);
  font-weight: 600;
  cursor: pointer;
}

.card-action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.card-action-btn--success {
  color: #14845c;
  border-color: #bfe8d2;
  background: #f0faf4;
}

.card-action-btn--danger {
  color: var(--color-danger-600);
  border-color: var(--color-danger-200, #fecaca);
  background: var(--color-danger-50, #fef2f2);
}

.overlay {
  position: fixed;
  inset: 0;
  background: rgba(10, 37, 64, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 11000;
  padding: var(--space-4);
  overflow-y: auto;
  box-sizing: border-box;
}

.modal {
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
  max-width: 420px;
  width: 100%;
  max-height: calc(100vh - 32px);
  overflow-y: auto;
  box-sizing: border-box;
  box-shadow: var(--shadow-lg);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.modal h3 {
  font-size: var(--text-lg);
}

.modal-hint {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-ink-500);
  line-height: 1.5;
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.field-label {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-ink-700);
}

.field input,
.field select {
  width: 100%;
  box-sizing: border-box;
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
}

.credential-box {
  background: var(--color-surface-muted);
  border-radius: var(--radius-sm);
  padding: var(--space-4);
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.credential-row {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-size: var(--text-sm);
  color: var(--color-ink-500);
  word-break: break-all;
}

.password-text {
  font-family: var(--font-mono);
  font-size: var(--text-base);
  color: var(--color-ink-900);
  letter-spacing: 0.02em;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-3);
  flex-wrap: wrap;
}

.btn-secondary {
  padding: var(--space-2) var(--space-4);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-ink-700);
  border-radius: var(--radius-sm);
  font-size: var(--text-sm);
  font-weight: 500;
  cursor: pointer;
}

.btn-secondary:hover:not(:disabled) {
  background: var(--color-surface-muted);
}

.btn-primary:disabled,
.btn-secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (max-width: 768px) {
  .desktop-only {
    display: none;
  }

  .mobile-only {
    display: flex;
  }

  .table-card {
    padding: var(--space-4);
  }
}

@media (max-width: 420px) {
  .user-card-grid {
    grid-template-columns: 1fr;
  }
}
</style>
