import { describe, it, expect, vi, beforeEach } from "vitest";
import api from "@/app/lib/api.clients";
import {
  login,
  getMyProfile,
  updateMyProfile,
  CUSTOMER_ONLY_LOGIN_ERROR,
  isCustomerRole,
  normalizeRole,
} from "@/app/lib/auth.api";

vi.mock("@/app/lib/api.clients", () => ({
  default: {
    post: vi.fn(),
    get: vi.fn(),
    put: vi.fn(),
  },
}));

const mockedApi = vi.mocked(api);

const baseUser = {
  id: 1,
  email: "customer@example.com",
  full_name: "Nguyen Van A",
  phone_number: "0901234567",
  avatar: null,
  roleId: 3,
};

describe("auth role helpers", () => {
  it("normalizes string and object roles", () => {
    expect(normalizeRole("USER")).toBe("USER");
    expect(normalizeRole("  user  ")).toBe("user");
    expect(normalizeRole({ name: "USER" })).toBe("USER");
    expect(normalizeRole({ name: "  doctor " })).toBe("doctor");
    expect(normalizeRole("")).toBeNull();
    expect(normalizeRole("   ")).toBeNull();
    expect(normalizeRole({ name: "" })).toBeNull();
    expect(normalizeRole(null)).toBeNull();
    expect(normalizeRole(undefined)).toBeNull();
  });

  it("identifies only USER (case-insensitive) as customer role", () => {
    expect(isCustomerRole("USER")).toBe(true);
    expect(isCustomerRole("user")).toBe(true);
    expect(isCustomerRole("  User  ")).toBe(true);
    expect(isCustomerRole({ name: "USER" })).toBe(true);
    expect(isCustomerRole({ name: "user" })).toBe(true);

    expect(isCustomerRole("ADMIN")).toBe(false);
    expect(isCustomerRole("DOCTOR")).toBe(false);
    expect(isCustomerRole({ name: "ADMIN" })).toBe(false);
    expect(isCustomerRole({ name: "DOCTOR" })).toBe(false);
    expect(isCustomerRole("STAFF")).toBe(false);
    expect(isCustomerRole("")).toBe(false);
    expect(isCustomerRole(null)).toBe(false);
    expect(isCustomerRole(undefined)).toBe(false);
  });
});

