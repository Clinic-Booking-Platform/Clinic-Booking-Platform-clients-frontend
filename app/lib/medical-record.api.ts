import api from "./api.clients";
import axios from "axios";
import type {
  MedicalPrescription,
  MedicalRecord,
  MedicalRecordListData,
  MedicalRecordPagination,
} from "../types/medical-record";

type ApiRecord = Record<string, unknown>;

const unwrapData = (payload: unknown): ApiRecord => {
  if (!payload || typeof payload !== "object") return {};
  const root = payload as ApiRecord;
  if (root.data && typeof root.data === "object") {
    const nested = root.data as ApiRecord;
    return nested.data && typeof nested.data === "object"
      ? (nested.data as ApiRecord)
      : nested;
  }
  return root;
};

export const getMedicalRecords = async (
  page = 1,
  pageSize = 10
): Promise<MedicalRecordListData> => {
  const response = await api.get("/medical-records", { params: { page, pageSize } });
  if (Array.isArray(response.data)) {
    const records = response.data as MedicalRecord[];
    return {
      records,
      pagination: {
        total: records.length,
        page,
        pageSize,
        totalPages: records.length > pageSize ? Math.ceil(records.length / pageSize) : 1,
      },
    };
  }
  const data = unwrapData(response.data);
  const candidates = [data.medical_records, data.records, data.medicalRecords];
  const records =
    (candidates.find(Array.isArray) as unknown[] | undefined)?.map(
      (item) => item as MedicalRecord
    ) ?? [];
  const rawPagination = data.pagination as ApiRecord | undefined;
  const pagination: MedicalRecordPagination = rawPagination
    ? {
        total: Number(rawPagination.total ?? records.length),
        page: Number(rawPagination.page ?? page),
        pageSize: Number(rawPagination.pageSize ?? pageSize),
        totalPages: Number(rawPagination.totalPages ?? 1),
      }
    : {
        total: records.length,
        page,
        pageSize,
        totalPages:
          records.length > pageSize
            ? Math.ceil(records.length / pageSize)
            : 1,
      };
  return { records, pagination };
};

export const getMedicalRecordDetail = async (
  id: number | string
): Promise<MedicalRecord> => {
  const response = await api.get(`/medical-records/${id}`);
  const data = unwrapData(response.data);
  if (!data.id) throw new Error("Phản hồi hồ sơ bệnh án không đúng định dạng.");
  return data as unknown as MedicalRecord;
};

export const getMedicalRecordPrescription = async (
  medicalRecordId: number | string
): Promise<MedicalPrescription[]> => {
  let response;
  try {
    response = await api.get(
      `/prescriptions/medical-record/${medicalRecordId}`
    );
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return [];
    }
    throw error;
  }
  const data = unwrapData(response.data);
  const candidates = [data.prescriptions, data.items, data.medical_prescriptions];
  const prescriptions = candidates.find(Array.isArray);
  return (
    (prescriptions as unknown[] | undefined)?.map(
      (item) => item as MedicalPrescription
    ) ?? []
  );
};
