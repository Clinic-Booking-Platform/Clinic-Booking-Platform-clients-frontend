"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Receipt,
  CalendarDays,
  CreditCard,
  Trash2,
  PackageCheck,
  Video,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Stethoscope,
  User,
  Phone,
  AlertCircle,
  HelpCircle,
  ShieldCheck,
} from "lucide-react";
import { Order, OrderDetailItem, OrderAppointmentSummary } from "@/app/types/order";
import { getOrderDetailAPI, cancelOrderAPI } from "@/app/lib/order.api";
import { repayOrderPaymentAPI } from "@/app/lib/payment.api";
import { OrderStatusBadge } from "@/app/components/orders/OrderStatusBadge";
import { OrderCountdown } from "@/app/components/orders/OrderCountdown";
import { CancelOrderDialog } from "@/app/components/orders/CancelOrderDialog";
import { BookFromOrderModal } from "@/app/components/orders/BookFromOrderModal";
import { TIME_SLOTS, TimeType } from "@/app/types/schedule";

const formatVND = (price: number | string) =>
  `${Number(price || 0).toLocaleString("vi-VN")} đ`;

const formatDate = (dateStr?: string) => {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(d);
  } catch {
    return dateStr;
  }
};

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const orderIdentifier = params?.id as string;

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Repay state
  const [isRepaying, setIsRepaying] = useState(false);
  const [repayError, setRepayError] = useState("");

  // Cancel dialog state
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  // Book modal state
  const [selectedDetailForBooking, setSelectedDetailForBooking] =
    useState<OrderDetailItem | null>(null);

  const [successToast, setSuccessToast] = useState("");

  const loadOrderDetail = useCallback(async () => {
    if (!orderIdentifier) return;
    setLoading(true);
    try {
      const data = await getOrderDetailAPI(orderIdentifier);
      if (!data) {
        setError("Không tìm thấy thông tin đơn hàng này.");
      } else {
        setOrder(data);
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Không thể tải chi tiết đơn hàng."
      );
    } finally {
      setLoading(false);
    }
  }, [orderIdentifier]);

  useEffect(() => {
    loadOrderDetail();
  }, [loadOrderDetail]);

  const handleRepay = async () => {
    if (!order) return;
    setIsRepaying(true);
    setRepayError("");
    try {
      const res = await repayOrderPaymentAPI(order.id || order.order_code);
      if (res.payment_url) {
        window.location.assign(res.payment_url);
        return;
      }
      throw new Error("Không nhận được liên kết thanh toán từ máy chủ");
    } catch (err: any) {
      setRepayError(
        err?.response?.data?.message || err?.message || "Không thể khởi tạo thanh toán"
      );
      setIsRepaying(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!order) return;
    setIsCancelling(true);
    try {
      await cancelOrderAPI(order.id || order.order_code);
      setShowCancelDialog(false);
      setSuccessToast("Đã hủy đơn hàng thành công.");
      loadOrderDetail();
      setTimeout(() => setSuccessToast(""), 4000);
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || "Không thể hủy đơn hàng");
    } finally {
      setIsCancelling(false);
    }
  };

  const handleBookingSuccess = (newAppointment: any) => {
    setSuccessToast("Đặt lịch trực tuyến thành công!");
    loadOrderDetail();
    setTimeout(() => setSuccessToast(""), 5000);
  };

  if (loading) {
    return (
      <main className="min-h-[75vh] flex flex-col items-center justify-center bg-slate-50/70 p-6">
        <Loader2 className="w-10 h-10 animate-spin text-teal-700" />
        <p className="mt-3 text-xs font-semibold text-slate-500">
          Đang tải chi tiết đơn hàng...
        </p>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="min-h-[75vh] flex items-center justify-center bg-slate-50/70 p-6">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-slate-200 text-center shadow-xs space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Không tìm thấy đơn hàng</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            {error || "Đơn hàng không tồn tại hoặc bạn không có quyền truy cập."}
          </p>
          <Link
            href="/orders"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại danh sách đơn hàng</span>
          </Link>
        </div>
      </main>
    );
  }

  const isCancelled = Boolean(order.deleted_at);
  const canRepay =
    (order.payment_status === "UNPAID" || order.payment_status === "FAILED") &&
    !isCancelled &&
    !order.is_expired;
  const isPaid = order.payment_status === "PAID";

  return (
    <main className="min-h-[80vh] bg-slate-50/70 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/orders"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-teal-700 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Danh sách đơn hàng</span>
          </Link>
          <span className="text-xs text-slate-400">
            Mã đơn: <strong className="font-mono text-slate-700">{order.order_code}</strong>
          </span>
        </div>

        {/* Success Toast */}
        {successToast && (
          <div className="p-4 rounded-2xl bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-800 flex items-center justify-between animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
              <span>{successToast}</span>
            </div>
            <button onClick={() => setSuccessToast("")} className="text-slate-400 hover:text-slate-600">
              ✕
            </button>
          </div>
        )}

        {/* Order Overview Header Card */}
        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-100 pb-6">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-800 flex items-center justify-center shrink-0">
                <Receipt className="w-7 h-7 stroke-[2]" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight font-mono">
                    {order.order_code}
                  </h1>
                  <OrderStatusBadge
                    status={order.payment_status}
                    isExpired={order.is_expired}
                    isCancelled={isCancelled}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
                  <span className="flex items-center gap-1.5">
                    <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
                    <span>Ngày đặt: {formatDate(order.created_at)}</span>
                  </span>
                  <span>•</span>
                  <span>
                    Hình thức: <strong className="text-slate-700 font-semibold">{order.payment_method || "VNPay"}</strong>
                  </span>
                </div>
              </div>
            </div>

            <div className="text-left md:text-right">
              <span className="text-xs text-slate-500 font-medium">Tổng giá trị đơn hàng:</span>
              <div className="text-2xl sm:text-3xl font-extrabold text-teal-800 tracking-tight mt-0.5">
                {formatVND(order.total_price)}
              </div>
            </div>
          </div>

          {/* Unpaid / Failed (within 15m) countdown & Actions */}
          {canRepay && (
            <div className="mt-6 p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <OrderCountdown
                createdAt={order.created_at}
                expiresAt={order.expires_at}
                onExpire={() => loadOrderDetail()}
                className="max-w-md"
              />

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={() => setShowCancelDialog(true)}
                  className="px-4 py-2.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold transition cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hủy đơn</span>
                </button>
                <button
                  type="button"
                  disabled={isRepaying}
                  onClick={handleRepay}
                  className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md shadow-teal-700/20 transition cursor-pointer flex items-center gap-2 disabled:opacity-60"
                >
                  {isRepaying ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang tạo thanh toán...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>
                        {order.payment_status === "FAILED"
                          ? "Thanh toán lại qua VNPay"
                          : "Thanh toán VNPay ngay"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {repayError && (
            <p className="mt-3 text-xs text-rose-600 bg-rose-50 p-3 rounded-xl border border-rose-200">
              {repayError}
            </p>
          )}
        </section>

        {/* Section 1: Packages in Order */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Gói khám trong đơn hàng
              </h2>
              <p className="text-xs text-slate-500">
                Số lượt khám khả dụng và chức năng đặt lịch trực tuyến
              </p>
            </div>
            {isPaid && (
              <span className="px-3 py-1 rounded-full bg-teal-50 text-teal-800 text-xs font-semibold border border-teal-200 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                <span>Gói khám sẵn sàng sử dụng</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4">
            {order.order_details && order.order_details.length > 0 ? (
              order.order_details.map((detail) => {
                const totalQty = detail.quantity || 1;
                const usedQty = detail.used_quantity ?? 0;
                const remainingQty = detail.remaining_quantity ?? Math.max(0, totalQty - usedQty);
                const percentUsed = Math.min(100, Math.round((usedQty / totalQty) * 100));
                const canBook = isPaid && remainingQty > 0;

                return (
                  <div
                    key={detail.id}
                    className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs hover:border-teal-200 transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
                  >
                    {/* Left: Package Info */}
                    <div className="flex items-start gap-4 min-w-0 flex-1">
                      <div className="w-16 h-16 rounded-2xl bg-teal-50 border border-teal-100 overflow-hidden shrink-0 flex items-center justify-center">
                        {detail.package?.thumbnail_url ? (
                          <img
                            src={detail.package.thumbnail_url}
                            alt={detail.package.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <PackageCheck className="w-8 h-8 text-teal-600" />
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Link
                          href={`/packages/${detail.package_id}`}
                          className="text-base font-bold text-slate-900 hover:text-teal-700 transition"
                        >
                          {detail.package?.name || "Gói khám bệnh"}
                        </Link>
                        {detail.package?.description && (
                          <p className="text-xs text-slate-500 line-clamp-1">
                            {detail.package.description}
                          </p>
                        )}
                        <p className="text-xs text-slate-600 pt-1">
                          Đơn giá:{" "}
                          <strong className="text-teal-800 font-semibold">
                            {formatVND(detail.price)}
                          </strong>{" "}
                          • Số lượng mua:{" "}
                          <strong className="text-slate-900">{totalQty} gói</strong>
                        </p>
                      </div>
                    </div>

                    {/* Middle: Progress / Quota */}
                    <div className="w-full md:w-56 shrink-0 space-y-1.5 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-medium">Tiến độ sử dụng:</span>
                        <span className="font-bold text-slate-800">
                          {usedQty}/{totalQty} lượt
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-teal-600 h-full rounded-full transition-all duration-500"
                          style={{ width: `${percentUsed}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] pt-0.5">
                        <span className="text-slate-500">Còn lại:</span>
                        <span
                          className={`font-bold ${
                            remainingQty > 0 ? "text-teal-700" : "text-rose-600"
                          }`}
                        >
                          {remainingQty} lượt khám
                        </span>
                      </div>
                    </div>

                    {/* Right: Action */}
                    <div className="shrink-0 flex items-center justify-end">
                      {canBook ? (
                        <button
                          type="button"
                          onClick={() => setSelectedDetailForBooking(detail)}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md shadow-teal-700/20 transition cursor-pointer"
                        >
                          <Video className="w-4 h-4" />
                          <span>Đặt lịch khám online</span>
                        </button>
                      ) : isPaid && remainingQty <= 0 ? (
                        <span className="px-4 py-2 rounded-xl bg-slate-100 text-slate-500 text-xs font-semibold">
                          Đã dùng hết lượt khám
                        </span>
                      ) : (
                        <span className="px-4 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                          Chờ thanh toán đơn hàng
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 text-xs text-slate-500">
                Không có dữ liệu chi tiết gói khám
              </div>
            )}
          </div>
        </section>

        {/* Section 2: Appointments Booked from this Order */}
        {order.appointments && order.appointments.length > 0 && (
          <section className="space-y-4 pt-4 border-t border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Lịch hẹn đã đặt từ đơn hàng này ({order.appointments.length})
              </h2>
              <p className="text-xs text-slate-500">
                Danh sách các ca khám trực tuyến đã được xếp lịch
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {order.appointments.map((apt: OrderAppointmentSummary) => (
                <div
                  key={apt.id}
                  className="rounded-3xl border border-teal-100 bg-white p-5 shadow-xs space-y-3 hover:border-teal-300 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[11px] font-bold">
                      {apt.appointment_type || "ONLINE"}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      Trạng thái: <strong className="text-teal-700">{apt.status}</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold shrink-0">
                      {apt.doctor?.avatar ? (
                        <img
                          src={apt.doctor.avatar}
                          alt={apt.doctor.full_name}
                          className="w-full h-full object-cover rounded-xl"
                        />
                      ) : (
                        <Stethoscope className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {apt.doctor?.full_name || "Bác sĩ chuyên khoa"}
                      </p>
                      <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>
                          {TIME_SLOTS[apt.time_type as TimeType]?.label || apt.time_type} - {apt.date}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl space-y-1">
                    <p className="truncate">
                      Bệnh nhân: <strong className="text-slate-800">{apt.patient_name}</strong> ({apt.patient_phone})
                    </p>
                    {apt.symptoms && (
                      <p className="text-[11px] text-slate-500 line-clamp-1 italic">
                        &ldquo;{apt.symptoms}&rdquo;
                      </p>
                    )}
                  </div>

                  {apt.meeting_link && (
                    <a
                      href={apt.meeting_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition shadow-xs"
                    >
                      <Video className="w-4 h-4" />
                      <span>Vào phòng khám online</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Cancel Order Dialog */}
      <CancelOrderDialog
        isOpen={showCancelDialog}
        orderCode={order.order_code}
        isCancelling={isCancelling}
        onConfirm={handleConfirmCancel}
        onClose={() => setShowCancelDialog(false)}
      />

      {/* Book From Order Modal */}
      <BookFromOrderModal
        isOpen={!!selectedDetailForBooking}
        orderDetail={selectedDetailForBooking}
        onClose={() => setSelectedDetailForBooking(null)}
        onSuccess={handleBookingSuccess}
      />
    </main>
  );
}
