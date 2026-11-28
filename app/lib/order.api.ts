import api from "./api.clients";
import {
  Order,
  OrdersListResponse,
  BookFromOrderPayload,
  BookFromOrderResponse,
} from "../types/order";
import { getMockOrders, saveMockOrders } from "./clinic.api";

/**
 * 1. Lấy danh sách lịch sử đơn hàng của người dùng hiện tại
 * GET /orders?page=1&pageSize=10&status=PAID
 */
export const getUserOrdersAPI = async (query?: {
  page?: number;
  pageSize?: number;
  status?: string;
}): Promise<OrdersListResponse> => {
  const page = query?.page || 1;
  const pageSize = query?.pageSize || 10;
  const status = query?.status && query.status !== "ALL" ? query.status : undefined;

  try {
    const res = await api.get("/orders", {
      params: { page, pageSize, status },
    });

    const data = res.data?.data;
    if (data && Array.isArray(data.orders)) {
      return {
        orders: data.orders,
        pagination: data.pagination || {
          total: data.orders.length,
          page,
          pageSize,
          totalPages: Math.ceil(data.orders.length / pageSize) || 1,
        },
      };
    }

    if (Array.isArray(data)) {
      return {
        orders: data,
        pagination: {
          total: data.length,
          page,
          pageSize,
          totalPages: Math.ceil(data.length / pageSize) || 1,
        },
      };
    }
  } catch {
    // Fall back to mock
  }

  // Fallback mô phỏng offline
  let mockOrders = getMockOrders() as unknown as Order[];
  const now = new Date();

  // Kiểm tra quá hạn 15 phút cho các đơn mock chưa thanh toán
  mockOrders = mockOrders.map((order) => {
    const isPaid = order.payment_status === "PAID";
    const createdDate = new Date(order.created_at);
    const expiresAt = new Date(createdDate.getTime() + 15 * 60 * 1000);
    const isExpired = !isPaid && now > expiresAt;

    return {
      ...order,
      expires_at: expiresAt.toISOString(),
      is_expired: isExpired,
      payment_status: isExpired ? "FAILED" : order.payment_status,
      deleted_at: isExpired ? now.toISOString() : order.deleted_at,
    };
  });
  saveMockOrders(mockOrders as any);

  let filtered = [...mockOrders];
  if (status) {
    filtered = filtered.filter(
      (o) => o.payment_status?.toUpperCase() === status.toUpperCase()
    );
  }

  const total = filtered.length;
  const totalPages = Math.ceil(total / pageSize) || 1;
  const startIndex = (page - 1) * pageSize;
  const pageOrders = filtered.slice(startIndex, startIndex + pageSize);

  return {
    orders: pageOrders,
    pagination: {
      total,
      page,
      pageSize,
      totalPages,
    },
  };
};

/**
 * 2. Lấy thông tin chi tiết một đơn hàng
 * GET /orders/:id
 */
export const getOrderDetailAPI = async (
  id: number | string
): Promise<Order | null> => {
  try {
    const res = await api.get(`/orders/${id}`);
    if (res.data?.data) {
      return res.data.data;
    }
  } catch (error: any) {
    if (error?.response?.status === 404) {
      return null;
    }
  }

  // Fallback offline mock
  const mockOrders = getMockOrders() as unknown as Order[];
  const found = mockOrders.find(
    (o) => o.id === Number(id) || o.order_code === String(id)
  );

  if (!found) return null;

  const now = new Date();
  const createdDate = new Date(found.created_at);
  const expiresAt = new Date(createdDate.getTime() + 15 * 60 * 1000);
  const isExpired = found.payment_status !== "PAID" && now > expiresAt;

  return {
    ...found,
    expires_at: expiresAt.toISOString(),
    is_expired: isExpired,
    payment_status: isExpired ? "FAILED" : found.payment_status,
  };
};

/**
 * 3. Hủy đơn hàng chưa thanh toán
 * DELETE /orders/:id
 */
