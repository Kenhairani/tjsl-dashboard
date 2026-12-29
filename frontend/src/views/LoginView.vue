<template>
  <div class="auth-page">

    <img
      src="/pln-gedung-login.jpeg"
      alt="Gedung PLN"
      class="background-image"
    />

    <div class="background-overlay"></div>

    <section class="left-content">

      <div class="dashboard-badge">
        <span>TJSL DASHBOARD</span>
      </div>

      <div class="intro-content">

        <div class="eyebrow">
          SISTEM INFORMASI TJSL
        </div>

        <h1>
          Dashboard<br />
          Monitoring TJSL
        </h1>

        <p class="intro-description">
          Sistem informasi untuk membantu monitoring,
          pengelolaan, dan pemantauan program Tanggung
          Jawab Sosial dan Lingkungan secara terintegrasi.
        </p>

      </div>

      <div class="benefits">

        <div class="benefit">

          <div class="benefit-icon">

            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >

              <circle
                cx="9"
                cy="8"
                r="3"
              />

              <path
                d="M3.5 20c.6-3 2.5-4.8 5.5-4.8s4.9 1.8 5.5 4.8"
              />

              <path
                d="M16 5.5a2.7 2.7 0 0 1 0 5.1"
              />

              <path
                d="M16 15.5c2.3.5 3.8 2 4.5 4.5"
              />

            </svg>

          </div>

          <div class="benefit-text">

            <strong>
              Terintegrasi
            </strong>

            <small>
              Data program dalam satu sistem
            </small>

          </div>

        </div>

        <div class="benefit">

          <div class="benefit-icon">

            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >

              <path
                d="M12 3
                   20 6
                   V11
                   C20 16
                   16.8 19.2
                   12 21
                   C7.2 19.2
                   4 16
                   4 11
                   V6
                   L12 3Z"
              />

              <path
                d="m8.5 12 2.2 2.2 4.8-5"
              />

            </svg>

          </div>

          <div class="benefit-text">

            <strong>
              Aman
            </strong>

            <small>
              Akses sistem lebih terkontrol
            </small>

          </div>

        </div>

        <div class="benefit">

          <div class="benefit-icon">

            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >

              <path
                d="M4 19V5"
              />

              <path
                d="M4 19h16"
              />

              <path
                d="m7 15 4-4 3 2 5-6"
              />

            </svg>

          </div>

          <div class="benefit-text">

            <strong>
              Efisien
            </strong>

            <small>
              Kelola data lebih cepat
            </small>

          </div>

        </div>

      </div>

      <div class="left-footer">
        PT PLN (Persero) UIP3B Sumatera
      </div>

    </section>

    <main class="login-area">

      <div class="login-card">

        <div class="login-logo">

          <img
            src="/pln-peduli-logo.png"
            alt="PLN Peduli"
          />

        </div>

        <div class="login-header">

          <h2>
            Selamat Datang
          </h2>

          <p>
            Masuk untuk mengakses TJSL Dashboard
          </p>

        </div>

        <div
          v-if="errorMessage"
          class="error-message"
        >

          <span class="error-icon">
            !
          </span>

          <span>
            {{ errorMessage }}
          </span>

        </div>

        <form
          @submit.prevent="handleSubmit"
          autocomplete="on"
        >

          <div class="form-group">

            <label for="email">
              Email / Username
            </label>

            <div class="input-container">

              <span class="input-icon">

                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                >

                  <circle
                    cx="12"
                    cy="8"
                    r="3.2"
                  />

                  <path
                    d="M5.5 20
                       C5.8 16.2 8.1 14.2 12 14.2
                       C15.9 14.2 18.2 16.2 18.5 20"
                  />

                </svg>

              </span>

              <input
                id="email"
                v-model="email"
                type="text"
                name="username"
                autocomplete="username"
                placeholder="Masukkan email atau username"
                :disabled="isSubmitting"
              />

            </div>

          </div>

          <div class="form-group">

            <label for="password">
              Password
            </label>

            <div class="input-container">

              <span class="input-icon">

                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                >

                  <rect
                    x="5"
                    y="10"
                    width="14"
                    height="10"
                    rx="2"
                  />

                  <path
                    d="M8 10V7.5
                       a4 4 0 0 1 8 0V10"
                  />

                </svg>

              </span>

              <input
                id="password"
                v-model="password"
                :type="
                  showPassword
                    ? 'text'
                    : 'password'
                "
                name="password"
                autocomplete="current-password"
                placeholder="Masukkan password"
                :disabled="isSubmitting"
              />

              <button
                type="button"
                class="password-toggle"
                :aria-label="
                  showPassword
                    ? 'Sembunyikan password'
                    : 'Tampilkan password'
                "
                @click="
                  showPassword = !showPassword
                "
              >

                <svg
                  v-if="!showPassword"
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

                <svg
                  v-else
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                >

                  <path
                    d="M3 3l18 18"
                  />

                  <path
                    d="M10.6 6.4
                       C11.05 6.27 11.52 6.2 12 6.2
                       C15.9 6.2 19.2 8.2 21.5 12
                       C20.48 13.7 19.2 15.1 17.7 16.2"
                  />

                  <path
                    d="M14.1 14.1
                       C13.55 14.65 12.8 15 12 15
                       C10.34 15 9 13.66 9 12
                       C9 11.2 9.35 10.45 9.9 9.9"
                  />

                  <path
                    d="M6.3 6.8
                       C4.75 8.1 3.48 9.82 2.5 12
                       C4.8 15.8 8.1 17.8 12 17.8
                       C13.02 17.8 14.02 17.66 14.96 17.39"
                  />

                </svg>

              </button>

            </div>

          </div>

          <div class="login-options">

            <label class="remember-me">

              <input
                v-model="rememberMe"
                type="checkbox"
                :disabled="isSubmitting"
              />

              <span>
                Ingat saya
              </span>

            </label>

            <button
              type="button"
              class="forgot-password"
              @click="handleForgotPassword"
            >
              Lupa password?
            </button>

          </div>

          <button
            type="submit"
            class="login-button"
            :disabled="isSubmitting"
          >

            <span>
              {{
                isSubmitting
                  ? 'Memproses...'
                  : 'Masuk'
              }}
            </span>

            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
            >

              <path
                d="M10 17l5-5-5-5"
              />

              <path
                d="M15 12H3"
              />

            </svg>

          </button>

          <div class="login-information">

            <div class="information-icon">

              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
              >

                <circle
                  cx="12"
                  cy="12"
                  r="9"
                />

                <path
                  d="M12 10v6"
                />

                <circle
                  cx="12"
                  cy="7"
                  r="0.8"
                  fill="currentColor"
                  stroke="none"
                />

              </svg>

            </div>

            <div>

              <p>
                Akses pengguna diberikan oleh Administrator Divisi TJSL.
              </p>

              <p>
                Jika belum memiliki akun, silakan hubungi Admin TJSL.
              </p>

            </div>

          </div>

        </form>

        <div class="login-footer">
          © 2026 PT PLN (Persero). By Ainni Az-Zahra.
        </div>

      </div>

    </main>

  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useToast } from '../composables/useToast'

