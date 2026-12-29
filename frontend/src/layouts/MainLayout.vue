<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const isCollapsed = ref(
  localStorage.getItem('tjsl_sidebar_collapsed') === '1'
)

const isMobileMenuOpen = ref(false)
const showHeaderUserMenu = ref(false)
const showSidebarUserMenu = ref(false)

const headerUserMenuRef = ref(null)
const sidebarUserMenuRef = ref(null)

const showFullSidebar = computed(() => {
  return !isCollapsed.value || isMobileMenuOpen.value
})

function closeAllUserMenus() {
  showHeaderUserMenu.value = false
  showSidebarUserMenu.value = false
}

function toggleHeaderUserMenu() {
  const next = !showHeaderUserMenu.value
  closeAllUserMenus()
  showHeaderUserMenu.value = next
}

function toggleSidebarUserMenu() {
  const next = !showSidebarUserMenu.value
  closeAllUserMenus()
  showSidebarUserMenu.value = next
}

function toggleSidebar() {
  isCollapsed.value = !isCollapsed.value
  showSidebarUserMenu.value = false

  localStorage.setItem(
    'tjsl_sidebar_collapsed',
    isCollapsed.value ? '1' : '0'
  )
}

function openMobileMenu() {
  closeAllUserMenus()
  isMobileMenuOpen.value = true
}

function closeMobileMenu() {
  isMobileMenuOpen.value = false
  showSidebarUserMenu.value = false
}

function handleDocumentClick(event) {
  if (
    showHeaderUserMenu.value &&
    headerUserMenuRef.value &&
    !headerUserMenuRef.value.contains(event.target)
  ) {
    showHeaderUserMenu.value = false
  }

  if (
    showSidebarUserMenu.value &&
    sidebarUserMenuRef.value &&
    !sidebarUserMenuRef.value.contains(event.target)
  ) {
    showSidebarUserMenu.value = false
  }
}

function handleKeydown(event) {
  if (event.key === 'Escape') {
    closeAllUserMenus()
  }
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
  document.removeEventListener('keydown', handleKeydown)
})

watch(
  () => route.fullPath,
  () => {
    isMobileMenuOpen.value = false
    closeAllUserMenus()
  }
)

const menuItems = computed(() => {
  return [
    {
      label: 'Dashboard',
      path: '/dashboard',
      icon: 'dashboard'
    },
    {
      label: 'Program TJSL',
      path: '/programs',
      icon: 'program'
    },
    {
      label: 'Monitoring',
      path: '/monitoring',
      icon: 'monitoring'
    },
    {
      label: 'Laporan',
      path: '/reports',
      icon: 'report'
    },
    {
      label: 'Publikasi & Dokumentasi',
      path: '/publications',
      icon: 'publication'
    },
    {
      label: 'Manajemen Pengguna',
      path: '/users',
      icon: 'users',
      adminOnly: true
    },
    {
      label: 'Audit Log',
      path: '/audit-log',
      icon: 'audit',
      adminOnly: true
    }
  ].filter((item) => {
    if (!item.adminOnly) {
      return true
    }

    return (
      authStore.user?.role === 'ADMIN' ||
      authStore.user?.role === 'admin'
    )
  })
})

const userName = computed(() => {
  return (
    authStore.user?.name ||
    authStore.user?.username ||
    'Admin TJSL'
  )
})

const userEmail = computed(() => {
  return (
    authStore.user?.email ||
    'tjsl.uip3bs@gmail.com'
  )
})

const userRole = computed(() => {
  const role = authStore.user?.role

  if (
    role === 'ADMIN' ||
    role === 'admin'
  ) {
    return 'Administrator'
  }

  return 'Pengguna'
})

function getInitials(name) {
  if (!name) {
    return 'AT'
  }

  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  if (words.length === 1) {
    return words[0]
      .substring(0, 2)
      .toUpperCase()
  }

  return (
    words[0][0] +
    words[words.length - 1][0]
  ).toUpperCase()
}

