"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Receipt,
  Search,
  Filter,
  ArrowRight,
  PackageCheck,
  Loader2,
  RefreshCw,
  ShoppingBag,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  XCircle,
} from "lucide-react";
import { Order, OrderPaymentStatus } from "@/app/types/order";
import { getUserOrdersAPI, cancelOrderAPI } from "@/app/lib/order.api";
import { userStore } from "@/app/store/AuthStore";
import { OrderCard } from "@/app/components/orders/OrderCard";
import { CancelOrderDialog } from "@/app/components/orders/CancelOrderDialog";

const TABS: Array<{ label: string; value: string; icon: React.FC<{ className?: string }> }> = [
  { label: "Tất cả", value: "ALL", icon: Filter },
  { label: "Chờ thanh toán", value: "UNPAID", icon: Clock },
  { label: "Đã thanh toán", value: "PAID", icon: CheckCircle2 },
  { label: "Thất bại / Đã hủy", value: "FAILED", icon: XCircle },
];

function OrdersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { token, user } = userStore();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>(
    searchParams.get("status")?.toUpperCase() || "ALL"
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);

  // Cancel dialog state
  const [selectedOrderToCancel, setSelectedOrderToCancel] = useState<Order | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getUserOrdersAPI({
        page: currentPage,
        pageSize: 6,
        status: activeTab !== "ALL" ? activeTab : undefined,
      });

      setOrders(res.orders || []);
      setTotalPages(res.pagination?.totalPages || 1);
      setTotalOrders(res.pagination?.total || 0);
    } catch (error) {
      console.error("Lỗi tải danh sách đơn hàng:", error);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [activeTab, currentPage]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleTabChange = (status: string) => {
    setActiveTab(status);
    setCurrentPage(1);
  };

  const handleConfirmCancel = async () => {
    if (!selectedOrderToCancel) return;
    setIsCancelling(true);
    try {
      await cancelOrderAPI(selectedOrderToCancel.id || selectedOrderToCancel.order_code);
      setToastMessage("Hủy đơn hàng thành công!");
      setSelectedOrderToCancel(null);
      fetchOrders();
      setTimeout(() => setToastMessage(""), 4000);
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || "Không thể hủy đơn hàng");
    } finally {
      setIsCancelling(false);
    }
  };

  // Client-side search filter
  const displayedOrders = orders.filter((o) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase().trim();
    const matchCode = o.order_code.toLowerCase().includes(term);
    const matchPackage = o.order_details?.some((d) =>
      d.package?.name?.toLowerCase().includes(term)
    );
    return matchCode || matchPackage;
  });

  return (
    <main className="min-h-[75vh] bg-slate-50/70 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Breadcrumb & Title */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1.5">
              <Link href="/" className="hover:text-teal-700">Trang chủ</Link>
              <span>/</span>
              <span className="text-slate-800 font-semibold">Đơn hàng của tôi</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Quản lý đơn hàng & Gói khám
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500">
              Theo dõi lịch sử đơn hàng, tiến độ thanh toán và lượt sử dụng gói khám
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchOrders}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-teal-700 shadow-2xs transition cursor-pointer"
              title="Làm mới danh sách"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Làm mới</span>
            </button>
            <Link
              href="/packages"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 shadow-xs transition"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Mua thêm gói khám</span>
            </Link>
          </div>
        </div>

        {/* Toast Alert */}
        {toastMessage && (
          <div className="p-4 rounded-2xl bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-800 flex items-center justify-between animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-teal-600" />
              <span>{toastMessage}</span>
            </div>
            <button onClick={() => setToastMessage("")} className="text-slate-400 hover:text-slate-600">
              ✕
            </button>
          </div>
        )}

        {/* Filter Tabs & Search Bar */}
        <div className="rounded-3xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.value;
                return (
                  <button
                    key={tab.value}
                    onClick={() => handleTabChange(tab.value)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                      isActive
                        ? "bg-teal-700 text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative min-w-[240px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm theo mã đơn hoặc tên gói..."
                className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-teal-700 bg-slate-50/50"
              />
            </div>
          </div>
        </div>

        {/* Orders List */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xs animate-pulse space-y-4"
              >
                <div className="flex justify-between items-center">
                  <div className="h-5 w-40 bg-slate-200 rounded-md" />
                  <div className="h-6 w-24 bg-slate-200 rounded-full" />
                </div>
                <div className="h-16 bg-slate-100 rounded-2xl" />
                <div className="flex justify-between items-center pt-2">
                  <div className="h-6 w-32 bg-slate-200 rounded-md" />
                  <div className="h-9 w-28 bg-slate-200 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : displayedOrders.length === 0 ? (
          /* Empty state */
          <div className="rounded-3xl border border-slate-200/90 bg-white p-12 text-center shadow-xs space-y-4">
            <div className="w-16 h-16 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
              <PackageCheck className="w-8 h-8 stroke-[1.8]" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                {searchTerm
                  ? "Không tìm thấy đơn hàng phù hợp"
                  : activeTab !== "ALL"
                  ? `Không có đơn hàng nào ở trạng thái này`
                  : "Bạn chưa có đơn hàng nào"}
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {searchTerm
                  ? "Vui lòng thử tìm kiếm bằng từ khóa khác hoặc xóa bộ lọc."
                  : "Khám phá các gói khám bệnh chuyên sâu tại MediCare để chăm sóc sức khỏe gia đình bạn."}
              </p>
            </div>
            <div>
              <Link
                href="/packages"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold shadow-xs transition"
              >
                <span>Khám phá các gói khám</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          /* Order Cards */
          <div className="space-y-4">
            {displayedOrders.map((order) => (
              <OrderCard
                key={order.id || order.order_code}
                order={order}
                onCancelClick={(ord) => setSelectedOrderToCancel(ord)}
                onRefresh={fetchOrders}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between pt-4">
            <p className="text-xs text-slate-500">
              Hiển thị <strong className="text-slate-800">{displayedOrders.length}</strong> trên tổng{" "}
              <strong className="text-slate-800">{totalOrders}</strong> đơn hàng
            </p>

            <div className="flex items-center gap-1.5">
              <button
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                aria-label="Trang trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {Array.from({ length: totalPages }).map((_, idx) => {
                const pageNumber = idx + 1;
                const isCurrent = pageNumber === currentPage;
                return (
                  <button
                    key={pageNumber}
                    onClick={() => setCurrentPage(pageNumber)}
                    className={`w-8 h-8 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      isCurrent
                        ? "bg-teal-700 text-white shadow-2xs"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {pageNumber}
                  </button>
                );
              })}

              <button
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                aria-label="Trang kế tiếp"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Cancel Order Confirmation Dialog */}
      <CancelOrderDialog
        isOpen={!!selectedOrderToCancel}
        orderCode={selectedOrderToCancel?.order_code || ""}
        isCancelling={isCancelling}
        onConfirm={handleConfirmCancel}
        onClose={() => setSelectedOrderToCancel(null)}
      />
    </main>
  );
}

export default function OrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[75vh] flex items-center justify-center bg-slate-50/70">
          <Loader2 className="w-8 h-8 animate-spin text-teal-700" />
        </div>
      }
    >
      <OrdersContent />
    </Suspense>
  );
}