const router = useRouter()
const authStore = useAuthStore()
const toast = useToast()

const email = ref('')
const password = ref('')
const rememberMe = ref(true)
const showPassword = ref(false)
const isSubmitting = ref(false)
const errorMessage = ref('')

async function handleSubmit() {
  if (isSubmitting.value) return
  errorMessage.value = ''

  if (!email.value.trim()) {
    errorMessage.value = 'Email atau username wajib diisi'
    return
  }

  if (!password.value) {
    errorMessage.value = 'Password wajib diisi'
    return
  }

  isSubmitting.value = true

  try {
    await authStore.login(
      email.value.trim(),
      password.value,
      rememberMe.value
    )

    await router.push({
      name: 'dashboard'
    })
  } catch (err) {
    const status = err?.response?.status
    const serverMessage = err?.response?.data?.message

    if (status === 423) {
      errorMessage.value =
        serverMessage ||
        'Akun sementara terkunci karena terlalu banyak percobaan gagal'
    } else if (status === 429) {
      errorMessage.value =
        serverMessage ||
        'Terlalu banyak percobaan login, coba lagi nanti'
    } else if (status === 403) {
      errorMessage.value =
        serverMessage ||
        'Akun Anda tidak aktif'
    } else if (status === 401 || status === 400) {
      errorMessage.value =
        serverMessage ||
        'Email atau password salah'
    } else {
      errorMessage.value =
        serverMessage ||
        'Tidak bisa terhubung ke server, coba lagi sebentar'
    }
  } finally {
    isSubmitting.value = false
  }
}

