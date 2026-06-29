import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type {
  AssignLeadRequest,
  AssignLeadResponse,
  BulkCreateUnitsRequest,
  BulkCreateUnitsResponse,
  BulkUploadResponse,
  CampaignResponse,
  CampaignSearchParams,
  CampaignPerformanceResponse,
  ChangeUnitStatusRequest,
  CheckDuplicateRequest,
  CheckDuplicateResponse,
  CreateCampaignRequest,
  CreateLeadRequest,
  CreateLossReasonRequest,
  CreateProjectRequest,
  CreateSourceRequest,
  CreateTowerRequest,
  CreateUserRequest,
  CreateUserResponse,
  ChangePasswordRequest,
  CreateTeamRequest,
  UpdateProfileRequest,
  UpdateTeamRequest,
  HoldUnitRequest,
  InventorySummaryResponse,
  KanbanResponse,
  LeadBulkImportResponse,
  LeadDetailResponse,
  LeadNoteRequest,
  LeadNoteResponse,
  LeadResponse,
  LeadSearchParams,
  LoginRequest,
  LoginResponse,
  LossReasonResponse,
  OtpRequestDto,
  OtpVerifyRequest,
  PageResponse,
  PasswordResetConfirmRequest,
  PasswordResetRequest,
  PipelineStageResponse,
  PipelineVelocityResponse,
  ProjectResponse,
  ProjectSearchParams,
  RefreshTokenRequest,
  SourceResponse,
  SourceSearchParams,
  StageMoveRequest,
  StageMoveResponse,
  TeamResponse,
  TimelineEntryResponse,
  TowerResponse,
  UnitResponse,
  UnitSearchParams,
  UpdateCampaignRequest,
  UpdateLeadRequest,
  UpdateProjectRequest,
  UpdateSourceRequest,
  UpdateUserRequest,
  UserResponse,
  UserSearchParams,
  CompleteSiteVisitRequest,
  ConflictWarning,
  CreateSiteVisitRequest,
  RescheduleSiteVisitRequest,
  SiteVisitResponse,
  VisitSearchParams,
  CompleteTaskRequest,
  CreateTaskRequest,
  MyDayResponse,
  OverdueCountResponse,
  RescheduleTaskRequest,
  SkipTaskRequest,
  TaskResponse,
  TaskSearchParams,
  ChannelPartnerResponse,
  ChannelPartnerSummaryResponse,
  CreateChannelPartnerRequest,
  UpdateChannelPartnerRequest,
  CPSearchParams,
  CommissionStructureResponse,
  CreateCommissionStructureRequest,
  CommissionResponse,
  CreateCommissionRequest,
  UpdateCommissionStatusRequest,
  ExecutiveDashboardResponse,
  ManagerDashboardResponse,
  NotificationResponse,
  NotificationPreferenceResponse,
  UnreadCountResponse,
  UpdatePreferencesRequest,
  CallLogResponse,
  ClickToCallRequest,
  ClickToCallResponse,
  CallDispositionRequest,
  CallDirection,
  CallSearchParams,
  WhatsAppMessageResponse,
  SendMessageRequest,
  WhatsAppTemplateResponse,
  CreateTemplateRequest,
  WhatsAppCampaignResponse,
  CreateWhatsAppCampaignRequest,
  WhatsAppMessageSearchParams,
  EmailResponse,
  SendEmailRequest,
  EmailTemplateResponse,
  CreateEmailTemplateRequest,
  UpdateEmailTemplateRequest,
  EmailSearchParams,
  CallTranscriptResponse,
  CallAiAnalysisResponse,
  UpdateAnalysisRequest,
  LeadScoreResponse,
  KbDocumentResponse,
  KbQueryRequest,
  KbQueryResponse,
  KbFeedbackRequest,
  MorningBriefResponse,
  WarRoomResponse,
  SnoozeRequest,
} from './types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT to every request
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Auto-refresh on 401
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach((p) => {
    if (error) {
      p.reject(error);
    } else if (token) {
      p.resolve(token);
    }
  });
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config;
    if (!originalRequest) return Promise.reject(error);

    const isAuthEndpoint = originalRequest.url?.startsWith('/auth/');
    const isRetry = (originalRequest as unknown as Record<string, unknown>)._retry === true;

    if (error.response?.status === 401 && !isAuthEndpoint && !isRetry) {
      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      (originalRequest as unknown as Record<string, unknown>)._retry = true;
      isRefreshing = true;

      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) {
        isRefreshing = false;
        // Surface this in the browser console so a real-world "logged out on
        // refresh" report can be diagnosed by the user.
        console.warn('[sth-auth] 401 with no refresh token — clearing and redirecting', {
          url: originalRequest.url,
        });
        clearTokens();
        window.location.href = '/login';
        return Promise.reject(error);
      }

      try {
        const { data } = await axios.post<LoginResponse>(`${API_BASE_URL}/auth/refresh`, {
          refreshToken,
        });
        localStorage.setItem('accessToken', data.accessToken);
        localStorage.setItem('refreshToken', data.refreshToken);
        processQueue(null, data.accessToken);
        originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        console.warn('[sth-auth] refresh-token call failed — logging out', {
          url: originalRequest.url,
          refreshError,
        });
        clearTokens();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

function clearTokens() {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
}

// Auth API methods
export const authApi = {
  login: (data: LoginRequest) => api.post<LoginResponse>('/auth/login', data),

  requestOtp: (data: OtpRequestDto) =>
    api.post<{ message: string }>('/auth/login/otp/request', data),

  verifyOtp: (data: OtpVerifyRequest) => api.post<LoginResponse>('/auth/login/otp/verify', data),

  refresh: (data: RefreshTokenRequest) => api.post<LoginResponse>('/auth/refresh', data),

  logout: () => api.post<{ message: string }>('/auth/logout'),

  requestPasswordReset: (data: PasswordResetRequest) =>
    api.post<{ message: string }>('/auth/password/reset/request', data),

  confirmPasswordReset: (data: PasswordResetConfirmRequest) =>
    api.post<{ message: string }>('/auth/password/reset/confirm', data),
};

// User management API methods
export const usersApi = {
  list: (params: UserSearchParams) => {
    const searchParams = new URLSearchParams();
    if (params.query) searchParams.set('query', params.query);
    if (params.role) searchParams.set('role', params.role);
    if (params.status) searchParams.set('status', params.status);
    if (params.teamId) searchParams.set('teamId', params.teamId);
    if (params.page !== undefined) searchParams.set('page', String(params.page));
    if (params.size !== undefined) searchParams.set('size', String(params.size));
    return api.get<PageResponse<UserResponse>>(`/users?${searchParams.toString()}`);
  },

  create: (data: CreateUserRequest) => api.post<CreateUserResponse>('/users', data),

  update: (id: string, data: UpdateUserRequest) => api.patch<UserResponse>(`/users/${id}`, data),

  getMe: () => api.get<UserResponse>('/users/me'),

  updateProfile: (data: UpdateProfileRequest) => api.patch<UserResponse>('/users/me', data),

  changePassword: (data: ChangePasswordRequest) =>
    api.post<UserResponse>('/users/me/password', data),

  listTeams: () => api.get<TeamResponse[]>('/users/teams'),

  createTeam: (data: CreateTeamRequest) => api.post<TeamResponse>('/users/teams', data),

  updateTeam: (id: string, data: UpdateTeamRequest) =>
    api.patch<TeamResponse>(`/users/teams/${id}`, data),

  deleteTeam: (id: string) => api.delete<void>(`/users/teams/${id}`),
};

// Project management API methods
export const projectsApi = {
  list: (params: ProjectSearchParams) => {
    const searchParams = new URLSearchParams();
    if (params.status) searchParams.set('status', params.status);
    if (params.archived !== undefined) searchParams.set('archived', String(params.archived));
    if (params.page !== undefined) searchParams.set('page', String(params.page));
    if (params.size !== undefined) searchParams.set('size', String(params.size));
    return api.get<PageResponse<ProjectResponse>>(`/projects?${searchParams.toString()}`);
  },

  create: (data: CreateProjectRequest) => api.post<ProjectResponse>('/projects', data),

  get: (id: string) => api.get<ProjectResponse>(`/projects/${id}`),

  update: (id: string, data: UpdateProjectRequest) =>
    api.patch<ProjectResponse>(`/projects/${id}`, data),

  archive: (id: string) => api.post<ProjectResponse>(`/projects/${id}/archive`),

  unarchive: (id: string) => api.post<ProjectResponse>(`/projects/${id}/unarchive`),

  getKnowledge: (id: string) =>
    api.get<import('./types').ProjectKnowledgeResponse>(`/projects/${id}/knowledge`),

  updateKnowledge: (id: string, knowledgeJson: string) =>
    api.put<import('./types').ProjectKnowledgeResponse>(`/projects/${id}/knowledge`, {
      knowledgeJson,
    }),

  towers: (projectId: string) => api.get<TowerResponse[]>(`/projects/${projectId}/towers`),

  createTower: (projectId: string, data: CreateTowerRequest) =>
    api.post<TowerResponse>(`/projects/${projectId}/towers`, data),

  inventorySummary: (projectId: string) =>
    api.get<InventorySummaryResponse>(`/projects/${projectId}/inventory-summary`),

  units: (projectId: string, params: UnitSearchParams) => {
    const searchParams = new URLSearchParams();
    if (params.towerId) searchParams.set('towerId', params.towerId);
    if (params.status) searchParams.set('status', params.status);
    if (params.floor !== undefined) searchParams.set('floor', String(params.floor));
    if (params.page !== undefined) searchParams.set('page', String(params.page));
    if (params.size !== undefined) searchParams.set('size', String(params.size));
    return api.get<PageResponse<UnitResponse>>(
      `/projects/${projectId}/units?${searchParams.toString()}`,
    );
  },
};

// Unit management API methods
export const unitsApi = {
  bulkUpload: (projectId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post<BulkUploadResponse>(`/units/bulk-upload?projectId=${projectId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  bulkCreate: (projectId: string, data: BulkCreateUnitsRequest) =>
    api.post<BulkCreateUnitsResponse>(`/units/bulk-create?projectId=${projectId}`, data),

  hold: (id: string, data: HoldUnitRequest) => api.post<UnitResponse>(`/units/${id}/hold`, data),

  release: (id: string) => api.post<UnitResponse>(`/units/${id}/release`),

  changeStatus: (id: string, data: ChangeUnitStatusRequest) =>
    api.patch<UnitResponse>(`/units/${id}/status`, data),

  history: (id: string) =>
    api.get<import('./types').UnitStatusHistoryResponse[]>(`/units/${id}/history`),
};

// Lead management API methods
export const leadsApi = {
  list: (params: LeadSearchParams) => {
    const searchParams = new URLSearchParams();
    if (params.stage) searchParams.set('stage', params.stage);
    if (params.source) searchParams.set('source', params.source);
    if (params.assignedTo) searchParams.set('assignedTo', params.assignedTo);
    if (params.projectId) searchParams.set('projectId', params.projectId);
    if (params.temperature) searchParams.set('temperature', params.temperature);
    if (params.createdFrom) searchParams.set('createdFrom', params.createdFrom);
    if (params.createdTo) searchParams.set('createdTo', params.createdTo);
    if (params.archived !== undefined) searchParams.set('archived', String(params.archived));
    if (params.q && params.q.trim()) searchParams.set('q', params.q.trim());
    if (params.sort) searchParams.set('sort', params.sort);
    if (params.page !== undefined) searchParams.set('page', String(params.page));
    if (params.size !== undefined) searchParams.set('size', String(params.size));
    return api.get<PageResponse<LeadResponse>>(`/leads?${searchParams.toString()}`);
  },

  create: (data: CreateLeadRequest) => api.post<LeadResponse>('/leads', data),

  get: (id: string) => api.get<LeadDetailResponse>(`/leads/${id}`),

  update: (id: string, data: UpdateLeadRequest) => api.patch<LeadResponse>(`/leads/${id}`, data),

  archive: (id: string) => api.post<LeadResponse>(`/leads/${id}/archive`),

  unarchive: (id: string) => api.post<LeadResponse>(`/leads/${id}/unarchive`),

  addNote: (id: string, data: LeadNoteRequest) =>
    api.post<LeadNoteResponse>(`/leads/${id}/notes`, data),

  assign: (id: string, data: AssignLeadRequest) =>
    api.post<AssignLeadResponse>(`/leads/${id}/assign`, data),

  timeline: (id: string) => api.get<TimelineEntryResponse[]>(`/leads/${id}/timeline`),

  checkDuplicate: (data: CheckDuplicateRequest) =>
    api.post<CheckDuplicateResponse>('/leads/check-duplicate', data),

  bulkImport: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post<LeadBulkImportResponse>('/leads/bulk-import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  moveStage: (id: string, data: StageMoveRequest) =>
    api.post<StageMoveResponse>(`/leads/${id}/stage`, data),

  scoreHistory: (id: string) => api.get<LeadScoreResponse[]>(`/leads/${id}/score-history`),
};

// Lead source management API methods
export const sourcesApi = {
  list: (params: SourceSearchParams) => {
    const searchParams = new URLSearchParams();
    if (params.page !== undefined) searchParams.set('page', String(params.page));
    if (params.size !== undefined) searchParams.set('size', String(params.size));
    return api.get<PageResponse<SourceResponse>>(`/lead-sources?${searchParams.toString()}`);
  },

  get: (id: string) => api.get<SourceResponse>(`/lead-sources/${id}`),

  create: (data: CreateSourceRequest) => api.post<SourceResponse>('/lead-sources', data),

  update: (id: string, data: UpdateSourceRequest) =>
    api.patch<SourceResponse>(`/lead-sources/${id}`, data),

  regenerateToken: (id: string) => api.post<SourceResponse>(`/lead-sources/${id}/regenerate-token`),
};

// Campaign management API methods
export const campaignsApi = {
  list: (params: CampaignSearchParams) => {
    const searchParams = new URLSearchParams();
    if (params.sourceId) searchParams.set('sourceId', params.sourceId);
    if (params.status) searchParams.set('status', params.status);
    if (params.page !== undefined) searchParams.set('page', String(params.page));
    if (params.size !== undefined) searchParams.set('size', String(params.size));
    return api.get<PageResponse<CampaignResponse>>(`/campaigns?${searchParams.toString()}`);
  },

  create: (data: CreateCampaignRequest) => api.post<CampaignResponse>('/campaigns', data),

  update: (id: string, data: UpdateCampaignRequest) =>
    api.patch<CampaignResponse>(`/campaigns/${id}`, data),

  performance: (id: string) => api.get<CampaignPerformanceResponse>(`/campaigns/${id}/performance`),
};

// Pipeline management API methods
export const pipelineApi = {
  stages: () => api.get<PipelineStageResponse[]>('/pipeline/stages'),

  createStage: (data: {
    name: string;
    displayName: string;
    orderIndex: number;
    color?: string;
    slaHours?: number;
    isWonStage: boolean;
    isLostStage: boolean;
  }) => api.post<PipelineStageResponse>('/pipeline/stages', data),

  updateStage: (
    id: string,
    data: {
      displayName?: string;
      orderIndex?: number;
      color?: string;
      slaHours?: number;
      isWonStage?: boolean;
      isLostStage?: boolean;
      isActive?: boolean;
    },
  ) => api.patch<PipelineStageResponse>(`/pipeline/stages/${id}`, data),

  kanban: (projectId?: string) => {
    const searchParams = new URLSearchParams();
    if (projectId) searchParams.set('projectId', projectId);
    const qs = searchParams.toString();
    return api.get<KanbanResponse>(`/pipeline/kanban${qs ? `?${qs}` : ''}`);
  },

  velocity: () => api.get<PipelineVelocityResponse>('/pipeline/velocity'),

  lossReasons: () => api.get<LossReasonResponse[]>('/pipeline/loss-reasons'),

  createLossReason: (data: CreateLossReasonRequest) =>
    api.post<LossReasonResponse>('/pipeline/loss-reasons', data),
};

// Site visit management API methods
export const visitsApi = {
  create: (data: CreateSiteVisitRequest) => api.post<SiteVisitResponse>('/site-visits', data),

  list: (params: VisitSearchParams) => {
    const searchParams = new URLSearchParams();
    if (params.projectId) searchParams.set('projectId', params.projectId);
    if (params.executiveId) searchParams.set('executiveId', params.executiveId);
    if (params.status) searchParams.set('status', params.status);
    if (params.dateFrom) searchParams.set('dateFrom', params.dateFrom);
    if (params.dateTo) searchParams.set('dateTo', params.dateTo);
    if (params.archived !== undefined) searchParams.set('archived', String(params.archived));
    if (params.page !== undefined) searchParams.set('page', String(params.page));
    if (params.size !== undefined) searchParams.set('size', String(params.size));
    return api.get<PageResponse<SiteVisitResponse>>(`/site-visits?${searchParams.toString()}`);
  },

  archive: (id: string) => api.post<SiteVisitResponse>(`/site-visits/${id}/archive`),

  unarchive: (id: string) => api.post<SiteVisitResponse>(`/site-visits/${id}/unarchive`),

  get: (id: string) => api.get<SiteVisitResponse>(`/site-visits/${id}`),

  getByLead: (leadId: string) => api.get<SiteVisitResponse[]>(`/site-visits/lead/${leadId}`),

  calendar: (from: string, to: string) =>
    api.get<SiteVisitResponse[]>(`/site-visits/calendar?from=${from}&to=${to}`),

  update: (id: string, data: Partial<CreateSiteVisitRequest>) =>
    api.patch<SiteVisitResponse>(`/site-visits/${id}`, data),

  complete: (id: string, data: CompleteSiteVisitRequest) =>
    api.post<SiteVisitResponse>(`/site-visits/${id}/complete`, data),

  markNoShow: (id: string) => api.post<SiteVisitResponse>(`/site-visits/${id}/no-show`),

  reschedule: (id: string, data: RescheduleSiteVisitRequest) =>
    api.post<SiteVisitResponse>(`/site-visits/${id}/reschedule`, data),

  checkConflicts: (executiveId: string, scheduledAt: string, durationMinutes: number = 60) =>
    api.get<ConflictWarning[]>(
      `/site-visits/conflicts?executiveId=${executiveId}&scheduledAt=${scheduledAt}&durationMinutes=${durationMinutes}`,
    ),
};

// Task management API methods
export const tasksApi = {
  create: (data: CreateTaskRequest) => api.post<TaskResponse>('/tasks', data),

  list: (params: TaskSearchParams) => {
    const searchParams = new URLSearchParams();
    if (params.leadId) searchParams.set('leadId', params.leadId);
    if (params.assignedUserId) searchParams.set('assignedUserId', params.assignedUserId);
    if (params.type) searchParams.set('type', params.type);
    if (params.status) searchParams.set('status', params.status);
    if (params.dateFrom) searchParams.set('dateFrom', params.dateFrom);
    if (params.dateTo) searchParams.set('dateTo', params.dateTo);
    if (params.archived !== undefined) searchParams.set('archived', String(params.archived));
    if (params.page !== undefined) searchParams.set('page', String(params.page));
    if (params.size !== undefined) searchParams.set('size', String(params.size));
    return api.get<PageResponse<TaskResponse>>(`/tasks?${searchParams.toString()}`);
  },

  get: (id: string) => api.get<TaskResponse>(`/tasks/${id}`),

  myDay: () => api.get<MyDayResponse>('/tasks/my-day'),

  overdueCount: () => api.get<OverdueCountResponse>('/tasks/overdue-count'),

  complete: (id: string, data: CompleteTaskRequest) =>
    api.post<TaskResponse>(`/tasks/${id}/complete`, data),

  skip: (id: string, data: SkipTaskRequest) => api.post<TaskResponse>(`/tasks/${id}/skip`, data),

  reschedule: (id: string, data: RescheduleTaskRequest) =>
    api.post<TaskResponse>(`/tasks/${id}/reschedule`, data),

  archive: (id: string) => api.post<TaskResponse>(`/tasks/${id}/archive`),

  unarchive: (id: string) => api.post<TaskResponse>(`/tasks/${id}/unarchive`),

  getByLead: (leadId: string) => api.get<TaskResponse[]>(`/tasks/lead/${leadId}`),
};

// Channel partner management API methods
export const channelPartnersApi = {
  list: (params: CPSearchParams) => {
    const searchParams = new URLSearchParams();
    if (params.status) searchParams.set('status', params.status);
    if (params.search) searchParams.set('search', params.search);
    if (params.archived !== undefined) searchParams.set('archived', String(params.archived));
    if (params.page !== undefined) searchParams.set('page', String(params.page));
    if (params.size !== undefined) searchParams.set('size', String(params.size));
    return api.get<PageResponse<ChannelPartnerResponse>>(
      `/channel-partners?${searchParams.toString()}`,
    );
  },

  listActive: () => api.get<ChannelPartnerSummaryResponse[]>('/channel-partners/active'),

  get: (id: string) => api.get<ChannelPartnerResponse>(`/channel-partners/${id}`),

  create: (data: CreateChannelPartnerRequest) =>
    api.post<ChannelPartnerResponse>('/channel-partners', data),

  update: (id: string, data: UpdateChannelPartnerRequest) =>
    api.patch<ChannelPartnerResponse>(`/channel-partners/${id}`, data),

  archive: (id: string) => api.post<ChannelPartnerResponse>(`/channel-partners/${id}/archive`),

  unarchive: (id: string) => api.post<ChannelPartnerResponse>(`/channel-partners/${id}/unarchive`),

  delete: (id: string) => api.delete(`/channel-partners/${id}`),

  // Commission Structures
  listStructures: (cpId: string) =>
    api.get<CommissionStructureResponse[]>(`/channel-partners/${cpId}/structures`),

  createStructure: (cpId: string, data: CreateCommissionStructureRequest) =>
    api.post<CommissionStructureResponse>(`/channel-partners/${cpId}/structures`, data),

  updateStructure: (id: string, data: Partial<CreateCommissionStructureRequest>) =>
    api.patch<CommissionStructureResponse>(`/channel-partners/structures/${id}`, data),

  deleteStructure: (id: string) => api.delete(`/channel-partners/structures/${id}`),

  // Commissions
  listCommissions: (cpId: string) =>
    api.get<CommissionResponse[]>(`/channel-partners/${cpId}/commissions`),

  createCommission: (cpId: string, data: CreateCommissionRequest) =>
    api.post<CommissionResponse>(`/channel-partners/${cpId}/commissions`, data),

  updateCommissionStatus: (id: string, data: UpdateCommissionStatusRequest) =>
    api.patch<CommissionResponse>(`/channel-partners/commissions/${id}/status`, data),

  // Leads attributed to this CP
  listLeads: (cpId: string, params: { page?: number; size?: number }) => {
    const searchParams = new URLSearchParams();
    if (params.page !== undefined) searchParams.set('page', String(params.page));
    if (params.size !== undefined) searchParams.set('size', String(params.size));
    return api.get<PageResponse<LeadResponse>>(
      `/channel-partners/${cpId}/leads?${searchParams.toString()}`,
    );
  },
};

// ── Intelligence Dashboard ─────────────────────────────────────────────
export const intelligenceApi = {
  snapshot: () =>
    api.get<import('./types').DashboardSnapshotResponse>('/dashboard/intelligence/snapshot'),

  tickers: () =>
    api.get<import('./types').TickersResponse>('/dashboard/intelligence/tickers'),

  kpis: () =>
    api.get<import('./types').KpisResponse>('/dashboard/intelligence/kpis'),

  revenueSeries: (metric = 'Bookings', period = '1M') =>
    api.get<import('./types').RevenuePipelineSeriesResponse>(
      `/dashboard/intelligence/revenue-series?metric=${metric}&period=${period}`,
    ),

  funnel: () =>
    api.get<import('./types').FunnelResponse>('/dashboard/intelligence/funnel'),

  bookingConversion: () =>
    api.get<import('./types').BookingConversionResponse>(
      '/dashboard/intelligence/booking-conversion',
    ),

  collectionsProgress: () =>
    api.get<import('./types').CollectionsProgressResponse>(
      '/dashboard/intelligence/collections-progress',
    ),

  siteVisitTrend: (period = '1M') =>
    api.get<import('./types').SiteVisitTrendResponse>(
      `/dashboard/intelligence/site-visit-trend?period=${period}`,
    ),

  teamPerformance: (rankBy = 'Bookings', period = 'This Month') =>
    api.get<import('./types').TeamPerformanceResponse>(
      `/dashboard/intelligence/team-performance?rankBy=${rankBy}&period=${encodeURIComponent(period)}`,
    ),

  projectsAtGlance: () =>
    api.get<import('./types').ProjectsAtGlanceResponse>(
      '/dashboard/intelligence/projects-at-glance',
    ),

  revenueLeakage: () =>
    api.get<import('./types').RevenueLeakageResponse>('/dashboard/intelligence/revenue-leakage'),

  collectionAging: () =>
    api.get<import('./types').CollectionAgingResponse>('/dashboard/intelligence/collection-aging'),

  roleplayPerformance: () =>
    api.get<import('./types').RoleplayPerformanceResponse>(
      '/dashboard/intelligence/roleplay-performance',
    ),

  projectPerformance: () =>
    api.get<import('./types').ProjectPerformanceResponse>('/dashboard/intelligence/project-performance'),

  leadResponseHeatmap: (params?: {
    metric?: string; viewMode?: string;
    dateFrom?: string; dateTo?: string;
    projectId?: string; teamId?: string; employeeId?: string;
    leadSource?: string; campaignId?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params?.metric)     sp.set('metric',     params.metric);
    if (params?.viewMode)   sp.set('viewMode',   params.viewMode);
    if (params?.dateFrom)   sp.set('dateFrom',   params.dateFrom);
    if (params?.dateTo)     sp.set('dateTo',     params.dateTo);
    if (params?.projectId)  sp.set('projectId',  params.projectId);
    if (params?.teamId)     sp.set('teamId',     params.teamId);
    if (params?.employeeId) sp.set('employeeId', params.employeeId);
    if (params?.leadSource) sp.set('leadSource', params.leadSource);
    if (params?.campaignId) sp.set('campaignId', params.campaignId);
    const qs = sp.toString();
    return api.get<import('./types').LeadResponseHeatmapResponse>(
      `/dashboard/intelligence/lead-response-heatmap${qs ? `?${qs}` : ''}`,
    );
  },

  liveStream: (): EventSource => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    const url = `${API_BASE_URL}/dashboard/intelligence/live${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    return new EventSource(url);
  },
};

// ── Dashboard ──────────────────────────────────────────────────────────
export const dashboardApi = {
  executive: () => api.get<ExecutiveDashboardResponse>('/dashboard/executive'),
  manager: (from?: string, to?: string) => {
    const sp = new URLSearchParams();
    if (from) sp.set('from', from);
    if (to) sp.set('to', to);
    const qs = sp.toString();
    return api.get<ManagerDashboardResponse>(`/dashboard/manager${qs ? `?${qs}` : ''}`);
  },
  morningBrief: () => api.get<MorningBriefResponse>('/dashboard/morning-brief'),
  warRoom: () => api.get<WarRoomResponse>('/dashboard/war-room'),
  pipelineVelocity: (from?: string, to?: string) => {
    const sp = new URLSearchParams();
    if (from) sp.set('from', from);
    if (to) sp.set('to', to);
    const qs = sp.toString();
    return api.get<import('./types').PipelineVelocityResponse>(
      `/dashboard/pipeline-velocity${qs ? `?${qs}` : ''}`,
    );
  },
};

// ── Reports (CSV downloads) ────────────────────────────────────────────
export const reportsApi = {
  leads: (params: {
    stage?: string;
    source?: string;
    assignedTo?: string;
    projectId?: string;
    temperature?: string;
    createdFrom?: string;
    createdTo?: string;
  }) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) sp.set(k, v);
    });
    return api.get(`/reports/leads?${sp.toString()}`, { responseType: 'blob' });
  },
  pipelineVelocity: () => api.get('/reports/pipeline-velocity', { responseType: 'blob' }),
  sourcePerformance: (from?: string, to?: string) => {
    const sp = new URLSearchParams();
    if (from) sp.set('from', from);
    if (to) sp.set('to', to);
    return api.get(`/reports/source-performance?${sp.toString()}`, {
      responseType: 'blob',
    });
  },
  executivePerformance: (from?: string, to?: string) => {
    const sp = new URLSearchParams();
    if (from) sp.set('from', from);
    if (to) sp.set('to', to);
    return api.get(`/reports/executive-performance?${sp.toString()}`, {
      responseType: 'blob',
    });
  },
  siteVisits: (from?: string, to?: string) => {
    const sp = new URLSearchParams();
    if (from) sp.set('from', from);
    if (to) sp.set('to', to);
    return api.get(`/reports/site-visits?${sp.toString()}`, {
      responseType: 'blob',
    });
  },
  lossAnalysis: (from?: string) => {
    const sp = new URLSearchParams();
    if (from) sp.set('from', from);
    return api.get(`/reports/loss-analysis?${sp.toString()}`, {
      responseType: 'blob',
    });
  },
};

