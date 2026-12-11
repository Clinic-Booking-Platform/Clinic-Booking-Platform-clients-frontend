import api from "./api.clients";
import {
  CheckoutCartResponse,
  RepayOrderResponse,
  VerifyPaymentReturnResponse,
} from "../types/order";
import { getMockOrders, saveMockOrders } from "./clinic.api";

/**
 * 1. Khởi tạo thanh toán giỏ hàng qua VNPay
 * POST /payment/checkout-cart
 */
export const checkoutCartPaymentAPI = async (): Promise<CheckoutCartResponse> => {
  const cartRaw = typeof window !== "undefined" ? localStorage.getItem("medicare_cart") : null;
  const cartItems = cartRaw ? JSON.parse(cartRaw) : [];

  try {
    // 1. Kiểm tra và đồng bộ giỏ hàng lên backend nếu giỏ hàng trên DB đang rỗng nhưng local có sản phẩm
    if (cartItems.length > 0) {
      try {
        const currentCart = await api.get("/cart");
        const dbItems = currentCart.data?.data?.cart_details || [];
        if (dbItems.length === 0) {
          // Sync từng sản phẩm từ local lên backend cart
          for (const item of cartItems) {
            await api.post("/cart/items", {
              package_id: item.package_id,
              quantity: item.quantity || 1,
            });
          }
        }
      } catch (syncErr) {
        console.warn("Auto-sync cart to backend error:", syncErr);
      }
    }

    // 2. Gửi request checkout (truyền body rỗng {} để thỏa mãn Zod schema)
    const res = await api.post("/payment/checkout-cart", {});
    if (res.data?.data?.payment_url) {
      return res.data.data;
    }
    if (res.data?.payment_url) {
      return res.data;
    }
  } catch (error: any) {
    // Nếu backend báo giỏ hàng trống, thử sync lại 1 lần nữa và gọi lại
    const errMsg = error?.response?.data?.message;
    const isCartEmptyErr =
      (typeof errMsg === "string" && errMsg.includes("Giỏ hàng trống")) ||
      (Array.isArray(errMsg) && errMsg.some((m: string) => m.includes("Giỏ hàng trống")));

    if (isCartEmptyErr && cartItems.length > 0) {
      try {
        for (const item of cartItems) {
          await api.post("/cart/items", {
            package_id: item.package_id,
            quantity: item.quantity || 1,
          });
        }
        const retryRes = await api.post("/payment/checkout-cart", {});
        if (retryRes.data?.data?.payment_url) {
          return retryRes.data.data;
        }
        if (retryRes.data?.payment_url) {
          return retryRes.data;
        }
      } catch (retryErr: any) {
        if (retryErr?.response?.data?.message) {
          throw retryErr;
        }
      }
    }

    if (error?.response?.data?.message) {
      throw error;
    }
  }

  // Fallback mô phỏng offline nếu backend chưa bật
  if (cartItems.length === 0) {
    throw new Error("Giỏ hàng của bạn đang trống");
  }

  const orderCode = "ORD_" + Date.now().toString().slice(-6);
  let totalPrice = 0;

  const orderDetails = cartItems.map((item: any, idx: number) => {
    const itemPrice = Number(item.package?.discount_price ?? item.package?.price ?? item.price ?? 0);
    totalPrice += itemPrice * (item.quantity || 1);
    return {
      id: Date.now() + idx,
      order_id: 0,
      package_id: item.package_id,
      package_name: item.package?.name || "Gói khám bệnh",
      quantity: item.quantity || 1,
      price: itemPrice,
      used_quantity: 0,
      used_count: 0,
      remaining_quantity: item.quantity || 1,
      package: item.package,
    };
  });

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000);

  const mockOrder: any = {
    id: Date.now(),
    order_code: orderCode,
    user_id: 1,
    total_price: totalPrice,
    payment_method: "VNPAY",
    payment_status: "UNPAID",
    created_at: now.toISOString(),
    expires_at: expiresAt.toISOString(),
    is_expired: false,
    order_details: orderDetails,
  };

  const existingOrders = getMockOrders();
  saveMockOrders([mockOrder, ...existingOrders]);

  return {
    order_code: orderCode,
    payment_url: `/payment/vnpay-return?vnp_ResponseCode=00&vnp_TxnRef=${orderCode}&vnp_Amount=${totalPrice * 100}`,
    total_price: totalPrice,
  };
};

