export type OrderPaymentStatus = "UNPAID" | "PAID" | "FAILED" | "CANCELLED";

export interface OrderPackageSummary {
  id: number;
  name: string;
  thumbnail_url?: string | null;
  price: number;
  discount_price?: number | null;
  description?: string | null;
  specialty_id?: number | null;
  specialty?: {
    id: number;
    name: string;
  } | null;
}

export interface OrderDoctorSummary {
  id: number;
  full_name: string;
  avatar?: string | null;
}

export interface OrderAppointmentSummary {
  id: number;
  doctor_id?: number | null;
  doctor?: OrderDoctorSummary | null;
  date: string;
  time_type: string;
  appointment_type: string;
  meeting_link?: string | null;
  patient_name: string;
  patient_phone: string;
  symptoms?: string | null;
  status: string;
}

export interface OrderDetailItem {
  id: number;
  order_id: number;
  package_id: number;
  quantity: number;
  price: number;
  package: OrderPackageSummary;
  used_quantity: number;
  remaining_quantity: number;
  appointments?: OrderAppointmentSummary[];
}

export interface Order {
  id: number;
  order_code: string;
  total_price: number;
  payment_method: string;
  payment_status: OrderPaymentStatus;
  created_at: string;
  expires_at?: string | Date;
  is_expired?: boolean;
  deleted_at?: string | null;
  total_items?: number;
  order_details?: OrderDetailItem[];
  appointments?: OrderAppointmentSummary[];
}

export interface OrderPagination {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface OrdersListResponse {
  orders: Order[];
  pagination: OrderPagination;
}

export interface CheckoutCartResponse {
  order_code: string;
  payment_url: string;
  total_price: number;
}

export interface RepayOrderResponse {
  order_code: string;
  payment_url: string;
  total_price: number;
}

export interface VerifyPaymentReturnResponse {
  isSuccess: boolean;
  isVerified?: boolean;
  message: string;
  order_code?: string;
  amount?: number;
  transaction_no?: string;
  bank_code?: string;
  pay_date?: string;
}

export interface BookFromOrderPayload {
  doctor_id: number;
  date: string; // YYYY-MM-DD
  time_type: string; // T1 .. T8
  patient_name: string;
  patient_phone: string;
  symptoms?: string;
}

export interface BookFromOrderResponse {
  status: string;
  message: string;
  data: {
    id: number;
    user_id: number;
    doctor_id: number;
    package_id: number;
    order_id: number;
    date: string;
    time_type: string;
    appointment_type: string;
    meeting_link?: string | null;
    patient_name: string;
    patient_phone: string;
    symptoms?: string | null;
    status: string;
  };
}
