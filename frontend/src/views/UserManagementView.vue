<script setup>
import { ref, reactive, onMounted } from 'vue';
import { useToast } from '../composables/useToast';
import userService from '../services/user.service';
import { formatDate } from '../utils/format';
import ConfirmDialog from '../components/common/ConfirmDialog.vue';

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
  if (!newUser.name.trim() || !newUser.email.trim()) {
    toast.error('Nama dan email wajib diisi');
    return;
  }

  isSubmitting.value = true;
  try {
    const response = await userService.createUser(newUser);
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

function askStatus(user) { statusTarget.value = user; }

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
  } catch (err) {
    toast.error(err.response?.data?.message || 'Gagal mereset password');
    resetTarget.value = null;
  }
}

async function copyResetPassword() {
  try { await navigator.clipboard.writeText(resetResult.value.temporaryPassword); toast.success('Password berhasil disalin'); }
  catch (err) { toast.error('Gagal menyalin password'); }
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
      <table v-else>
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
          <tr v-for="u in users" :key="u.id">
            <td>{{ u.name }}</td>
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
              <div class="action-stack">
                <button class="link-btn" :class="u.isActive ? 'link-btn--danger' : 'link-btn--success'" @click="askStatus(u)">
                  {{ u.isActive ? 'Nonaktifkan' : 'Aktifkan' }}
                </button>
                <button class="link-btn" @click="resetTarget = u">Reset Password</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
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
          <div class="credential-box"><div class="credential-row"><span>Email</span><strong>{{ resetResult.user.email }}</strong></div><div class="credential-row"><span>Password Sementara</span><strong class="password-text">{{ resetResult.temporaryPassword }}</strong></div></div>
          <div class="modal-actions"><button class="btn-secondary" @click="copyResetPassword">Salin Password</button><button class="btn-primary" @click="resetResult = null">Selesai</button></div>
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
  overflow-x: auto;
}

.state-text {
  color: var(--color-ink-500);
  text-align: center;
  padding: var(--space-6);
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

.action-stack { display:flex; flex-direction:column; gap:5px; align-items:flex-start; }
.link-btn {
  background: none;
  border: none;
  font-size: var(--text-sm);
  font-weight: 500;
}

.link-btn--success { color:#14845c; }
.link-btn--danger {
  color: var(--color-danger-600);
}

.overlay {
  position: fixed;
  inset: 0;
  background: rgba(10, 37, 64, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 900;
  padding: var(--space-4);
}

.modal {
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
  max-width: 420px;
  width: 100%;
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
</style>
