import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';

import MainLayout from '../layouts/MainLayout.vue';
import LoginView from '../views/LoginView.vue';
import ChangePasswordView from '../views/ChangePasswordView.vue';
import DashboardView from '../views/DashboardView.vue';
import ProgramListView from '../views/ProgramListView.vue';
import ProgramCreateView from '../views/ProgramCreateView.vue';
import ProgramDetailView from '../views/ProgramDetailView.vue';
import ProgramEditView from '../views/ProgramEditView.vue';
import ProgramDocumentsView from '../views/ProgramDocumentsView.vue';
import MonitoringView from '../views/MonitoringView.vue';
import ReportView from '../views/ReportView.vue';
import UserManagementView from '../views/UserManagementView.vue';
import AuditLogView from '../views/AuditLogView.vue';
import PublicationView from '../views/PublicationView.vue';
import NotFoundView from '../views/NotFoundView.vue';

const routes = [
  {
    path: '/login',
    name: 'login',
    component: LoginView,
    meta: { guestOnly: true },
  },

  {
    path: '/change-password',
    name: 'change-password',
    component: ChangePasswordView,
    meta: { requiresAuth: true },
  },

  {
    path: '/',
    component: MainLayout,
    meta: { requiresAuth: true },

    children: [
      {
        path: '',
        redirect: '/dashboard',
      },

      {
        path: 'dashboard',
        name: 'dashboard',
        component: DashboardView,
      },

      {
        path: 'programs',
        name: 'programs.list',
        component: ProgramListView,
      },

      {
        path: 'programs/create',
        name: 'programs.create',
        component: ProgramCreateView,
        meta: { adminOnly: true },
      },

      {
        path: 'programs/:id',
        name: 'programs.detail',
        component: ProgramDetailView,
        props: true,
      },

      {
        path: 'programs/:id/edit',
        name: 'programs.edit',
        component: ProgramEditView,
        props: true,
        meta: { adminOnly: true },
      },

      {
        path: 'programs/:id/documents',
        name: 'programs.documents',
        component: ProgramDocumentsView,
        props: true,
      },

      {
        path: 'monitoring',
        name: 'monitoring',
        component: MonitoringView,
      },

      {
        path: 'reports',
        name: 'reports',
        component: ReportView,
      },

      {
        path: 'users',
        name: 'users',
        component: UserManagementView,
        meta: { adminOnly: true },
      },

      {
        path: 'audit-log',
        name: 'audit-log',
        component: AuditLogView,
        meta: { adminOnly: true },
      },

     {
        path: 'publications',
        name: 'publications',
        component: PublicationView,
      },
    ],
  },

  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: NotFoundView,
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,

  scrollBehavior() {
    return {
      top: 0,
    };
  },
});

router.beforeEach((to, from, next) => {
  const authStore = useAuthStore();

  if (to.meta.guestOnly && authStore.isLoggedIn) {
    return next({
      name: 'dashboard',
    });
  }

  if (to.meta.requiresAuth && !authStore.isLoggedIn) {
    return next({
      name: 'login',
    });
  }

  if (
    authStore.isLoggedIn &&
    authStore.user?.mustChangePassword &&
    to.name !== 'change-password'
  ) {
    return next({
      name: 'change-password',
    });
  }

  if (to.meta.adminOnly && !authStore.isAdmin) {
    return next({
      name: 'dashboard',
    });
  }

  next();
});

export default router;