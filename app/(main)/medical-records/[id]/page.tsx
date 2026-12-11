"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  Pill,
  Printer,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { userStore } from "@/app/store/AuthStore";
import {
  getMedicalRecordDetail,
  getMedicalRecordPrescription,
} from "@/app/lib/medical-record.api";
import type {
  MedicalPrescription,
  MedicalRecord,
} from "@/app/types/medical-record";

const DEMO_DETAIL: MedicalRecord = {
  id: 501,
  appointment_id: 103,
  patient_name: "Nguyễn Văn Nam",
  diagnosis: "Thoái hóa cột sống thắt lưng L4-L5 kèm chèn ép rễ thần kinh nhẹ",
  treatment:
    "Dùng thuốc giảm đau chống viêm phối hợp giãn cơ theo đợt 7 ngày. Hạn chế mang vật nặng, tập bài tập vật lý trị liệu vùng lưng hằng ngày.",
  notes: "Tái khám sau 2 tuần nếu đau không cải thiện.",
  visit_date: "2026-11-02",
  status: "COMPLETED",
  appointment: {
    id: 103,
    date: "2026-11-02",
    time_type: "T1",
    symptoms: "Đau mỏi vùng thắt lưng lan xuống chân trái khi đứng lâu",
  },
  doctor: {
    full_name: "BS CKII Lê Hoàng Nam",
    specialty_name: "Cơ Xương Khớp",
  },
};

