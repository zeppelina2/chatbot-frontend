import axios from "axios";
import { defineStore } from "pinia";

import { apiUser, apiLogout } from "@/api/auth";

interface AuthUser {
  user_id: string;
  username: string;
}

export const useAuthStore = defineStore("auth", {
  state: () => ({
    user: null as AuthUser | null,
    sessionVersion: 0,
  }),

  actions: {
    async loadUser() {
      const { data } = await apiUser();
      this.user = data;
    },

    async logout() {
      try {
        await apiLogout();
        this.sessionVersion += 1;
        this.user = null;
      } catch (error) {
        if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
      }
      this.user = null;
    },

    captureSession(): () => boolean {
      const version = this.sessionVersion;

      return () => this.sessionVersion === version;
    },
  },
});
