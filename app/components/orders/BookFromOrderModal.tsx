"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import {
  X,
  Calendar,
  Clock,
  Video,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Stethoscope,
  User,
  Phone,
  FileText,
  ExternalLink,
  Copy,
  Check,
  CalendarPlus,
  HeartHandshake,
} from "lucide-react";
import { OrderDetailItem } from "@/app/types/order";
import { userStore } from "@/app/store/AuthStore";
import { getDoctors } from "@/app/lib/doctor.api";
import { getDoctorSchedules } from "@/app/lib/schedule.api";
import { bookAppointmentFromOrderAPI } from "@/app/lib/order.api";
import { Doctor } from "@/app/types/Doctor";
import { Schedule, TimeType, TIME_SLOTS } from "@/app/types/schedule";
import DateSelector from "@/app/components/booking/DateSelector";
import TimeSlotSelector from "@/app/components/booking/TimeSlotSelector";

interface BookFromOrderModalProps {
  isOpen: boolean;
  orderDetail: OrderDetailItem | null;
  onClose: () => void;
  onSuccess: (newAppointment: any) => void;
}

const normalizeText = (value?: string | null) =>
  (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();

const SPECIALTY_KEYWORD_ALIASES: Array<{
  specialtyKeywords: string[];
  packageKeywords: string[];
}> = [
  {
    specialtyKeywords: ["rang ham mat", "nha khoa"],
    packageKeywords: ["rang ham mat", "rang mieng", "nha khoa", "cao rang", "tram rang", "nho rang", "nieng rang"],
  },
  {
    specialtyKeywords: ["san phu", "san-phu"],
    packageKeywords: ["san phu", "san khoa", "phu khoa", "thai san", "me bau", "tien san", "phu nu"],
  },
  {
    specialtyKeywords: ["tai mui hong"],
    packageKeywords: ["tai mui hong", "viem xoang", "viem hong", "viem tai", "amidan", "vom hong"],
  },
  {
    specialtyKeywords: ["mat", "nhan khoa"],
    packageKeywords: ["nhan khoa", "kham mat", "thi luc", "khuc xa", "can thi", "duc thuy tinh the", "day mat"],
  },
  {
    specialtyKeywords: ["da lieu"],
    packageKeywords: ["da lieu", "cham soc da", "tri mun", "viem da", "nam da", "di ung da"],
  },
  {
    specialtyKeywords: ["co xuong khop"],
    packageKeywords: ["co xuong khop", "xuong khop", "cot song", "thoat vi", "dau khop", "loang xuong"],
  },
  {
    specialtyKeywords: ["tim mach"],
    packageKeywords: ["tim mach", "huyet ap", "dien tam do", "sieu am tim"],
  },
  {
    specialtyKeywords: ["nhi"],
    packageKeywords: ["nhi khoa", "tre em", "tre nho", "so sinh"],
  },
  {
    specialtyKeywords: ["tieu hoa"],
    packageKeywords: ["tieu hoa", "da day", "dai trang", "gan mat"],
  },
  {
    specialtyKeywords: ["than kinh"],
    packageKeywords: ["than kinh", "tien dinh", "dau dau", "mat ngu"],
  },
];

const findRelatedSpecialty = (
  pkg: OrderDetailItem["package"] | undefined,
  doctors: Doctor[]
): { id: number; name: string } | null => {
  if (!pkg) return null;

  if (pkg.specialty_id) {
    const matchedDoc = doctors.find(
      (d) => d.specialty_id === pkg.specialty_id || d.specialty?.id === pkg.specialty_id
    );
    return {
      id: pkg.specialty_id,
      name: pkg.specialty?.name || matchedDoc?.specialty?.name || "Chuyên khoa liên quan",
    };
  }

  const normalizedName = normalizeText(pkg.name);
  const normalizedDesc = normalizeText(pkg.description);

  // Nếu là gói khám tổng quát / tổng hợp thuần túy (không gắn chuyên khoa cụ thể) -> không khóa cứng
  if (
    normalizedName.includes("tong quat") ||
    normalizedName.includes("tong hop")
  ) {
    return null;
  }

  const uniqueSpecialties = Array.from(
    new Map(
      doctors
        .filter((d) => d.specialty?.id && d.specialty?.name)
        .map((d) => [d.specialty.id, { id: d.specialty.id, name: d.specialty.name }])
    ).values()
  );

  // Ưu tiên khớp theo tên gói khám trước, sau đó mới xét mô tả
  for (const text of [normalizedName, normalizedDesc]) {
    if (!text) continue;

    // 1. Khớp trực tiếp tên chuyên khoa (hoặc từ khóa chuyên khoa ghép)
    for (const spec of uniqueSpecialties) {
      const normalizedSpec = normalizeText(spec.name);
      if (normalizedSpec.length >= 4 && text.includes(normalizedSpec)) {
        return spec;
      }
      const parts = normalizedSpec
        .split(/[-/,&]+/)
        .map((p) => p.trim())
        .filter((p) => p.length >= 4 && p !== "khoa");
      if (parts.some((part) => text.includes(part))) {
        return spec;
      }
    }

    // 2. Khớp theo bộ từ khóa đồng nghĩa / chuyên môn liên quan (VD: "răng miệng" -> "Răng Hàm Mặt")
    for (const alias of SPECIALTY_KEYWORD_ALIASES) {
      if (alias.packageKeywords.some((kw) => text.includes(kw))) {
        const matchedSpec = uniqueSpecialties.find((spec) => {
          const normalizedSpec = normalizeText(spec.name);
          return alias.specialtyKeywords.some(
            (sk) => normalizedSpec === sk || normalizedSpec.includes(sk)
          );
        });
        if (matchedSpec) {
          return matchedSpec;
        }
      }
    }
  }

  return null;
};

export const BookFromOrderModal: React.FC<BookFromOrderModalProps> = ({
  isOpen,
  orderDetail,
  onClose,
  onSuccess,
}) => {
  const router = useRouter();
  const { user } = userStore();

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<number | null>(null);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [activeSpecialtyFilter, setActiveSpecialtyFilter] = useState<number | "ALL">("ALL");
  const [matchedSpecialty, setMatchedSpecialty] = useState<{ id: number; name: string } | null>(null);

  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().split("T")[0];
  });

  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<TimeType | null>("T1");

  const [patientName, setPatientName] = useState(user?.full_name || "");
  const [patientPhone, setPatientPhone] = useState(user?.phone_number || "");
  const [symptoms, setSymptoms] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [bookedAppointment, setBookedAppointment] = useState<any | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [bookedCountInSession, setBookedCountInSession] = useState(0);

  // Sync user info when opened
  useEffect(() => {
    if (isOpen && user) {
      if (!patientName) setPatientName(user.full_name || "");
      if (!patientPhone) setPatientPhone(user.phone_number || "");
    }
  }, [isOpen, user]);

  // Load doctors list
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const fetchDoctorsList = async () => {
      setLoadingDoctors(true);
      try {
        const res = await getDoctors({ pageSize: 100 });
        if (!active) return;
        const docs = res.doctors || [];
        setDoctors(docs);

        const related = findRelatedSpecialty(orderDetail?.package, docs);
        setMatchedSpecialty(related);
        setActiveSpecialtyFilter(related ? related.id : "ALL");
      } catch (err) {
        console.error("Error fetching doctors:", err);
      } finally {
        if (active) setLoadingDoctors(false);
      }
    };
    fetchDoctorsList();
    return () => {
      active = false;
    };
  }, [isOpen, orderDetail?.id]);

  const availableSpecialties = React.useMemo(
    () =>
      Array.from(
        new Map(
          doctors
            .filter((d) => d.specialty?.id && d.specialty?.name)
            .map((d) => [d.specialty.id, { id: d.specialty.id, name: d.specialty.name }])
        ).values()
      ),
    [doctors]
  );

  const filteredDoctors = React.useMemo(() => {
    if (activeSpecialtyFilter === "ALL") return doctors;
    return doctors.filter(
      (d) => d.specialty_id === activeSpecialtyFilter || d.specialty?.id === activeSpecialtyFilter
    );
  }, [doctors, activeSpecialtyFilter]);

  // Tự động chọn bác sĩ đầu tiên trong danh sách đã lọc nếu bác sĩ đang chọn không nằm trong danh sách
  useEffect(() => {
    if (filteredDoctors.length === 0) {
      setSelectedDoctorId(null);
      return;
    }
    const stillValid = filteredDoctors.some((d) => d.id === selectedDoctorId);
    if (!stillValid) {
      setSelectedDoctorId(filteredDoctors[0].id);
    }
  }, [filteredDoctors, selectedDoctorId]);

  // Load doctor schedule when doctor or date changes
  useEffect(() => {
    if (!isOpen || !selectedDoctorId || !selectedDate) return;
    let active = true;
    const fetchSchedules = async () => {
      setLoadingSchedules(true);
      try {
        const res = await getDoctorSchedules(selectedDoctorId, selectedDate);
        if (!active) return;
        setSchedules(res || []);
      } catch (err) {
        console.error("Error fetching schedules:", err);
        if (active) setSchedules([]);
      } finally {
        if (active) setLoadingSchedules(false);
      }
    };
    fetchSchedules();
    return () => {
      active = false;
    };
  }, [isOpen, selectedDoctorId, selectedDate]);

  if (!isOpen || !orderDetail) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");

    if (!selectedDoctorId) {
      setSubmitError("Vui lòng chọn bác sĩ phụ trách");
      return;
    }
    if (!selectedDate) {
      setSubmitError("Vui lòng chọn ngày khám");
      return;
    }
    if (!selectedSlot) {
      setSubmitError("Vui lòng chọn ca khám");
      return;
    }
    if (!patientName.trim()) {
      setSubmitError("Vui lòng nhập tên bệnh nhân");
      return;
    }
    if (!patientPhone.trim() || !/^(0[0-9]{9})$/.test(patientPhone.trim())) {
      setSubmitError("Vui lòng nhập số điện thoại hợp lệ (10 chữ số, bắt đầu bằng 0)");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await bookAppointmentFromOrderAPI(orderDetail.id, {
        doctor_id: selectedDoctorId,
        date: selectedDate,
        time_type: selectedSlot,
        patient_name: patientName.trim(),
        patient_phone: patientPhone.trim(),
        symptoms: symptoms.trim() || undefined,
      });

      const appointmentData = response.data || response;
      onSuccess(appointmentData);
      toast.success("Đặt lịch khám trực tuyến thành công!");
      setBookedAppointment(null);
      setSubmitError("");
      setCopiedLink(false);
      setBookedCountInSession(0);
      setSymptoms("");
      onClose();
      router.push(
        appointmentData?.id
          ? `/my-appointments/${appointmentData.id}?booked=true`
          : "/my-appointments"
      );
    } catch (err: any) {
      setSubmitError(
        err?.response?.data?.message ||
          err?.message ||
          "Không thể đặt lịch khám từ gói. Vui lòng thử lại."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setBookedAppointment(null);
    setSubmitError("");
    setCopiedLink(false);
    setBookedCountInSession(0);
    onClose();
  };

  const handleBookAnother = () => {
    setBookedAppointment(null);
    setSubmitError("");
    setCopiedLink(false);
    setSymptoms("");
  };

  const handleCopyMeetingLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Fallback ignore
    }
  };

  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId) || null;
  const formattedSelectedDate = selectedDate
    ? selectedDate.split("-").reverse().join("/")
    : "";
  const remainingAfterBook = Math.max(
    0,
    (orderDetail.remaining_quantity ?? 1) - bookedCountInSession
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto">
      <div
        className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden my-8 animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
      >
        {/* Header Modal */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-teal-800 to-teal-700 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-teal-200">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Đặt lịch khám trực tuyến</h3>
              <p className="text-xs text-teal-100/90">
                Sử dụng gói khám đã mua trong tài khoản
              </p>
            </div>
          </div>
          <button
            onClick={handleResetAndClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Success View (Modal Cảm Ơn & Xác Nhận — Phương án A) */}
        {bookedAppointment ? (
          <div className="p-6 sm:p-8 space-y-5 max-h-[80vh] overflow-y-auto">
            <div className="text-center space-y-2.5">
              <div className="w-16 h-16 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mx-auto ring-4 ring-teal-50/60">
                <CheckCircle2 className="w-10 h-10 stroke-[2.2]" />
              </div>

              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200/80 text-xs font-semibold">
                  <HeartHandshake className="w-3.5 h-3.5 text-teal-600" />
                  <span>Cảm ơn bạn đã đặt lịch tại MediCare!</span>
                </span>
              </div>

              <h4 className="text-xl font-bold text-slate-900">
                Đặt lịch khám trực tuyến thành công!
              </h4>
              <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                Lịch hẹn của bạn đã được ghi nhận. Vui lòng lưu lại thông tin bên dưới
                và tham gia phòng khám đúng khung giờ đã chọn.
              </p>
            </div>

            {/* Appointment Summary Card */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-3 border-b border-slate-200/60 pb-2">
                <span className="text-slate-500">Gói khám:</span>
                <span className="font-bold text-slate-900 text-right">
                  {orderDetail.package?.name || "Gói khám sức khỏe"}
                </span>
              </div>
              {selectedDoctor && (
                <div className="flex items-center justify-between gap-3 border-b border-slate-200/60 pb-2">
                  <span className="text-slate-500">Bác sĩ phụ trách:</span>
                  <span className="font-bold text-teal-800 text-right">
                    {selectedDoctor.user.full_name}
                    {selectedDoctor.specialty?.name
                      ? ` (${selectedDoctor.specialty.name})`
                      : ""}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 border-b border-slate-200/60 pb-2">
                <span className="text-slate-500">Thời gian khám:</span>
                <span className="font-bold text-slate-900">
                  {TIME_SLOTS[selectedSlot as TimeType]?.label || selectedSlot} •{" "}
                  {formattedSelectedDate}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500">Bệnh nhân:</span>
                <span className="font-semibold text-slate-800 text-right">
                  {patientName} • {patientPhone}
                </span>
              </div>
            </div>

            {/* Online Room Card */}
            <div className="p-4 sm:p-5 rounded-2xl bg-teal-50/70 border border-teal-200 text-left space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-teal-900 flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-teal-700" />
                  <span>Phòng khám Online</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-teal-700 text-white text-[11px] font-bold">
                  Jitsi Meet
                </span>
              </div>

              {bookedAppointment.meeting_link ? (
                <>
                  <p className="text-[11px] font-mono text-teal-900/80 bg-white/80 border border-teal-200/70 rounded-xl px-3 py-2 break-all">
                    {bookedAppointment.meeting_link}
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <a
                      href={bookedAppointment.meeting_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-sm transition"
                    >
                      <Video className="w-4 h-4" />
                      <span>Tham gia phòng khám</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyMeetingLink(bookedAppointment.meeting_link)
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-teal-300 bg-white hover:bg-teal-50 text-teal-800 text-xs font-semibold transition cursor-pointer"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-teal-600" />
                          <span>Đã sao chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Sao chép link</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-600">
                  Liên kết phòng khám trực tuyến sẽ hiển thị trong trang{" "}
                  <strong>Lịch hẹn của tôi</strong>.
                </p>
              )}
            </div>

            {/* Remaining quota hint */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/70 px-4 py-2.5 text-xs">
              <span className="text-slate-600">
                Số lượt khám còn lại của gói này:{" "}
                <strong
                  className={
                    remainingAfterBook > 0 ? "text-teal-700" : "text-slate-800"
                  }
                >
                  {remainingAfterBook} lượt
                </strong>
              </span>
              {remainingAfterBook > 0 && (
                <button
                  type="button"
                  onClick={handleBookAnother}
                  className="inline-flex items-center gap-1.5 text-teal-700 hover:text-teal-800 font-bold cursor-pointer"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Đặt thêm lượt khác</span>
                </button>
              )}
            </div>

            {/* Footer CTAs */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href={
                  bookedAppointment.id
                    ? `/my-appointments/${bookedAppointment.id}`
                    : "/my-appointments"
                }
                onClick={handleResetAndClose}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                Xem lịch hẹn của tôi
              </Link>
              <button
                type="button"
                onClick={handleResetAndClose}
                className="px-6 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
              >
                Hoàn tất
              </button>
            </div>
          </div>
        ) : (
          /* Booking Form */
          <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
            {/* Package details banner */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-teal-700 shrink-0 font-bold">
                  <Stethoscope className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {orderDetail.package?.name || "Gói khám sức khỏe"}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Số lượt khám khả dụng:{" "}
                    <span className="font-bold text-teal-700">
                      {orderDetail.remaining_quantity} lượt
                    </span>
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-teal-100 text-teal-800 text-xs font-bold shrink-0">
                Khám Online
              </span>
            </div>

            {submitError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Doctor Select */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Stethoscope className="w-4 h-4 text-teal-600" />
                  <span>1. Chọn bác sĩ tư vấn</span>
                </label>

                {matchedSpecialty ? (
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-semibold">
                      Chuyên khoa: {matchedSpecialty.name}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveSpecialtyFilter((prev) =>
                          prev === matchedSpecialty.id ? "ALL" : matchedSpecialty.id
                        )
                      }
                      className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
                    >
                      {activeSpecialtyFilter === matchedSpecialty.id
                        ? "Xem tất cả bác sĩ"
                        : "Lọc theo chuyên khoa"}
                    </button>
                  </div>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-medium">
                    Gói tổng hợp • Chọn bác sĩ bất kỳ
                  </span>
                )}
              </div>

              {/* Filter chips theo chuyên khoa khi là gói tổng hợp hoặc đang xem tất cả */}
              {!loadingDoctors && !matchedSpecialty && availableSpecialties.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setActiveSpecialtyFilter("ALL")}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                      activeSpecialtyFilter === "ALL"
                        ? "bg-teal-700 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    Tất cả ({doctors.length})
                  </button>
                  {availableSpecialties.map((spec) => (
                    <button
                      key={spec.id}
                      type="button"
                      onClick={() => setActiveSpecialtyFilter(spec.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                        activeSpecialtyFilter === spec.id
                          ? "bg-teal-700 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {spec.name}
                    </button>
                  ))}
                </div>
              )}

              {loadingDoctors ? (
                <div className="p-4 text-xs text-slate-500 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Đang tải danh sách bác sĩ...
                </div>
              ) : filteredDoctors.length === 0 ? (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center justify-between gap-3">
                  <span>Hiện chưa có bác sĩ thuộc chuyên khoa này.</span>
                  <button
                    type="button"
                    onClick={() => setActiveSpecialtyFilter("ALL")}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 transition cursor-pointer shrink-0"
                  >
                    Xem tất cả bác sĩ
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto pr-1">
                  {filteredDoctors.map((doc) => {
                    const isSelected = selectedDoctorId === doc.id;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => setSelectedDoctorId(doc.id)}
                        className={`flex items-center gap-3 p-3 rounded-2xl border text-left transition cursor-pointer ${
                          isSelected
                            ? "bg-teal-50/80 border-teal-600 ring-2 ring-teal-600/20"
                            : "bg-white border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                          {doc.user.avatar ? (
                            <img
                              src={doc.user.avatar}
                              alt={doc.user.full_name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center font-bold text-teal-700">
                              {doc.user.full_name.charAt(0)}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {doc.user.full_name}
                          </p>
                          <p className="text-[11px] text-teal-700 font-medium truncate">
                            {doc.specialty?.name || "Bác sĩ chuyên khoa"}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Date Selector */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-teal-600" />
                <span>2. Chọn ngày khám</span>
              </label>
              <DateSelector
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                daysCount={10}
              />
            </div>

            {/* Time slot selector */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-teal-600" />
                <span>3. Chọn khung giờ khám</span>
              </label>
              <TimeSlotSelector
                selectedDate={selectedDate}
                schedules={schedules}
                selectedSlot={selectedSlot}
                onSelectSlot={setSelectedSlot}
                isLoading={loadingSchedules}
              />
            </div>

            {/* Patient Info */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <User className="w-4 h-4 text-teal-600" />
                <span>4. Thông tin người khám</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-slate-600 font-medium block mb-1">
                    Họ và tên bệnh nhân <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="VD: Nguyễn Văn A"
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-teal-700 bg-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-600 font-medium block mb-1">
                    Số điện thoại liên hệ <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    placeholder="VD: 0901234567"
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-teal-700 bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-slate-600 font-medium block mb-1">
                  Mô tả triệu chứng / Lý do khám (Tùy chọn)
                </label>
                <textarea
                  rows={2}
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  placeholder="Mô tả sơ lược tình trạng sức khỏe của bạn để bác sĩ nắm trước..."
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-teal-700 bg-white resize-none"
                />
              </div>
            </div>

            {/* Submit Bar */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md shadow-teal-700/20 transition cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang đặt lịch...</span>
                  </>
                ) : (
                  <span>Xác nhận đặt lịch khám</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
