import { describe, it, expect, vi, beforeEach } from "vitest";
import { userStore, type User } from "@/app/store/AuthStore";

const makeUser = (overrides: Partial<User> = {}): User => ({
  id: 1,
  email: "customer@example.com",
  full_name: "Nguyen Van A",
  phone_number: "0901234567",
  avatar: null,
  roleId: 3,
  role: "USER",
  ...overrides,
});

describe("AuthStore (userStore)", () => {
  beforeEach(() => {
    localStorage.clear();
    userStore.getState().setLogout();
  });

  it("setLogin stores token and user in state and localStorage for role 'USER'", () => {
    const user = makeUser({ role: "USER" });
    userStore.getState().setLogin("valid-token", user);

    const state = userStore.getState();
    expect(state.token).toBe("valid-token");
    expect(state.user).toEqual(user);
    expect(localStorage.getItem("token")).toBe("valid-token");
    expect(JSON.parse(localStorage.getItem("user") || "null")).toEqual(user);
  });

  it("setLogin accepts lowercase 'user' role and persists session", () => {
    const user = makeUser({ role: "user" });
    userStore.getState().setLogin("lower-token", user);

    const state = userStore.getState();
    expect(state.token).toBe("lower-token");
    expect(state.user?.role).toBe("user");
    expect(localStorage.getItem("token")).toBe("lower-token");
  });

  it("setLogin rejects 'ADMIN' and clears existing state and localStorage", () => {
    userStore.getState().setLogin("existing-token", makeUser({ role: "USER" }));
    expect(localStorage.getItem("token")).toBe("existing-token");

    userStore
      .getState()
      .setLogin("admin-token", makeUser({ roleId: 1, role: "ADMIN" }));

    const state = userStore.getState();
    expect(state.token).toBeNull();
    expect(state.user).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("setLogin rejects 'DOCTOR' and clears existing state and localStorage", () => {
    userStore.getState().setLogin("existing-token", makeUser({ role: "USER" }));

    userStore
      .getState()
      .setLogin("doctor-token", makeUser({ roleId: 2, role: "DOCTOR" }));

    const state = userStore.getState();
    expect(state.token).toBeNull();
    expect(state.user).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("setLogout clears token and user from state and localStorage", () => {
    userStore.getState().setLogin("valid-token", makeUser());
    userStore.getState().setLogout();

    const state = userStore.getState();
    expect(state.token).toBeNull();
    expect(state.user).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("updateUser merges partial fields and persists updated user to localStorage", () => {
    const user = makeUser();
    userStore.getState().setLogin("valid-token", user);

    userStore.getState().updateUser({
      full_name: "Tran Thi B",
      phone_number: "0987654321",
    });

    const state = userStore.getState();
    expect(state.user).toEqual({
      ...user,
      full_name: "Tran Thi B",
      phone_number: "0987654321",
    });
    expect(JSON.parse(localStorage.getItem("user") || "null")).toEqual(
      state.user
    );
  });

  it("updateUser does nothing when user is null", () => {
    userStore.getState().updateUser({ full_name: "Ghost" });
    expect(userStore.getState().user).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });
});

describe("AuthStore hydration from localStorage", () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
  });

  it("hydrates a valid USER session from localStorage", async () => {
    const storedUser = makeUser({ role: "USER" });
    localStorage.setItem("token", "persisted-token");
    localStorage.setItem("user", JSON.stringify(storedUser));

    const { userStore: freshStore } = await import("@/app/store/AuthStore");

    expect(freshStore.getState().token).toBe("persisted-token");
    expect(freshStore.getState().user).toEqual(storedUser);
  });

  it("clears stale ADMIN session from localStorage during hydration", async () => {
    localStorage.setItem("token", "stale-admin-token");
    localStorage.setItem(
      "user",
      JSON.stringify(makeUser({ roleId: 1, role: "ADMIN" }))
    );

    const { userStore: freshStore } = await import("@/app/store/AuthStore");

    expect(freshStore.getState().token).toBeNull();
    expect(freshStore.getState().user).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("clears stale DOCTOR session from localStorage during hydration", async () => {
    localStorage.setItem("token", "stale-doctor-token");
    localStorage.setItem(
      "user",
      JSON.stringify(makeUser({ roleId: 2, role: "DOCTOR" }))
    );

    const { userStore: freshStore } = await import("@/app/store/AuthStore");

    expect(freshStore.getState().token).toBeNull();
    expect(freshStore.getState().user).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
  });

  it("handles corrupted JSON in localStorage gracefully", async () => {
    localStorage.setItem("token", "broken-token");
    localStorage.setItem("user", "{not-valid-json");

    const { userStore: freshStore } = await import("@/app/store/AuthStore");

    expect(freshStore.getState().token).toBeNull();
    expect(freshStore.getState().user).toBeNull();
  });
});