describe("auth.api login()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("succeeds for role 'USER' in wrapped API response", async () => {
    mockedApi.post.mockResolvedValueOnce({
      data: {
        status: "success",
        data: {
          access_token: "token-user-123",
          user: { ...baseUser, role: "USER" },
        },
      },
    });

    const result = await login({
      email: "customer@example.com",
      password: "password123",
    });

    expect(mockedApi.post).toHaveBeenCalledWith("/login", {
      email: "customer@example.com",
      password: "password123",
    });
    expect(result).toEqual({
      access_token: "token-user-123",
      user: { ...baseUser, role: "USER" },
    });
  });

  it("succeeds for lowercase role 'user' in flat API response", async () => {
    mockedApi.post.mockResolvedValueOnce({
      data: {
        access_token: "token-lower-123",
        user: { ...baseUser, role: "user" },
      },
    });

    const result = await login({
      email: "customer@example.com",
      password: "password123",
    });

    expect(result.access_token).toBe("token-lower-123");
    expect(result.user.role).toBe("user");
  });

  it("succeeds for object role { name: 'USER' } and normalizes role to string", async () => {
    mockedApi.post.mockResolvedValueOnce({
      data: {
        status: "success",
        data: {
          access_token: "token-obj-123",
          user: { ...baseUser, role: { name: "USER" } },
        },
      },
    });

    const result = await login({
      email: "customer@example.com",
      password: "password123",
    });

    expect(result.access_token).toBe("token-obj-123");
    expect(result.user.role).toBe("USER");
  });

  it("rejects role 'ADMIN' with customer-only error", async () => {
    mockedApi.post.mockResolvedValueOnce({
      data: {
        status: "success",
        data: {
          access_token: "token-admin",
          user: { ...baseUser, roleId: 1, role: "ADMIN" },
        },
      },
    });

    await expect(
      login({ email: "admin@example.com", password: "password123" })
    ).rejects.toThrow(CUSTOMER_ONLY_LOGIN_ERROR);
  });

  it("rejects role 'DOCTOR' with customer-only error", async () => {
    mockedApi.post.mockResolvedValueOnce({
      data: {
        status: "success",
        data: {
          access_token: "token-doctor",
          user: { ...baseUser, roleId: 2, role: "DOCTOR" },
        },
      },
    });

    await expect(
      login({ email: "doctor@example.com", password: "password123" })
    ).rejects.toThrow(CUSTOMER_ONLY_LOGIN_ERROR);
  });

  it("rejects object role { name: 'ADMIN' } with customer-only error", async () => {
    mockedApi.post.mockResolvedValueOnce({
      data: {
        data: {
          access_token: "token-admin-obj",
          user: { ...baseUser, roleId: 1, role: { name: "ADMIN" } },
        },
      },
    });

    await expect(
      login({ email: "admin@example.com", password: "password123" })
    ).rejects.toThrow(CUSTOMER_ONLY_LOGIN_ERROR);
  });

  it("rejects missing or unknown role with customer-only error", async () => {
    mockedApi.post.mockResolvedValueOnce({
      data: {
        data: {
          access_token: "token-no-role",
          user: { ...baseUser, role: undefined },
        },
      },
    });

    await expect(
      login({ email: "norole@example.com", password: "password123" })
    ).rejects.toThrow(CUSTOMER_ONLY_LOGIN_ERROR);

    mockedApi.post.mockResolvedValueOnce({
      data: {
        data: {
          access_token: "token-staff",
          user: { ...baseUser, role: "STAFF" },
        },
      },
    });

    await expect(
      login({ email: "staff@example.com", password: "password123" })
    ).rejects.toThrow(CUSTOMER_ONLY_LOGIN_ERROR);
  });

  it("rejects malformed response missing access_token or user", async () => {
    mockedApi.post.mockResolvedValueOnce({
      data: {
        data: {
          user: { ...baseUser, role: "USER" },
        },
      },
    });

    await expect(
      login({ email: "customer@example.com", password: "password123" })
    ).rejects.toThrow("Phản hồi đăng nhập không đúng định dạng.");

    mockedApi.post.mockResolvedValueOnce({
      data: {
        data: {
          access_token: "token-only",
        },
      },
    });

    await expect(
      login({ email: "customer@example.com", password: "password123" })
    ).rejects.toThrow("Phản hồi đăng nhập không đúng định dạng.");
  });
});

describe("auth.api getMyProfile() and updateMyProfile()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("getMyProfile normalizes object role { name: 'USER' }", async () => {
    mockedApi.get.mockResolvedValueOnce({
      data: {
        status: "success",
        data: {
          ...baseUser,
          role: { name: "USER" },
        },
      },
    });

    const profile = await getMyProfile();
    expect(mockedApi.get).toHaveBeenCalledWith("/me");
    expect(profile.role).toBe("USER");
    expect(profile.email).toBe("customer@example.com");
  });

  it("getMyProfile preserves string role and throws on malformed response", async () => {
    mockedApi.get.mockResolvedValueOnce({
      data: {
        status: "success",
        data: {
          ...baseUser,
          role: "USER",
        },
      },
    });

    const profile = await getMyProfile();
    expect(profile.role).toBe("USER");

    mockedApi.get.mockResolvedValueOnce({ data: {} });
    await expect(getMyProfile()).rejects.toThrow(
      "Phản hồi hồ sơ cá nhân không đúng định dạng."
    );
  });

  it("updateMyProfile normalizes object role { name: 'USER' } and throws on malformed response", async () => {
    mockedApi.put.mockResolvedValueOnce({
      data: {
        status: "success",
        data: {
          ...baseUser,
          full_name: "Updated Name",
          role: { name: "USER" },
        },
      },
    });

    const updated = await updateMyProfile({ full_name: "Updated Name" });
    expect(mockedApi.put).toHaveBeenCalledWith("/me", {
      full_name: "Updated Name",
    });
    expect(updated.full_name).toBe("Updated Name");
    expect(updated.role).toBe("USER");

    mockedApi.put.mockResolvedValueOnce({ data: {} });
    await expect(updateMyProfile({ full_name: "X" })).rejects.toThrow(
      "Phản hồi cập nhật hồ sơ không đúng định dạng."
    );
  });
});
