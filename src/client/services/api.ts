let currentAccessToken: string | null = null;

export function setAccessToken(token: string | null) {
  currentAccessToken = token;
}

export function getAccessToken(): string | null {
  return currentAccessToken;
}

async function request<T>(url: string, options?: RequestInit, allowRefresh = true): Promise<T> {
  const headers = new Headers(options?.headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (currentAccessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${currentAccessToken}`);
  }

  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers,
  });

  if (
    res.status === 401 &&
    allowRefresh &&
    !url.includes('/api/auth/login') &&
    !url.includes('/api/auth/register') &&
    !url.includes('/api/auth/refresh') &&
    !url.includes('/api/auth/demo')
  ) {
    try {
      const refreshRes = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (refreshRes.ok) {
        const refreshed = await refreshRes.json();
        setAccessToken(refreshed.accessToken ?? null);
        return request<T>(url, options, false);
      }
    } catch {}
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export const formatUsd = (val: number | string) => {
  const n = typeof val === 'string' ? Number(val) : val;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(n) ? n : 0);
};

export const formatPct = (val: number) => `${val >= 0 ? '+' : ''}${val.toFixed(2)}%`;

export const api = {
  // Public
  getPublicOverview: () => request<any>('/api/public/overview', undefined, false),

  // Auth
  register: (body: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) => request<any>('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }, false),
  login: (body: { email: string; password: string }) =>
    request<any>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }, false),
  loginDemo: () => request<any>('/api/auth/demo', { method: 'POST', body: '{}' }, false),
  getSession: () => request<any>('/api/auth/session', undefined, false),
  refreshSession: () => request<any>('/api/auth/refresh', { method: 'POST', body: '{}' }, false),
  logout: () => request<any>('/api/auth/logout', { method: 'POST', body: '{}' }, false),
  getMe: () => request<any>('/api/auth/me', undefined, false),

  // User-isolated workspace
  getUserWorkspace: () => request<any>('/api/user/workspace'),
  updateUserPreferences: (body: {
    themePreference?: 'light' | 'dark' | 'system';
    savedWatchlistClientIds?: string[];
    fullName?: string;
  }) => request<any>('/api/user/preferences', { method: 'PATCH', body: JSON.stringify(body) }),
  createUserNote: (body: { clientId?: string; title: string; content: string }) =>
    request<any>('/api/user/notes', { method: 'POST', body: JSON.stringify(body) }),
  deleteUserNote: (noteId: string) =>
    request<any>(`/api/user/notes/${noteId}`, { method: 'DELETE' }),

  // Platform & Simulation
  getDashboard: () => request<any>('/api/dashboard'),
  getAssets: () => request<any>('/api/assets'),
  getClients: (params?: { search?: string; risk?: string; category?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.risk) qs.set('risk', params.risk);
    if (params?.category) qs.set('category', params.category);
    if (params?.status) qs.set('status', params.status);
    return request<any>(`/api/clients?${qs.toString()}`);
  },
  getClientDetails: (clientId: string) => request<any>(`/api/clients/${clientId}`),
  getAllocation: () => request<any>('/api/allocation'),
  getAllocationProposals: () => request<any>('/api/allocation/proposals'),
  getAgentActivity: (month?: number) =>
    request<any>(month !== undefined ? `/api/agents/activity?month=${month}` : '/api/agents/activity'),
  getCompliance: () => request<any>('/api/compliance'),
  submitProbe: (body: { clientId: string; assetId: string; side: 'BUY' | 'SELL'; notionalUsd: number }) =>
    request<any>('/api/compliance/probe', { method: 'POST', body: JSON.stringify(body) }),
  getSimulationState: () => request<any>('/api/simulation/state'),
  stepSimulation: (scenarioOverride?: string) =>
    request<any>('/api/simulation/step', {
      method: 'POST',
      body: JSON.stringify(scenarioOverride ? { scenarioOverride } : {}),
    }),
  runSimulation: () => request<any>('/api/simulation/run', { method: 'POST', body: '{}' }),
  pauseSimulation: () => request<any>('/api/simulation/pause', { method: 'POST', body: '{}' }),
  resumeSimulation: () => request<any>('/api/simulation/resume', { method: 'POST', body: '{}' }),
  resetSimulation: (body?: { seed?: number; strategy?: 'BASELINE' | 'MVO' }) =>
    request<any>('/api/simulation/reset', { method: 'POST', body: JSON.stringify(body ?? {}) }),
  setStrategy: (strategy: 'BASELINE' | 'MVO') =>
    request<any>('/api/simulation/strategy', {
      method: 'POST',
      body: JSON.stringify({ strategy }),
    }),
  getAnalytics: () => request<any>('/api/analytics'),
  getTransactions: (params?: {
    clientId?: string;
    side?: string;
    category?: string;
    month?: string;
    search?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.clientId) qs.set('clientId', params.clientId);
    if (params?.side) qs.set('side', params.side);
    if (params?.category) qs.set('category', params.category);
    if (params?.month) qs.set('month', params.month);
    if (params?.search) qs.set('search', params.search);
    return request<any>(`/api/transactions?${qs.toString()}`);
  },
  getRiskAnalysis: () => request<any>('/api/risk'),
  getDatasetProvenance: () => request<any>('/api/dataset/provenance'),
};