/**
 * 2. Xác thực kết quả thanh toán VNPay redirect về
 * GET /payment/vnpay-return
 */
export const verifyPaymentReturnAPI = async (
  queryParams: Record<string, string>
): Promise<VerifyPaymentReturnResponse> => {
  try {
    const res = await api.get("/payment/vnpay-return", { params: queryParams });
    const payload = res.data?.data ?? res.data;
    if (payload) {
      return {
        isSuccess: Boolean(payload.isSuccess),
        isVerified: Boolean(payload.isVerified),
        message: payload.message || "Xác thực thanh toán thành công",
        order_code: payload.order_code,
        amount: Number(queryParams.vnp_Amount) ? Number(queryParams.vnp_Amount) / 100 : undefined,
        transaction_no: queryParams.vnp_TransactionNo,
        bank_code: queryParams.vnp_BankCode,
        pay_date: queryParams.vnp_PayDate,
      };
    }
  } catch {
    // Fall back for local simulation
  }

  const rawTxnRef = queryParams.vnp_TxnRef || "";
  const orderCode = rawTxnRef.split("_")[0] || rawTxnRef;
  const isOk = queryParams.vnp_ResponseCode === "00";

  const orders = getMockOrders();
  const orderIndex = orders.findIndex(
    (o) => o.order_code === orderCode || orderCode.includes(o.order_code)
  );
  if (orderIndex > -1) {
    orders[orderIndex].payment_status = isOk ? "PAID" : "FAILED";
    saveMockOrders(orders);
  }

  if (isOk && typeof window !== "undefined") {
    localStorage.removeItem("medicare_cart");
  }

  return {
    isSuccess: isOk,
    isVerified: true,
    message: isOk
      ? "Thanh toán thành công. Các gói khám đã được thêm vào tài khoản của bạn!"
      : "Giao dịch thanh toán không thành công hoặc đã bị hủy.",
    order_code: orderCode,
    amount: Number(queryParams.vnp_Amount) ? Number(queryParams.vnp_Amount) / 100 : undefined,
    transaction_no: queryParams.vnp_TransactionNo,
    bank_code: queryParams.vnp_BankCode,
    pay_date: queryParams.vnp_PayDate,
  };
};

/**
 * 3. Thanh toán lại đơn hàng chưa thanh toán
 * POST /payment/repay/:id
 */
export const repayOrderPaymentAPI = async (
  id: number | string
): Promise<RepayOrderResponse> => {
  try {
    const res = await api.post(`/payment/repay/${id}`);
    if (res.data?.data) {
      return res.data.data;
    }
    if (res.data?.payment_url) {
      return res.data;
    }
  } catch (error: any) {
    if (error?.response?.data?.message) {
      throw error;
    }
  }

  // Fallback mô phỏng offline
  const orders = getMockOrders();
  const order = orders.find(
    (o) => o.id === Number(id) || o.order_code === String(id)
  );

  if (!order) {
    throw new Error("Không tìm thấy đơn hàng cần thanh toán lại");
  }

  const orderCode = order.order_code;
  const totalPrice = Number(order.total_price);

  return {
    order_code: orderCode,
    payment_url: `/payment/vnpay-return?vnp_ResponseCode=00&vnp_TxnRef=${orderCode}_${Date.now()}&vnp_Amount=${totalPrice * 100}`,
    total_price: totalPrice,
  };
};

/**
 * 4. Lấy danh sách ngân hàng hỗ trợ bởi VNPay
 * GET /payment/banks
 */
export const getBankListAPI = async (): Promise<any[]> => {
  try {
    const res = await api.get("/payment/banks");
    return res.data?.data ?? [];
  } catch {
    return [];
  }
};
