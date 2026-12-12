"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  HeartPulse,
  Pill,
  Printer,
  Ruler,
  Scale,
  Stethoscope,
  Thermometer,
  UserRound,
  Wind,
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
  recommend: "Tự theo dõi tại nhà, nếu sốt cao > 39 độ thì tái khám ngay",
  notes: "Tái khám sau 2 tuần nếu đau không cải thiện.",
  vital_signs: {
    blood_pressure: "120/80",
    heart_rate: 82,
    respiratory_rate: 18,
    temperature: 37.2,
    weight: 65.5,
    height: 170,
    oxygen_saturation: 98,
  },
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
    quantity: 7,
    unit: "viên",
  },
  {
    id: 2,
    medicine_name: "Eperisone 50mg",
    dosage: "1 viên/lần",
    frequency: "2 lần/ngày sau ăn",
    duration: "7 ngày",
    quantity: 14,
    unit: "viên",
  },
  {
    id: 3,
    medicine_name: "Mecobalamin 500mcg",
    dosage: "1 viên/lần",
    frequency: "3 lần/ngày sau ăn",
    duration: "14 ngày",
    quantity: 42,
    unit: "viên",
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
  const recommendation =
    record?.recommend ??
    record?.recommed ??
    record?.recommendation;
  const vitalSigns = {
    blood_pressure: record?.vital_signs?.blood_pressure ?? record?.blood_pressure,
    heart_rate: record?.vital_signs?.heart_rate ?? record?.heart_rate,
    respiratory_rate:
      record?.vital_signs?.respiratory_rate ?? record?.respiratory_rate,
    temperature: record?.vital_signs?.temperature ?? record?.temperature,
    weight: record?.vital_signs?.weight ?? record?.weight,
    height: record?.vital_signs?.height ?? record?.height,
    oxygen_saturation:
      record?.vital_signs?.oxygen_saturation ?? record?.oxygen_saturation,
  };
  const vitalItems = [
    {
      label: "Huyết áp",
      value: vitalSigns.blood_pressure,
      unit: "mmHg",
      icon: Activity,
    },
    {
      label: "Mạch tim",
      value: vitalSigns.heart_rate,
      unit: "lần/phút",
      icon: HeartPulse,
    },
    {
      label: "Nhiệt độ",
      value: vitalSigns.temperature,
      unit: "°C",
      icon: Thermometer,
    },
    {
      label: "Nhịp thở",
      value: vitalSigns.respiratory_rate,
      unit: "lần/phút",
      icon: Wind,
    },
    {
      label: "Cân nặng",
      value: vitalSigns.weight,
      unit: "kg",
      icon: Scale,
    },
    {
      label: "Chiều cao",
      value: vitalSigns.height,
      unit: "cm",
      icon: Ruler,
    },
    {
      label: "SpO2",
      value: vitalSigns.oxygen_saturation,
      unit: "%",
      icon: Activity,
    },
  ].filter((item) => item.value !== undefined && item.value !== null && item.value !== "");

  if (mounted && !token && new URLSearchParams(window.location.search).get("demo") !== "true") {
    return (
      <section className="min-h-[58vh] bg-[#f6f8f7] px-4 py-16">
        <div className="mx-auto max-w-xl rounded-[28px] border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-2xl font-semibold text-slate-900">Đăng nhập để xem hồ sơ bệnh án</h1>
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
          <Link href="/medical-records" className="hover:text-teal-700">Hồ sơ bệnh án</Link>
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
              <ArrowLeft className="h-4 w-4" /> Quay lại hồ sơ bệnh án
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <header className="rounded-[28px] border border-slate-200 bg-white p-6 sm:p-8">
              <div className="flex flex-col gap-5 border-b border-slate-100 pb-6 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Hồ sơ bệnh án điện tử</p>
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

            <section className="rounded-[24px] border border-slate-200 bg-white p-6 sm:p-8">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-rose-700">
                  <HeartPulse className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Chỉ số sinh hiệu</h2>
                  <p className="text-xs text-slate-500">Các số đo được ghi nhận trong lần khám</p>
                </div>
              </div>

              {vitalItems.length > 0 ? (
                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {vitalItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.label} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs font-semibold text-slate-500">{item.label}</p>
                          <Icon className="h-4 w-4 text-teal-700" />
                        </div>
                        <p className="mt-3 text-xl font-semibold text-slate-900">
                          {item.value}
                          <span className="ml-1 text-xs font-medium text-slate-500">{item.unit}</span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-slate-500">
                  Chưa có chỉ số sinh hiệu trong hồ sơ này.
                </p>
              )}
            </section>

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
                {recommendation && (
                  <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-sky-800">Khuyến nghị điều trị</p>
                    <p className="mt-2 leading-7 text-slate-700">{recommendation}</p>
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
                  <h2 className="text-lg font-semibold text-slate-900">Danh mục đơn thuốc điều trị</h2>
                  <p className="text-xs text-slate-500">{prescriptions.length} loại thuốc</p>
                </div>
              </div>

              {prescriptions.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">Hồ sơ này không có đơn thuốc.</p>
              ) : (
                <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full min-w-[860px] text-left text-sm">
                    <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
                      <tr>
                        <th className="w-14 px-4 py-3 text-center">STT</th>
                        <th className="px-4 py-3">Thuốc</th>
                        <th className="px-4 py-3">Liều dùng</th>
                        <th className="px-4 py-3">Tần suất</th>
                        <th className="px-4 py-3">Thời gian</th>
                        <th className="px-4 py-3">Số lượng</th>
                        <th className="px-4 py-3">Hướng dẫn</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {prescriptions.map((item, index) => (
                        <tr key={item.id} className="text-slate-700">
                          <td className="px-4 py-4 text-center font-medium text-slate-500">{index + 1}</td>
                          <td className="px-4 py-4 font-semibold text-slate-900">{item.medicine_name}</td>
                          <td className="px-4 py-4">{item.dosage || "Theo chỉ định"}</td>
                          <td className="px-4 py-4">{item.frequency || "Theo chỉ định"}</td>
                          <td className="px-4 py-4">{item.duration || "Theo chỉ định"}</td>
                          <td className="px-4 py-4 whitespace-nowrap">{item.quantity ?? "-"} {item.unit ?? ""}</td>
                          <td className="max-w-64 px-4 py-4 leading-6">{item.instructions || "Theo chỉ dẫn bác sĩ"}</td>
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
