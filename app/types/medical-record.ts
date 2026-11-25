export interface MedicalPrescription {
  id: number;
  medicine_name: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  instructions?: string;
  quantity?: number | string;
  unit?: string;
}

export interface MedicalRecordDoctor {
  id?: number;
  full_name?: string;
  avatar?: string | null;
  specialty_name?: string;
  user?: { id?: number; full_name?: string; avatar?: string | null };
  specialty?: { id?: number; name?: string };
}

export interface MedicalRecord {
  id: number;
  appointment_id?: number;
  patient_name?: string;
  diagnosis?: string;
  treatment?: string;
  notes?: string;
  status?: string;
  visit_date?: string;
  created_at?: string;
  appointment?: {
    id?: number;
    date?: string;
    time_type?: string;
    status?: string;
    appointment_type?: string;
    symptoms?: string;
  };
  doctor?: MedicalRecordDoctor;
  prescriptions?: MedicalPrescription[];
}

export interface MedicalRecordPagination {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface MedicalRecordListData {
  records: MedicalRecord[];
  pagination: MedicalRecordPagination;
}