// ── Notifications ───────────────────────────────────────────────────────
export const notificationsApi = {
  list: (page?: number, size?: number) => {
    const sp = new URLSearchParams();
    if (page !== undefined) sp.set('page', String(page));
    if (size !== undefined) sp.set('size', String(size));
    return api.get<PageResponse<NotificationResponse>>(`/notifications?${sp.toString()}`);
  },
  unreadCount: () => api.get<UnreadCountResponse>('/notifications/unread-count'),
  markAsRead: (id: string) => api.put(`/notifications/${id}/read`),
  markAllAsRead: () => api.put('/notifications/read-all'),
  getPreferences: () => api.get<NotificationPreferenceResponse[]>('/notifications/preferences'),
  updatePreferences: (data: UpdatePreferencesRequest) =>
    api.put<NotificationPreferenceResponse[]>('/notifications/preferences', data),
  snooze: (id: string, data: SnoozeRequest) => api.put(`/notifications/${id}/snooze`, data),
  dismiss: (id: string) => api.put(`/notifications/${id}/dismiss`),
};

// ── Telephony ──────────────────────────────────────────────────────────
export const telephonyApi = {
  clickToCall: (data: ClickToCallRequest) =>
    api.post<ClickToCallResponse>('/calls/click-to-call', data),

  list: (params: CallSearchParams) => {
    const sp = new URLSearchParams();
    if (params.leadId) sp.set('leadId', params.leadId);
    if (params.executiveUserId) sp.set('executiveUserId', params.executiveUserId);
    if (params.direction) sp.set('direction', params.direction);
    if (params.status) sp.set('status', params.status);
    if (params.dateFrom) sp.set('dateFrom', params.dateFrom);
    if (params.dateTo) sp.set('dateTo', params.dateTo);
    if (params.page !== undefined) sp.set('page', String(params.page));
    if (params.size !== undefined) sp.set('size', String(params.size));
    return api.get<PageResponse<CallLogResponse>>(`/calls?${sp.toString()}`);
  },

  get: (id: string) => api.get<CallLogResponse>(`/calls/${id}`),

  getByLead: (leadId: string) => api.get<CallLogResponse[]>(`/calls/lead/${leadId}`),

  setDisposition: (id: string, data: CallDispositionRequest) =>
    api.post<CallLogResponse>(`/calls/${id}/disposition`, data),

  getRecordingUrl: (id: string) => api.get<{ recordingUrl: string }>(`/calls/${id}/recording`),

  uploadRecording: (data: {
    file: File;
    leadId: string;
    customerPhone: string;
    direction: CallDirection;
    durationSeconds?: number;
    notes?: string;
  }) => {
    const formData = new FormData();
    formData.append('file', data.file);
    formData.append('leadId', data.leadId);
    formData.append('customerPhone', data.customerPhone);
    formData.append('direction', data.direction);
    if (data.durationSeconds !== undefined) {
      formData.append('durationSeconds', String(data.durationSeconds));
    }
    if (data.notes) {
      formData.append('notes', data.notes);
    }
    return api.post<CallLogResponse>('/calls/upload-recording', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

// ── WhatsApp ──────────────────────────────────────────────────────────
export const whatsappApi = {
  sendMessage: (data: SendMessageRequest) =>
    api.post<WhatsAppMessageResponse>('/whatsapp/messages', data),

  listMessages: (params: WhatsAppMessageSearchParams) => {
    const sp = new URLSearchParams();
    if (params.leadId) sp.set('leadId', params.leadId);
    if (params.direction) sp.set('direction', params.direction);
    if (params.status) sp.set('status', params.status);
    if (params.dateFrom) sp.set('dateFrom', params.dateFrom);
    if (params.dateTo) sp.set('dateTo', params.dateTo);
    if (params.page !== undefined) sp.set('page', String(params.page));
    if (params.size !== undefined) sp.set('size', String(params.size));
    return api.get<PageResponse<WhatsAppMessageResponse>>(`/whatsapp/messages?${sp.toString()}`);
  },

  getByLead: (leadId: string) =>
    api.get<WhatsAppMessageResponse[]>(`/whatsapp/messages/lead/${leadId}`),

  createTemplate: (data: CreateTemplateRequest) =>
    api.post<WhatsAppTemplateResponse>('/whatsapp/templates', data),

  listTemplates: () => api.get<WhatsAppTemplateResponse[]>('/whatsapp/templates'),

  updateTemplate: (id: string, data: { bodyText: string }) =>
    api.put<WhatsAppTemplateResponse>(`/whatsapp/templates/${id}`, data),

  listConversations: () =>
    api.get<import('./types').WhatsAppConversationResponse[]>('/whatsapp/conversations'),

  createCampaign: (data: CreateWhatsAppCampaignRequest) =>
    api.post<WhatsAppCampaignResponse>('/whatsapp/campaigns', data),

  launchCampaign: (id: string) =>
    api.post<WhatsAppCampaignResponse>(`/whatsapp/campaigns/${id}/launch`),

  getCampaignStats: (id: string) =>
    api.get<WhatsAppCampaignResponse>(`/whatsapp/campaigns/${id}/stats`),

  broadcast: (data: import('./types').BroadcastRequest) =>
    api.post<import('./types').BroadcastResponse>('/whatsapp/broadcasts', data),

  listBroadcasts: () => api.get<import('./types').BroadcastResponse[]>('/whatsapp/broadcasts'),

  cancelBroadcast: (id: string) =>
    api.post<import('./types').BroadcastResponse>(`/whatsapp/broadcasts/${id}/cancel`),
};

// ── Call AI ────────────────────────────────────────────────────────────
export const callAiApi = {
  getTranscript: (callId: string) => api.get<CallTranscriptResponse>(`/calls/${callId}/transcript`),

  getAnalysis: (callId: string) => api.get<CallAiAnalysisResponse>(`/calls/${callId}/analysis`),

  updateAnalysis: (callId: string, data: UpdateAnalysisRequest) =>
    api.put<CallAiAnalysisResponse>(`/calls/${callId}/analysis`, data),
};

// ── Email ─────────────────────────────────────────────────────────────
export const emailApi = {
  send: (data: SendEmailRequest) => api.post<EmailResponse>('/emails', data),

  list: (params: EmailSearchParams) => {
    const sp = new URLSearchParams();
    if (params.leadId) sp.set('leadId', params.leadId);
    if (params.status) sp.set('status', params.status);
    if (params.dateFrom) sp.set('dateFrom', params.dateFrom);
    if (params.dateTo) sp.set('dateTo', params.dateTo);
    if (params.page !== undefined) sp.set('page', String(params.page));
    if (params.size !== undefined) sp.set('size', String(params.size));
    return api.get<PageResponse<EmailResponse>>(`/emails?${sp.toString()}`);
  },

  getByLead: (leadId: string) => api.get<EmailResponse[]>(`/emails/lead/${leadId}`),

  createTemplate: (data: CreateEmailTemplateRequest) =>
    api.post<EmailTemplateResponse>('/emails/templates', data),

  updateTemplate: (id: string, data: UpdateEmailTemplateRequest) =>
    api.put<EmailTemplateResponse>(`/emails/templates/${id}`, data),

  listTemplates: () => api.get<EmailTemplateResponse[]>('/emails/templates'),

  getTemplate: (id: string) => api.get<EmailTemplateResponse>(`/emails/templates/${id}`),
};

// ── Knowledge Base ────────────────────────────────────────────────────
export const knowledgeBaseApi = {
  uploadDocument: (projectId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('projectId', projectId);
    return api.post<KbDocumentResponse>('/kb/documents', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  listDocuments: (projectId: string, page = 0, size = 20) =>
    api.get<PageResponse<KbDocumentResponse>>(
      `/kb/documents?projectId=${projectId}&page=${page}&size=${size}`,
    ),

  deleteDocument: (id: string) => api.delete(`/kb/documents/${id}`),

  query: (data: KbQueryRequest) => api.post<KbQueryResponse>('/kb/query', data),

  submitFeedback: (queryLogId: string, data: KbFeedbackRequest) =>
    api.post(`/kb/query/${queryLogId}/feedback`, data),
};

// ── Gamification ─────────────────────────────────────────────────────
export const gamificationApi = {
  leaderboard: (metric: string, cycle: string) =>
    api.get<import('./types').LeaderboardRankingResponse[]>(
      `/gamification/leaderboard?metric=${metric}&cycle=${cycle}`,
    ),

  mySummary: () =>
    api.get<import('./types').GamificationSummaryResponse>('/gamification/leaderboard/me'),

  achievements: () =>
    api.get<import('./types').MyAchievementsResponse>('/gamification/achievements'),

  streaks: () => api.get<import('./types').StreakResponse[]>('/gamification/streaks'),

  recognition: (page = 0, size = 20) =>
    api.get<import('./types').PageResponse<import('./types').RecognitionPostResponse>>(
      `/gamification/recognition?page=${page}&size=${size}`,
    ),

  createRecognition: (data: import('./types').CreateRecognitionRequest) =>
    api.post<import('./types').RecognitionPostResponse>('/gamification/recognition', data),
};

export interface MentorStreamCallbacks {
  onToken?: (text: string) => void;
  onToolStart?: (name: string) => void;
  onToolDone?: (name: string, summary?: string) => void;
  onDone?: (payload: {
    trace: import('./types').MentorToolCall[];
    model: string;
    turns: number;
  }) => void;
  onError?: (err: Error) => void;
}

export const mentorApi = {
  chat: (data: import('./types').MentorChatRequest) =>
    api.post<import('./types').MentorChatResponse>('/ai/mentor/chat', data),

  // ── Sessions ─────────────────────────────────────────────────────────
  listSessions: () => api.get<import('./types').MentorSessionResponse[]>('/ai/mentor/sessions'),
  createSession: (title?: string) =>
    api.post<import('./types').MentorSessionResponse>(
      '/ai/mentor/sessions',
      title ? { title } : {},
    ),
  renameSession: (id: string, title: string) =>
    api.put<import('./types').MentorSessionResponse>(`/ai/mentor/sessions/${id}`, {
      title,
    }),
  deleteSession: (id: string) => api.delete<void>(`/ai/mentor/sessions/${id}`),
  getSessionMessages: (id: string) =>
    api.get<import('./types').MentorPersistedMessage[]>(`/ai/mentor/sessions/${id}/messages`),

  // ── Voice (Whisper) ──────────────────────────────────────────────────
  transcribe: (audio: Blob, filename = 'recording.webm') => {
    const fd = new FormData();
    fd.append('audio', audio, filename);
    return api.post<{ text?: string; error?: string }>('/ai/voice/transcribe', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  /**
   * Streams a mentor reply via Server-Sent Events. Returns an abort function the caller can
   * invoke to cancel the in-flight stream (e.g. if the user closes the chat panel).
   */
  chatStream: (
    data: import('./types').MentorChatRequest,
    callbacks: MentorStreamCallbacks,
  ): (() => void) => {
    const controller = new AbortController();
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;

    (async () => {
      try {
        const resp = await fetch(`${API_BASE_URL}/ai/mentor/chat/stream`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(data),
          signal: controller.signal,
        });

        if (!resp.ok || !resp.body) {
          const text = await resp.text().catch(() => '');
          throw new Error(text || `Mentor stream failed: ${resp.status} ${resp.statusText}`);
        }

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let currentEvent: string | null = null;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let idx: number;
          while ((idx = buffer.indexOf('\n')) !== -1) {
            const line = buffer.slice(0, idx);
            buffer = buffer.slice(idx + 1);

            if (line === '' || line === '\r') {
              currentEvent = null;
              continue;
            }
            if (line.startsWith('event:')) {
              currentEvent = line.slice(6).trim();
              continue;
            }
            if (line.startsWith('data:')) {
              const dataStr = line.slice(5).trimStart();
              if (currentEvent === 'token') {
                // token events carry a plain JSON string
                try {
                  callbacks.onToken?.(JSON.parse(dataStr));
                } catch {
                  callbacks.onToken?.(dataStr);
                }
              } else if (currentEvent === 'tool_start') {
                try {
                  const obj = JSON.parse(dataStr);
                  callbacks.onToolStart?.(obj.name);
                } catch {}
              } else if (currentEvent === 'tool_done') {
                try {
                  const obj = JSON.parse(dataStr);
                  callbacks.onToolDone?.(obj.name, obj.summary);
                } catch {}
              } else if (currentEvent === 'done') {
                try {
                  const obj = JSON.parse(dataStr);
                  callbacks.onDone?.(obj);
                } catch {}
              }
            }
          }
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        callbacks.onError?.(err as Error);
      }
    })();

    return () => controller.abort();
  },
};

export const workflowApi = {
  list: () => api.get<import('./types').WorkflowRuleResponse[]>('/workflow/rules'),

  create: (data: import('./types').WorkflowRuleRequest) =>
    api.post<import('./types').WorkflowRuleResponse>('/workflow/rules', data),

  update: (id: string, data: import('./types').WorkflowRuleRequest) =>
    api.put<import('./types').WorkflowRuleResponse>(`/workflow/rules/${id}`, data),

  toggle: (id: string) =>
    api.post<import('./types').WorkflowRuleResponse>(`/workflow/rules/${id}/toggle`),

  remove: (id: string) => api.delete<void>(`/workflow/rules/${id}`),

  triggers: () => api.get<{ supported: string[] }>('/workflow/rules/triggers'),
};

// ── Role-Play Mentor ──────────────────────────────────────────────────────
export const rolePlayApi = {
  listScenarios: () =>
    api.get<import('./types').RolePlayScenario[]>('/roleplay/scenarios'),

  listPersonas: () =>
    api.get<import('./types').RolePlayPersona[]>('/roleplay/personas'),

  createSession: (data: import('./types').CreateRolePlaySessionRequest) =>
    api.post<import('./types').RolePlaySession>('/roleplay/sessions', data),

  startSession: (sessionId: string) =>
    api.post<import('./types').RolePlaySession>(`/roleplay/sessions/${sessionId}/start`),

  generateOpening: (sessionId: string) =>
    api.post<import('./types').RolePlayTurnItem>(`/roleplay/sessions/${sessionId}/opening`),

  submitTurn: (sessionId: string, data: import('./types').RolePlaySubmitTurnRequest) =>
    api.post<import('./types').TurnPairResponse>(`/roleplay/sessions/${sessionId}/turns`, data),

  pauseSession: (sessionId: string) =>
    api.post<import('./types').RolePlaySession>(`/roleplay/sessions/${sessionId}/pause`),

  resumeSession: (sessionId: string) =>
    api.post<import('./types').RolePlaySession>(`/roleplay/sessions/${sessionId}/resume`),

  completeSession: (sessionId: string) =>
    api.post<import('./types').RolePlaySession>(`/roleplay/sessions/${sessionId}/complete`),

  getSession: (sessionId: string) =>
    api.get<import('./types').RolePlaySession>(`/roleplay/sessions/${sessionId}`),

  listMySessions: (page?: number, size?: number) => {
    const sp = new URLSearchParams();
    if (page !== undefined) sp.set('page', String(page));
    if (size !== undefined) sp.set('size', String(size));
    return api.get<import('./types').PageResponse<import('./types').RolePlaySession>>(
      `/roleplay/sessions?${sp.toString()}`,
    );
  },

  getEvaluation: (sessionId: string) =>
    api.get<import('./types').RolePlayEvaluation>(`/roleplay/sessions/${sessionId}/evaluation`),

  retryEvaluation: (sessionId: string) =>
    api.post<{ message: string; evaluationStatus: string }>(
      `/roleplay/sessions/${sessionId}/evaluation/retry`,
    ),

  downloadReport: (sessionId: string) =>
    api.get<ArrayBuffer>(`/roleplay/sessions/${sessionId}/evaluation/report.pdf`, {
      responseType: 'arraybuffer',
    }),

  transcribeAudio: (audioBlob: Blob, languageCode: string) => {
    const form = new FormData();
    const ext = audioBlob.type.includes('ogg') ? 'ogg'
               : audioBlob.type.includes('mp4') ? 'mp4'
               : 'webm';
    form.append('audio', audioBlob, `recording.${ext}`);
    form.append('languageCode', languageCode);
    return api.post<{ text: string }>('/roleplay/stt/transcribe', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  sessionStt: (
    sessionId: string,
    audio: Blob,
    languageCode: string,
    idempotencyKey: string,
  ) => {
    const form = new FormData();
    const ext = audio.type.includes('ogg') ? 'ogg' : audio.type.includes('mp4') ? 'mp4' : 'webm';
    form.append('audio', audio, `recording.${ext}`);
    form.append('languageCode', languageCode);
    form.append('idempotencyKey', idempotencyKey);
    return api.post<{ text: string; model: string; accepted: boolean }>(
      `/roleplay/sessions/${sessionId}/stt`,
      form,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
  },

  sessionTtsFetch: (sessionId: string, turnId: string): Promise<Response> => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    return fetch(`${API_BASE_URL}/roleplay/sessions/${sessionId}/tts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ turnId }),
    });
  },

  debriefTtsFetch: (debriefId: string, turnId: string): Promise<Response> => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    return fetch(`${API_BASE_URL}/roleplay/debriefs/${debriefId}/turns/${turnId}/tts`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  },

  getAnalyticsOverview: (params?: {
    employeeId?: string;
    projectId?: string;
    from?: string;
    to?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params?.employeeId) sp.set('employeeId', params.employeeId);
    if (params?.projectId) sp.set('projectId', params.projectId);
    if (params?.from) sp.set('from', params.from);
    if (params?.to) sp.set('to', params.to);
    return api.get<import('./types').RolePlayAnalyticsOverview>(
      `/roleplay/analytics/overview?${sp.toString()}`,
    );
  },

  listAnalyticsSessions: (params?: {
    employeeId?: string;
    projectId?: string;
    from?: string;
    to?: string;
    page?: number;
    size?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params?.employeeId) sp.set('employeeId', params.employeeId);
    if (params?.projectId) sp.set('projectId', params.projectId);
    if (params?.from) sp.set('from', params.from);
    if (params?.to) sp.set('to', params.to);
    if (params?.page !== undefined) sp.set('page', String(params.page));
    if (params?.size !== undefined) sp.set('size', String(params.size));
    return api.get<import('./types').PageResponse<import('./types').RolePlaySession>>(
      `/roleplay/analytics/sessions?${sp.toString()}`,
    );
  },

  getTeamAnalytics: (params?: { projectId?: string; from?: string; to?: string }) => {
    const sp = new URLSearchParams();
    if (params?.projectId) sp.set('projectId', params.projectId);
    if (params?.from) sp.set('from', params.from);
    if (params?.to) sp.set('to', params.to);
    return api.get<import('./types').TeamMemberAnalytics[]>(
      `/roleplay/analytics/team?${sp.toString()}`,
    );
  },

  getBandDistribution: (params?: { employeeId?: string; projectId?: string; from?: string; to?: string }) => {
    const sp = new URLSearchParams();
    if (params?.employeeId) sp.set('employeeId', params.employeeId);
    if (params?.projectId) sp.set('projectId', params.projectId);
    if (params?.from) sp.set('from', params.from);
    if (params?.to) sp.set('to', params.to);
    return api.get<import('./types').BandDistributionPoint[]>(
      `/roleplay/analytics/band-distribution?${sp.toString()}`,
    );
  },

  getScoreTrend: (params?: { employeeId?: string; projectId?: string; from?: string; to?: string }) => {
    const sp = new URLSearchParams();
    if (params?.employeeId) sp.set('employeeId', params.employeeId);
    if (params?.projectId) sp.set('projectId', params.projectId);
    if (params?.from) sp.set('from', params.from);
    if (params?.to) sp.set('to', params.to);
    return api.get<import('./types').ScoreTrendPoint[]>(
      `/roleplay/analytics/score-trend?${sp.toString()}`,
    );
  },

  getCategoryAverages: (params?: { employeeId?: string; projectId?: string; from?: string; to?: string }) => {
    const sp = new URLSearchParams();
    if (params?.employeeId) sp.set('employeeId', params.employeeId);
    if (params?.projectId) sp.set('projectId', params.projectId);
    if (params?.from) sp.set('from', params.from);
    if (params?.to) sp.set('to', params.to);
    return api.get<import('./types').CategoryAverage[]>(
      `/roleplay/analytics/category-averages?${sp.toString()}`,
    );
  },

  getDashboardAnalytics: (params?: {
    range?: string;
    projectId?: string;
    scenarioId?: string;
    languageCode?: string;
    employeeId?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params?.range) sp.set('range', params.range);
    if (params?.projectId) sp.set('projectId', params.projectId);
    if (params?.scenarioId) sp.set('scenarioId', params.scenarioId);
    if (params?.languageCode) sp.set('languageCode', params.languageCode);
    if (params?.employeeId) sp.set('employeeId', params.employeeId);
    return api.get<import('./types').RolePlayDashboardAnalytics>(
      `/roleplay/analytics/dashboard?${sp.toString()}`,
    );
  },

  // ── Coach Debrief ─────────────────────────────────────────────────────────

  createOrGetDebrief: (sessionId: string) =>
    api.post<import('./types').CoachDebriefSession>(`/roleplay/sessions/${sessionId}/debrief`),

  getDebrief: (sessionId: string) =>
    api.get<import('./types').CoachDebriefSession>(`/roleplay/sessions/${sessionId}/debrief`),

  getWeakTurns: (sessionId: string) =>
    api.get<import('./types').WeakTurnItem[]>(`/roleplay/sessions/${sessionId}/weak-turns`),

  submitReflection: (
    debriefId: string,
    data: import('./types').CoachReflectionRequest,
  ) =>
    api.post<import('./types').DebriefTurnItem[]>(`/roleplay/debriefs/${debriefId}/turns`, data),

  submitRetry: (
    debriefId: string,
    data: import('./types').RetryAttemptRequest,
  ) =>
    api.post<import('./types').RetryAttempt>(`/roleplay/debriefs/${debriefId}/retry`, data),

  completeDebrief: (debriefId: string) =>
    api.post<import('./types').CoachDebriefSession>(`/roleplay/debriefs/${debriefId}/complete`),

  getCoachDebriefAnalytics: (params?: { from?: string; to?: string }) =>
    api.get<import('./types').CoachDebriefAnalytics>('/roleplay/analytics/coach-debrief', { params }),
};

export function downloadCsv(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Session Builder (self-service /me/* — employee always from JWT) ───────────
export const sessionBuilderApi = {
  analyseMe: (data: import('./types').BuilderAnalyseMeRequest) =>
    api.post<import('./types').BuilderRunResponse>('/roleplay/session-builder/me/analyse', data),

  getBuilderRun: (builderRunId: string) =>
    api.get<import('./types').BuilderRunResponse>(`/roleplay/session-builder/me/${builderRunId}`),

  customise: (builderRunId: string, data: import('./types').BuilderCustomiseRequest) =>
    api.patch<import('./types').BuilderRunResponse>(
      `/roleplay/session-builder/me/${builderRunId}/recommendation`,
      data,
    ),

  createSession: (builderRunId: string) =>
    api.post<import('./types').RolePlaySession>(
      `/roleplay/session-builder/me/${builderRunId}/create-session`,
    ),
};

export default api;