function handleLogout() {
  closeAllUserMenus()
  isMobileMenuOpen.value = false

  authStore.logout()

  router.push('/login')
}

function handleChangePassword() {
  closeAllUserMenus()
  isMobileMenuOpen.value = false

  router.push({
    name: 'change-password'
  })
}
</script>

<template>
  <div
    class="layout"
    :class="{
      'sidebar-is-collapsed': isCollapsed,
      'mobile-menu-open': isMobileMenuOpen
    }"
  >
    <div
      v-if="isMobileMenuOpen"
      class="mobile-backdrop"
      @click="closeMobileMenu"
    ></div>

    <aside class="sidebar">
      <div class="sidebar-brand">
        <div
          v-if="showFullSidebar"
          class="brand-content"
        >
          <div class="brand-logo-box">
            <img
              src="/pln-peduli-logo.png"
              alt="PLN Peduli"
              class="brand-logo"
            />
          </div>

          <div class="brand-text">
            <strong>TJSL</strong>
            <b>DASHBOARD</b>
            <span>Monitoring Program</span>
          </div>

          <button
            type="button"
            class="mobile-close-button"
            aria-label="Tutup menu"
            @click="closeMobileMenu"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M18 6L6 18" />
              <path d="M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div
          v-else
          class="brand-collapsed"
        >
          <div class="brand-logo-box">
            <img
              src="/pln-peduli-logo.png"
              alt="PLN Peduli"
              class="brand-logo"
            />
          </div>
        </div>
      </div>

      <div
        v-if="showFullSidebar"
        class="menu-title"
      >
        MENU
      </div>

      <nav class="sidebar-nav">
        <router-link
          v-for="item in menuItems"
          :key="item.path"
          :to="item.path"
          class="nav-item"
          :class="{
            active:
              route.path === item.path ||
              route.path.startsWith(`${item.path}/`)
          }"
          :title="!showFullSidebar ? item.label : ''"
          @click="closeMobileMenu"
        >
          <span
            v-if="item.icon === 'dashboard'"
            class="nav-icon"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect x="4" y="4" width="6" height="6" rx="1" />
              <rect x="14" y="4" width="6" height="6" rx="1" />
              <rect x="4" y="14" width="6" height="6" rx="1" />
              <rect x="14" y="14" width="6" height="6" rx="1" />
            </svg>
          </span>

          <span
            v-else-if="item.icon === 'program'"
            class="nav-icon"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect x="5" y="3" width="14" height="18" rx="2" />
              <path d="M8 8h8" />
              <path d="M8 12h8" />
              <path d="M8 16h5" />
            </svg>
          </span>

          <span
            v-else-if="item.icon === 'monitoring'"
            class="nav-icon"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M3 12h4l3 7 4-14 3 7h4" />
            </svg>
          </span>

          <span
            v-else-if="item.icon === 'report'"
            class="nav-icon"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M7 20V10" />
              <path d="M12 20V4" />
              <path d="M17 20v-7" />
            </svg>
          </span>

          <span
            v-else-if="item.icon === 'publication'"
            class="nav-icon"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <circle cx="8.5" cy="10" r="1.5" />
              <path d="M21 15l-5-5L5 19" />
            </svg>
          </span>

          <span
            v-else-if="item.icon === 'users'"
            class="nav-icon"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="9" cy="8" r="3" />
              <path d="M3 20a6 6 0 0 1 12 0" />
              <path d="M16 5a3 3 0 0 1 0 6" />
              <path d="M18 14a4 4 0 0 1 3 4" />
            </svg>
          </span>

          <span
            v-else-if="item.icon === 'audit'"
            class="nav-icon"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="12" cy="12" r="8" />
              <path d="M12 8v4l3 2" />
            </svg>
          </span>

          <span
            v-if="showFullSidebar"
            class="nav-label"
          >
            {{ item.label }}
          </span>
        </router-link>
      </nav>

      <div
        v-if="authStore.user && showFullSidebar"
        ref="sidebarUserMenuRef"
        class="sidebar-user"
      >
        <div
          v-if="showSidebarUserMenu"
          class="sidebar-user-dropdown"
        >
          <button
            type="button"
            class="dropdown-item"
            @click="handleChangePassword"
          >
            <span class="dropdown-icon dropdown-icon-green">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                <circle cx="12" cy="15" r="1" />
              </svg>
            </span>

            <span class="dropdown-copy">
              <strong class="green">Ubah Password</strong>
              <small>Perbarui password akun</small>
            </span>
          </button>

          <button
            type="button"
            class="dropdown-item dropdown-danger"
            @click="handleLogout"
          >
            <span class="dropdown-icon">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M10 17l5-5-5-5" />
                <path d="M15 12H3" />
                <path d="M13 4h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6" />
              </svg>
            </span>

            <span class="dropdown-copy">
              <strong>Keluar</strong>
              <small>Keluar dari akun Anda</small>
            </span>
          </button>
        </div>

        <div class="sidebar-user-avatar">
          {{ getInitials(userName) }}
        </div>

        <div class="sidebar-user-info">
          <strong>{{ userName }}</strong>
          <span>{{ userEmail }}</span>
        </div>

        <button
          type="button"
          class="sidebar-more"
          aria-label="Menu akun"
          :aria-expanded="showSidebarUserMenu"
          @click="toggleSidebarUserMenu"
        >
          •••
        </button>
      </div>

      <div class="sidebar-footer">
        <button
          type="button"
          class="collapse-button"
          @click="toggleSidebar"
          :title="isCollapsed ? 'Perluas Menu' : 'Ciutkan Menu'"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            :class="{ rotated: isCollapsed }"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>

          <span v-if="!isCollapsed">Ciutkan Menu</span>
        </button>
      </div>
    </aside>

    <section class="main-area">
      <header class="header-bar">
        <button
          type="button"
          class="mobile-menu"
          aria-label="Buka menu navigasi"
          @click="openMobileMenu"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M3 6h18" />
            <path d="M3 12h18" />
            <path d="M3 18h18" />
          </svg>
        </button>

        <div class="header-spacer"></div>

        <div
          v-if="authStore.user"
          class="header-user"
        >
          <div
            ref="headerUserMenuRef"
            class="user-menu"
          >
            <button
              type="button"
              class="user-trigger"
              :aria-expanded="showHeaderUserMenu"
              @click="toggleHeaderUserMenu"
            >
              <span class="user-avatar">
                {{ getInitials(userName) }}
              </span>

              <span class="user-details">
                <strong>{{ userName }}</strong>
                <small>{{ userRole }}</small>
              </span>

              <svg
                class="user-arrow"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>

            <div
              v-if="showHeaderUserMenu"
              class="user-dropdown"
            >
              <div class="dropdown-profile">
                <div class="dropdown-avatar">
                  {{ getInitials(userName) }}
                </div>

                <div class="dropdown-profile-text">
                  <strong>{{ userName }}</strong>
                  <small>{{ userRole }}</small>
                </div>
              </div>

              <div class="dropdown-line"></div>

              <button
                type="button"
                class="dropdown-item"
                @click="handleChangePassword"
              >
                <span class="dropdown-icon dropdown-icon-green">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <rect x="4" y="10" width="16" height="11" rx="2" />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                    <circle cx="12" cy="15" r="1" />
                  </svg>
                </span>

                <span class="dropdown-copy">
                  <strong class="green">Ubah Password</strong>
                  <small>Perbarui password akun</small>
                </span>
              </button>

              <button
                type="button"
                class="dropdown-item dropdown-danger"
                @click="handleLogout"
              >
                <span class="dropdown-icon">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M10 17l5-5-5-5" />
                    <path d="M15 12H3" />
                    <path d="M13 4h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6" />
                  </svg>
                </span>

                <span class="dropdown-copy">
                  <strong>Keluar</strong>
                  <small>Keluar dari akun Anda</small>
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main class="content">
        <router-view />
      </main>
    </section>
  </div>
