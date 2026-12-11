"use client";

import React from "react";
import { AlertTriangle, Loader2 } from "lucide-react";

interface CancelOrderDialogProps {
  isOpen: boolean;
  orderCode: string;
  isCancelling: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export const CancelOrderDialog: React.FC<CancelOrderDialogProps> = ({
  isOpen,
  orderCode,
  isCancelling,
  onConfirm,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-dialog-title"
      >
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
          <AlertTriangle className="w-6 h-6 stroke-[2.2]" />
        </div>

        <h3 id="cancel-dialog-title" className="text-lg font-bold text-slate-900">
          Xác nhận hủy đơn hàng?
        </h3>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          Bạn có chắc chắn muốn hủy đơn hàng{" "}
          <strong className="text-slate-900 font-mono font-semibold">{orderCode}</strong> không?
          Sau khi hủy, bạn sẽ không thể thực hiện thanh toán cho đơn hàng này nữa.
        </p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={isCancelling}
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={isCancelling}
            onClick={onConfirm}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            {isCancelling ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Đang hủy...</span>
              </>
            ) : (
              <span>Xác nhận hủy</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
