import { describe, it, expect, vi, beforeEach } from "vitest";
import api from "../api.clients";
import {
  createAppointment,
  getUserAppointments,
  getAppointmentDetail,
  cancelAppointment,
} from "../appointment.api";
import type {
  AppointmentData,
  AppointmentDetail,
  CreateAppointmentPayload,
} from "../../types/appointment";

vi.mock("../api.clients", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

const mockedApi = vi.mocked(api);

const sampleAppointment: AppointmentData = {
  id: 10,
  user_id: 2,
  doctor_id: 5,
  date: "2026-05-01",
  time_type: "T1",
  status: "CONFIRMED",
  patient_name: "Nguyen Van A",
  patient_phone: "0901234567",
  symptoms: "Headache",
};

describe("appointment.api", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createAppointment", () => {
    it("posts payload to /appointments and returns response data", async () => {
      const payload: CreateAppointmentPayload = {
        doctor_id: 5,
        date: "2026-05-01",
        time_type: "T1",
        patient_name: "Nguyen Van A",
        patient_phone: "0901234567",
        symptoms: "Headache",
      };
      const expected = {
        status: "success",
        message: "Created",
        data: sampleAppointment,
      };
      mockedApi.post.mockResolvedValueOnce({ data: expected });

      const result = await createAppointment(payload);

      expect(mockedApi.post).toHaveBeenCalledWith("/appointments", payload);
      expect(result).toEqual(expected);
    });

    it("propagates errors when creating appointment fails", async () => {
      mockedApi.post.mockRejectedValueOnce(new Error("Slot unavailable"));

      await expect(
        createAppointment({
          doctor_id: 5,
          date: "2026-05-01",
          time_type: "T1",
          patient_name: "Nguyen Van A",
          patient_phone: "0901234567",
        })
      ).rejects.toThrow("Slot unavailable");
    });
  });

  describe("getUserAppointments", () => {
    it("fetches paginated appointments and includes status filter when not ALL", async () => {
      const responseData = {
        appointments: [sampleAppointment],
        pagination: { total: 1, page: 2, pageSize: 10, totalPages: 1 },
      };
      mockedApi.get.mockResolvedValueOnce({
        data: { status: "success", message: "OK", data: responseData },
      });

      const result = await getUserAppointments(2, "CONFIRMED");

      expect(mockedApi.get).toHaveBeenCalledWith("/appointments", {
        params: { page: 2, status: "CONFIRMED" },
      });
      expect(result).toEqual(responseData);
    });

    it("omits status param when status is ALL or undefined", async () => {
      mockedApi.get.mockResolvedValueOnce({
        data: { data: [sampleAppointment] },
      });

      const result = await getUserAppointments(1, "ALL");

      expect(mockedApi.get).toHaveBeenCalledWith("/appointments", {
        params: { page: 1 },
      });
      expect(result).toEqual({
        appointments: [sampleAppointment],
        pagination: { total: 1, page: 1, pageSize: 10, totalPages: 1 },
      });
    });

    it("returns empty normalized list when response data is missing", async () => {
      mockedApi.get.mockResolvedValueOnce({ data: { data: null } });

      const result = await getUserAppointments();

      expect(result).toEqual({
        appointments: [],
        pagination: { total: 0, page: 1, pageSize: 10, totalPages: 1 },
      });
    });

    it("propagates errors from api.get", async () => {
      mockedApi.get.mockRejectedValueOnce(new Error("Network error"));

      await expect(getUserAppointments(1)).rejects.toThrow("Network error");
    });
  });

  describe("getAppointmentDetail", () => {
    it("fetches and returns appointment detail by id", async () => {
      const detail: AppointmentDetail = {
        id: sampleAppointment.id,
        user_id: sampleAppointment.user_id,
        doctor_id: sampleAppointment.doctor_id,
        date: sampleAppointment.date,
        time_type: sampleAppointment.time_type,
        status: sampleAppointment.status,
        patient_name: sampleAppointment.patient_name,
        patient_phone: sampleAppointment.patient_phone,
        symptoms: sampleAppointment.symptoms,
        order: {
          id: 99,
          order_code: "ORD_001",
          total_price: 300000,
          payment_status: "PAID",
        },
      };
      mockedApi.get.mockResolvedValueOnce({
        data: { status: "success", message: "OK", data: detail },
      });

      const result = await getAppointmentDetail(10);

      expect(mockedApi.get).toHaveBeenCalledWith("/appointments/10");
      expect(result).toEqual(detail);
    });

    it("propagates errors when fetching detail fails", async () => {
      mockedApi.get.mockRejectedValueOnce(new Error("Not found"));

      await expect(getAppointmentDetail(999)).rejects.toThrow("Not found");
    });
  });

  describe("cancelAppointment", () => {
    it("sends DELETE request and returns confirmation payload", async () => {
      mockedApi.delete.mockResolvedValueOnce({
        data: { status: "success", message: "Cancelled" },
      });

      const result = await cancelAppointment(10);

      expect(mockedApi.delete).toHaveBeenCalledWith("/appointments/10");
      expect(result).toEqual({ status: "success", message: "Cancelled" });
    });

    it("propagates errors when cancellation fails", async () => {
      mockedApi.delete.mockRejectedValueOnce(new Error("Cannot cancel"));

      await expect(cancelAppointment(10)).rejects.toThrow("Cannot cancel");
    });
  });
});
