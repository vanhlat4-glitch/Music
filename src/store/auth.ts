import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AuthUser { name: string; email: string }
interface StoredUser extends AuthUser { password: string }
type Result = { ok: boolean; error?: string };

interface AuthState {
  user: AuthUser | null;
  users: StoredUser[];
  register: (name: string, email: string, password: string) => Result;
  login: (email: string, password: string) => Result;
  logout: () => void;
}

const norm = (e: string) => e.trim().toLowerCase();

// GIẢ LẬP cho bài tập lớp: mật khẩu lưu dạng thô trong localStorage, chỉ so khớp cục bộ.
// Tuyệt đối không dùng cách này cho hệ thống thật (cần băm + máy chủ).
export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      users: [],
      register: (name, email, password) => {
        const e = norm(email);
        if (get().users.some((u) => u.email === e)) {
          return { ok: false, error: 'Email đã được đăng ký' };
        }
        const user = { name: name.trim(), email: e };
        set({ users: [...get().users, { ...user, password }], user });
        return { ok: true };
      },
      login: (email, password) => {
        const e = norm(email);
        const found = get().users.find((u) => u.email === e && u.password === password);
        if (!found) return { ok: false, error: 'Email hoặc mật khẩu không đúng' };
        set({ user: { name: found.name, email: found.email } });
        return { ok: true };
      },
      logout: () => set({ user: null }),
    }),
    {
      name: 'matb-auth',
      skipHydration: true,
      partialize: (s) => ({ user: s.user, users: s.users }),
    },
  ),
);