function handleForgotPassword() {
  toast.error(
    'Fitur reset password belum tersedia. Hubungi Admin untuk bantuan.'
  )
}
</script>

<style scoped>

* {
  box-sizing: border-box;
}

.auth-page {

  position: relative;

  width: 100vw;
  height: 100vh;

  min-width: 100vw;
  min-height: 100vh;

  overflow: hidden;

  background: #0E5F48;

  font-family:
    Inter,
    "Segoe UI",
    Arial,
    sans-serif;
}

.background-image {

  position: fixed;

  top: 0;
  left: 0;

  width: 100vw;
  height: 100vh;

  min-width: 100%;
  min-height: 100%;

  object-fit: fill;

  object-position: center;

  display: block;

  z-index: 0;
}

.background-overlay {

  position: fixed;

  top: 0;
  left: 0;

  width: 100vw;
  height: 100vh;

  z-index: 1;

  pointer-events: none;

  background:

    linear-gradient(
      90deg,

      rgba(6, 60, 43, 0.94) 0%,

      rgba(6, 60, 43, 0.85) 20%,

      rgba(6, 60, 43, 0.62) 42%,

      rgba(6, 60, 43, 0.32) 64%,

      rgba(6, 60, 43, 0.08) 100%
    );
}

.left-content {

  position: relative;

  z-index: 3;

  width: 57%;

  height: 100vh;

  min-height: 100vh;

  padding:
    42px
    clamp(35px, 5vw, 72px)
    30px;

  display: flex;

  flex-direction: column;

  align-items: flex-start;

  color: #ffffff;
}

.dashboard-badge {

  min-width: 255px;

  height: 56px;

  padding:
    0
    30px;

  display: inline-flex;

  align-items: center;

  justify-content: center;

  border:
    1px solid
    rgba(255, 208, 0, 0.85);

  border-radius: 999px;

  background:
    rgba(5, 47, 77, 0.34);

  backdrop-filter: blur(12px);

  -webkit-backdrop-filter: blur(12px);

  box-shadow:

    inset
    0
    1px
    0
    rgba(255, 255, 255, 0.10),

    0
    8px
    25px
    rgba(0, 0, 0, 0.12);
}

.dashboard-badge span {

  color: #ffd000;

  font-size: 17px;

  font-weight: 800;

  letter-spacing: 0.15em;

  white-space: nowrap;
}

.intro-content {

  width: 100%;

  max-width: 600px;

  margin-top: 62px;
}

.eyebrow {

  margin-bottom: 13px;

  color: #ffd000;

  font-size: 13px;

  font-weight: 800;

  letter-spacing: 0.10em;

  text-transform: uppercase;
}

.intro-content h1 {

  margin:
    0
    0
    20px;

  color: #ffffff;

  font-size:
    clamp(
      40px,
      4.2vw,
      58px
    );

  font-weight: 800;

  line-height: 1.07;

  letter-spacing: -1.7px;

  text-shadow:
    0
    4px
    15px
    rgba(0, 0, 0, 0.25);
}

.intro-description {

  max-width: 560px;

  margin: 0;

  color:
    rgba(255, 255, 255, 0.86);

  font-size: 14px;

  line-height: 1.75;

  text-shadow:
    0
    2px
    8px
    rgba(0, 0, 0, 0.18);
}

.benefits {

  width: 100%;

  max-width: 810px;

  margin-top: auto;

  margin-bottom: 80px;

  display: grid;

  grid-template-columns:
    repeat(3, 1fr);

  gap: 14px;
}

.benefit {

  min-height: 105px;

  padding:
    16px
    15px;

  display: flex;

  align-items: center;

  gap: 13px;

  border:
    1px solid
    rgba(169, 227, 200, 0.43);

  border-radius: 16px;

  background:
    linear-gradient(
      135deg,
      rgba(44, 182, 125, 0.38),
      rgba(14, 122, 87, 0.24)
    );

  backdrop-filter: blur(13px);

  -webkit-backdrop-filter: blur(13px);

  box-shadow:

    inset
    0
    1px
    0
    rgba(255, 255, 255, 0.13),

    0
    10px
    30px
    rgba(0, 0, 0, 0.14);

  transition:
    transform 0.2s ease,
    border-color 0.2s ease,
    background 0.2s ease;
}

