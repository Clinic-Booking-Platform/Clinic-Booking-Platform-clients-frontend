"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CreditCard,
  ChevronRight,
  PackageCheck,
  CalendarDays,
  Receipt,
  Loader2,
  Trash2,
} from "lucide-react";
import { Order } from "@/app/types/order";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { OrderCountdown } from "./OrderCountdown";
import { repayOrderPaymentAPI } from "@/app/lib/payment.api";

const formatVND = (price: number | string) =>
  `${Number(price || 0).toLocaleString("vi-VN")} đ`;

const formatDate = (dateStr: string) => {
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

interface OrderCardProps {
  order: Order;
  onCancelClick?: (order: Order) => void;
  onRefresh?: () => void;
}

export const OrderCard: React.FC<OrderCardProps> = ({
  order,
  onCancelClick,
  onRefresh,
}) => {
  const [isRepaying, setIsRepaying] = useState(false);
  const [repayError, setRepayError] = useState("");
  const [isExpiredLocal, setIsExpiredLocal] = useState(Boolean(order.is_expired));

  const isCancelled = Boolean(order.deleted_at);
  const canRepay =
    (order.payment_status === "UNPAID" || order.payment_status === "FAILED") &&
    !isCancelled &&
    !isExpiredLocal;
  const isPaid = order.payment_status === "PAID";

  const handleRepay = async () => {
    setIsRepaying(true);
    setRepayError("");
    try {
      const res = await repayOrderPaymentAPI(order.id || order.order_code);
      if (res.payment_url) {
        window.location.assign(res.payment_url);
        return;
      }
      throw new Error("Không nhận được đường dẫn thanh toán từ hệ thống");
    } catch (err: any) {
      setRepayError(
        err?.response?.data?.message || err?.message || "Không thể khởi tạo thanh toán lại"
      );
      setIsRepaying(false);
    }
  };

  const handleExpire = () => {
    setIsExpiredLocal(true);
    onRefresh?.();
  };

  const totalItems =
    order.total_items ||
    order.order_details?.reduce((sum, item) => sum + (item.quantity || 1), 0) ||
    order.order_details?.length ||
    1;

  return (
    <article className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs hover:shadow-md transition-all">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Mã đơn:</span>
              <span className="font-mono text-sm font-bold text-slate-900 tracking-tight">
                {order.order_code}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
              <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
              <span>{formatDate(order.created_at)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <OrderStatusBadge
            status={order.payment_status}
            isExpired={isExpiredLocal}
            isCancelled={isCancelled}
          />
        </div>
      </div>

      {/* Middle row: Countdown if UNPAID or FAILED (still within 15m and not cancelled) */}
      {canRepay && (
        <div className="mt-4">
          <OrderCountdown
            createdAt={order.created_at}
            expiresAt={order.expires_at}
            onExpire={handleExpire}
            className="w-full"
          />
        </div>
      )}

      {/* Items Preview */}
      <div className="mt-4 divide-y divide-slate-100">
        {order.order_details && order.order_details.length > 0 ? (
          order.order_details.slice(0, 3).map((detail) => (
            <div key={detail.id} className="py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 overflow-hidden shrink-0 flex items-center justify-center">
                  {detail.package?.thumbnail_url ? (
                    <img
                      src={detail.package.thumbnail_url}
                      alt={detail.package.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <PackageCheck className="w-5 h-5 text-teal-600" />
                  )}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-slate-900 truncate">
                    {detail.package?.name || "Gói khám sức khỏe"}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Số lượng: <strong className="text-slate-800">{detail.quantity}</strong>
                    {isPaid && detail.remaining_quantity !== undefined && (
                      <span className="ml-2 px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 font-semibold text-[11px]">
                        Còn {detail.remaining_quantity} lượt khám
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-sm font-bold text-slate-900">
                  {formatVND(Number(detail.price) * (detail.quantity || 1))}
                </span>
              </div>
            </div>
          ))
        ) : (
          <div className="py-3 text-xs text-slate-500 italic">
            Thông tin chi tiết gói khám trong đơn hàng
          </div>
        )}

        {order.order_details && order.order_details.length > 3 && (
          <p className="py-2 text-xs text-slate-500 font-medium text-center">
            +{order.order_details.length - 3} gói khám khác...
          </p>
        )}
      </div>

      {repayError && (
        <p className="mt-3 text-xs text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
          {repayError}
        </p>
      )}

      {/* Footer row: Total Price & Action buttons */}
      <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs text-slate-500">
            Tổng ({totalItems} gói khám):
          </span>
          <div className="text-lg sm:text-xl font-bold text-teal-800">
            {formatVND(order.total_price)}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canRepay && (
            <>
              {onCancelClick && (
                <button
                  type="button"
                  onClick={() => onCancelClick(order)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hủy đơn</span>
                </button>
              )}

              <button
                type="button"
                disabled={isRepaying}
                onClick={handleRepay}
                className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-sm transition flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isRepaying ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang chuyển hướng...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>
                      {order.payment_status === "FAILED"
                        ? "Thanh toán lại"
                        : "Thanh toán ngay"}
                    </span>
                  </>
                )}
              </button>
            </>
          )}

          <Link
            href={`/orders/${order.id || order.order_code}`}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition ${
              isPaid
                ? "bg-teal-700 hover:bg-teal-800 text-white shadow-sm"
                : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <span>{isPaid ? "Chi tiết & Đặt lịch" : "Xem chi tiết"}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
};
