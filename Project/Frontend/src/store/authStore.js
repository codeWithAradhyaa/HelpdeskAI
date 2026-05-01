import { create } from "zustand";
import { persist } from "zustand/middleware";

const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      token: null,
      companyId: null,
      isAuthenticated: false,

      login: (data) => {
        const token =
          data?.token || data?.accessToken || data?.authToken || data?.jwt;
        const user = data?.user;

        if (!token || !user) {
          throw new Error("Authentication response is missing token or user.");
        }

        localStorage.setItem("helpdesk_token", token);
        set({
          user,
          token,
          companyId: user.companyId || data.company?.id,
          isAuthenticated: true,
        });
      },

      logout: () => {
        localStorage.removeItem("helpdesk_token");
        set({
          user: null,
          token: null,
          companyId: null,
          isAuthenticated: false,
        });
      },

      updateUser: (userData) => {
        set((state) => ({
          user: { ...state.user, ...userData },
        }));
      },
    }),
    {
      name: "helpdesk-auth",
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        companyId: state.companyId,
        isAuthenticated: state.isAuthenticated,
      }),
    },
  ),
);

export default useAuthStore;
