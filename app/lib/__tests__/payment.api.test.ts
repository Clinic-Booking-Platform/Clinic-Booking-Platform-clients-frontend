import { describe, it, expect, vi, beforeEach } from "vitest";
import api from "../api.clients";
import * as clinicApi from "../clinic.api";
import {
  checkoutCartPaymentAPI,
  verifyPaymentReturnAPI,
  repayOrderPaymentAPI,
  getBankListAPI,
} from "../payment.api";

vi.mock("../api.clients", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock("../clinic.api", () => ({
  getMockOrders: vi.fn(() => []),
  saveMockOrders: vi.fn(),
}));

const mockedApi = vi.mocked(api);
const mockedGetMockOrders = vi.mocked(clinicApi.getMockOrders);
const mockedSaveMockOrders = vi.mocked(clinicApi.saveMockOrders);

const sampleCartItems = [
  {
    id: 1,
    package_id: 10,
    quantity: 2,
    price: 200000,
    package: {
      id: 10,
      name: "Gói khám cơ bản",
      price: 250000,
      discount_price: 200000,
    },
  },
];

describe("payment.api", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockedGetMockOrders.mockReturnValue([]);
  });

  describe("checkoutCartPaymentAPI", () => {
    it("syncs local cart to backend when DB cart is empty, then checks out", async () => {
      localStorage.setItem("medicare_cart", JSON.stringify(sampleCartItems));
      mockedApi.get.mockResolvedValueOnce({
        data: { data: { cart_details: [] } },
      });
      mockedApi.post
        .mockResolvedValueOnce({ data: { status: "success" } }) // /cart/items
        .mockResolvedValueOnce({
          data: {
            data: {
              order_code: "ORD_123",
              payment_url: "https://sandbox.vnpayment.vn/pay",
              total_price: 400000,
            },
          },
        });

      const result = await checkoutCartPaymentAPI();

      expect(mockedApi.get).toHaveBeenCalledWith("/cart");
      expect(mockedApi.post).toHaveBeenCalledWith("/cart/items", {
        package_id: 10,
        quantity: 2,
      });
      expect(mockedApi.post).toHaveBeenCalledWith("/payment/checkout-cart", {});
      expect(result).toEqual({
        order_code: "ORD_123",
        payment_url: "https://sandbox.vnpayment.vn/pay",
        total_price: 400000,
      });
    });

    it("retries syncing and checkout when backend responds with empty cart error", async () => {
      localStorage.setItem("medicare_cart", JSON.stringify(sampleCartItems));
      mockedApi.get.mockResolvedValueOnce({
        data: { data: { cart_details: [{ id: 1 }] } },
      });
      mockedApi.post
        .mockRejectedValueOnce({
          response: { data: { message: "Giỏ hàng trống" } },
        })
        .mockResolvedValueOnce({ data: { status: "success" } }) // retry /cart/items
        .mockResolvedValueOnce({
          data: {
            order_code: "ORD_RETRY",
            payment_url: "https://sandbox.vnpayment.vn/retry",
            total_price: 400000,
          },
        });

      const result = await checkoutCartPaymentAPI();

      expect(result.order_code).toBe("ORD_RETRY");
      expect(result.payment_url).toBe("https://sandbox.vnpayment.vn/retry");
    });

    it("rethrows backend errors unrelated to empty cart", async () => {
      localStorage.setItem("medicare_cart", JSON.stringify(sampleCartItems));
      mockedApi.get.mockResolvedValueOnce({
        data: { data: { cart_details: [{ id: 1 }] } },
      });
      const backendErr = {
        response: { data: { message: "Payment gateway unavailable" } },
      };
      mockedApi.post.mockRejectedValueOnce(backendErr);

      await expect(checkoutCartPaymentAPI()).rejects.toBe(backendErr);
    });

    it("falls back to offline mock order when network fails and throws if cart is empty", async () => {
      mockedApi.post.mockRejectedValueOnce(new Error("Network error"));

      await expect(checkoutCartPaymentAPI()).rejects.toThrow(
        "Giỏ hàng của bạn đang trống"
      );

      localStorage.setItem("medicare_cart", JSON.stringify(sampleCartItems));
      mockedApi.get.mockRejectedValueOnce(new Error("Network error"));
      mockedApi.post.mockRejectedValueOnce(new Error("Network error"));

      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const result = await checkoutCartPaymentAPI();
      warnSpy.mockRestore();

      expect(result.order_code).toMatch(/^ORD_/);
      expect(result.total_price).toBe(400000);
      expect(result.payment_url).toContain("vnp_ResponseCode=00");
      expect(result.payment_url).toContain("vnp_Amount=40000000");
      expect(mockedSaveMockOrders).toHaveBeenCalledTimes(1);
    });
  });

  describe("verifyPaymentReturnAPI", () => {
    it("verifies VNPay return params via API and converts vnp_Amount", async () => {
      mockedApi.get.mockResolvedValueOnce({
        data: {
          data: {
            isSuccess: true,
            isVerified: true,
            message: "Verified OK",
            order_code: "ORD_555",
          },
        },
      });

      const result = await verifyPaymentReturnAPI({
        vnp_ResponseCode: "00",
        vnp_TxnRef: "ORD_555",
        vnp_Amount: "30000000",
        vnp_TransactionNo: "145001",
        vnp_BankCode: "NCB",
        vnp_PayDate: "20260501120000",
      });

      expect(mockedApi.get).toHaveBeenCalledWith("/payment/vnpay-return", {
        params: expect.objectContaining({ vnp_TxnRef: "ORD_555" }),
      });
      expect(result).toEqual({
        isSuccess: true,
        isVerified: true,
        message: "Verified OK",
        order_code: "ORD_555",
        amount: 300000,
        transaction_no: "145001",
        bank_code: "NCB",
        pay_date: "20260501120000",
      });
    });

    it("falls back offline on success code 00: marks mock order PAID and clears local cart", async () => {
      mockedApi.get.mockRejectedValueOnce(new Error("Offline"));
      localStorage.setItem("medicare_cart", JSON.stringify(sampleCartItems));
      const mockOrders = [
        { id: 1, order_code: "ORD123", payment_status: "UNPAID", total_price: 200000 },
      ];
      mockedGetMockOrders.mockReturnValueOnce(
        mockOrders as unknown as ReturnType<typeof clinicApi.getMockOrders>
      );

      const result = await verifyPaymentReturnAPI({
        vnp_ResponseCode: "00",
        vnp_TxnRef: "ORD123_99999",
        vnp_Amount: "20000000",
      });

      expect(result.isSuccess).toBe(true);
      expect(result.isVerified).toBe(true);
      expect(result.order_code).toBe("ORD123");
      expect(result.amount).toBe(200000);
      expect(mockOrders[0].payment_status).toBe("PAID");
      expect(mockedSaveMockOrders).toHaveBeenCalledWith(mockOrders);
      expect(localStorage.getItem("medicare_cart")).toBeNull();
    });

    it("falls back offline on non-00 response code: marks mock order FAILED", async () => {
      mockedApi.get.mockRejectedValueOnce(new Error("Offline"));
      localStorage.setItem("medicare_cart", JSON.stringify(sampleCartItems));
      const mockOrders = [
        { id: 1, order_code: "ORD123", payment_status: "UNPAID", total_price: 200000 },
      ];
      mockedGetMockOrders.mockReturnValueOnce(
        mockOrders as unknown as ReturnType<typeof clinicApi.getMockOrders>
      );

      const result = await verifyPaymentReturnAPI({
        vnp_ResponseCode: "24",
        vnp_TxnRef: "ORD123",
      });

      expect(result.isSuccess).toBe(false);
      expect(mockOrders[0].payment_status).toBe("FAILED");
      expect(localStorage.getItem("medicare_cart")).not.toBeNull();
    });
  });

  describe("repayOrderPaymentAPI", () => {
    it("returns repayment URL from API", async () => {
      mockedApi.post.mockResolvedValueOnce({
        data: {
          data: {
            order_code: "ORD_1",
            payment_url: "https://sandbox.vnpayment.vn/repay",
            total_price: 300000,
          },
        },
      });

      const result = await repayOrderPaymentAPI(1);

      expect(mockedApi.post).toHaveBeenCalledWith("/payment/repay/1");
      expect(result.payment_url).toBe("https://sandbox.vnpayment.vn/repay");
    });

    it("rethrows API error message", async () => {
      const apiErr = { response: { data: { message: "Order already paid" } } };
      mockedApi.post.mockRejectedValueOnce(apiErr);

      await expect(repayOrderPaymentAPI(1)).rejects.toBe(apiErr);
    });

    it("falls back to mock orders on network failure and throws if missing", async () => {
      mockedApi.post.mockRejectedValueOnce(new Error("Offline"));
      mockedGetMockOrders.mockReturnValueOnce([
        { id: 5, order_code: "ORD_5", total_price: 150000, payment_status: "UNPAID" },
      ] as unknown as ReturnType<typeof clinicApi.getMockOrders>);

      const result = await repayOrderPaymentAPI(5);
      expect(result.order_code).toBe("ORD_5");
      expect(result.total_price).toBe(150000);
      expect(result.payment_url).toContain("vnp_Amount=15000000");

      mockedApi.post.mockRejectedValueOnce(new Error("Offline"));
      mockedGetMockOrders.mockReturnValueOnce([]);
      await expect(repayOrderPaymentAPI(999)).rejects.toThrow(
        "Không tìm thấy đơn hàng cần thanh toán lại"
      );
    });
  });

  describe("getBankListAPI", () => {
    it("returns bank list on success and empty array on failure", async () => {
      mockedApi.get.mockResolvedValueOnce({
        data: { data: [{ code: "NCB", name: "Ngân hàng NCB" }] },
      });
      await expect(getBankListAPI()).resolves.toEqual([
        { code: "NCB", name: "Ngân hàng NCB" },
      ]);

      mockedApi.get.mockRejectedValueOnce(new Error("Offline"));
      await expect(getBankListAPI()).resolves.toEqual([]);
    });
  });
});
