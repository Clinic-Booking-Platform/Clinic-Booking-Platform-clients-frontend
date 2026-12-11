"use client";

import React from "react";
import { CheckCircle2, Clock, XCircle, Ban } from "lucide-react";
import { OrderPaymentStatus } from "@/app/types/order";

interface OrderStatusBadgeProps {
  status: OrderPaymentStatus | string;
  isExpired?: boolean;
  isCancelled?: boolean;
  className?: string;
}

export const OrderStatusBadge: React.FC<OrderStatusBadgeProps> = ({
  status,
  isExpired = false,
  isCancelled = false,
  className = "",
}) => {
  const normalizedStatus = (status || "").toUpperCase();

  if (normalizedStatus !== "PAID" && (isExpired || isCancelled)) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs ${className}`}
      >
        <Ban className="w-3.5 h-3.5 text-slate-500" />
        <span>{isExpired ? "Đã hủy (hết hạn)" : "Đã hủy"}</span>
      </span>
    );
  }

  switch (normalizedStatus) {
    case "PAID":
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200 shadow-2xs ${className}`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
          <span>Đã thanh toán</span>
        </span>
      );

    case "UNPAID":
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 shadow-2xs ${className}`}
        >
          <Clock className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
          <span>Chờ thanh toán</span>
        </span>
      );

    case "FAILED":
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 shadow-2xs ${className}`}
        >
          <XCircle className="w-3.5 h-3.5 text-rose-500" />
          <span>Thanh toán thất bại</span>
        </span>
      );

    case "CANCELLED":
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs ${className}`}
        >
          <Ban className="w-3.5 h-3.5 text-slate-500" />
          <span>Đã hủy</span>
        </span>
      );

    default:
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 ${className}`}
        >
          <span>{status}</span>
        </span>
      );
  }
};