const DEMO_PRESCRIPTIONS: MedicalPrescription[] = [
  {
    id: 1,
    medicine_name: "Celecoxib 200mg",
    dosage: "1 viên/lần",
    frequency: "1 lần/ngày sau ăn sáng",
    duration: "7 ngày",
  },
  {
    id: 2,
    medicine_name: "Eperisone 50mg",
    dosage: "1 viên/lần",
    frequency: "2 lần/ngày sau ăn",
    duration: "7 ngày",
  },
  {
    id: 3,
    medicine_name: "Mecobalamin 500mcg",
    dosage: "1 viên/lần",
    frequency: "3 lần/ngày sau ăn",
    duration: "14 ngày",
  },
];

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function MedicalRecordDetailPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const recordId = resolvedParams.id;
  const { token } = userStore();
  const [record, setRecord] = useState<MedicalRecord | null>(null);
  const [prescriptions, setPrescriptions] = useState<MedicalPrescription[]>([]);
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
          if (
            recordId === "501" &&
            new URLSearchParams(window.location.search).get("demo") === "true"
          ) {
            setRecord(DEMO_DETAIL);
            setPrescriptions(DEMO_PRESCRIPTIONS);
          }
          return;
        }

        const detail = await getMedicalRecordDetail(recordId);
        const items = await getMedicalRecordPrescription(recordId);
        if (active) {
          setRecord(detail);
          setPrescriptions(items.length > 0 ? items : detail.prescriptions ?? []);
        }
      } catch (err) {
        console.error("Unable to load medical record:", err);
        if (active) {
          setError("Không thể tải chi tiết hồ sơ bệnh án hoặc bạn không có quyền truy cập.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [mounted, recordId, token]);

  const formatDate = (value?: string) => {
    if (!value) return "Chưa cập nhật";
    const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleDateString("vi-VN");
  };

  const doctorName =
    record?.doctor?.full_name ??
    record?.doctor?.user?.full_name ??
    record?.appointment?.doctor?.full_name ??
    record?.appointment?.doctor?.user?.full_name ??
    "Bác sĩ chuyên khoa";
  const specialty =
    record?.doctor?.specialty_name ??
    record?.doctor?.specialty?.name ??
    record?.appointment?.doctor?.specialty_name ??
    record?.appointment?.doctor?.specialty?.name ??
    "Khám chuyên khoa";
  const patientName =
    record?.patient_name ??
    record?.appointment?.patient_name ??
    record?.appointment?.user?.full_name ??
    "Người dùng MediCare";
  const symptoms =
    record?.symptoms ??
    record?.appointment?.symptoms;

  if (mounted && !token && new URLSearchParams(window.location.search).get("demo") !== "true") {
    return (
      <section className="min-h-[58vh] bg-[#f6f8f7] px-4 py-16">
        <div className="mx-auto max-w-xl rounded-[28px] border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-2xl font-semibold text-slate-900">Đăng nhập để xem hồ sơ khám bệnh</h1>
          <Link href="/login" className="mt-6 inline-flex rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white">
            Đăng nhập
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f8f7] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <nav className="mb-6 flex items-center gap-2 text-sm text-slate-500">
          <Link href="/" className="hover:text-teal-700">Trang chủ</Link>
          <ChevronRight className="h-4 w-4" />
          <Link href="/medical-records" className="hover:text-teal-700">Sổ khám bệnh</Link>
          <ChevronRight className="h-4 w-4" />
          <span className="font-medium text-slate-800">Hồ sơ #{recordId}</span>
        </nav>

        {loading ? (
          <div className="rounded-[28px] border border-slate-200 bg-white p-8">
            <div className="h-7 w-56 animate-pulse rounded-lg bg-slate-200" />
            <div className="mt-6 h-64 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        ) : error || !record ? (
          <div className="rounded-[28px] border border-rose-200 bg-white p-10 text-center">
            <ClipboardCheck className="mx-auto h-10 w-10 text-rose-400" />
            <h1 className="mt-4 text-xl font-semibold text-slate-900">Không thể mở hồ sơ bệnh án</h1>
            <p className="mt-2 text-sm text-slate-500">{error}</p>
            <Link href="/medical-records" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white">
              <ArrowLeft className="h-4 w-4" /> Quay lại sổ khám bệnh
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <header className="rounded-[28px] border border-slate-200 bg-white p-6 sm:p-8">
              <div className="flex flex-col gap-5 border-b border-slate-100 pb-6 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Hồ sơ khám bệnh điện tử</p>
                  <h1 className="mt-2 text-2xl font-semibold text-slate-900">Hồ sơ #{record.record_code ?? record.id}</h1>
                  <p className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                    <CalendarDays className="h-4 w-4" />
                    Ngày khám: {formatDate(record.visit_date ?? record.appointment?.date ?? record.created_at)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex h-10 items-center gap-2 self-start rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Printer className="h-4 w-4" /> In kết quả
                </button>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <Stethoscope className="h-4 w-4 text-teal-600" /> Bác sĩ khám
                  </p>
                  <p className="mt-2 font-semibold text-slate-900">{doctorName}</p>
                  <p className="mt-1 text-sm text-teal-700">{specialty}</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <UserRound className="h-4 w-4 text-teal-600" /> Bệnh nhân
                  </p>
                  <p className="mt-2 font-semibold text-slate-900">
                    {patientName}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Mã lần khám: #{record.appointment_id ?? record.appointment?.id ?? "Không có"}
                  </p>
                </div>
              </div>
            </header>

            {symptoms && (
              <section className="rounded-[24px] border border-slate-200 bg-white p-6">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Triệu chứng / lý do khám</p>
                <p className="mt-3 text-sm leading-7 text-slate-700">{symptoms}</p>
              </section>
            )}

            <section className="rounded-[24px] border border-teal-200/80 bg-white p-6 sm:p-8">
              <div className="flex items-center gap-3 border-b border-teal-100 pb-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-600 text-white">
                  <ClipboardCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Chẩn đoán &amp; phác đồ điều trị</h2>
                  <p className="text-xs text-slate-500">Kết quả chính thức từ bác sĩ chuyên khoa</p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <div className="rounded-2xl border border-teal-100 bg-teal-50/60 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-teal-800">Chẩn đoán</p>
                  <p className="mt-2 font-semibold leading-7 text-slate-900">
                    {record.diagnosis || "Chẩn đoán đang được cập nhật"}
                  </p>
                </div>
                {record.clinical_examination && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-700">Kết quả khám lâm sàng</p>
                    <p className="mt-2 leading-7 text-slate-700">{record.clinical_examination}</p>
                  </div>
                )}
                {(record.doctor_advice || record.treatment) && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-700">Phác đồ điều trị / Lời dặn</p>
                    <p className="mt-2 leading-7 text-slate-700">{record.doctor_advice ?? record.treatment}</p>
                  </div>
                )}
                {record.notes && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    {record.notes}
                  </div>
                )}
                {record.re_examination_date && (
                  <p className="text-sm text-slate-600">
                    Ngày tái khám: <strong>{formatDate(record.re_examination_date)}</strong>
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-[24px] border border-slate-200 bg-white p-6 sm:p-8">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <Pill className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Đơn thuốc điện tử</h2>
                  <p className="text-xs text-slate-500">{prescriptions.length} loại thuốc</p>
                </div>
              </div>

              {prescriptions.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">Hồ sơ này không có đơn thuốc.</p>
              ) : (
                <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full min-w-[620px] text-left text-sm">
                    <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Thuốc</th>
                        <th className="px-4 py-3">Liều dùng</th>
                        <th className="px-4 py-3">Số lượng</th>
                        <th className="px-4 py-3">Hướng dẫn</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {prescriptions.map((item) => (
                        <tr key={item.id} className="text-slate-700">
                          <td className="px-4 py-4 font-semibold text-slate-900">{item.medicine_name}</td>
                          <td className="px-4 py-4">{item.dosage || "Theo chỉ định"}</td>
                          <td className="px-4 py-4">{item.quantity ?? "-"} {item.unit ?? ""}</td>
                          <td className="px-4 py-4">{item.instructions || item.frequency || "Theo chỉ dẫn bác sĩ"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
                Dùng thuốc đúng liều và thời gian chỉ định. Không tự ý ngưng thuốc hoặc thay đổi liều lượng.
              </div>
            </section>

            <Link href="/medical-records" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:border-teal-200 hover:text-teal-800">
              <ArrowLeft className="h-4 w-4" /> Quay lại danh sách
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