.benefit:hover {

  transform:
    translateY(-3px);

  border-color:
    rgba(169, 227, 200, 0.68);

  background:
    linear-gradient(
      135deg,
      rgba(44, 182, 125, 0.48),
      rgba(14, 122, 87, 0.34)
    );
}

.benefit-icon {

  width: 50px;
  height: 50px;

  flex:
    0 0
    50px;

  display: flex;

  align-items: center;

  justify-content: center;

  border-radius: 11px;

  background:
    linear-gradient(
      145deg,
      #22A878,
      #149267
    );

  color: #ffffff;

  box-shadow:
    0
    7px
    20px
    rgba(44, 182, 125, 0.25);
}

.benefit-icon svg {

  width: 27px;
  height: 27px;
}

.benefit-text {

  min-width: 0;

  display: flex;

  flex-direction: column;

  gap: 5px;
}

.benefit-text strong {

  color: #ffffff;

  font-size: 15px;

  font-weight: 750;

  line-height: 1.25;
}

.benefit-text small {

  color:
    rgba(255, 255, 255, 0.76);

  font-size: 9px;

  line-height: 1.45;
}

.left-footer {

  position: absolute;

  left:
    clamp(35px, 5vw, 72px);

  bottom: 22px;

  color:
    rgba(255, 255, 255, 0.70);

  font-size: 10px;
}

.login-area {

  position: absolute;

  top: 0;
  right: 0;

  z-index: 5;

  width: 43%;

  height: 100vh;

  min-height: 100vh;

  padding:
    30px
    clamp(30px, 6vw, 85px)
    30px
    20px;

  display: flex;

  align-items: center;

  justify-content: flex-end;
}

.login-card {

  width: min(
    100%,
    455px
  );

  padding:
    34px
    32px
    27px;

  border:
    1px solid
    rgba(255, 255, 255, 0.78);

  border-radius: 21px;

  background:
    rgba(255, 255, 255, 0.95);

  backdrop-filter: blur(18px);

  -webkit-backdrop-filter: blur(18px);

  box-shadow:

    0
    25px
    65px
    rgba(0, 26, 50, 0.30),

    inset
    0
    1px
    0
    rgba(255, 255, 255, 0.95);
}

.login-logo {

  width: 100%;

  margin-bottom: 15px;

  display: flex;

  align-items: center;

  justify-content: center;
}

.login-logo img {

  width: 125px;

  max-height: 75px;

  object-fit: contain;
}

.login-header {

  margin-bottom: 24px;

  text-align: center;
}

.login-header h2 {

  margin:
    0
    0
    7px;

  color: #165B46;

  font-size: 26px;

  font-weight: 800;

  line-height: 1.25;

  letter-spacing: -0.4px;
}

.login-header p {

  margin: 0;

  color: #718ba2;

  font-size: 10px;

  line-height: 1.55;
}

.error-message {

  width: 100%;

  margin-bottom: 15px;

  padding:
    10px
    12px;

  display: flex;

  align-items: center;

  gap: 8px;

  border:
    1px solid
    #ffc9d1;

  border-radius: 9px;

  background: #fff2f4;

  color: #b83245;

  font-size: 9px;

  line-height: 1.5;
}

.error-icon {

  width: 17px;
  height: 17px;

  flex:
    0 0
    17px;

  display: flex;

  align-items: center;

  justify-content: center;

  border-radius: 50%;

  background: #dd4052;

  color: #ffffff;

  font-size: 10px;

  font-weight: 800;
}

.form-group {

  width: 100%;

  margin-bottom: 16px;
}

.form-group label {

  display: block;

  margin-bottom: 7px;

  color: #3F725F;

  font-size: 10px;

  font-weight: 750;
}

.input-container {

  position: relative;

  width: 100%;
}

