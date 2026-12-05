import type {
  DocumentRecord,
  DocumentWithReview,
  InstrumentSettings,
  LetterheadConfig,
  ReviewResult,
  TeacherProfile,
  UserRole,
  ActivityLog,
} from '../shared/instrument';

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, { ...options, headers });
  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    const msg = (data && data.error) || `Permintaan gagal (${response.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export interface BootstrapResponse {
  adminConfigured: boolean;
  letterhead: LetterheadConfig;
  aspectWeights: Record<string, number>;
  indicatorOverrides: Record<string, string>;
}

export const api = {
  getBootstrap: () => apiFetch<BootstrapResponse>('/api/public/bootstrap'),

  setupAdmin: (password: string) =>
    apiFetch<{ token: string; role: UserRole; name: string }>('/api/auth/admin/setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  loginAdmin: (password: string) =>
    apiFetch<{ token: string; role: UserRole; name: string }>('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  registerTeacher: (payload: {
    nama: string;
    nip?: string;
    email: string;
    mataPelajaran: string;
    kelasDiampu: string;
    faseDefault: string;
    password: string;
  }) =>
    apiFetch<{ token: string; role: UserRole; teacher: TeacherProfile }>('/api/auth/teacher/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginTeacher: (identifier: string, password: string) =>
    apiFetch<{ token: string; role: UserRole; teacher: TeacherProfile }>('/api/auth/teacher/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),

  updateTeacherProfile: (payload: {
    nama: string;
    nip: string;
    mataPelajaran: string;
    kelasDiampu: string;
    faseDefault: string;
    newPassword?: string;
  }) =>
    apiFetch<{ teacher: TeacherProfile }>('/api/teacher/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getDocuments: () => apiFetch<{ items: DocumentWithReview[] }>('/api/documents'),

  analyzeDocument: (formData: FormData) =>
    apiFetch<{ document: DocumentRecord; review: ReviewResult }>('/api/documents/analyze', {
      method: 'POST',
      body: formData,
    }),

  downloadOriginalFile: async (docId: string, fileName: string) => {
    const headers = new Headers();
    if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
    const response = await fetch(`/api/documents/${encodeURIComponent(docId)}/download`, { headers });
    if (!response.ok) {
      throw new Error('Gagal mengunduh berkas asli.');
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  adminGetOverview: () =>
    apiFetch<{
      teachers: TeacherProfile[];
      instrument: InstrumentSettings;
      letterhead: LetterheadConfig;
      logs: ActivityLog[];
      history: Array<{
        riwayatId: string;
        docId: string;
        parentDocId: string | null;
        version: number;
        guruId: string;
        nilaiAkhir: number;
        kategori: string;
        tanggal: string;
        catatan: string;
      }>;
    }>('/api/admin/overview'),

  adminUpdateReview: (
    docId: string,
    payload: {
      indicatorScores?: Record<string, 1 | 2 | 3 | 4>;
      catatanPengawas?: string;
      kesimpulanUmum?: string;
      status?: DocumentRecord['status'];
      isSupervisorConfirmed?: boolean;
    }
  ) =>
    apiFetch<{ document: DocumentRecord; review: ReviewResult }>(
      `/api/admin/reviews/${encodeURIComponent(docId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  adminDeleteOrArchiveDocument: (docId: string, mode: 'archive' | 'delete') =>
    apiFetch<{ ok: boolean }>(`/api/admin/documents/${encodeURIComponent(docId)}?mode=${mode}`, {
      method: 'DELETE',
    }),

  adminCreateTeacher: (payload: {
    nama: string;
    nip?: string;
    email: string;
    mataPelajaran: string;
    kelasDiampu: string;
    faseDefault: string;
    password: string;
  }) =>
    apiFetch<{ teacher: TeacherProfile }>('/api/admin/teachers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminUpdateTeacher: (
    guruId: string,
    payload: {
      nama?: string;
      nip?: string;
      email?: string;
      mataPelajaran?: string;
      kelasDiampu?: string;
      faseDefault?: string;
      newPassword?: string;
    }
  ) =>
    apiFetch<{ teacher: TeacherProfile }>(`/api/admin/teachers/${encodeURIComponent(guruId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  adminDeleteTeacher: (guruId: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/teachers/${encodeURIComponent(guruId)}`, {
      method: 'DELETE',
    }),

  adminUpdateLetterhead: (payload: Partial<LetterheadConfig>) =>
    apiFetch<{ letterhead: LetterheadConfig }>('/api/admin/letterhead', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  adminUpdateInstrument: (payload: Partial<InstrumentSettings>) =>
    apiFetch<{ instrument: InstrumentSettings }>('/api/admin/instrument', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  adminChangePassword: (currentPassword: string, newPassword: string) =>
    apiFetch<{ ok: boolean }>('/api/admin/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  adminTestGasWebhook: (url: string) =>
    apiFetch<{ ok: boolean; responseText: string }>('/api/admin/test-gas', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
};
