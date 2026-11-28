"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import {
  CheckCircle2,
  LoaderCircle,
  XCircle,
  Receipt,
  ArrowRight,
  RotateCcw,
  ShoppingBag,
  CreditCard,
  Building2,
  Calendar,
  AlertCircle,
} from "lucide-react";
import { verifyPaymentReturnAPI, repayOrderPaymentAPI } from "@/app/lib/payment.api";
import { useCartStore } from "@/app/store/CartStore";

const formatVND = (price: number | string) =>
  `${Number(price || 0).toLocaleString("vi-VN")} đ`;

function PaymentResult() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const clearCart = useCartStore((state) => state.clearCart);

  const [status, setStatus] = useState<"loading" | "success" | "failed">("loading");
  const [message, setMessage] = useState("Đang kết nối và xác nhận kết quả thanh toán với VNPay...");
  const [orderCode, setOrderCode] = useState<string>("");
  const [amount, setAmount] = useState<number | null>(null);
  const [transactionNo, setTransactionNo] = useState<string>("");
  const [bankCode, setBankCode] = useState<string>("");
  const [payDate, setPayDate] = useState<string>("");

  const [isRepaying, setIsRepaying] = useState(false);
  const [repayError, setRepayError] = useState("");

  useEffect(() => {
    let active = true;

    const verify = async () => {
      const params: Record<string, string> = {};
      searchParams.forEach((value, key) => {
        params[key] = value;
      });

      const rawTxnRef = params.vnp_TxnRef || "";
      const extractedCode = rawTxnRef.split("_")[0] || rawTxnRef;
      if (extractedCode) setOrderCode(extractedCode);

      if (params.vnp_Amount) {
        setAmount(Number(params.vnp_Amount) / 100);
      }
      if (params.vnp_TransactionNo) setTransactionNo(params.vnp_TransactionNo);
      if (params.vnp_BankCode) setBankCode(params.vnp_BankCode);
      if (params.vnp_PayDate) setPayDate(params.vnp_PayDate);

      try {
        const result = await verifyPaymentReturnAPI(params);
        if (!active) return;

        if (result?.isSuccess) {
          clearCart();
          setStatus("success");
          setMessage(
            result.message ||
              "Giao dịch thanh toán thành công! Toàn bộ gói khám đã được nạp vào tài khoản của bạn."
          );
          if (result.order_code) setOrderCode(result.order_code);
        } else {
          setStatus("failed");
          setMessage(
            result.message ||
              "Giao dịch thanh toán không thành công, bị hủy hoặc quá thời hạn quy định (15 phút)."
          );
        }
      } catch (err: any) {
        if (!active) return;
        setStatus("failed");
        setMessage(
          err?.response?.data?.message ||
            err?.message ||
            "Không thể xác nhận kết quả thanh toán. Vui lòng kiểm tra lại đơn hàng."
        );
      }
    };

    verify();

    return () => {
      active = false;
    };
  }, [searchParams, clearCart]);

  const handleRepay = async () => {
    if (!orderCode) {
      router.push("/orders");
      return;
    }
    setIsRepaying(true);
    setRepayError("");
    try {
      const res = await repayOrderPaymentAPI(orderCode);
      if (res.payment_url) {
        window.location.assign(res.payment_url);
        return;
      }
      throw new Error("Không nhận được đường dẫn thanh toán từ máy chủ");
    } catch (err: any) {
      setRepayError(
        err?.response?.data?.message || err?.message || "Không thể khởi tạo thanh toán lại"
      );
      setIsRepaying(false);
    }
  };

  const formattedPayDate = payDate
    ? `${payDate.slice(6, 8)}/${payDate.slice(4, 6)}/${payDate.slice(0, 4)} ${payDate.slice(8, 10)}:${payDate.slice(10, 12)}`
    : "";

  return (
    <main className="min-h-[80vh] bg-slate-50/70 px-4 py-12 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="mx-auto w-full max-w-lg rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-xs space-y-6">
        {/* Status Indicator Banner */}
        <div className="text-center space-y-3">
          {status === "loading" && (
            <div className="w-16 h-16 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
              <LoaderCircle className="h-8 w-8 animate-spin" />
            </div>
          )}
          {status === "success" && (
            <div className="w-16 h-16 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-10 h-10 stroke-[2.2]" />
            </div>
          )}
          {status === "failed" && (
            <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <XCircle className="h-10 h-10 stroke-[2.2]" />
            </div>
          )}

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {status === "loading"
              ? "Đang xác thực thanh toán"
              : status === "success"
              ? "Thanh toán thành công!"
              : "Thanh toán chưa hoàn tất"}
          </h1>

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
            {message}
          </p>
        </div>

        {/* Transaction Receipt Card */}
        {orderCode && (
          <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-slate-400" /> Mã đơn hàng:
              </span>
              <span className="font-mono font-bold text-slate-800">{orderCode}</span>
            </div>

            {amount !== null && (
              <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-slate-400" /> Số tiền thanh toán:
                </span>
                <span className="font-bold text-teal-800 text-sm">{formatVND(amount)}</span>
              </div>
            )}

            {transactionNo && (
              <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                <span className="text-slate-500">Mã giao dịch VNPay:</span>
                <span className="font-mono font-semibold text-slate-700">{transactionNo}</span>
              </div>
            )}

            {bankCode && (
              <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" /> Ngân hàng:
                </span>
                <span className="font-bold text-slate-700">{bankCode}</span>
              </div>
            )}

            {formattedPayDate && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" /> Thời gian:
                </span>
                <span className="font-medium text-slate-700">{formattedPayDate}</span>
              </div>
            )}
          </div>
        )}

        {repayError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{repayError}</span>
          </div>
        )}

        {/* Action CTAs */}
        <div className="space-y-2.5 pt-2">
          {status === "success" && (
            <>
              {orderCode && (
                <Link
                  href={`/orders/${orderCode}`}
                  className="flex items-center justify-center gap-2 w-full px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md shadow-teal-700/20 transition cursor-pointer"
                >
                  <span>Xem chi tiết & Đặt lịch khám ngay</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
              <Link
                href="/orders"
                className="flex items-center justify-center gap-2 w-full px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
              >
                <span>Quản lý tất cả đơn hàng</span>
              </Link>
            </>
          )}

          {status === "failed" && (
            <>
              <button
                type="button"
                disabled={isRepaying}
                onClick={handleRepay}
                className="flex items-center justify-center gap-2 w-full px-5 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md shadow-teal-700/20 transition cursor-pointer disabled:opacity-60"
              >
                <RotateCcw className={`w-4 h-4 ${isRepaying ? "animate-spin" : ""}`} />
                <span>{isRepaying ? "Đang xử lý..." : "Thanh toán lại qua VNPay"}</span>
              </button>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/cart"
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition text-center"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Về giỏ hàng</span>
                </Link>
                <Link
                  href="/orders"
                  className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition text-center"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Đơn hàng của tôi</span>
                </Link>
              </div>
            </>
          )}

          {status === "loading" && (
            <div className="text-center py-2">
              <span className="text-xs text-slate-400">Vui lòng chờ trong giây lát...</span>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function VNPayReturnPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-[80vh] flex items-center justify-center bg-slate-50/70">
          <LoaderCircle className="w-8 h-8 animate-spin text-teal-700" />
        </main>
      }
    >
      <PaymentResult />
    </Suspense>
  );
}
