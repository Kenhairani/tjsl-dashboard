<script setup>
import { ref, reactive, onMounted } from 'vue';
import { useAuthStore } from '../stores/auth';
import { useToast } from '../composables/useToast';
import userService from '../services/user.service';
import { formatDate } from '../utils/format';
import ConfirmDialog from '../components/common/ConfirmDialog.vue';

const authStore = useAuthStore();
const toast = useToast();
const users = ref([]);
const isLoading = ref(true);

const showCreateForm = ref(false);
const isSubmitting = ref(false);
const newUser = reactive({ name: '', email: '', role: 'USER' });

const createdResult = ref(null);
const statusTarget = ref(null);
const resetTarget = ref(null);
const resetResult = ref(null);

function isCurrentUser(user) {
  return authStore.user?.id === user.id;
}

async function loadUsers() {
  isLoading.value = true;
  try {
    const response = await userService.getUsers();
    users.value = response.data.data;
  } catch (err) {
    toast.error('Gagal memuat daftar pengguna');
  } finally {
    isLoading.value = false;
  }
}

async function handleCreateUser() {
  const payload = {
    name: newUser.name.trim(),
    email: newUser.email.trim(),
    role: newUser.role,
  };

  if (!payload.name || !payload.email) {
    toast.error('Nama dan email wajib diisi');
    return;
  }

  isSubmitting.value = true;
  try {
    const response = await userService.createUser(payload);
    createdResult.value = response.data.data;
    showCreateForm.value = false;
    newUser.name = '';
    newUser.email = '';
    newUser.role = 'USER';
    loadUsers();
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal membuat akun baru');
  } finally {
    isSubmitting.value = false;
  }
}

function askStatus(user) {
  if (isCurrentUser(user)) {
    toast.error('Anda tidak dapat menonaktifkan akun sendiri');
    return;
  }
  statusTarget.value = user;
}

function askReset(user) {
  if (isCurrentUser(user)) {
    toast.error('Gunakan menu Ubah Password untuk mengganti password akun sendiri');
    return;
  }
  resetTarget.value = user;
}

async function confirmStatus() {
  if (!statusTarget.value) return;
  const nextActive = !statusTarget.value.isActive;
  try {
    await userService.setUserActive(statusTarget.value.id, nextActive);
    toast.success(`Akun ${statusTarget.value.name} berhasil ${nextActive ? 'diaktifkan' : 'dinonaktifkan'}`);
    statusTarget.value = null;
    loadUsers();
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal mengubah status akun');
    statusTarget.value = null;
  }
}

async function confirmReset() {
  if (!resetTarget.value) return;
  try {
    const response = await userService.resetPassword(resetTarget.value.id);
    resetResult.value = { user: resetTarget.value, temporaryPassword: response.data.data.temporaryPassword };
    resetTarget.value = null;
    loadUsers();
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal mereset password');
    resetTarget.value = null;
  }
}

async function copyResetPassword() {
  try {
    await navigator.clipboard.writeText(resetResult.value.temporaryPassword);
    toast.success('Password berhasil disalin');
  } catch (err) {
    toast.error('Gagal menyalin password');
  }
}

async function copyPassword() {
  try {
    await navigator.clipboard.writeText(createdResult.value.temporaryPassword);
    toast.success('Password berhasil disalin');
  } catch (err) {
    toast.error('Gagal menyalin, silakan salin manual');
  }
}

onMounted(loadUsers);
</script>

