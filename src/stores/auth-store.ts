import axios from "axios";
import { ref } from "vue";
import { defineStore } from "pinia";

import { apiUser, apiLogout } from "@/api/auth";

interface AuthUser {
  user_id: string;
  username: string;
}

type SessionStatusType = "checking" | "guest" | "authenticated" | "error";

export const useAuthStore = defineStore("auth", () => {
  const user = ref<AuthUser | null>(null);
  const sessionVersion = ref(0);
  const sessionStatus = ref<SessionStatusType>("guest");

  const loadUser = async() => {
    const { data } = await apiUser();
    user.value = data;
  };

  const logout = async() => {
    try {
      await apiLogout();
      sessionVersion.value += 1;
      sessionStatus.value = "guest";
    } catch (error) {
      if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
    }

    user.value = null;
  };

  const captureSession = (): () => boolean => {
    const version = sessionVersion.value;

    return () => sessionVersion.value === version;
  };

  return {
    user,
    sessionVersion,
    sessionStatus,
    loadUser,
    logout,
    captureSession
  }
});
