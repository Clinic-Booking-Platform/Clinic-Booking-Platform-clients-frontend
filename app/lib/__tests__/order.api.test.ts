import { describe, it, expect, vi, beforeEach } from "vitest";
import api from "../api.clients";
import * as clinicApi from "../clinic.api";
import {
  getUserOrdersAPI,
  getOrderDetailAPI,
  cancelOrderAPI,
  bookAppointmentFromOrderAPI,
} from "../order.api";
import type { Order } from "../../types/order";

vi.mock("../api.clients", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("../clinic.api", () => ({
  getMockOrders: vi.fn(() => []),
  saveMockOrders: vi.fn(),
}));

const mockedApi = vi.mocked(api);
const mockedGetMockOrders = vi.mocked(clinicApi.getMockOrders);
const mockedSaveMockOrders = vi.mocked(clinicApi.saveMockOrders);

const makeOrder = (overrides: Partial<Order> = {}): Order => ({
  id: 1,
  order_code: "ORD_1001",
  total_price: 500000,
  payment_method: "VNPAY",
  payment_status: "PAID",
  created_at: new Date().toISOString(),
  order_details: [
    {
      id: 101,
      order_id: 1,
      package_id: 20,
      quantity: 2,
      price: 250000,
      used_quantity: 0,
      remaining_quantity: 2,
      package: {
        id: 20,
        name: "Gói khám tổng quát",
        price: 250000,
      },
    },
  ],
  ...overrides,
});

describe("order.api", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGetMockOrders.mockReturnValue([]);
  });

  describe("getUserOrdersAPI", () => {
    it("returns orders and pagination from API response", async () => {
      const order = makeOrder();
      mockedApi.get.mockResolvedValueOnce({
        data: {
          data: {
            orders: [order],
            pagination: { total: 1, page: 1, pageSize: 10, totalPages: 1 },
          },
        },
      });

      const result = await getUserOrdersAPI({
        page: 1,
        pageSize: 10,
        status: "PAID",
      });

      expect(mockedApi.get).toHaveBeenCalledWith("/orders", {
        params: { page: 1, pageSize: 10, status: "PAID" },
      });
      expect(result.orders).toEqual([order]);
      expect(result.pagination.total).toBe(1);
    });

    it("normalizes array data response and omits status when ALL", async () => {
      const order = makeOrder();
      mockedApi.get.mockResolvedValueOnce({
        data: { data: [order] },
      });

      const result = await getUserOrdersAPI({
        page: 1,
        pageSize: 5,
        status: "ALL",
      });

      expect(mockedApi.get).toHaveBeenCalledWith("/orders", {
        params: { page: 1, pageSize: 5, status: undefined },
      });
      expect(result).toEqual({
        orders: [order],
        pagination: { total: 1, page: 1, pageSize: 5, totalPages: 1 },
      });
    });

    it("falls back to mock orders, expires unpaid orders past 15 minutes, filters, and paginates", async () => {
      mockedApi.get.mockRejectedValueOnce(new Error("Offline"));
      const oldDate = new Date(Date.now() - 20 * 60 * 1000).toISOString();
      const recentDate = new Date().toISOString();

      const paidOrder = makeOrder({
        id: 1,
        payment_status: "PAID",
        created_at: oldDate,
      });
      const expiredUnpaid = makeOrder({
        id: 2,
        order_code: "ORD_EXPIRED",
        payment_status: "UNPAID",
        created_at: oldDate,
      });
      const freshUnpaid = makeOrder({
        id: 3,
        order_code: "ORD_FRESH",
        payment_status: "UNPAID",
        created_at: recentDate,
      });

      mockedGetMockOrders.mockReturnValueOnce([
        paidOrder,
        expiredUnpaid,
        freshUnpaid,
      ] as unknown as ReturnType<typeof clinicApi.getMockOrders>);

      const result = await getUserOrdersAPI({
        page: 1,
        pageSize: 10,
        status: "FAILED",
      });

      expect(mockedSaveMockOrders).toHaveBeenCalledTimes(1);
      expect(result.orders).toHaveLength(1);
      expect(result.orders[0].order_code).toBe("ORD_EXPIRED");
      expect(result.orders[0].is_expired).toBe(true);
      expect(result.orders[0].payment_status).toBe("FAILED");
    });
  });

  describe("getOrderDetailAPI", () => {
    it("returns order detail from API on success", async () => {
      const order = makeOrder();
      mockedApi.get.mockResolvedValueOnce({ data: { data: order } });

      const result = await getOrderDetailAPI(1);

      expect(mockedApi.get).toHaveBeenCalledWith("/orders/1");
      expect(result).toEqual(order);
    });

    it("returns null immediately on 404 response", async () => {
      mockedApi.get.mockRejectedValueOnce({ response: { status: 404 } });

      const result = await getOrderDetailAPI(999);

      expect(result).toBeNull();
      expect(mockedGetMockOrders).not.toHaveBeenCalled();
    });

    it("falls back to mock orders on network failure and returns null when not found", async () => {
      mockedApi.get.mockRejectedValueOnce(new Error("Network down"));
      const unpaidOrder = makeOrder({
        id: 7,
        order_code: "ORD_777",
        payment_status: "UNPAID",
        created_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
      });
      mockedGetMockOrders.mockReturnValueOnce([
        unpaidOrder,
      ] as unknown as ReturnType<typeof clinicApi.getMockOrders>);

      const found = await getOrderDetailAPI("ORD_777");
      expect(found?.id).toBe(7);
      expect(found?.is_expired).toBe(true);
      expect(found?.payment_status).toBe("FAILED");

      mockedApi.get.mockRejectedValueOnce(new Error("Network down"));
      mockedGetMockOrders.mockReturnValueOnce([]);
      const missing = await getOrderDetailAPI("NO_SUCH");
      expect(missing).toBeNull();
    });
  });

  describe("cancelOrderAPI", () => {
    it("cancels order via API on success", async () => {
      mockedApi.delete.mockResolvedValueOnce({
        data: { status: "success", message: "Cancelled" },
      });

      const result = await cancelOrderAPI(1);

      expect(mockedApi.delete).toHaveBeenCalledWith("/orders/1");
      expect(result).toEqual({ status: "success", message: "Cancelled" });
    });

    it("rethrows API error when response contains message", async () => {
      const apiErr = { response: { data: { message: "Cannot cancel paid order" } } };
      mockedApi.delete.mockRejectedValueOnce(apiErr);

      await expect(cancelOrderAPI(1)).rejects.toBe(apiErr);
    });

    it("falls back to offline cancellation for UNPAID mock order", async () => {
      mockedApi.delete.mockRejectedValueOnce(new Error("Offline"));
      const unpaid = makeOrder({ id: 5, payment_status: "UNPAID" });
      mockedGetMockOrders.mockReturnValueOnce([
        unpaid,
      ] as unknown as ReturnType<typeof clinicApi.getMockOrders>);

      const result = await cancelOrderAPI(5);

      expect(result.status).toBe("success");
      expect(unpaid.payment_status).toBe("FAILED");
      expect(mockedSaveMockOrders).toHaveBeenCalledTimes(1);
    });

    it("throws in offline fallback when order is PAID or not found", async () => {
      mockedApi.delete.mockRejectedValueOnce(new Error("Offline"));
      mockedGetMockOrders.mockReturnValueOnce([
        makeOrder({ id: 5, payment_status: "PAID" }),
      ] as unknown as ReturnType<typeof clinicApi.getMockOrders>);

      await expect(cancelOrderAPI(5)).rejects.toThrow(
        "Không thể hủy đơn hàng đã thanh toán thành công"
      );

      mockedApi.delete.mockRejectedValueOnce(new Error("Offline"));
      mockedGetMockOrders.mockReturnValueOnce([]);

      await expect(cancelOrderAPI(999)).rejects.toThrow(
        "Không tìm thấy đơn hàng cần hủy"
      );
    });
  });

  describe("bookAppointmentFromOrderAPI", () => {
    const payload = {
      doctor_id: 11,
      date: "2026-06-15",
      time_type: "T2",
      patient_name: "Tran Thi B",
      patient_phone: "0912345678",
      symptoms: "Cough",
    };

    it("posts booking payload and returns API response", async () => {
      const apiResp = {
        status: "success",
        message: "Booked",
        data: {
          id: 50,
          user_id: 1,
          doctor_id: 11,
          package_id: 20,
          order_id: 1,
          date: "2026-06-15",
          time_type: "T2",
          appointment_type: "ONLINE",
          patient_name: "Tran Thi B",
          patient_phone: "0912345678",
          status: "CONFIRMED",
        },
      };
      mockedApi.post.mockResolvedValueOnce({ data: apiResp });

      const result = await bookAppointmentFromOrderAPI(101, payload);

      expect(mockedApi.post).toHaveBeenCalledWith(
        "/appointments/book-from-order/101",
        payload
      );
      expect(result).toEqual(apiResp);
    });

    it("rethrows API error when backend returns error message", async () => {
      const apiErr = { response: { data: { message: "Slot already booked" } } };
      mockedApi.post.mockRejectedValueOnce(apiErr);

      await expect(bookAppointmentFromOrderAPI(101, payload)).rejects.toBe(
        apiErr
      );
    });

    it("books offline mock appointment and decrements remaining quantity", async () => {
      mockedApi.post.mockRejectedValueOnce(new Error("Offline"));
      const order = makeOrder();
      mockedGetMockOrders.mockReturnValueOnce([
        order,
      ] as unknown as ReturnType<typeof clinicApi.getMockOrders>);

      const result = await bookAppointmentFromOrderAPI(101, payload);

      expect(result.status).toBe("success");
      expect(result.data.appointment_type).toBe("ONLINE");
      expect(result.data.meeting_link).toMatch(/^https:\/\/meet\.jit\.si\/medicare-online-/);
      expect(order.order_details?.[0].used_quantity).toBe(1);
      expect(order.order_details?.[0].remaining_quantity).toBe(1);
      expect(mockedSaveMockOrders).toHaveBeenCalledTimes(1);
    });

    it("throws offline error when order is unpaid or package quota is exhausted", async () => {
      mockedApi.post.mockRejectedValueOnce(new Error("Offline"));
      mockedGetMockOrders.mockReturnValueOnce([
        makeOrder({ payment_status: "UNPAID" }),
      ] as unknown as ReturnType<typeof clinicApi.getMockOrders>);

      await expect(bookAppointmentFromOrderAPI(101, payload)).rejects.toThrow(
        "Đơn hàng chưa được thanh toán thành công!"
      );

      mockedApi.post.mockRejectedValueOnce(new Error("Offline"));
      const exhaustedOrder = makeOrder();
      exhaustedOrder.order_details![0].used_quantity = 2;
      exhaustedOrder.order_details![0].remaining_quantity = 0;
      mockedGetMockOrders.mockReturnValueOnce([
        exhaustedOrder,
      ] as unknown as ReturnType<typeof clinicApi.getMockOrders>);

      await expect(bookAppointmentFromOrderAPI(101, payload)).rejects.toThrow(
        "Gói khám này đã sử dụng hết số lượt khám!"
      );
    });
  });
});
