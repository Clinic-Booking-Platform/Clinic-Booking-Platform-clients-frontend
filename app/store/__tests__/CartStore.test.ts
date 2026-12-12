import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Package } from "../../types/Clinic";
import * as clinicApi from "../../lib/clinic.api";
import { useCartStore } from "../CartStore";

vi.mock("../../lib/clinic.api", () => ({
  getCart: vi.fn(),
  addToCartAPI: vi.fn(),
  updateCartQuantityAPI: vi.fn(),
  deleteCartItemAPI: vi.fn(),
}));

const mockedGetCart = vi.mocked(clinicApi.getCart);
const mockedAddToCartAPI = vi.mocked(clinicApi.addToCartAPI);
const mockedUpdateCartQuantityAPI = vi.mocked(clinicApi.updateCartQuantityAPI);
const mockedDeleteCartItemAPI = vi.mocked(clinicApi.deleteCartItemAPI);

const pkgA: Package = {
  id: 1,
  name: "Gói khám tổng quát",
  price: 500000,
  discount_price: 400000,
};

const pkgB: Package = {
  id: 2,
  name: "Gói khám tim mạch",
  price: 750000,
  discount_price: null,
};

describe("CartStore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useCartStore.setState({
      items: [],
      isCartOpen: false,
      isAppointmentModalOpen: false,
      selectedPackage: null,
      loading: false,
    });
  });

  it("toggles cart drawer and appointment modal state", () => {
    const store = useCartStore.getState();

    store.openCart();
    expect(useCartStore.getState().isCartOpen).toBe(true);

    store.toggleCart();
    expect(useCartStore.getState().isCartOpen).toBe(false);

    store.openCart();
    store.closeCart();
    expect(useCartStore.getState().isCartOpen).toBe(false);

    store.openCart();
    store.openAppointmentModal(pkgA);
    expect(useCartStore.getState().isAppointmentModalOpen).toBe(true);
    expect(useCartStore.getState().selectedPackage).toEqual(pkgA);
    expect(useCartStore.getState().isCartOpen).toBe(false);

    store.closeAppointmentModal();
    expect(useCartStore.getState().isAppointmentModalOpen).toBe(false);
  });

  it("rejects addItem when user is not logged in", async () => {
    const added = await useCartStore.getState().addItem(pkgA, 1);

    expect(added).toBe(false);
    expect(useCartStore.getState().items).toHaveLength(0);
    expect(localStorage.getItem("medicare_cart")).toBeNull();
    expect(mockedAddToCartAPI).not.toHaveBeenCalled();
  });

  it("adds items, merges quantities, persists to localStorage, and calls backend", async () => {
    localStorage.setItem("token", "user-jwt");
    mockedAddToCartAPI.mockResolvedValue(undefined as never);

    const added1 = await useCartStore.getState().addItem(pkgA, 1);
    expect(added1).toBe(true);
    expect(useCartStore.getState().items).toHaveLength(1);
    expect(useCartStore.getState().items[0].price).toBe(400000);
    expect(useCartStore.getState().isCartOpen).toBe(true);

    const added2 = await useCartStore.getState().addItem(pkgA, 2);
    expect(added2).toBe(true);
    expect(useCartStore.getState().items).toHaveLength(1);
    expect(useCartStore.getState().items[0].quantity).toBe(3);

    await useCartStore.getState().addItem(pkgB, 1);
    expect(useCartStore.getState().items).toHaveLength(2);
    expect(useCartStore.getState().getTotalItems()).toBe(4);
    expect(useCartStore.getState().getTotalAmount()).toBe(3 * 400000 + 750000);

    const persisted = JSON.parse(localStorage.getItem("medicare_cart") || "[]");
    expect(persisted).toHaveLength(2);
    expect(mockedAddToCartAPI).toHaveBeenCalledWith(1, 1);
    expect(mockedAddToCartAPI).toHaveBeenCalledWith(1, 2);
    expect(mockedAddToCartAPI).toHaveBeenCalledWith(2, 1);
  });

  it("updates quantity with minimum clamp of 1 and persists", async () => {
    localStorage.setItem("token", "user-jwt");
    mockedAddToCartAPI.mockResolvedValue(undefined as never);
    mockedUpdateCartQuantityAPI.mockResolvedValue(undefined as never);

    await useCartStore.getState().addItem(pkgA, 2);
    await useCartStore.getState().updateQuantity(pkgA.id, 5);
    expect(useCartStore.getState().items[0].quantity).toBe(5);
    expect(mockedUpdateCartQuantityAPI).toHaveBeenCalledWith(pkgA.id, 5);

    await useCartStore.getState().updateQuantity(pkgA.id, 0);
    expect(useCartStore.getState().items[0].quantity).toBe(1);
    expect(mockedUpdateCartQuantityAPI).toHaveBeenCalledWith(pkgA.id, 1);

    const persisted = JSON.parse(localStorage.getItem("medicare_cart") || "[]");
    expect(persisted[0].quantity).toBe(1);
  });

  it("removes item and clears cart while syncing localStorage", async () => {
    localStorage.setItem("token", "user-jwt");
    mockedAddToCartAPI.mockResolvedValue(undefined as never);
    mockedDeleteCartItemAPI.mockResolvedValue(undefined as never);

    await useCartStore.getState().addItem(pkgA, 1);
    await useCartStore.getState().addItem(pkgB, 1);

    await useCartStore.getState().removeItem(pkgA.id);
    expect(useCartStore.getState().items).toHaveLength(1);
    expect(useCartStore.getState().items[0].package_id).toBe(pkgB.id);
    expect(mockedDeleteCartItemAPI).toHaveBeenCalledWith(pkgA.id);

    useCartStore.getState().clearCart();
    expect(useCartStore.getState().items).toEqual([]);
    expect(JSON.parse(localStorage.getItem("medicare_cart") || "[]")).toEqual([]);
  });

  it("syncs with backend when logged in and skips when logged out", async () => {
    await useCartStore.getState().syncWithBackend();
    expect(mockedGetCart).not.toHaveBeenCalled();

    localStorage.setItem("token", "user-jwt");
    const backendItems = [
      { id: 10, package_id: 2, quantity: 3, price: 750000, package: pkgB },
    ];
    mockedGetCart.mockResolvedValueOnce({
      id: 1,
      sum: 3,
      cart_details: backendItems,
      total_items: 3,
      total_amount: 2250000,
    });

    await useCartStore.getState().syncWithBackend();

    expect(useCartStore.getState().items).toEqual(backendItems);
    expect(useCartStore.getState().loading).toBe(false);
    expect(JSON.parse(localStorage.getItem("medicare_cart") || "[]")).toEqual(
      backendItems
    );
  });

  it("hydrates initial items from localStorage on module load", async () => {
    const saved = [
      { id: 99, package_id: 1, quantity: 2, price: 400000, package: pkgA },
    ];
    localStorage.setItem("medicare_cart", JSON.stringify(saved));

    vi.resetModules();
    const { useCartStore: freshStore } = await import("../CartStore");

    expect(freshStore.getState().items).toEqual(saved);
    expect(freshStore.getState().getTotalItems()).toBe(2);
    expect(freshStore.getState().getTotalAmount()).toBe(800000);
  });
});