export const cancelOrderAPI = async (
  id: number | string
): Promise<{ status: string; message: string }> => {
  try {
    const res = await api.delete(`/orders/${id}`);
    return res.data;
  } catch (error: any) {
    if (error?.response?.data?.message) {
      throw error;
    }
  }

  // Fallback offline mock
  const mockOrders = getMockOrders() as unknown as Order[];
  const orderIndex = mockOrders.findIndex(
    (o) => o.id === Number(id) || o.order_code === String(id)
  );

  if (orderIndex === -1) {
    throw new Error("Không tìm thấy đơn hàng cần hủy");
  }

  if (mockOrders[orderIndex].payment_status === "PAID") {
    throw new Error("Không thể hủy đơn hàng đã thanh toán thành công");
  }

  mockOrders[orderIndex].payment_status = "FAILED";
  mockOrders[orderIndex].deleted_at = new Date().toISOString();
  saveMockOrders(mockOrders as any);

  return {
    status: "success",
    message: "Hủy đơn hàng thành công",
  };
};

/**
 * 4. Đặt lịch khám trực tuyến từ gói khám đã mua
 * POST /appointments/book-from-order/:id (id là order_detail_id)
 */
export const bookAppointmentFromOrderAPI = async (
  orderDetailId: number | string,
  payload: BookFromOrderPayload
): Promise<BookFromOrderResponse> => {
  try {
    const res = await api.post(
      `/appointments/book-from-order/${orderDetailId}`,
      payload
    );
    if (res.data) {
      return res.data;
    }
  } catch (error: any) {
    if (error?.response?.data?.message) {
      throw error;
    }
  }

  // Fallback offline mock
  const mockOrders = getMockOrders() as unknown as Order[];
  let foundDetail: any = null;
  let foundOrder: any = null;

  for (const order of mockOrders) {
    if (order.order_details) {
      for (const d of order.order_details) {
        if (d.id === Number(orderDetailId)) {
          foundDetail = d;
          foundOrder = order;
          break;
        }
      }
    }
    if (foundDetail) break;
  }

  if (!foundDetail || !foundOrder) {
    throw new Error("Không tìm thấy thông tin gói khám trong đơn hàng.");
  }

  if (foundOrder.payment_status !== "PAID") {
    throw new Error("Đơn hàng chưa được thanh toán thành công!");
  }

  const used = foundDetail.used_quantity ?? 0;
  if (used >= foundDetail.quantity) {
    throw new Error("Gói khám này đã sử dụng hết số lượt khám!");
  }

  foundDetail.used_quantity = used + 1;
  foundDetail.remaining_quantity = Math.max(0, foundDetail.quantity - foundDetail.used_quantity);

  const newAppointmentId = Date.now();
  const roomName = `medicare-online-${newAppointmentId}-${Math.random().toString(36).substring(2, 7)}`;
  const meetingLink = `https://meet.jit.si/${roomName}`;

  const newAppointment: any = {
    id: newAppointmentId,
    user_id: foundOrder.user_id || 1,
    doctor_id: Number(payload.doctor_id),
    package_id: foundDetail.package_id,
    order_id: foundOrder.id,
    date: payload.date,
    time_type: payload.time_type,
    appointment_type: "ONLINE",
    meeting_link: meetingLink,
    patient_name: payload.patient_name,
    patient_phone: payload.patient_phone,
    symptoms: payload.symptoms,
    status: "CONFIRMED",
  };

  if (!foundOrder.appointments) {
    foundOrder.appointments = [];
  }
  foundOrder.appointments.push(newAppointment);

  if (!foundDetail.appointments) {
    foundDetail.appointments = [];
  }
  foundDetail.appointments.push(newAppointment);

  saveMockOrders(mockOrders as any);

  return {
    status: "success",
    message: "Đặt lịch khám trực tuyến thành công",
    data: newAppointment,
  };
};
