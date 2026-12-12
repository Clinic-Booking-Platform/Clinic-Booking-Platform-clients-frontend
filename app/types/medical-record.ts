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

export interface MedicalRecordAppointment {
  id?: number;
  date?: string;
  time_type?: string;
  status?: string;
  appointment_type?: string;
  patient_name?: string;
  symptoms?: string;
  user?: {
    id?: number;
    full_name?: string;
    avatar?: string | null;
  };
  doctor?: MedicalRecordDoctor;
}

export interface MedicalVitalSigns {
  blood_pressure?: string | number;
  heart_rate?: string | number;
  respiratory_rate?: string | number;
  temperature?: string | number;
  weight?: string | number;
  height?: string | number;
  oxygen_saturation?: string | number;
}

export interface MedicalRecord {
  id: number;
  record_code?: string;
  appointment_id?: number;
  patient_name?: string;
  symptoms?: string;
  clinical_examination?: string;
  diagnosis?: string;
  treatment?: string;
  recommend?: string;
  recommed?: string;
  recommendation?: string;
  notes?: string;
  doctor_advice?: string;
  re_examination_date?: string;
  vital_signs?: MedicalVitalSigns;
  blood_pressure?: string | number;
  heart_rate?: string | number;
  respiratory_rate?: string | number;
  temperature?: string | number;
  weight?: string | number;
  height?: string | number;
  oxygen_saturation?: string | number;
  status?: string;
  visit_date?: string;
  created_at?: string;
  appointment?: MedicalRecordAppointment;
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
