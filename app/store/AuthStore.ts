import { create } from 'zustand'

export const CUSTOMER_ONLY_LOGIN_ERROR =
    "Chỉ tài khoản khách hàng mới được phép đăng nhập vào hệ thống này.";

export const normalizeRole = (role: unknown): string | null => {
    if (typeof role === "string") {
        const trimmed = role.trim();
        return trimmed.length > 0 ? trimmed : null;
    }

    if (typeof role === "object" && role !== null && "name" in role) {
        const name = (role as { name?: unknown }).name;
        if (typeof name === "string") {
            const trimmed = name.trim();
            return trimmed.length > 0 ? trimmed : null;
        }
    }

    return null;
};

export const isCustomerRole = (role: unknown): boolean => {
    const normalized = normalizeRole(role);
    return normalized !== null && normalized.toUpperCase() === "USER";
};

export type User = {
    id: number
    email: string,
    full_name: string,
    phone_number: string | null,
    date_of_birth?: string | null,
    gender?: string | null,
    avatar: string | null
    roleId: number
    role: string
}

type AuthStore = {
    token: string | null
    user: User | null
    setLogin: (token: string, user: User) => void
    updateUser: (user: Partial<User>) => void
    setLogout: () => void
}
const getinitialUser = () => {
    if (typeof window === "undefined") {
        return {
            token: null,
            user: null
        };
    }
    try {
        const token = localStorage.getItem("token");
        const user = localStorage.getItem("user");
        const parsedUser: unknown = user ? JSON.parse(user) : null;

        if (parsedUser !== null) {
            const role =
                typeof parsedUser === "object" && "role" in parsedUser
                    ? (parsedUser as { role?: unknown }).role
                    : undefined;

            if (!isCustomerRole(role)) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
                return {
                    token: null,
                    user: null
                };
            }
        }

        return {
            token: token || null,
            user: parsedUser as User | null
        };
    } catch {
        return {
            token: null,
            user: null
        };
    }
};

const initialUser = getinitialUser();

export const userStore = create<AuthStore>()((set) => ({
    token: initialUser.token,
    user: initialUser.user,
    setLogin: (token: string, user: User) => {
        const normalizedRole = normalizeRole(user?.role);
        if (!normalizedRole || !isCustomerRole(normalizedRole)) {
            if (typeof window !== "undefined") {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
            }
            set({
                token: null,
                user: null
            });
            return;
        }

        const normalizedUser: User = {
            ...user,
            role: normalizedRole,
        };

        if (typeof window !== "undefined") {
            localStorage.setItem("token", token);
            localStorage.setItem("user", JSON.stringify(normalizedUser));
        }

        set({
            token,
            user: normalizedUser
        });
    },
    updateUser: (userUpdate: Partial<User>) => {
        set((state) => {
            if (!state.user) return state;

            const user = { ...state.user, ...userUpdate };
            localStorage.setItem("user", JSON.stringify(user));
            return { user };
        });
    },
    setLogout() {
        if (typeof window !== "undefined") {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
        }
        set({
            token: null,
            user: null
        });
    },
}));
