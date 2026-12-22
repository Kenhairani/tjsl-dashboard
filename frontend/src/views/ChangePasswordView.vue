<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const authStore = useAuthStore()

const isFirstLogin = computed(
  () => !!authStore.user?.mustChangePassword
)

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')

const showCurrent = ref(false)
const showNew = ref(false)
const showConfirm = ref(false)

const isSubmitting = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

function handleBack() {
  if (isFirstLogin.value) {
    authStore.logout()

    router.replace({
      name: 'login'
    })
  } else {
    router.replace({
      name: 'dashboard'
    })
  }
}

async function handleSubmit() {
  errorMessage.value = ''
  successMessage.value = ''

  if (
    !currentPassword.value ||
    !newPassword.value ||
    !confirmPassword.value
  ) {
    errorMessage.value = 'Semua kolom wajib diisi.'
    return
  }

  if (newPassword.value.length < 8) {
    errorMessage.value =
      'Password baru minimal 8 karakter.'
    return
  }

  if (
    !/[A-Z]/.test(newPassword.value) ||
    !/[a-z]/.test(newPassword.value) ||
    !/[0-9]/.test(newPassword.value)
  ) {
    errorMessage.value =
      'Password baru harus kombinasi huruf besar, huruf kecil, dan angka.'
    return
  }

  if (
    newPassword.value !==
    confirmPassword.value
  ) {
    errorMessage.value =
      'Konfirmasi password baru tidak cocok.'
    return
  }

  if (
    newPassword.value ===
    currentPassword.value
  ) {
    errorMessage.value =
      'Password baru harus berbeda dari password saat ini.'
    return
  }

  isSubmitting.value = true

  try {
    await authStore.changePassword(
      currentPassword.value,
      newPassword.value
    )

    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''

    successMessage.value =
      'Password berhasil diubah. Mengalihkan ke dashboard...'

    setTimeout(() => {
      router.replace({
        name: 'dashboard'
      })
    }, 700)

  } catch (err) {
    errorMessage.value =
      err?.response?.data?.message ||
      'Gagal mengganti password, coba lagi.'
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="password-page">

    <div class="background-image"></div>

    <div class="background-overlay"></div>

    <main class="password-container">

      <section class="password-card">

        <div class="logo-wrapper">
          <img
            src="/pln-peduli-logo.png"
            alt="PLN Peduli"
            class="pln-logo"
          />
        </div>

        <div class="heading">

          <h1>
            Ubah Password
          </h1>

          <p v-if="isFirstLogin">
            Ini login pertama Anda. Demi keamanan,
            silakan ganti password sementara yang diberikan
            Admin sebelum melanjutkan.
          </p>

          <p v-else>
            Ubah password akun Anda secara berkala
            untuk menjaga keamanan akses TJSL Dashboard.
          </p>

        </div>

        <div
          v-if="errorMessage"
          class="message error-message"
        >
          <span class="message-icon">!</span>

          <span>
            {{ errorMessage }}
          </span>
        </div>

        <div
          v-if="successMessage"
          class="message success-message"
        >
          <span class="message-icon">✓</span>

          <span>
            {{ successMessage }}
          </span>
        </div>

        <form
          @submit.prevent="handleSubmit"
          autocomplete="off"
        >

          <div class="form-group">

            <label for="current-password">
              {{
                isFirstLogin
                  ? 'Password Sementara'
                  : 'Password Saat Ini'
              }}
            </label>

            <div class="input-group">

              <input
                id="current-password"
                v-model="currentPassword"
                :type="
                  showCurrent
                    ? 'text'
                    : 'password'
                "
                placeholder="Masukkan password sementara"
                autocomplete="current-password"
                :disabled="isSubmitting"
              />

              <button
                type="button"
                class="eye-button"
                @click="
                  showCurrent = !showCurrent
                "
                :aria-label="
                  showCurrent
                    ? 'Sembunyikan password'
                    : 'Tampilkan password'
                "
              >

                <svg
                  v-if="!showCurrent"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                >
                  <path
                    d="M2.5 12
                    C4.8 8.2 8.1 6.2 12 6.2
                    C15.9 6.2 19.2 8.2 21.5 12
                    C19.2 15.8 15.9 17.8 12 17.8
                    C8.1 17.8 4.8 15.8 2.5 12Z"
                  />

                  <circle
                    cx="12"
                    cy="12"
                    r="2.4"
                  />

                  <path
                    d="M4 4L20 20"
                    stroke-linecap="round"
                  />
                </svg>

                <svg
                  v-else
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                >
                  <path
                    d="M2.5 12
                    C4.8 8.2 8.1 6.2 12 6.2
                    C15.9 6.2 19.2 8.2 21.5 12
                    C19.2 15.8 15.9 17.8 12 17.8
                    C8.1 17.8 4.8 15.8 2.5 12Z"
                  />

                  <circle
                    cx="12"
                    cy="12"
                    r="2.4"
                  />
                </svg>

              </button>

            </div>

          </div>

          <div class="form-group">

            <label for="new-password">
              Password Baru
            </label>

            <div class="input-group">

              <input
                id="new-password"
                v-model="newPassword"
                :type="
                  showNew
                    ? 'text'
                    : 'password'
                "
                placeholder="Masukkan password baru"
                autocomplete="new-password"
                :disabled="isSubmitting"
              />

              <button
                type="button"
                class="eye-button"
                @click="
                  showNew = !showNew
                "
                :aria-label="
                  showNew
                    ? 'Sembunyikan password'
                    : 'Tampilkan password'
                "
              >

                <svg
                  v-if="!showNew"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                >
                  <path
                    d="M2.5 12
                    C4.8 8.2 8.1 6.2 12 6.2
                    C15.9 6.2 19.2 8.2 21.5 12
                    C19.2 15.8 15.9 17.8 12 17.8
                    C8.1 17.8 4.8 15.8 2.5 12Z"
                  />

                  <circle
                    cx="12"
                    cy="12"
                    r="2.4"
                  />

                  <path
                    d="M4 4L20 20"
                    stroke-linecap="round"
                  />
                </svg>

                <svg
                  v-else
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                >
                  <path
                    d="M2.5 12
                    C4.8 8.2 8.1 6.2 12 6.2
                    C15.9 6.2 19.2 8.2 21.5 12
                    C19.2 15.8 15.9 17.8 12 17.8
                    C8.1 17.8 4.8 15.8 2.5 12Z"
                  />

                  <circle
                    cx="12"
                    cy="12"
                    r="2.4"
                  />
                </svg>

              </button>

            </div>

            <small>
              Minimal 8 karakter, kombinasi huruf besar,
              huruf kecil, dan angka.
            </small>

          </div>

          <div class="form-group">

            <label for="confirm-password">
              Konfirmasi Password Baru
            </label>

            <div class="input-group">

              <input
                id="confirm-password"
                v-model="confirmPassword"
                :type="
                  showConfirm
                    ? 'text'
                    : 'password'
                "
                placeholder="Masukkan kembali password baru"
                autocomplete="new-password"
                :disabled="isSubmitting"
              />

              <button
                type="button"
                class="eye-button"
                @click="
                  showConfirm = !showConfirm
                "
                :aria-label="
                  showConfirm
                    ? 'Sembunyikan password'
                    : 'Tampilkan password'
                "
              >

                <svg
                  v-if="!showConfirm"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                >
                  <path
                    d="M2.5 12
                    C4.8 8.2 8.1 6.2 12 6.2
                    C15.9 6.2 19.2 8.2 21.5 12
                    C19.2 15.8 15.9 17.8 12 17.8
                    C8.1 17.8 4.8 15.8 2.5 12Z"
                  />

                  <circle
                    cx="12"
                    cy="12"
                    r="2.4"
                  />

                  <path
                    d="M4 4L20 20"
                    stroke-linecap="round"
                  />
                </svg>

                <svg
                  v-else
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                >
                  <path
                    d="M2.5 12
                    C4.8 8.2 8.1 6.2 12 6.2
                    C15.9 6.2 19.2 8.2 21.5 12
                    C19.2 15.8 15.9 17.8 12 17.8
                    C8.1 17.8 4.8 15.8 2.5 12Z"
                  />

                  <circle
                    cx="12"
                    cy="12"
                    r="2.4"
                  />
                </svg>

              </button>

            </div>

          </div>

          <button
            type="submit"
            class="save-button"
            :disabled="isSubmitting"
          >

            <svg
              v-if="isSubmitting"
              class="loading"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <circle
                cx="12"
                cy="12"
                r="9"
                stroke-opacity=".25"
              />

              <path
                d="M21 12a9 9 0 0 1-9 9"
              />
            </svg>

            {{
              isSubmitting
                ? 'Menyimpan...'
                : 'Simpan Password Baru'
            }}

          </button>

          <button
            type="button"
            class="back-button"
            @click="handleBack"
            :disabled="isSubmitting"
          >
            {{
              isFirstLogin
                ? '← Kembali ke Login'
                : '← Kembali ke Dashboard'
            }}
          </button>

        </form>

        <div class="card-footer">
          PT PLN (Persero) · TJSL Dashboard
        </div>

      </section>

    </main>

  </div>
</template>

<style scoped>

.password-page {
  position: relative;

  width: 100%;
  min-height: 100vh;

  overflow: hidden;

  display: flex;
  align-items: center;
  justify-content: center;

  background: #0E5F48;
}

.background-image {
  position: fixed;

  inset: 0;

  width: 100%;
  height: 100%;

  background-image:
    url('/pln-gedung-login.jpeg');

  background-size: cover;

  background-position: center center;

  background-repeat: no-repeat;

  transform: scale(1.02);
}

.background-overlay {
  position: fixed;

  inset: 0;

  background:
    linear-gradient(
      135deg,
      rgba(6, 60, 43, 0.72),
      rgba(14, 122, 87, 0.48)
    );

  backdrop-filter: blur(1.5px);
}

.password-container {
  position: relative;

  z-index: 2;

  width: 100%;

  min-height: 100vh;

  box-sizing: border-box;

  display: flex;

  align-items: center;

  justify-content: center;

  padding: 35px 20px;
}

.password-card {
  width: min(100%, 565px);

  box-sizing: border-box;

  padding:
    38px 38px 30px;

  border-radius: 17px;

  border:
    1px solid
    rgba(255, 255, 255, 0.65);

  background:
    rgba(255, 255, 255, 0.97);

  box-shadow:
    0 24px 70px
    rgba(0, 25, 50, 0.28);

  backdrop-filter: blur(10px);
}

.logo-wrapper {
  display: flex;

  justify-content: center;

  margin-bottom: 17px;
}

.pln-logo {
  width: 96px;

  height: auto;

  display: block;
}

.heading {
  margin-bottom: 25px;

  text-align: center;
}

.heading h1 {
  margin: 0;

  color: #0E7A57;

  font-size: 29px;

  font-weight: 800;

  line-height: 1.2;

  letter-spacing: -0.7px;
}

.heading p {
  max-width: 430px;

  margin:
    9px auto 0;

  color: #6B7785;

  font-size: 11px;

  line-height: 1.65;
}

.form-group {
  margin-bottom: 17px;
}

.form-group label {
  display: block;

  margin-bottom: 7px;

  color: #263D34;

  font-size: 11px;

  font-weight: 700;
}

.form-group small {
  display: block;

  margin-top: 6px;

  color: #6B7785;

  font-size: 9px;

  line-height: 1.5;
}

.input-group {
  position: relative;

  width: 100%;
}

.input-group input {
  width: 100%;

  height: 45px;

  box-sizing: border-box;

  padding:
    0 59px
    0 15px;

  border:
    1px solid #d9e3ec;

  border-radius: 9px;

  outline: none;

  background: #fbfcfe;

  color: #16202B;

  font-family: inherit;

  font-size: 12px;

  transition:
    border-color .2s ease,
    box-shadow .2s ease,
    background .2s ease;
}

.input-group input::placeholder {
  color: #8290A0;
}

.input-group input:focus {
  border-color: #7ACCA5;

  background: #ffffff;

  box-shadow:
    0 0 0 3px
    rgba(44, 182, 125, 0.10);
}

.input-group input:disabled {
  opacity: .65;

  cursor: not-allowed;
}

.eye-button {
  position: absolute;

  top: 0;
  right: 0;

  width: 51px;
  height: 45px;

  display: flex;

  align-items: center;
  justify-content: center;

  padding: 0;

  border: 0;

  border-left:
    1px solid #e0e7ee;

  border-radius:
    0 9px 9px 0;

  background: #f5f8fb;

  color: #149267;

  cursor: pointer;

  transition:
    background .2s ease,
    color .2s ease;
}

.eye-button:hover {
  background: #e9f2fa;

  color: #0B6B4A;
}

.eye-button:focus {
  outline: none;
}

.eye-button svg {
  width: 19px;
  height: 19px;

  display: block;
}

.message {
  display: flex;

  align-items: flex-start;

  gap: 8px;

  margin-bottom: 16px;

  padding:
    10px 12px;

  border-radius: 8px;

  font-size: 10px;

  line-height: 1.5;
}

.message-icon {
  width: 17px;
  height: 17px;

  flex: 0 0 17px;

  display: flex;

  align-items: center;
  justify-content: center;

  border-radius: 50%;

  font-size: 10px;

  font-weight: 800;
}

.error-message {
  border:
    1px solid #ffd1d7;

  background: #fff5f6;

  color: #b83245;
}

.error-message .message-icon {
  background: #d94456;

  color: #ffffff;
}

.success-message {
  border:
    1px solid #bfe8cf;

  background: #f1fcf5;

  color: #19723b;
}

.success-message .message-icon {
  background: #21a357;

  color: #ffffff;
}

.save-button {
  width: 100%;

  height: 45px;

  margin-top: 2px;

  border: 0;

  border-radius: 9px;

  background:
    linear-gradient(
      135deg,
      #22A878,
      #149267
    );

  color: #ffffff;

  font-family: inherit;

  font-size: 12px;

  font-weight: 800;

  cursor: pointer;

  box-shadow:
    0 8px 20px
    rgba(44, 182, 125, 0.20);

  transition:
    transform .18s ease,
    box-shadow .18s ease,
    background .18s ease;
}

.save-button:hover:not(:disabled) {
  transform: translateY(-1px);

  background:
    linear-gradient(
      135deg,
      #149267,
      #0B6B4A
    );

  box-shadow:
    0 12px 25px
    rgba(44, 182, 125, 0.25);
}

.save-button:active:not(:disabled) {
  transform: translateY(0);
}

.save-button:disabled {
  opacity: .65;

  cursor: not-allowed;
}

.loading {
  width: 16px;
  height: 16px;

  margin-right: 7px;

  animation:
    spin .8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.back-button {
  display: block;

  width: 100%;

  margin-top: 15px;

  padding: 5px 0;

  border: 0;

  background: transparent;

  color: #149267;

  font-family: inherit;

  font-size: 10px;

  font-weight: 700;

  text-align: center;

  cursor: pointer;

  transition:
    color .2s ease;
}

.back-button:hover:not(:disabled) {
  color: #0B6B4A;

  text-decoration: underline;
}

.back-button:disabled {
  opacity: .5;

  cursor: not-allowed;
}

.card-footer {
  margin-top: 20px;

  padding-top: 13px;

  border-top:
    1px solid #edf1f5;

  color: #9aa6b2;

  font-size: 8px;

  text-align: center;
}

@media (max-width: 700px) {

  .password-container {
    padding:
      25px 16px;
  }

  .password-card {
    width: min(100%, 500px);

    padding:
      32px 28px 25px;
  }

}

@media (max-width: 500px) {

  .password-container {
    padding:
      18px 12px;
  }

  .password-card {
    padding:
      27px 21px 23px;

    border-radius: 14px;
  }

  .logo-wrapper {
    margin-bottom: 13px;
  }

  .pln-logo {
    width: 83px;
  }

  .heading {
    margin-bottom: 21px;
  }

  .heading h1 {
    font-size: 24px;
  }

  .heading p {
    font-size: 10px;
  }

  .form-group {
    margin-bottom: 15px;
  }

  .form-group label {
    font-size: 10px;
  }

  .input-group input {
    height: 44px;

    font-size: 11px;
  }

  .eye-button {
    height: 44px;
  }

  .save-button {
    height: 44px;

    font-size: 11px;
  }

}

@media (max-width: 360px) {

  .password-card {
    padding:
      24px 17px 20px;
  }

  .heading h1 {
    font-size: 22px;
  }

  .heading p {
    font-size: 9px;
  }

}

</style>