.input-container input {

  width: 100%;

  height: 45px;

  padding:
    0
    46px
    0
    42px;

  border:
    1px solid
    #cdddea;

  border-radius: 9px;

  outline: none;

  background:
    rgba(245, 250, 253, 0.95);

  color: #365A4D;

  font-family: inherit;

  font-size: 10px;

  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease,
    background 0.18s ease;
}

.input-container input::placeholder {

  color: #91a5b7;
}

.input-container input:focus {

  border-color: #2CB67D;

  background: #ffffff;

  box-shadow:
    0
    0
    0
    3px
    rgba(44, 182, 125, 0.08);
}

.input-container input:disabled {

  background: #edf1f5;

  cursor: not-allowed;
}

.input-icon {

  position: absolute;

  left: 13px;

  top: 50%;

  width: 17px;
  height: 17px;

  display: flex;

  align-items: center;

  justify-content: center;

  color: #6d99bd;

  transform:
    translateY(-50%);

  pointer-events: none;

  z-index: 2;
}

.input-icon svg {

  width: 100%;
  height: 100%;
}

.password-toggle {

  position: absolute;

  top: 0;
  right: 0;

  width: 43px;
  height: 45px;

  padding: 0;

  display: flex;

  align-items: center;

  justify-content: center;

  border: 0;

  border-left:
    1px solid
    #d7e1e9;

  border-radius:
    0
    9px
    9px
    0;

  background:
    rgba(239, 245, 250, 0.95);

  color: #0E6E50;

  cursor: pointer;
}

.password-toggle:hover {

  background: #e6f0f7;
}

.password-toggle svg {

  width: 18px;
  height: 18px;
}

.login-options {

  width: 100%;

  margin:
    2px
    0
    20px;

  display: flex;

  align-items: center;

  justify-content: space-between;
}

.remember-me {

  display: flex;

  align-items: center;

  gap: 7px;

  color: #647e95;

  font-size: 9px;

  cursor: pointer;
}

.remember-me input {

  width: 14px;
  height: 14px;

  margin: 0;

  accent-color: #149267;

  cursor: pointer;
}

.forgot-password {

  padding: 0;

  border: 0;

  background: transparent;

  color: #149267;

  font-family: inherit;

  font-size: 9px;

  font-weight: 700;

  cursor: pointer;
}

.forgot-password:hover {

  text-decoration: underline;
}

