import { defineStore } from 'pinia';
import authService from '../services/auth.service';
import tokenStorage from '../utils/tokenStorage';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: tokenStorage.loadToken(),
    user: tokenStorage.loadUser(),
  }),

  getters: {
    isLoggedIn: (state) => !!state.token,
    isAdmin: (state) => state.user?.role === 'ADMIN',
  },

  actions: {
    async login(email, password, persist = true) {
      const response = await authService.login(email, password);
      const { token, user } = response.data.data;

      this.token = token;
      this.user = user;
      tokenStorage.save(token, user, persist);

      return user;
    },

    logout() {
      this.token = null;
      this.user = null;
      tokenStorage.clear();
    },

    async changePassword(currentPassword, newPassword) {
      const response = await authService.changePassword(currentPassword, newPassword);
      const { token, user } = response.data.data;
      this.token = token;
      this.user = user;
      tokenStorage.save(token, user, !!localStorage.getItem('tjsl_token'));
      return user;
    },

    async fetchCurrentUser() {
      if (!this.token) return null;

      try {
        const response = await authService.getMe();
        this.user = response.data.data;
        tokenStorage.updateUser(this.user);
        return this.user;
      } catch (err) {
        this.logout();
        return null;
      }
    },
  },
});
