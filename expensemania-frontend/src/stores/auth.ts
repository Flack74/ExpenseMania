import { create } from "zustand";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";

type AuthState = {
  user: User | null;
  loading: boolean;
  hydrationError: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: { email: string; password: string; name?: string; currencyPreference: string; timezone: string }) => Promise<void>;
  logout: () => Promise<void>;
  clearSession: () => void;
  hydrate: () => Promise<void>;
  updateUser: (user: User) => void;
};

let generation = 0;
let hydration: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null, loading: true, hydrationError: null,
  login: async (email, password) => {
    const turn = ++generation;
    const { user } = await api.login(email, password);
    if (turn === generation) set({ user, loading: false, hydrationError: null });
  },
  register: async (payload) => {
    const turn = ++generation;
    const { user } = await api.signup(payload.email, payload.password, payload.name, {currencyPreference:payload.currencyPreference, timezone:payload.timezone});
    if (turn === generation) set({ user, loading: false, hydrationError: null });
  },
  logout: async () => {
    const turn = ++generation;
    await api.logout();
    if (turn === generation) set({ user: null, loading: false, hydrationError: null });
  },
  clearSession: () => { generation++; set({ user: null, loading: false, hydrationError: null }); },
  hydrate: () => {
    if (hydration) return hydration;
    const turn = generation;
    set({ loading: true, hydrationError: null });
    hydration = (async () => {
      try {
        const user = await api.me();
        if (turn === generation) set({ user, loading: false, hydrationError: null });
      } catch (error) {
        if (turn !== generation) return;
        if (typeof error === "object" && error !== null && "status" in error && error.status === 401) {
          set({ user: null, loading: false, hydrationError: null });
        } else {
          // A sleeping server or broken connection is not an expired session.
          set({ loading: false, hydrationError: "We couldn't reach your workspace. The server may be waking up. Try again shortly." });
        }
      } finally { hydration = null; }
    })();
    return hydration;
  },
  updateUser: (user) => { if (get().user?.id === user.id) set({ user }); },
}));