.login-button {

  width: 100%;

  height: 45px;

  display: flex;

  align-items: center;

  justify-content: center;

  gap: 8px;

  border: 0;

  border-radius: 9px;

  background:
    linear-gradient(
      135deg,
      #0E7A57,
      #0B6B4A
    );

  color: #ffffff;

  font-family: inherit;

  font-size: 11px;

  font-weight: 800;

  cursor: pointer;

  box-shadow:
    0
    8px
    20px
    rgba(44, 182, 125, 0.20);

  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.login-button:hover {

  transform:
    translateY(-1px);

  box-shadow:
    0
    11px
    24px
    rgba(44, 182, 125, 0.27);
}

.login-button:active {

  transform:
    translateY(0);
}

.login-button:disabled {

  opacity: 0.65;

  cursor: not-allowed;

  transform: none;
}

.login-button svg {

  width: 17px;
  height: 17px;
}

.login-information {

  margin-top: 19px;

  padding-top: 15px;

  border-top:
    1px solid
    #e3e9ee;

  display: flex;

  align-items: flex-start;

  justify-content: center;

  gap: 7px;

  color: #7b91a4;

  text-align: left;
}

.information-icon {

  width: 17px;
  height: 17px;

  flex:
    0 0
    17px;

  color: #216695;
}

.information-icon svg {

  width: 100%;
  height: 100%;
}

.login-information p {

  margin: 0;

  font-size: 8px;

  line-height: 1.65;
}

.login-footer {

  margin-top: 20px;

  padding-top: 13px;

  border-top:
    1px solid
    #e8edf1;

  color: #9aa8b5;

  font-size: 7px;

  line-height: 1.4;

  text-align: center;
}

@media (min-width: 1400px) {

  .left-content {

    width: 57%;

    padding-left: 55px;
  }

  .login-area {

    width: 43%;

    padding-right: 70px;
  }

  .login-card {

    width: 455px;
  }

}

@media (min-width: 1100px) and (max-width: 1399px) {

  .left-content {

    width: 55%;

    padding:
      30px
      40px
      30px;
  }

  .login-area {

    width: 45%;

    padding:
      25px
      35px
      25px
      15px;
  }

  .dashboard-badge {

    min-width: 225px;

    height: 50px;
  }

  .dashboard-badge span {

    font-size: 15px;
  }

  .intro-content {

    margin-top: 48px;
  }

  .intro-content h1 {

    font-size: 43px;
  }

  .intro-description {

    font-size: 12px;
  }

  .benefits {

    margin-bottom: 65px;

    gap: 10px;
  }

  .benefit {

    min-height: 90px;

    padding: 12px;
  }

  .benefit-icon {

    width: 43px;
    height: 43px;

    flex-basis: 43px;
  }

  .benefit-icon svg {

    width: 23px;
    height: 23px;
  }

  .benefit-text strong {

    font-size: 12px;
  }

  .benefit-text small {

    font-size: 8px;
  }

  .login-card {

    padding:
      29px
      27px
      24px;
  }

}

@media (min-width: 768px) and (max-width: 1099px) {

  .left-content {

    width: 52%;

    padding:
      25px
      25px
      25px;
  }

  .login-area {

    width: 48%;

    padding:
      20px
      20px
      20px
      10px;
  }

  .dashboard-badge {

    min-width: 190px;

    height: 43px;

    padding:
      0
      18px;
  }

  .dashboard-badge span {

    font-size: 11px;
  }

  .intro-content {

    margin-top: 35px;
  }

  .eyebrow {

    font-size: 9px;
  }

  .intro-content h1 {

    font-size: 30px;
  }

  .intro-description {

    font-size: 9px;
  }

  .benefits {

    margin-bottom: 55px;

    gap: 7px;
  }

  .benefit {

    min-height: 76px;

    padding: 8px;

    gap: 7px;

    border-radius: 11px;
  }

  .benefit-icon {

    width: 35px;
    height: 35px;

    flex-basis: 35px;
  }

  .benefit-icon svg {

    width: 19px;
    height: 19px;
  }

  .benefit-text strong {

    font-size: 9px;
  }

  .benefit-text small {

    font-size: 6.5px;
  }

  .login-card {

    padding:
      24px
      20px
      20px;

    border-radius: 16px;
  }

  .login-logo img {

    width: 100px;
  }

  .login-header h2 {

    font-size: 20px;
  }

}

@media (max-width: 767px) {

  .auth-page {

    width: 100vw;

    min-height: 100vh;

    height: auto;

    overflow-y: auto;

    overflow-x: hidden;
  }

  .background-image {

    position: fixed;

    top: 0;
    left: 0;

    width: 100vw;
    height: 100vh;

    object-fit: cover;

    object-position: center center;
  }

  .background-overlay {

    position: fixed;

    width: 100vw;
    height: 100vh;

    background:

      linear-gradient(
        180deg,
        rgba(2, 35, 64, 0.60) 0%,
        rgba(2, 35, 64, 0.74) 45%,
        rgba(2, 35, 64, 0.91) 100%
      );
  }

  .left-content {

    display: none;
  }

  .login-area {

    position: relative;

    top: auto;
    right: auto;

    width: 100%;

    height: auto;

    min-height: 100vh;

    padding:
      20px
      14px;

    display: flex;

    align-items: center;

    justify-content: center;
  }

  .login-card {

    width: 100%;

    max-width: 430px;

    padding:
      27px
      21px
      22px;

    border-radius: 17px;
  }

  .login-logo {

    margin-bottom: 13px;
  }

  .login-logo img {

    width: 110px;
  }

  .login-header {

    margin-bottom: 22px;
  }

  .login-header h2 {

    font-size: 21px;
  }

  .login-header p {

    font-size: 9px;
  }

  .input-container input {

    height: 44px;
  }

  .password-toggle {

    height: 44px;
  }

  .login-button {

    height: 44px;
  }

}

@media (max-width: 400px) {

  .login-area {

    padding:
      15px
      10px;
  }

  .login-card {

    padding:
      23px
      17px
      20px;
  }

  .login-logo img {

    width: 100px;
  }

  .login-header h2 {

    font-size: 20px;
  }

  .login-information p {

    font-size: 7.5px;
  }

}

</style>