<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h1>Kelola Pengguna</h1>
        <p class="page-subtitle">Buat dan kelola akun untuk tim Divisi TJSL.</p>
      </div>
      <button class="btn-primary" @click="showCreateForm = true">+ Tambah Pengguna</button>
    </header>

    <div class="table-card">
      <p v-if="isLoading" class="state-text">Memuat daftar pengguna...</p>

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
              <tr v-for="u in users" :key="u.id">
                <td>
                  {{ u.name }}
                  <span v-if="isCurrentUser(u)" class="self-badge">Anda</span>
                </td>
                <td>{{ u.email }}</td>
                <td>
                  <span class="role-badge" :class="u.role === 'ADMIN' ? 'role--admin' : 'role--user'">{{ u.role }}</span>
                </td>
                <td>
                  <span :class="u.isActive ? 'status-ok' : 'status-off'">
                    {{ u.isActive ? 'Aktif' : 'Nonaktif' }}
                  </span>
                </td>
                <td>{{ u.mustChangePassword ? 'Ya' : 'Tidak' }}</td>
                <td>{{ formatDate(u.createdAt) }}</td>
                <td>
                  <span v-if="isCurrentUser(u)" class="self-note">Akun aktif Anda</span>
                  <div v-else class="action-stack">
                    <button class="link-btn" :class="u.isActive ? 'link-btn--danger' : 'link-btn--success'" @click="askStatus(u)">
                      {{ u.isActive ? 'Nonaktifkan' : 'Aktifkan' }}
                    </button>
                    <button class="link-btn" @click="askReset(u)">Reset Password</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Tampilan Kartu (Mobile) -->
        <div class="mobile-cards mobile-only">
          <p v-if="users.length === 0" class="state-text">Belum ada pengguna terdaftar.</p>
          <article
            v-else
            v-for="u in users"
            :key="`m-${u.id}`"
            class="user-card"
          >
            <div class="user-card-top">
              <span class="role-badge" :class="u.role === 'ADMIN' ? 'role--admin' : 'role--user'">{{ u.role }}</span>
              <span class="user-card-status" :class="u.isActive ? 'status-ok' : 'status-off'">
                {{ u.isActive ? 'Aktif' : 'Nonaktif' }}
              </span>
            </div>

            <div class="user-card-identity">
              <h3 class="user-card-name">
                {{ u.name }}
                <span v-if="isCurrentUser(u)" class="self-badge">Anda</span>
              </h3>
              <p class="user-card-email">{{ u.email }}</p>
            </div>

            <dl class="user-card-grid">
              <div>
                <dt>Wajib Ganti Password</dt>
                <dd>{{ u.mustChangePassword ? 'Ya' : 'Tidak' }}</dd>
              </div>
              <div>
                <dt>Dibuat</dt>
                <dd>{{ formatDate(u.createdAt) }}</dd>
              </div>
            </dl>

            <div class="user-card-actions">
              <span v-if="isCurrentUser(u)" class="self-note">Akun aktif Anda</span>
              <template v-else>
                <button
                  class="card-action-btn"
                  :class="u.isActive ? 'card-action-btn--danger' : 'card-action-btn--success'"
                  @click="askStatus(u)"
                >
                  {{ u.isActive ? 'Nonaktifkan' : 'Aktifkan' }}
                </button>
                <button class="card-action-btn" @click="askReset(u)">
                  Reset Password
                </button>
              </template>
            </div>
          </article>
        </div>
      </template>
    </div>

    <Teleport to="body">
      <div v-if="showCreateForm" class="overlay" @click.self="showCreateForm = false">
        <form class="modal" @submit.prevent="handleCreateUser">
          <h3>Tambah Pengguna Baru</h3>
          <p class="modal-hint">
            Password sementara akan dibuat otomatis secara acak, dan hanya ditampilkan sekali
            setelah akun berhasil dibuat.
          </p>

          <label class="field">
            <span class="field-label">Nama</span>
            <input v-model="newUser.name" type="text" :disabled="isSubmitting" />
          </label>
          <label class="field">
            <span class="field-label">Email</span>
            <input v-model="newUser.email" type="email" :disabled="isSubmitting" />
          </label>
          <label class="field">
            <span class="field-label">Role</span>
            <select v-model="newUser.role" :disabled="isSubmitting">
              <option value="USER">User</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>

          <div class="modal-actions">
            <button type="button" class="btn-secondary" :disabled="isSubmitting" @click="showCreateForm = false">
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
      <div v-if="createdResult" class="overlay" @click.self="createdResult = null">
        <div class="modal">
          <h3>Akun Berhasil Dibuat</h3>
          <p class="modal-hint">
            Sampaikan kredensial ini ke <strong>{{ createdResult.user.name }}</strong> lewat jalur aman.
            Password ini tidak akan ditampilkan lagi setelah jendela ini ditutup.
          </p>

          <div class="credential-box">
            <div class="credential-row">
              <span>Email</span>
              <strong>{{ createdResult.user.email }}</strong>
            </div>
            <div class="credential-row">
              <span>Password Sementara</span>
              <strong class="password-text">{{ createdResult.temporaryPassword }}</strong>
            </div>
          </div>

          <div class="modal-actions">
            <button class="btn-secondary" @click="copyPassword">Salin Password</button>
            <button class="btn-primary" @click="createdResult = null">Selesai</button>
          </div>
        </div>
      </div>
    </Teleport>

    <ConfirmDialog
      :show="!!statusTarget"
      :title="statusTarget?.isActive ? 'Nonaktifkan Pengguna' : 'Aktifkan Pengguna'"
      :message="`Akun &quot;${statusTarget?.name}&quot; akan ${statusTarget?.isActive ? 'dinonaktifkan dan tidak dapat login' : 'diaktifkan kembali'}.`"
      :confirm-label="statusTarget?.isActive ? 'Nonaktifkan' : 'Aktifkan'"
      :danger="!!statusTarget?.isActive"
      @confirm="confirmStatus"
      @cancel="statusTarget = null"
    />

    <ConfirmDialog
      :show="!!resetTarget"
      title="Reset Password"
      :message="`Password ${resetTarget?.name} akan dibuat ulang. Pengguna wajib mengganti password saat login berikutnya.`"
      confirm-label="Reset Password"
      @confirm="confirmReset"
      @cancel="resetTarget = null"
    />

    <Teleport to="body">
      <div v-if="resetResult" class="overlay" @click.self="resetResult = null">
        <div class="modal">
          <h3>Password Berhasil Direset</h3>
          <p class="modal-hint">Password sementara hanya ditampilkan sekali. Sampaikan melalui jalur aman.</p>
          <div class="credential-box">
            <div class="credential-row">
              <span>Email</span>
              <strong>{{ resetResult.user.email }}</strong>
            </div>
            <div class="credential-row">
              <span>Password Sementara</span>
              <strong class="password-text">{{ resetResult.temporaryPassword }}</strong>
            </div>
          </div>
          <div class="modal-actions">
            <button class="btn-secondary" @click="copyResetPassword">Salin Password</button>
            <button class="btn-primary" @click="resetResult = null">Selesai</button>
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
  font-size: var(--text-sm);
  font-weight: 500;
  cursor: pointer;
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
}

.modal {
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
  max-width: 420px;
  width: 100%;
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
