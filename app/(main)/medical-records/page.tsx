"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ClipboardPlus,
  FileText,
  Pill,
  Search,
  Stethoscope,
} from "lucide-react";
import { userStore } from "@/app/store/AuthStore";
import {
  getMedicalRecords,
} from "@/app/lib/medical-record.api";
import type {
  MedicalRecord,
  MedicalRecordPagination,
} from "@/app/types/medical-record";

const DEMO_RECORDS: MedicalRecord[] = [
  {
    id: 501,
    appointment_id: 103,
    patient_name: "Nguyễn Văn Nam",
    diagnosis: "Thoái hóa cột sống thắt lưng L4-L5 kèm chèn ép rễ thần kinh nhẹ",
    treatment: "Giảm đau chống viêm, tập vật lý trị liệu vùng lưng hằng ngày.",
    visit_date: "2026-11-02",
    status: "COMPLETED",
    doctor: {
      full_name: "BS CKII Lê Hoàng Nam",
      specialty_name: "Cơ Xương Khớp",
    },
  },
  {
    id: 502,
    appointment_id: 98,
    patient_name: "Nguyễn Văn Nam",
    diagnosis: "Viêm da cơ địa mức độ nhẹ",
    treatment: "Dưỡng ẩm da, tránh tác nhân kích ứng và dùng thuốc theo toa.",
    visit_date: "2026-09-18",
    status: "COMPLETED",
    doctor: {
      full_name: "ThS.BS Trần Thị Mai",
      specialty_name: "Da liễu",
    },
  },
];

export default function MedicalRecordsPage() {
  const { token } = userStore();
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [pagination, setPagination] = useState<MedicalRecordPagination>({
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      setError("");
      try {
        if (!token) {
          if (new URLSearchParams(window.location.search).get("demo") === "true") {
            setRecords(DEMO_RECORDS);
            setPagination({ total: DEMO_RECORDS.length, page: 1, pageSize: 10, totalPages: 1 });
          } else {
            setRecords([]);
          }
          return;
        }
        const data = await getMedicalRecords(page, 10);
        if (active) {
          setRecords(data.records);
          setPagination(data.pagination);
        }
      } catch (err) {
        console.error("Unable to load medical records:", err);
        if (active) setError("Không thể tải sổ khám bệnh. Vui lòng thử lại.");
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [mounted, page, token]);

  const filteredRecords = records.filter((record) => {
    const doctorName =
      record.doctor?.full_name ??
      record.doctor?.user?.full_name ??
      "";
    const haystack = [
      record.id,
      record.diagnosis,
      record.treatment,
      doctorName,
    ].join(" ").toLowerCase();
    return haystack.includes(search.trim().toLowerCase());
  });

  const formatDate = (value?: string) => {
    if (!value) return "Chưa cập nhật";
    const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleDateString("vi-VN");
  };

  if (mounted && !token && new URLSearchParams(window.location.search).get("demo") !== "true") {
    return (
      <section className="min-h-[58vh] bg-[#f6f8f7] px-4 py-16">
        <div className="mx-auto max-w-xl rounded-[28px] border border-slate-200 bg-white p-8 text-center shadow-xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <ClipboardPlus className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-2xl font-semibold text-slate-900">Đăng nhập để xem sổ khám bệnh</h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            Hồ sơ bệnh án và đơn thuốc của bạn được bảo vệ trong tài khoản MediCare.
          </p>
          <Link href="/login" className="mt-6 inline-flex rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800">
            Đăng nhập
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f8f7] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <nav className="mb-6 flex items-center gap-2 text-sm text-slate-500">
          <Link href="/" className="hover:text-teal-700">Trang chủ</Link>
          <ChevronRight className="h-4 w-4" />
          <span className="font-medium text-slate-800">Sổ khám bệnh &amp; Đơn thuốc</span>
        </nav>

        <header className="overflow-hidden rounded-[28px] bg-[#123b39] px-6 py-8 text-white sm:px-9">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-200">Hồ sơ y tế điện tử</p>
              <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Sổ khám bệnh &amp; Đơn thuốc</h1>
              <p className="mt-2 text-sm text-white/70">Theo dõi lịch sử lần khám, chẩn đoán và toa thuốc.</p>
            </div>
            <Link href="/my-appointments" className="inline-flex items-center gap-2 self-start rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/15">
              <ArrowLeft className="h-4 w-4" /> Lịch hẹn của tôi
            </Link>
          </div>
        </header>

        <section className="mt-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Danh sách hồ sơ bệnh án</h2>
              <p className="mt-1 text-sm text-slate-500">{pagination.total} hồ sơ đã lưu</p>
            </div>
            <label className="relative block sm:w-72">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tìm bác sĩ, chẩn đoán..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
              />
            </label>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[1, 2, 3, 4].map((item) => (
                <div key={item} className="h-52 animate-pulse rounded-[24px] border border-slate-200 bg-white" />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-[24px] border border-rose-200 bg-white p-10 text-center">
              <p className="font-semibold text-rose-700">{error}</p>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="rounded-[24px] border border-slate-200 bg-white p-12 text-center">
              <FileText className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-4 font-semibold text-slate-900">Chưa có hồ sơ bệnh án</h3>
              <p className="mt-2 text-sm text-slate-500">Hồ sơ sẽ xuất hiện sau khi buổi khám được hoàn thành.</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {filteredRecords.map((record) => {
                const doctorName =
                  record.doctor?.full_name ??
                  record.doctor?.user?.full_name ??
                  record.appointment?.doctor?.full_name ??
                  record.appointment?.doctor?.user?.full_name ??
                  "Bác sĩ chuyên khoa";
                const specialty =
                  record.doctor?.specialty_name ??
                  record.doctor?.specialty?.name ??
                  record.appointment?.doctor?.specialty_name ??
                  record.appointment?.doctor?.specialty?.name ??
                  "Khám chuyên khoa";
                return (
                  <article key={record.id} className="rounded-[24px] border border-slate-200/80 bg-white p-5 shadow-[0_16px_45px_-40px_rgba(15,23,42,0.35)] sm:p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                        <Stethoscope className="h-5 w-5" />
                      </div>
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                        Đã hoàn thành
                      </span>
                    </div>
                    <p className="mt-5 text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                      Hồ sơ #{record.record_code ?? record.id} · {formatDate(record.visit_date ?? record.appointment?.date ?? record.created_at)}
                    </p>
                    <h3 className="mt-2 line-clamp-2 text-lg font-semibold leading-7 text-slate-900">
                      {record.diagnosis || "Chẩn đoán đang được cập nhật"}
                    </h3>
                    <p className="mt-3 text-sm text-slate-600">{doctorName}</p>
                    <p className="mt-1 text-xs text-teal-700">{specialty}</p>
                    <Link
                      href={`/medical-records/${record.id}`}
                      className="mt-5 inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800"
                    >
                      <Pill className="h-4 w-4" />
                      Xem chi tiết &amp; toa thuốc
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </article>
                );
              })}
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-sm font-medium text-slate-600">{page} / {pagination.totalPages}</span>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((value) => value + 1)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
