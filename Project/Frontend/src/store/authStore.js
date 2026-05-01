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
        localStorage.setItem("helpdesk_token", data.token);
        set({
          user: data.user,
          token: data.token,
          companyId: data.user.companyId || data.company?.id,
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