</template>

<style scoped>
.layout {
  --sidebar-width: 246px;
  width: 100%;
  min-height: 100vh;
  background: #F5FAF7;
}

.layout.sidebar-is-collapsed {
  --sidebar-width: 78px;
}

.mobile-backdrop {
  display: none;
}

.mobile-close-button {
  display: none;
}

.sidebar {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  width: var(--sidebar-width);
  height: 100vh;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
  color: #165B46;
  background: linear-gradient(180deg, #F0FAF4 0%, #E6F6ED 52%, #F4FBF7 100%);
  border-right: 1px solid #D5EBDD;
  z-index: 10000;
  transition: width 0.22s ease;
}

.sidebar-brand {
  width: 100%;
  height: 70px;
  min-height: 70px;
  display: flex;
  align-items: center;
  box-sizing: border-box;
  padding: 0 16px;
  border-bottom: 1px solid #D5EBDD;
  flex-shrink: 0;
  overflow: hidden;
}

.brand-content {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-logo-box {
  width: 43px;
  height: 43px;
  flex: 0 0 43px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  overflow: hidden;
  background: #ffffff;
  border-radius: 9px;
  box-shadow: 0 2px 7px rgba(0, 0, 0, 0.12);
}

.brand-logo {
  width: 37px;
  height: 37px;
  display: block;
  object-fit: contain;
  background: transparent;
}

.brand-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  line-height: 1;
}

.brand-text strong {
  margin-bottom: 2px;
  color: #2CB67D;
  font-size: 8px;
  line-height: 1;
  font-weight: 800;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.brand-text b {
  color: #165B46;
  font-size: 15px;
  line-height: 1.05;
  font-weight: 800;
  letter-spacing: 0.015em;
  white-space: nowrap;
}

.brand-text span {
  margin-top: 4px;
  color: #78A091;
  font-size: 7.5px;
  line-height: 1;
  font-weight: 500;
  white-space: nowrap;
}

.brand-collapsed {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.menu-title {
  padding: 17px 22px 9px;
  color: #78A091;
  font-size: 10px;
  line-height: 1;
  font-weight: 800;
  letter-spacing: 0.03em;
}

.sidebar-nav {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 6px 12px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.20) transparent;
}

.nav-item {
  min-height: 44px;
  display: flex;
  align-items: center;
  gap: 11px;
  box-sizing: border-box;
  padding: 10px 13px;
  border-radius: 10px;
  color: #3F725F;
  text-decoration: none;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  transition: background 0.18s ease, color 0.18s ease;
}

.nav-item:hover {
  color: #165B46;
  background: #DFF3E8;
}

.nav-item.active {
  color: #165B46;
  font-weight: 700;
  background: #D4F0E1;
  box-shadow: inset 3px 0 0 #2CB67D;
}

.nav-icon {
  width: 19px;
  height: 19px;
  flex: 0 0 19px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-icon svg {
  width: 18px;
  height: 18px;
}

.sidebar-user {
  position: relative;
  margin: 0 12px 10px;
  padding: 10px;
  display: flex;
  align-items: center;
  gap: 9px;
  box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 11px;
  background: rgba(44, 182, 125, 0.08);
}

.sidebar-user-dropdown {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(100% + 8px);
  padding: 8px;
  box-sizing: border-box;
  z-index: 20000;
  background: #ffffff;
  border: 1px solid #dfe7ef;
  border-radius: 14px;
  box-shadow: 0 16px 38px rgba(23, 91, 70, 0.16);
}

.sidebar-user-avatar {
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #f7fbff;
  color: #0E6E50;
  font-size: 10px;
  font-weight: 800;
}

.sidebar-user-info {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sidebar-user-info strong {
  color: #165B46;
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-user-info span {
  color: #5B7F70;
  font-size: 8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-more {
  padding: 4px 6px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #3F725F;
  font-size: 12px;
  letter-spacing: 1px;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.sidebar-more:hover {
  background: rgba(22, 91, 70, 0.1);
  color: #165B46;
}

.sidebar-footer {
  flex-shrink: 0;
  padding: 9px 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.09);
}

.collapse-button {
  width: 100%;
  min-height: 36px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #5B7F70;
  font-size: 10px;
  cursor: pointer;
}

.collapse-button:hover {
  color: #165B46;
  background: #DFF3E8;
}

.collapse-button svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  transition: transform 0.2s ease;
}

.collapse-button svg.rotated {
  transform: rotate(180deg);
}

.main-area {
  width: calc(100% - var(--sidebar-width));
  min-height: 100vh;
  margin-left: var(--sidebar-width);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  background: #F5FAF7;
  transition: margin-left 0.22s ease, width 0.22s ease;
}

.header-bar {
  width: 100%;
  height: 70px;
  min-height: 70px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  box-sizing: border-box;
  padding: 0 28px;
  position: relative;
  z-index: 5000;
  background: #ffffff;
  border-bottom: 1px solid #e4eaf1;
}

.header-spacer {
  flex: 1;
}

.header-user {
  flex-shrink: 0;
  position: relative;
  z-index: 6000;
}

.user-menu {
  position: relative;
  z-index: 7000;
}

.user-trigger {
  min-height: 48px;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 5px 9px;
  box-sizing: border-box;
  border: 1px solid #e1e8f0;
  border-radius: 12px;
  background: #ffffff;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}

.user-trigger:hover {
  background: #F5FBF8;
  border-color: #CFE9DC;
  box-shadow: 0 3px 10px rgba(20, 72, 112, 0.06);
}

.user-avatar {
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #DFF3E8;
  color: #0E6E50;
  font-size: 11px;
  font-weight: 800;
}

.user-details {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}

.user-details strong {
  color: #165B46;
  font-size: 11px;
  font-weight: 700;
}

.user-details small {
  color: #78A091;
  font-size: 9px;
}

.user-arrow {
  width: 14px;
  height: 14px;
  color: #5B7F70;
}

.user-dropdown {
  width: 250px;
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  padding: 10px;
  box-sizing: border-box;
  z-index: 999999;
  background: #ffffff;
  border: 1px solid #dfe7ef;
  border-radius: 14px;
  box-shadow: 0 20px 50px rgba(23, 91, 70, 0.14);
}

.dropdown-profile {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 7px 10px;
}

.dropdown-avatar {
  width: 39px;
  height: 39px;
  flex: 0 0 39px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 11px;
  background: linear-gradient(135deg, #E8F7F0, #D4F0E1);
  color: #0E6E50;
  font-size: 12px;
  font-weight: 800;
}

.dropdown-profile-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.dropdown-profile-text strong {
  color: #20354f;
  font-size: 11px;
  font-weight: 700;
}

.dropdown-profile-text small {
  color: #8998a8;
  font-size: 9px;
}

.dropdown-line {
  height: 1px;
  margin: 0 3px 6px;
  background: #edf1f5;
}

.dropdown-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 8px;
  box-sizing: border-box;
  border: 1px solid transparent;
  border-radius: 10px;
  background: #ffffff;
  text-align: left;
  cursor: pointer;
}

.dropdown-item:hover {
  background: #f7faff;
  border-color: #e5edf6;
}

.dropdown-icon {
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  background: #fff0f1;
  color: #c62839;
}

.dropdown-icon-green {
  background: #E8F7F0;
  color: #0E6E50;
}

.dropdown-icon svg {
  width: 16px;
  height: 16px;
}

.dropdown-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dropdown-copy strong {
  color: #c62839;
  font-size: 11px;
  font-weight: 700;
}

.dropdown-copy strong.green {
  color: #0E6E50;
}

.dropdown-copy small {
  color: #9aa5b3;
  font-size: 9px;
}

.content {
  flex: 1;
  min-width: 0;
  position: relative;
  z-index: 1;
  box-sizing: border-box;
  padding: 28px 30px 36px;
  overflow-x: hidden;
}

.mobile-menu {
  display: none;
  width: 40px;
  height: 40px;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid #e1e8f0;
  border-radius: 10px;
  background: #ffffff;
  color: #165B46;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease;
}

.mobile-menu:hover {
  background: #F0FAF4;
  border-color: #CFE9DC;
}

.mobile-menu svg {
  width: 20px;
  height: 20px;
}

@media (max-width: 900px) {
  .layout {
    --sidebar-width: 78px;
  }

  .sidebar {
    width: 78px;
  }

  .sidebar-brand {
    height: 70px;
    min-height: 70px;
    padding: 0 10px;
  }

  .brand-content {
    justify-content: center;
  }

  .brand-text {
    display: none;
  }

  .brand-logo-box {
    width: 43px;
    height: 43px;
  }

  .brand-logo {
    width: 37px;
    height: 37px;
  }

  .menu-title {
    display: none;
  }

  .nav-item {
    justify-content: center;
    padding: 11px 0;
  }

  .nav-label {
    display: none;
  }

  .sidebar-user {
    display: none;
  }

  .collapse-button {
    justify-content: center;
  }

  .collapse-button span {
    display: none;
  }

  .header-bar {
    padding: 0 20px;
  }

  .content {
    padding: 22px 20px 30px;
  }
}

@media (max-width: 640px) {
  .layout {
    --sidebar-width: 0px;
  }

  .mobile-menu {
    display: inline-flex;
  }

  .mobile-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 9999;
    background: rgba(15, 42, 34, 0.42);
    backdrop-filter: blur(2px);
  }

  .sidebar {
    width: 260px;
    transform: translateX(-100%);
    transition: transform 0.22s ease;
    box-shadow: 0 16px 40px rgba(15, 42, 34, 0.18);
  }

  .layout.mobile-menu-open .sidebar {
    width: 260px;
    transform: translateX(0);
  }

  .sidebar-brand {
    padding: 0 14px 0 16px;
  }

  .brand-content {
    justify-content: flex-start;
  }

  .brand-text {
    display: flex;
    flex: 1;
  }

  .mobile-close-button {
    display: inline-flex;
    width: 32px;
    height: 32px;
    flex: 0 0 32px;
    align-items: center;
    justify-content: center;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: #3F725F;
    cursor: pointer;
  }

  .mobile-close-button:hover {
    background: #DFF3E8;
    color: #165B46;
  }

  .mobile-close-button svg {
    width: 18px;
    height: 18px;
  }

  .menu-title {
    display: block;
  }

  .nav-item {
    justify-content: flex-start;
    padding: 10px 13px;
  }

  .nav-label {
    display: inline;
  }

  .sidebar-user {
    display: flex;
  }

  .sidebar-footer {
    display: none;
  }

  .main-area {
    width: 100%;
    margin-left: 0;
  }

  .header-bar {
    height: 64px;
    min-height: 64px;
    padding: 0 13px;
  }

  .user-details {
    display: none;
  }

  .user-trigger {
    min-height: 42px;
    padding: 4px;
  }

  .user-avatar {
    width: 34px;
    height: 34px;
  }

  .user-dropdown {
    width: 235px;
  }

  .content {
    padding: 18px 14px 25px;
  }
}

@media (max-width: 480px) {
  .header-bar {
    height: 62px;
    min-height: 62px;
  }

  .user-dropdown {
    width: 225px;
  }
}
</style>
