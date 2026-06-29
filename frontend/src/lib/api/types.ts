export interface LoginRequest {
  phone: string;
  password: string;
  tenantCode: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  user: UserResponse;
}

export interface OtpRequestDto {
  phone: string;
  tenantCode: string;
}

export interface OtpVerifyRequest {
  phone: string;
  otp: string;
  tenantCode: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface PasswordResetRequest {
  email: string;
  tenantCode: string;
}

export interface PasswordResetConfirmRequest {
  token: string;
  newPassword: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

// ── AI Mentor ─────────────────────────────────────────────────

export interface MentorMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface MentorChatRequest {
  message: string;
  history: MentorMessage[];
  /** Optional. Persists the user+assistant turns to this session. */
  sessionId?: string;
}

export interface MentorSessionResponse {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface MentorPersistedMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolCallsJson: string | null;
  model: string | null;
  turns: number | null;
  createdAt: string;
}

export interface MentorToolCall {
  name: string;
  input: Record<string, unknown>;
  summary: string;
}

export interface MentorChatResponse {
  reply: string;
  toolCalls: MentorToolCall[];
  model: string;
  turns: number;
}

export type Gender = 'male' | 'female' | 'other' | 'prefer_not_to_say';

export interface UserResponse {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  role: UserRole;
  teamId: string | null;
  reportingManagerId: string | null;
  status: UserStatus;
  address: string | null;
  dateOfBirth: string | null;
  gender: Gender | null;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export type UserRole =
  | 'SUPER_ADMIN'
  | 'SALES_HEAD'
  | 'SALES_MANAGER'
  | 'TEAM_LEAD'
  | 'SALES_EXECUTIVE'
  | 'CP_MANAGER'
  | 'TELE_CALLER'
  | 'AUDITOR';

export type UserStatus = 'active' | 'inactive' | 'suspended';

export interface CreateUserRequest {
  fullName: string;
  phone: string;
  role: UserRole;
  email?: string;
  teamId?: string;
  reportingManagerId?: string;
}

export interface CreateUserResponse {
  user: UserResponse;
  temporaryPassword: string;
}

export interface UpdateUserRequest {
  email?: string;
  phone?: string;
  fullName?: string;
  role?: UserRole;
  teamId?: string;
  reportingManagerId?: string;
  status?: UserStatus;
  address?: string;
  dateOfBirth?: string;
  gender?: Gender;
}

export interface UpdateProfileRequest {
  fullName?: string;
  phone?: string;
  email?: string;
  address?: string;
  dateOfBirth?: string;
  gender?: Gender;
}

export interface UserSearchParams {
  query?: string;
  role?: UserRole;
  status?: UserStatus;
  teamId?: string;
  page?: number;
  size?: number;
}

export interface TeamResponse {
  id: string;
  name: string;
  managerUserId: string | null;
  createdAt: string;
}

export interface CreateTeamRequest {
  name: string;
  managerUserId?: string;
}

export interface UpdateTeamRequest {
  name?: string;
  managerUserId?: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface ProblemDetail {
  type: string;
  title: string;
  status: number;
  detail: string;
  timestamp: string;
}

// ── Project types ──────────────────────────────────────────────

export type ProjectStatus =
  | 'planning'
  | 'launched'
  | 'construction'
  | 'ready_to_move'
  | 'completed';

export interface ProjectResponse {
  id: string;
  name: string;
  code: string;
  reraNumber: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  status: ProjectStatus;
  launchDate: string | null;
  possessionDate: string | null;
  brochureUrl: string | null;
  masterPlanUrl: string | null;
  pricePerSqftMin: number | null;
  pricePerSqftMax: number | null;
  /** Tiles per row hint for the BookMyShow-style inventory map. */
  layoutCols: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectRequest {
  name: string;
  code: string;
  reraNumber?: string;
  address?: string;
  city?: string;
  state?: string;
  status?: ProjectStatus;
  launchDate?: string;
  possessionDate?: string;
  brochureUrl?: string;
  masterPlanUrl?: string;
  pricePerSqftMin?: number;
  pricePerSqftMax?: number;
}

/** PATCH payload. All fields optional. Code is excluded — it's the stable project identifier. */
export interface UpdateProjectRequest {
  name?: string;
  reraNumber?: string;
  address?: string;
  city?: string;
  state?: string;
  status?: ProjectStatus;
  launchDate?: string;
  possessionDate?: string;
  brochureUrl?: string;
  masterPlanUrl?: string;
  pricePerSqftMin?: number;
  pricePerSqftMax?: number;
}

export interface TowerResponse {
  id: string;
  projectId: string;
  name: string;
  totalFloors: number | null;
  totalUnits: number | null;
  status: ProjectStatus;
  createdAt: string;
}

export interface CreateTowerRequest {
  name: string;
  totalFloors?: number;
  totalUnits?: number;
  status?: ProjectStatus;
}

// ── Unit types ─────────────────────────────────────────────────

export type UnitStatus = 'available' | 'blocked' | 'held' | 'booked' | 'registered' | 'cancelled';

export type UnitType =
  | '1BHK'
  | '2BHK'
  | '3BHK'
  | '4BHK'
  | '5BHK'
  | 'STUDIO'
  | 'DUPLEX'
  | 'PENTHOUSE'
  | 'VILLA'
  | 'PLOT'
  | 'SHOP'
  | 'OFFICE';

export type UnitFacing =
  | 'NORTH'
  | 'SOUTH'
  | 'EAST'
  | 'WEST'
  | 'NORTH_EAST'
  | 'NORTH_WEST'
  | 'SOUTH_EAST'
  | 'SOUTH_WEST';

export interface UnitResponse {
  id: string;
  projectId: string;
  towerId: string | null;
  unitNumber: string;
  floor: number | null;
  type: UnitType;
  carpetAreaSqft: number | null;
  builtUpSqft: number | null;
  superBuiltUpSqft: number | null;
  facing: UnitFacing | null;
  bhkConfig: string | null;
  basePrice: number | null;
  currentPrice: number | null;
  priceBreakdownJson: string | null;
  status: UnitStatus;
  heldByUserId: string | null;
  heldUntil: string | null;
  heldForLeadId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventorySummaryResponse {
  totalUnits: number;
  countByStatus: Record<string, number>;
}

export interface HoldUnitRequest {
  heldForLeadId: string;
  durationMinutes?: number;
}

export interface ChangeUnitStatusRequest {
  status: UnitStatus;
  reason?: string;
}

export interface BulkUploadResponse {
  totalRows: number;
  successCount: number;
  failedCount: number;
  errors: Array<{ row: number; field: string; message: string }>;
}

export interface BulkCreateUnitsRequest {
  count: number;
  unitNumberPrefix?: string;
  startNumber?: number;
  defaultType: UnitType;
  defaultBasePrice?: number;
  towerId?: string;
  layoutCols?: number;
}

export interface BulkCreateUnitsResponse {
  created: number;
  skipped: number;
  layoutCols: number;
}

export interface UnitStatusHistoryResponse {
  id: string;
  unitId: string;
  fromStatus: string;
  toStatus: string;
  changedBy: string | null;
  changedAt: string;
  reason: string | null;
}

export interface ProjectSearchParams {
  status?: ProjectStatus;
  archived?: boolean;
  page?: number;
  size?: number;
}

export interface UnitSearchParams {
  towerId?: string;
  status?: UnitStatus;
  floor?: number;
  page?: number;
  size?: number;
}

// ── Lead types ─────────────────────────────────────────────────

export type LeadStage =
  | 'fresh'
  | 'contacted'
  | 'qualified'
  | 'site_visit_scheduled'
  | 'site_visited'
  | 'negotiation'
  | 'booking'
  | 'booked'
  | 'lost'
  | 'junk';

export type LeadTemperature = 'hot' | 'warm' | 'cold';

export interface LeadResponse {
  id: string;
  displayId: string;
  projectId: string | null;
  fullName: string;
  phone: string;
  email: string | null;
  altPhone: string | null;
  source: string | null;
  sourceId: string | null;
  campaignId: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  preferredBhk: string | null;
  preferredFacing: string | null;
  possessionTimeline: string | null;
  currentStage: LeadStage;
  lostReason: string | null;
  assignedToUserId: string | null;
  assignedAt: string | null;
  assignedByUserId: string | null;
  ownerTeamId: string | null;
  channelPartnerId: string | null;
  score: number | null;
  temperature: LeadTemperature | null;
  lastContactedAt: string | null;
  nextFollowupAt: string | null;
  createdByUserId: string | null;
  tags: string[];
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeadDetailResponse extends LeadResponse {
  notes: LeadNoteResponse[];
}

export interface CreateLeadRequest {
  fullName: string;
  phone: string;
  email?: string;
  altPhone?: string;
  projectId?: string;
  source?: string;
  sourceId?: string;
  campaignId?: string;
  budgetMin?: number;
  budgetMax?: number;
  preferredBhk?: string;
  preferredFacing?: string;
  possessionTimeline?: string;
  temperature?: LeadTemperature;
  nextFollowupAt?: string;
  tags?: string[];
  assignedToUserId?: string;
}

export interface UpdateLeadRequest {
  fullName?: string;
  phone?: string;
  email?: string;
  altPhone?: string;
  projectId?: string;
  source?: string;
  budgetMin?: number;
  budgetMax?: number;
  preferredBhk?: string;
  preferredFacing?: string;
  possessionTimeline?: string;
  currentStage?: LeadStage;
  lostReason?: string;
  temperature?: LeadTemperature;
  nextFollowupAt?: string;
  tags?: string[];
  channelPartnerId?: string;
}

export interface LeadNoteRequest {
  noteText: string;
}

export interface LeadNoteResponse {
  id: string;
  leadId: string;
  userId: string;
  noteText: string;
  createdAt: string;
}

export interface AssignLeadRequest {
  assignToUserId: string;
  reason?: string;
}

export interface AssignLeadResponse {
  leadId: string;
  displayId: string;
  previousAssignee: string | null;
  newAssignee: string;
  assignedAt: string;
}

export interface CheckDuplicateRequest {
  phone: string;
}

export interface CheckDuplicateResponse {
  duplicateFound: boolean;
  existingLeads: LeadResponse[];
}

export interface LeadBulkImportResponse {
  totalRows: number;
  successCount: number;
  failedCount: number;
  errors: Array<{ row: number; field: string; message: string }>;
}

export interface TimelineEntryResponse {
  type: string;
  timestamp: string;
  actorUserId: string | null;
  description: string;
  details: Record<string, unknown>;
}

export interface LeadSearchParams {
  stage?: LeadStage;
  source?: string;
  assignedTo?: string;
  projectId?: string;
  temperature?: LeadTemperature;
  createdFrom?: string;
  createdTo?: string;
  archived?: boolean;
  /** Free-text match against name / phone / displayId / email (ILIKE). */
  q?: string;
  /** Spring Pageable sort: "column,asc" or "column,desc" (column is snake_case). */
  sort?: string;
  page?: number;
  size?: number;
}

// ── Source types ───────────────────────────────────────────────

export type SourceType =
  | 'portal'
  | 'social_media'
  | 'paid_ads'
  | 'organic'
  | 'offline'
  | 'referral'
  | 'channel_partner'
  | 'other';

export type AssigneeRule = 'round_robin' | 'manager_choice' | 'specific_user';

export type CampaignStatus = 'active' | 'paused' | 'completed';

export interface SourceResponse {
  id: string;
  name: string;
  type: SourceType;
  isActive: boolean;
  webhookToken: string;
  webhookUrl: string;
  fieldMappingJson: string | null;
  defaultAssigneeRule: AssigneeRule;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSourceRequest {
  name: string;
  type: SourceType;
  isActive?: boolean;
  fieldMappingJson?: string;
  defaultAssigneeRule?: AssigneeRule;
}

export interface UpdateSourceRequest {
  name?: string;
  type?: SourceType;
  isActive?: boolean;
  fieldMappingJson?: string;
  defaultAssigneeRule?: AssigneeRule;
}

export interface SourceSearchParams {
  page?: number;
  size?: number;
}

export interface CampaignResponse {
  id: string;
  sourceId: string;
  sourceName: string;
  name: string;
  startDate: string | null;
  endDate: string | null;
  budget: number | null;
  costPerLeadEstimated: number | null;
  targetLeadCount: number | null;
  targetConversionRate: number | null;
  metaDataJson: string | null;
  status: CampaignStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCampaignRequest {
  sourceId: string;
  name: string;
  startDate?: string;
  endDate?: string;
  budget?: number;
  costPerLeadEstimated?: number;
  targetLeadCount?: number;
  targetConversionRate?: number;
  metaDataJson?: string;
  status?: CampaignStatus;
}

/** PATCH payload. sourceId is excluded — moving a campaign would orphan attribution. */
export interface UpdateCampaignRequest {
  name?: string;
  startDate?: string;
  endDate?: string;
  budget?: number;
  costPerLeadEstimated?: number;
  targetLeadCount?: number;
  targetConversionRate?: number;
  metaDataJson?: string;
  status?: CampaignStatus;
}

export interface CampaignPerformanceResponse {
  campaignId: string;
  campaignName: string;
  totalLeadsReceived: number;
  totalLeadsConverted: number;
  conversionRate: number;
  costPerConvertedLead: number | null;
}

export interface CampaignSearchParams {
  sourceId?: string;
  status?: CampaignStatus;
  page?: number;
  size?: number;
}

// ── Pipeline types ────────────────────────────────────────────

export interface PipelineStageResponse {
  id: string;
  name: string;
  displayName: string;
  orderIndex: number;
  color: string | null;
  slaHours: number | null;
  isWonStage: boolean;
  isLostStage: boolean;
  isActive: boolean;
}

export interface StageMoveRequest {
  toStage: LeadStage;
  reason?: string;
}

export interface StageMoveResponse {
  leadId: string;
  displayId: string;
  fromStage: string;
  toStage: string;
  timeInPreviousStageSec: number | null;
  movedAt: string;
}

export interface KanbanLeadCard {
  id: string;
  displayId: string;
  fullName: string;
  phone: string;
  score: number | null;
  temperature: LeadTemperature | null;
  daysInStage: number;
  nextFollowupAt: string | null;
  assignedToUserId: string | null;
}

export interface KanbanColumnResponse {
  stage: string;
  displayName: string;
  orderIndex: number;
  color: string | null;
  count: number;
  leads: KanbanLeadCard[];
}

export interface KanbanResponse {
  columns: KanbanColumnResponse[];
}

export interface LossReasonResponse {
  id: string;
  name: string;
  category: string | null;
  isActive: boolean;
}

export interface CreateLossReasonRequest {
  name: string;
  category?: string;
}

export interface PipelineVelocityResponse {
  stages: StageVelocity[];
}

export interface StageVelocity {
  stage: string;
  displayName: string;
  avgTimeSeconds: number | null;
  leadCount: number;
  conversionToNextPct: number;
}

// ── Site Visit types ─────────────────────────────────────────

export type VisitStatus =
  | 'scheduled'
  | 'confirmed'
  | 'done'
  | 'no_show'
  | 'cancelled'
  | 'rescheduled';

export type VisitOutcome =
  | 'booked'
  | 'negotiation'
  | 'not_interested'
  | 'will_revisit'
  | 'undecided';

export interface SiteVisitResponse {
  id: string;
  leadId: string;
  leadDisplayId: string;
  leadName: string;
  projectId: string;
  projectName: string;
  scheduledAt: string;
  durationMinutes: number;
  assignedExecutiveUserId: string;
  executiveName: string;
  assistingUserIds: string[] | null;
  transportRequired: boolean;
  pickupLocation: string | null;
  pickupTime: string | null;
  status: VisitStatus;
  attendeesExpected: number | null;
  attendeesActual: number | null;
  unitsShown: string[] | null;
  customerFeedbackText: string | null;
  customerRating: number | null;
  internalNotes: string | null;
  outcome: VisitOutcome | null;
  nextAction: string | null;
  nextActionDate: string | null;
  completedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSiteVisitRequest {
  leadId: string;
  projectId: string;
  scheduledAt: string;
  durationMinutes?: number;
  assignedExecutiveUserId?: string;
  assistingUserIds?: string[];
  transportRequired?: boolean;
  pickupLocation?: string;
  pickupTime?: string;
  attendeesExpected?: number;
  internalNotes?: string;
}

export interface CompleteSiteVisitRequest {
  attendeesActual?: number;
  unitsShown?: string[];
  customerFeedbackText?: string;
  customerRating?: number;
  outcome: VisitOutcome;
  nextAction?: string;
  nextActionDate?: string;
  internalNotes?: string;
}

export interface RescheduleSiteVisitRequest {
  newScheduledAt: string;
  reason?: string;
}

export interface ConflictWarning {
  conflictingVisitId: string;
  conflictingTime: string;
  leadName: string;
}

export interface VisitSearchParams {
  projectId?: string;
  executiveId?: string;
  status?: VisitStatus;
  dateFrom?: string;
  dateTo?: string;
  archived?: boolean;
  page?: number;
  size?: number;
}

// ── Task types ──────────────────────────────────────────────

export type TaskType =
  | 'followup_call'
  | 'followup_whatsapp'
  | 'followup_meeting'
  | 'site_visit'
  | 'custom';

export type TaskStatus = 'pending' | 'done' | 'skipped' | 'overdue';

export interface TaskResponse {
  id: string;
  leadId: string;
  leadDisplayId: string;
  leadName: string;
  assignedUserId: string;
  assignedUserName: string;
  createdByUserId: string;
  createdByUserName: string;
  type: TaskType;
  status: TaskStatus;
  title: string;
  description: string | null;
  scheduledFor: string;
  dueBy: string;
  completedAt: string | null;
  completionNotes: string | null;
  skipReason: string | null;
  nextTaskId: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskRequest {
  leadId: string;
  type: TaskType;
  title: string;
  description?: string;
  scheduledFor: string;
  dueBy: string;
  assignedUserId?: string;
}

export interface CompleteTaskRequest {
  completionNotes: string;
  nextTaskType: TaskType;
  nextTaskScheduledFor: string;
  nextTaskDueBy: string;
  nextTaskTitle?: string;
  nextTaskDescription?: string;
}

export interface SkipTaskRequest {
  skipReason: string;
}

export interface RescheduleTaskRequest {
  newScheduledFor: string;
  newDueBy: string;
  reason?: string;
}

export interface MyDayResponse {
  overdue: TaskResponse[];
  now: TaskResponse[];
  later: TaskResponse[];
  overdueCount: number;
  todayCount: number;
}

export interface OverdueCountResponse {
  count: number;
}

export interface TaskSearchParams {
  leadId?: string;
  assignedUserId?: string;
  type?: TaskType;
  status?: TaskStatus;
  dateFrom?: string;
  dateTo?: string;
  archived?: boolean;
  page?: number;
  size?: number;
}

// ── Channel Partner types ────────────────────────────────────

export type CPStatus = 'active' | 'inactive' | 'blacklisted';
export type CommissionType = 'percentage' | 'fixed';
export type CommissionPayableOn = 'booking' | 'registration' | 'possession';
export type CommissionStatus = 'accrued' | 'payable' | 'paid' | 'cancelled';

export interface ChannelPartnerResponse {
  id: string;
  name: string;
  companyName: string | null;
  contactPerson: string | null;
  phone: string;
  email: string | null;
  pan: string | null;
  gstNumber: string | null;
  reraRegistration: string | null;
  bankAccountJson: string | null;
  agreementStartDate: string | null;
  agreementEndDate: string | null;
  agreementDocUrl: string | null;
  status: CPStatus;
  address: string | null;
  city: string | null;
  state: string | null;
  notes: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChannelPartnerSummaryResponse {
  id: string;
  name: string;
  companyName: string | null;
  phone: string;
}

export interface CreateChannelPartnerRequest {
  name: string;
  phone: string;
  companyName?: string;
  contactPerson?: string;
  email?: string;
  pan?: string;
  gstNumber?: string;
  reraRegistration?: string;
  bankAccountJson?: string;
  agreementStartDate?: string;
  agreementEndDate?: string;
  agreementDocUrl?: string;
  address?: string;
  city?: string;
  state?: string;
  notes?: string;
}

export interface UpdateChannelPartnerRequest {
  name?: string;
  companyName?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  pan?: string;
  gstNumber?: string;
  reraRegistration?: string;
  bankAccountJson?: string;
  agreementStartDate?: string;
  agreementEndDate?: string;
  agreementDocUrl?: string;
  status?: CPStatus;
  address?: string;
  city?: string;
  state?: string;
  notes?: string;
}

export interface CPSearchParams {
  status?: CPStatus;
  search?: string;
  archived?: boolean;
  page?: number;
  size?: number;
}

export interface CommissionStructureResponse {
  id: string;
  channelPartnerId: string;
  channelPartnerName: string;
  projectId: string;
  projectName: string;
  commissionType: CommissionType;
  commissionValue: number;
  payableOn: CommissionPayableOn;
  effectiveFrom: string;
  effectiveTo: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCommissionStructureRequest {
  channelPartnerId: string;
  projectId: string;
  commissionType: CommissionType;
  commissionValue: number;
  payableOn: CommissionPayableOn;
  effectiveFrom: string;
  effectiveTo?: string;
}

export interface CommissionResponse {
  id: string;
  channelPartnerId: string;
  channelPartnerName: string;
  leadId: string;
  leadDisplayId: string;
  leadName: string;
  bookingId: string | null;
  structureId: string;
  projectName: string;
  baseAmount: number;
  commissionAmount: number;
  taxAmount: number;
  netAmount: number;
  status: CommissionStatus;
  paidAt: string | null;
  paymentReference: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCommissionRequest {
  channelPartnerId: string;
  leadId: string;
  structureId: string;
  baseAmount: number;
  commissionAmount: number;
  taxAmount?: number;
  netAmount: number;
}

export interface UpdateCommissionStatusRequest {
  status: CommissionStatus;
  paymentReference?: string;
}

// ── Dashboard types ─────────────────────────────────────────────────────

export interface StageCount {
  stage: string;
  displayName: string;
  count: number;
}

export interface ExecutiveDashboardResponse {
  tasksDueToday: number;
  activeLeadsByStage: StageCount[];
  siteVisitsThisWeek: number;
  bookingsThisMonth: number;
  conversionRateLast30Days: number;
  callsTotal: number;
  callsConnected: number;
  connectRate: number;
  newLeadsToday: number;
  callsToday: number;
  visitsToday: number;
  monthlyTarget: number;
  targetProgress: number;
}

export interface FunnelStage {
  stage: string;
  displayName: string;
  count: number;
  color: string;
}

export interface TeamVisits {
  today: number;
  thisWeek: number;
}

export interface TeamBookings {
  thisMonth: number;
  target: number | null;
}

export interface OverdueByExecutive {
  userId: string;
  userName: string;
  overdueCount: number;
}

export interface SourceMix {
  source: string;
  count: number;
  percentage: number;
}

export interface ExecutiveConversion {
  userId: string;
  userName: string;
  totalLeads: number;
  bookedLeads: number;
  conversionRate: number;
}

export interface CallOverview {
  total: number;
  connected: number;
  connectRate: number;
}

export interface ManagerRangeStats {
  leads: number;
  visits: number;
  calls: number;
  callsConnected: number;
}

export interface ManagerDashboardResponse {
  pipelineFunnel: FunnelStage[];
  teamVisits: TeamVisits;
  teamBookings: TeamBookings;
  overdueFollowups: OverdueByExecutive[];
  leadSourceMix: SourceMix[];
  conversionByExecutive: ExecutiveConversion[];
  callOverview: CallOverview;
  totalLeads: number;
  rangeStats: ManagerRangeStats;
}

// ── Notification types ─────────────────────────────────────────────────

export interface NotificationResponse {
  id: string;
  type: string;
  title: string;
  body: string | null;
  entityType: string | null;
  entityId: string | null;
  isRead: boolean;
  readAt: string | null;
  snoozedUntil: string | null;
  isDismissed: boolean;
  createdAt: string;
}

export interface UnreadCountResponse {
  count: number;
}

export interface NotificationPreferenceResponse {
  type: string;
  inApp: boolean;
  email: boolean;
}

export interface UpdatePreferencesRequest {
  preferences: Array<{
    type: string;
    inApp: boolean;
    email: boolean;
  }>;
}

// ── Telephony types ──────────────────────────────────────────────────

export type CallDirection = 'outbound' | 'inbound' | 'missed';
export type CallStatus =
  | 'initiated'
  | 'ringing'
  | 'connected'
  | 'not_connected'
  | 'busy'
  | 'no_answer'
  | 'failed'
  | 'completed';
export type CallDisposition =
  | 'connected'
  | 'not_connected'
  | 'wrong_number'
  | 'busy'
  | 'not_interested';
export type RecordingStatus = 'pending' | 'available' | 'failed' | 'not_applicable';
export type TelephonyProvider = 'exotel' | 'mock' | 'manual_upload';

export type CallContactType = 'lead' | 'channel_partner' | 'user';

export interface CallLogResponse {
  id: string;
  leadId: string | null;
  leadDisplayId: string | null;
  leadName: string | null;
  contactType: CallContactType | null;
  contactId: string | null;
  contactName: string | null;
  executiveUserId: string;
  executiveName: string | null;
  direction: CallDirection;
  initiatedAt: string | null;
  connectedAt: string | null;
  endedAt: string | null;
  durationSeconds: number | null;
  ringSeconds: number | null;
  customerPhone: string;
  executivePhone: string | null;
  dialerDid: string | null;
  status: CallStatus;
  disposition: CallDisposition | null;
  dispositionNotes: string | null;
  recordingUrl: string | null;
  recordingStatus: RecordingStatus;
  recordingDurationSeconds: number | null;
  provider: TelephonyProvider;
  providerCallId: string | null;
  costPaise: number | null;
  transcriptionStatus: TranscriptionStatus;
  transcriptionRetryCount: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClickToCallRequest {
  /** Send either leadId (legacy lead call) OR contactType + contactId + contactName (dialer). */
  leadId?: string;
  contactType?: CallContactType;
  contactId?: string;
  contactName?: string;
  customerPhone: string;
  executivePhone?: string;
}

export interface ClickToCallResponse {
  callId: string;
  status: CallStatus;
  providerCallId: string | null;
  message: string;
}

export interface CallDispositionRequest {
  disposition: CallDisposition;
  dispositionNotes?: string;
}

export interface CallSearchParams {
  leadId?: string;
  executiveUserId?: string;
  direction?: CallDirection;
  status?: CallStatus;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  size?: number;
}

// ── WhatsApp types ─────────────────────────────────────────────────

export type MessageDirection = 'outbound' | 'inbound';
export type WhatsAppMessageType = 'text' | 'template' | 'media' | 'interactive';
export type WhatsAppMessageStatus = 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
export type TemplateCategory = 'marketing' | 'utility' | 'authentication';
export type TemplateMetaStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'paused';
export type WhatsAppCampaignStatus = 'draft' | 'scheduled' | 'running' | 'completed' | 'failed';
export type WhatsAppProvider = 'mock' | 'aisensy' | 'gupshup';

export interface WhatsAppMessageResponse {
  id: string;
  leadId: string | null;
  leadDisplayId: string | null;
  leadName: string | null;
  executiveUserId: string | null;
  executiveName: string | null;
  campaignId: string | null;
  direction: MessageDirection;
  messageType: WhatsAppMessageType;
  content: string | null;
  templateName: string | null;
  templateVariablesJson: string | null;
  mediaUrl: string | null;
  mediaType: string | null;
  customerPhone: string;
  providerMessageId: string | null;
  status: WhatsAppMessageStatus;
  sentAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  failedReason: string | null;
  costPaise: number | null;
  provider: WhatsAppProvider;
  intent: string | null;
  suggestedReply: string | null;
  createdAt: string;
  updatedAt: string;
}

// ── Workflow Automation ────────────────────────────────────────────────
export interface WorkflowRuleResponse {
  id: string;
  name: string;
  description: string | null;
  triggerEvent: string;
  conditionsJson: string;
  actionsJson: string;
  enabled: boolean;
  createdByUserId: string;
  createdAt: string;
  lastFiredAt: string | null;
  fireCount: number;
}

export interface WorkflowRuleRequest {
  name: string;
  description?: string;
  triggerEvent: string;
  conditionsJson: string;
  actionsJson: string;
  enabled?: boolean;
}

// ── Project Sales Knowledge ────────────────────────────────────────────
export interface ProjectKnowledgeResponse {
  projectId: string;
  knowledgeJson: string | null;
  updatedAt: string | null;
  updatedByUserId: string | null;
}

export interface WhatsAppConversationResponse {
  leadId: string;
  leadName: string;
  leadDisplayId: string;
  leadPhone: string;
  leadStage: string | null;
  lastMessage: string | null;
  lastMessageDirection: 'inbound' | 'outbound' | null;
  lastMessageAt: string | null;
}

// ── WhatsApp Broadcast ─────────────────────────────────────────────────
export interface BroadcastRequest {
  name: string;
  leadIds: string[];
  templateName: string;
  variables: string[];
  /** Image / video / document URL — required for templates with a media header. */
  mediaUrl?: string;
  /** ISO timestamp; omit or null to send immediately. */
  scheduledAt?: string | null;
}

export type BroadcastStatus = 'scheduled' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface BroadcastResponse {
  id: string;
  name: string;
  templateName: string;
  status: BroadcastStatus;
  scheduledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  totalCount: number;
  sentCount: number;
  skippedCount: number;
  failedCount: number;
  createdAt: string;
}

export interface SendMessageRequest {
  leadId: string;
  customerPhone: string;
  content: string;
  messageType?: WhatsAppMessageType;
  templateName?: string;
  templateVariablesJson?: string;
  mediaUrl?: string;
  mediaType?: string;
}

export interface WhatsAppTemplateResponse {
  id: string;
  tenantId: string;
  name: string;
  category: TemplateCategory;
  language: string;
  bodyText: string;
  variablesJson: string | null;
  metaStatus: TemplateMetaStatus;
  metaTemplateId: string | null;
  hasLiveCampaign: boolean;
  submittedAt: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTemplateRequest {
  name: string;
  category: TemplateCategory;
  language?: string;
  bodyText: string;
  variablesJson?: string;
}

export interface WhatsAppCampaignResponse {
  id: string;
  tenantId: string;
  name: string;
  templateId: string;
  templateName: string | null;
  audienceFilterJson: string | null;
  audienceCount: number | null;
  status: WhatsAppCampaignStatus;
  scheduledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  statsSent: number;
  statsDelivered: number;
  statsRead: number;
  statsReplied: number;
  statsFailed: number;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWhatsAppCampaignRequest {
  name: string;
  templateId: string;
  audienceFilterJson?: string;
  audienceCount?: number;
  scheduledAt?: string;
}

export interface WhatsAppMessageSearchParams {
  leadId?: string;
  direction?: MessageDirection;
  status?: WhatsAppMessageStatus;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  size?: number;
}

// -- Email types -------------------------------------------------------

export type EmailStatus =
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'opened'
  | 'clicked'
  | 'bounced'
  | 'failed';
export type EmailProvider = 'mock' | 'ses' | 'sendgrid';
export type EmailTemplateCategory =
  | 'brochure'
  | 'booking_confirmation'
  | 'payment_reminder'
  | 'welcome'
  | 'general';

export interface EmailResponse {
  id: string;
  leadId: string | null;
  leadDisplayId: string | null;
  leadName: string | null;
  executiveUserId: string | null;
  executiveName: string | null;
  toEmail: string;
  fromEmail: string;
  fromName: string | null;
  replyTo: string | null;
  subject: string;
  htmlBody: string;
  textBody: string | null;
  templateId: string | null;
  templateVariablesJson: string | null;
  providerMessageId: string | null;
  status: EmailStatus;
  sentAt: string | null;
  deliveredAt: string | null;
  openedAt: string | null;
  clickedAt: string | null;
  bouncedAt: string | null;
  failedReason: string | null;
  openCount: number;
  clickCount: number;
  provider: EmailProvider;
  createdAt: string;
  updatedAt: string;
}

export interface SendEmailRequest {
  leadId: string;
  toEmail: string;
  subject: string;
  htmlBody: string;
  textBody?: string;
  templateId?: string;
  templateVariablesJson?: string;
}

export interface EmailTemplateResponse {
  id: string;
  tenantId: string;
  name: string;
  category: EmailTemplateCategory;
  subjectTemplate: string;
  htmlBodyTemplate: string;
  textBodyTemplate: string | null;
  variablesJson: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEmailTemplateRequest {
  name: string;
  category: EmailTemplateCategory;
  subjectTemplate: string;
  htmlBodyTemplate: string;
  textBodyTemplate?: string;
  variablesJson?: string;
}

export interface UpdateEmailTemplateRequest {
  name?: string;
  category?: EmailTemplateCategory;
  subjectTemplate?: string;
  htmlBodyTemplate?: string;
  textBodyTemplate?: string;
  variablesJson?: string;
  isActive?: boolean;
}

export interface EmailSearchParams {
  leadId?: string;
  status?: EmailStatus;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  size?: number;
}

// ── Call AI types ─────────────────────────────────────────────────

export type TranscriptionStatus = 'none' | 'pending' | 'processing' | 'completed' | 'failed';
export type SttProvider = 'mock' | 'whisper' | 'deepgram';
export type LlmProvider = 'mock' | 'anthropic' | 'openai';
export type CustomerIntent =
  | 'buying'
  | 'exploring'
  | 'comparing'
  | 'investment'
  | 'renting'
  | 'refinancing'
  | 'not_interested'
  | 'unclear';

export interface CallTranscriptResponse {
  id: string;
  callLogId: string;
  transcriptText: string;
  languageDetected: string | null;
  confidenceScore: number | null;
  speakerSegments: string[] | null;
  sttProvider: SttProvider;
  sttDurationSeconds: number | null;
  createdAt: string;
}

export interface CallAiAnalysisResponse {
  id: string;
  callLogId: string;
  transcriptId: string;
  summaryText: string;
  customerIntent: CustomerIntent | null;
  keyQuestions: string[];
  keyObjections: string[];
  agreedNextSteps: string[];
  suggestedDisposition: string | null;
  suggestedNextAction: string | null;
  qualityScore: number | null;
  qualityBreakdown: Record<string, unknown> | null;
  llmProvider: LlmProvider;
  llmModel: string | null;
  editedByUserId: string | null;
  editedAt: string | null;
  createdAt: string;
}

export interface UpdateAnalysisRequest {
  summaryText: string;
  customerIntent?: CustomerIntent;
  keyObjections?: string[];
  agreedNextSteps?: string[];
  suggestedDisposition?: string;
  suggestedNextAction?: string;
}

// ── Lead Scoring ────────────────────────────────────────────────────

export interface LeadScoreResponse {
  id: string;
  leadId: string;
  score: number;
  tier: LeadTemperature;
  factorsJson: string;
  modelVersion: string;
  calculatedAt: string;
}

export interface ScoreFactorBreakdown {
  sourceQuality: FactorDetail;
  engagement: FactorDetail;
  recency: FactorDetail;
  pipelineStage: FactorDetail;
  budgetMatch: FactorDetail;
}

export interface FactorDetail {
  name: string;
  rawScore: number;
  weight: number;
  weightedScore: number;
  reason: string;
}

// ── Knowledge Base ──────────────────────────────────────────────

export type DocumentStatus = 'pending' | 'processing' | 'indexed' | 'failed';

export interface KbDocumentResponse {
  id: string;
  projectId: string;
  uploadedBy: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  status: DocumentStatus;
  errorMessage: string | null;
  totalChunks: number | null;
  totalPages: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface KbQueryRequest {
  projectId: string;
  query: string;
}

export interface KbSourceReference {
  documentId: string;
  documentName: string;
  pageNumber: number | null;
  snippetText: string;
  relevanceScore: number;
}

export interface KbQueryResponse {
  queryLogId: string;
  answer: string;
  sources: KbSourceReference[];
  responseTimeMs: number;
}

export interface KbFeedbackRequest {
  feedback: 'helpful' | 'not_helpful';
  feedbackText?: string;
}

// ── Morning Brief + Smart Nudges (M18) ─────────────────────────────────

export interface MorningBriefResponse {
  briefDate: string;
  visitsToday: number;
  tasksDue: number;
  hotLeads: number;
  overdueFollowups: number;
  visits: MorningBriefVisitSummary[];
  tasks: MorningBriefTaskSummary[];
  hotLeadsList: MorningBriefHotLeadSummary[];
  suggestedActions: string[];
}

export interface MorningBriefVisitSummary {
  visitId: string;
  leadName: string;
  projectName: string;
  scheduledAt: string;
}

export interface MorningBriefTaskSummary {
  taskId: string;
  title: string;
  dueDate: string;
}

export interface MorningBriefHotLeadSummary {
  leadId: string;
  leadName: string;
  score: number;
  temperature: string;
}

export interface SnoozeRequest {
  duration: '1h' | '4h' | '24h';
}

// ── Gamification (M20) ───────────────────────────────────────────────

export type LeaderboardMetric = 'bookings' | 'site_visits' | 'calls_connected' | 'conversion_rate';
export type LeaderboardCycle = 'daily' | 'weekly' | 'monthly';
export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'diamond';

export interface LeaderboardRankingResponse {
  rank: number;
  userId: string;
  userName: string;
  score: number;
  previousRank: number | null;
  achievementTier: AchievementTier | null;
}

export interface GamificationSummaryResponse {
  currentRank: number | null;
  topMetric: string | null;
  achievements: AchievementResponse[];
  streaks: StreakResponse[];
}

export interface AchievementResponse {
  id: string;
  metric: LeaderboardMetric;
  tier: AchievementTier;
  threshold: number;
  currentValue: number;
  unlockedAt: string | null;
}

export interface MyAchievementsResponse {
  achievements: AchievementResponse[];
}

export interface StreakResponse {
  streakType: string;
  currentCount: number;
  longestCount: number;
  dailyQuota: number;
  lastActivityDate: string | null;
}

export interface RecognitionPostResponse {
  id: string;
  executiveUserId: string;
  executiveName: string;
  postedByUserId: string;
  postedByName: string;
  message: string;
  createdAt: string;
}

export interface CreateRecognitionRequest {
  executiveUserId: string;
  message: string;
}

// ── War Room (M21) ──────────────────────────────────────────────────

export interface WarRoomTopPerformer {
  userId: string;
  userName: string;
  bookingsToday: number;
}

export interface WarRoomActivityItem {
  action: string;
  actorName: string;
  description: string;
  timestamp: string;
}

export interface WarRoomResponse {
  bookingsToday: number;
  visitsToday: number;
  visitsCompleted: number;
  callsToday: number;
  newLeadsToday: number;
  monthlyTarget: number;
  monthlyBookings: number;
  targetProgress: number;
  topPerformer: WarRoomTopPerformer | null;
  recentActivity: WarRoomActivityItem[];
}

// ── Role-Play Mentor ──────────────────────────────────────────────────────

export type RolePlayStatus =
  | 'CREATED'
  | 'CONNECTING'
  | 'READY'
  | 'AI_PREPARING'
  | 'AI_SPEAKING'
  | 'LISTENING'
  | 'EMPLOYEE_SPEAKING'
  | 'FINALIZING_TRANSCRIPT'
  | 'PROCESSING'
  | 'PAUSED'
  | 'RECONNECTING'
  | 'COMPLETING'
  | 'EVALUATING'
  | 'COMPLETED'
  | 'FAILED';

export type RolePlayDifficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
export type AvatarGender = 'MALE' | 'FEMALE';
export type ConversationStartMode = 'AI_STARTS' | 'EMPLOYEE_STARTS';
export type EvaluationStatus =
  | 'QUEUED' | 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
export type Speaker = 'EMPLOYEE' | 'CUSTOMER';
export type CustomerEmotion =
  | 'NEUTRAL' | 'CURIOUS' | 'INTERESTED' | 'EXCITED' | 'SKEPTICAL'
  | 'FRUSTRATED' | 'HESITANT' | 'CONVINCED' | 'IMPATIENT' | 'SATISFIED';
export type IntentLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
export type ObjectionType =
  | 'NONE' | 'BUDGET' | 'LOCATION' | 'POSSESSION_DELAY' | 'COMPETITOR'
  | 'TRUST' | 'PRICE' | 'AMENITIES' | 'PAYMENT_PLAN' | 'LEGAL_COMPLIANCE' | 'FAMILY_APPROVAL';
export type PerformanceBand =
  | 'CRITICAL_COACHING_REQUIRED' | 'NEEDS_IMPROVEMENT' | 'DEVELOPING'
  | 'GOOD' | 'VERY_GOOD' | 'EXCELLENT'
  | 'POOR' | 'AVERAGE';
export type EvaluationCategory =
  | 'OPENING_AND_PROFESSIONALISM'
  | 'LEAD_QUALIFICATION'
  | 'ACTIVE_LISTENING'
  | 'PROJECT_KNOWLEDGE'
  | 'OBJECTION_HANDLING'
  | 'COMMUNICATION_CLARITY'
  | 'COMPLIANCE_AND_ACCURACY'
  | 'CLOSING_AND_NEXT_ACTION';

export interface RolePlayScenario {
  id: string;
  name: string;
  description: string | null;
}

export interface RolePlayPersona {
  id: string;
  name: string;
  description: string | null;
  traits: string | null;
}

export interface RolePlayTurnItem {
  id: string;
  sequenceNumber: number;
  speaker: Speaker;
  text: string;
  languageCode: string | null;
  customerEmotion: CustomerEmotion | null;
  intentLevel: IntentLevel | null;
  objectionType: ObjectionType | null;
  createdAt: string;
}

export interface RolePlaySession {
  id: string;
  projectId: string;
  scenarioId: string;
  personaId: string;
  scenarioName: string;
  personaName: string;
  difficulty: RolePlayDifficulty;
  languageCode: string;
  avatarGender: AvatarGender;
  conversationStartMode: ConversationStartMode;
  maximumDurationSeconds: number;
  status: RolePlayStatus;
  evaluationStatus: EvaluationStatus;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  turns: RolePlayTurnItem[];
  openingTurn: RolePlayTurnItem | null;
}

export interface CreateRolePlaySessionRequest {
  projectId: string;
  scenarioId: string;
  personaId: string;
  difficulty?: RolePlayDifficulty;
  languageCode?: string;
  avatarGender?: AvatarGender;
  conversationStartMode?: ConversationStartMode;
  maximumDurationSeconds?: number;
}

export interface RolePlaySubmitTurnRequest {
  text: string;
  language?: string;
  source?: 'BROWSER_SPEECH_RECOGNITION' | 'TYPED_FALLBACK' | 'MEDIA_RECORDER_STT';
  idempotencyKey: string;
}

export interface TurnPairResponse {
  employeeTurn: RolePlayTurnItem;
  customerTurn: RolePlayTurnItem | null;
}

export interface EvaluationEvidenceItem {
  id: string;
  turnId: string | null;
  sequenceNumber: number | null;
  speaker: string | null;
  excerpt: string | null;
  observation: string;
}

export interface ComplianceWarningResponse {
  id: string;
  severity: 'CRITICAL' | 'WARNING';
  description: string;
  turnId: string | null;
  sequenceNumber: number | null;
}

export interface RecommendedResponseItem {
  id: string;
  turnSequence: number;
  employeeResponse: string | null;
  recommendedResponse: string;
  reason: string | null;
}

export interface CategoryScore {
  category: EvaluationCategory;
  score: number;
  maximumScore: number;
  label: string;
  feedback: string;
  evidence: EvaluationEvidenceItem[];
  strengths: string[];
  improvements: string[];
}

export interface QualificationAnalysis {
  captured: string[];
  missing: string[];
}

export interface ObjectionAnalysisItem {
  objectionType: string;
  customerTurnSequence: number;
  employeeTurnSequence: number;
  responseQuality: 'FULLY_HANDLED' | 'PARTIALLY_HANDLED' | 'NOT_HANDLED';
  analysis: string;
  recommendedResponse: string;
}

export interface NextPracticeRecommendation {
  scenario: string;
  difficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';
  focus: string;
}

export interface RolePlayEvaluation {
  id: string;
  sessionId: string;
  overallScore: number | null;
  rubricScore: number | null;
  performanceBand: PerformanceBand | null;
  overallSummary: string | null;
  primaryStrength: string | null;
  primaryImprovement: string | null;
  complianceStatus: string | null;
  failureCode: string | null;
  strengths: string[];
  improvementAreas: string[];
  categoryScores: CategoryScore[];
  complianceWarnings: ComplianceWarningResponse[];
  recommendedResponses: RecommendedResponseItem[];
  qualificationAnalysis: QualificationAnalysis | null;
  objectionAnalysis: ObjectionAnalysisItem[] | null;
  nextPracticeRecommendation: NextPracticeRecommendation | null;
  createdAt: string;
}

export interface RolePlayAnalyticsOverview {
  totalCompleted: number;
  averageScore: number;
}

export interface TeamMemberAnalytics {
  employeeId: string;
  employeeName: string;
  totalSessions: number;
  averageScore: number;
  bestScore: number;
  lastSessionAt: string | null;
}

export interface CategoryAverage {
  category: EvaluationCategory;
  averageScore: number;
  maximumScore: number;
  percentage: number;
}

export interface ScoreTrendPoint {
  week: string;
  averageScore: number;
  sessionCount: number;
}

export interface BandDistributionPoint {
  band: PerformanceBand;
  count: number;
}

// ── Role-Play Analytics Dashboard (aggregate endpoint) ─────────────────────

export interface DashboardSummary {
  sessionsCompleted: number;
  sessionsChangePct: number | null;
  averageScore: number;
  averageScoreChangePts: number | null;
  participants: number;
  participantsChange: number | null;
  topScore: number | null;
  topScoreEmployeeId: string | null;
  topScoreEmployeeName: string | null;
  comparisonAvailable: boolean;
}

export interface DashboardScoreTrend {
  bucket: string;
  bucketLabel: string;
  averageScore: number;
  sessionCount: number;
  participantCount: number;
}

export interface DashboardBand {
  band: string;
  label: string;
  count: number;
  percentage: number;
}

export interface DashboardCategory {
  category: string;
  label: string;
  averageScore: number;
  maximumScore: number;
  percentage: number;
}

export interface DashboardLeaderboardEntry {
  rank: number;
  employeeId: string;
  employeeName: string;
  initials: string;
  sessions: number;
  averageScore: number;
  bestScore: number;
  lastSessionAt: string | null;
}

export interface DashboardRecentSession {
  id: string;
  employeeName: string;
  scenarioName: string;
  personaName: string;
  projectName: string;
  difficulty: string;
  languageCode: string;
  durationSeconds: number | null;
  overallScore: number | null;
  performanceBand: string | null;
  status: string;
  evaluationStatus: string;
  completedAt: string | null;
}

export interface DashboardInsights {
  strongestCategory: string | null;
  strongestCategoryLabel: string | null;
  strongestCategoryPct: number;
  weakestCategory: string | null;
  weakestCategoryLabel: string | null;
  weakestCategoryPct: number;
  employeesNeedingCoaching: number;
}

export interface RolePlayDashboardAnalytics {
  summary: DashboardSummary;
  scoreTrend: DashboardScoreTrend[];
  performanceBands: DashboardBand[];
  categoryPerformance: DashboardCategory[];
  leaderboard: DashboardLeaderboardEntry[];
  recentSessions: DashboardRecentSession[];
  insights: DashboardInsights;
  generatedAt: string;
}

// ── Intelligence Dashboard ──────────────────────────────────────────────────

export type TrendDirection = 'UP' | 'DOWN' | 'NEUTRAL';

export interface TickerCard {
  id: string;
  label: string;
  value: string;
  changePercent: number;
  changeDirection: TrendDirection;
  comparisonLabel: string;
  sparkline: number[];
  computedAt: string;
}

export interface TickersResponse {
  hotLeads: TickerCard;
  bookingVelocity: TickerCard;
  collectionRate: TickerCard;
  conversionTrend: TickerCard;
  siteVisitRate: TickerCard;
  revenueMomentum: TickerCard;
  computedAt: string;
}

export interface KpiCard {
  id: string;
  label: string;
  value: string;
  previousValue: string;
  trendPercent: number;
  trendDirection: TrendDirection;
  sparkline: number[];
  drillDownPath: string;
  hint: string;
}

export interface KpisResponse {
  pipelineTotal: KpiCard;
  visitsToday: KpiCard;
  bookingsThisMonth: KpiCard;
  teamConversion: KpiCard;
  collectionsThisMonth: KpiCard;
  outstandingAmount: KpiCard;
  newLeads: KpiCard;
  activeProjects: KpiCard;
  computedAt: string;
}

// ── AI Coach Debrief ────────────────────────────────────────────────────────

export type CoachDebriefStatus =
  | 'CREATED'
  | 'ACTIVE'
  | 'PAUSED'
  | 'COMPLETED'
  | 'FAILED';

export type CoachSpeaker = 'COACH' | 'EMPLOYEE';

export type CoachTurnType =
  | 'COACH_OPENING'
  | 'COACH_QUESTION'
  | 'EMPLOYEE_REFLECTION'
  | 'COACH_EXPLANATION'
  | 'RETRY_PROMPT'
  | 'EMPLOYEE_RETRY'
  | 'RETRY_FEEDBACK'
  | 'IMPROVEMENT_SUMMARY'
  | 'COACH_CLOSING';

export type CoachDebriefState =
  | 'LOADING'
  | 'READY'
  | 'COACH_SPEAKING'
  | 'LISTENING'
  | 'EMPLOYEE_SPEAKING'
  | 'ANALYSING'
  | 'RETRY_READY'
  | 'RETRY_LISTENING'
  | 'SCORING_RETRY'
  | 'COMPARISON_READY'
  | 'PAUSED'
  | 'COMPLETING'
  | 'COMPLETED'
  | 'FAILED';

export interface WeakTurnItem {
  turnId: string;
  turnSequence: number;
  customerQuestion: string;
  employeeResponse: string;
  category: string | null;
  originalScore: number;
  maximumScore: number;
  scorePercent: number;
  issues: string[];
  coachingRecommendation: string;
}

export interface DebriefTurnItem {
  id: string;
  speaker: CoachSpeaker;
  turnType: CoachTurnType;
  text: string;
  relatedRoleplayTurnId: string | null;
  sequenceNumber: number;
  requestedCategory: string | null;
  coachIntent: string | null;
  createdAt: string;
}

export interface RetryAttempt {
  id: string;
  originalRoleplayTurnId: string;
  originalResponse: string;
  improvedResponse: string;
  originalScore: number;
  newScore: number;
  improvement: number;
  improvedAreas: string[];
  remainingIssues: string[];
  coachFeedback: string;
  createdAt: string;
}

export type CoachStage =
  | 'OPENING'
  | 'EVIDENCE_REVIEW'
  | 'REFLECTION'
  | 'DIAGNOSIS'
  | 'GUIDANCE'
  | 'RETRY_PREPARATION'
  | 'RETRY'
  | 'RETRY_SCORING'
  | 'COMPARISON'
  | 'NEXT_ACTION'
  | 'COMPLETED';

export interface CoachDebriefSession {
  id: string;
  roleplaySessionId: string;
  status: CoachDebriefStatus;
  currentStage: CoachStage;
  selectedWeakTurnId: string | null;
  languageCode: string;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  turns: DebriefTurnItem[];
  weakTurns: WeakTurnItem[];
  selectedWeakTurn: WeakTurnItem | null;
  latestRetry: RetryAttempt | null;
  // Voice profile — read-only, set by backend from the original roleplay session.
  // Null when the session used browser TTS.
  coachVoiceProvider: string | null;
  coachVoiceModel: string | null;
  coachVoiceSpeaker: string | null;
  coachVoiceLanguage: string | null;
  voiceProfileSource: string | null;
}

export interface CoachReflectionRequest {
  text: string;
  /** EvaluationCategory enum name from the UI (e.g. 'PROJECT_KNOWLEDGE'). Optional. */
  requestedCategory?: string;
  source?: string;
  idempotencyKey?: string;
}

export interface RetryAttemptRequest {
  originalRoleplayTurnId: string;
  improvedResponse: string;
  idempotencyKey?: string;
}

export interface EmployeeDebriefDetail {
  employeeId: string;
  employeeName: string;
  originalScore: number;
  retryScore: number | null;
  improvement: number | null;
  weakCategory: string | null;
  coachingCompleted: boolean;
  nextRecommendedScenario: string | null;
}

export interface CoachDebriefAnalytics {
  debriefStarted: number;
  debriefCompleted: number;
  debriefSkipped: number;
  averageRetryImprovement: number;
  mostCommonWeakCategory: string | null;
  employeesRequiringHumanCoaching: number;
  employeesWithStrongImprovement: number;
  employeeDetails: EmployeeDebriefDetail[];
}

export interface SeriesPoint {
  date: string;
  value: number;
  previousValue: number | null;
  movingAvg: number | null;
  target: number | null;
  eventLabel: string | null;
}

export interface OhlcPoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ForecastPoint {
  date: string;
  actual: number | null;
  forecast: number | null;
  confidenceLow: number | null;
  confidenceHigh: number | null;
  bestCase: number | null;
  riskCase: number | null;
  target: number | null;
}

export interface RevenuePipelineSeriesResponse {
  metric: string;
  period: string;
  trendSeries: SeriesPoint[];
  ohlcSeries: OhlcPoint[];
  forecastSeries: ForecastPoint[];
  currentTotal: number;
  previousTotal: number;
  changePercent: number;
  computedAt: string;
}

export interface FunnelStageDetail {
  stage: string;
  displayName: string;
  count: number;
  percentOfInitial: number;
  dropOffFromPrevious: number;
  avgDaysInStage: number | null;
  pipelineValuePaise: number;
  color: string;
  drillDownPath: string;
}

export interface FunnelResponse {
  stages: FunnelStageDetail[];
  totalLeads: number;
  computedAt: string;
}

export interface BookingConversionResponse {
  converted: number;
  inNegotiation: number;
  qualified: number;
  lost: number;
  totalOpportunities: number;
  conversionRate: number;
  previousConversionRate: number;
  pointChange: number;
  period: string;
  computedAt: string;
}

export interface CollectionsProgressResponse {
  targetAmountPaise: number;
  collectedAmountPaise: number;
  remainingAmountPaise: number;
  collectionPercent: number;
  overdueAmountPaise: number;
  expectedThisMonthPaise: number;
  period: string;
  computedAt: string;
}

export interface SiteVisitPoint {
  date: string;
  scheduled: number;
  completed: number;
  noShow: number;
  rescheduled: number;
  convertedToBooking: number;
}

export interface SiteVisitTrendResponse {
  series: SiteVisitPoint[];
  totalScheduled: number;
  totalCompleted: number;
  totalNoShow: number;
  totalRescheduled: number;
  totalConverted: number;
  completionRate: number;
  conversionRate: number;
  period: string;
  computedAt: string;
}

export interface AgingBucket {
  label: string;
  amountPaise: number;
  customerCount: number;
  percentage: number;
  riskStatus: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  drillDownPath: string;
}

export interface CollectionAgingResponse {
  buckets: AgingBucket[];
  totalOverduePaise: number;
  totalOverdueCount: number;
  computedAt: string;
}

export interface ExecutiveRankItem {
  rank: number;
  userId: string;
  name: string;
  avatarUrl: string | null;
  leadsAssigned: number;
  followUpsCompleted: number;
  siteVisits: number;
  bookings: number;
  bookingValuePaise: number;
  collectionsPaise: number;
  conversionRate: number;
  avgResponseTimeHours: number | null;
  trendSparkline: number[];
  trendDirection: TrendDirection;
}

export interface TeamPerformanceResponse {
  executives: ExecutiveRankItem[];
  rankingBy: string;
  period: string;
  computedAt: string;
}

export interface ProjectGlanceItem {
  projectId: string;
  name: string;
  status: string;
  totalInventory: number;
  availableUnits: number;
  soldPercent: number;
  bookingValuePaise: number;
  collectionsPaise: number;
  outstandingPaise: number;
  leadDemand: number;
  conversionRate: number;
  riskStatus: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface ProjectsAtGlanceResponse {
  projects: ProjectGlanceItem[];
  computedAt: string;
}

export interface LeakageItem {
  id: string;
  category: string;
  label: string;
  count: number;
  estimatedValuePaise: number;
  drillDownPath: string;
}

export interface RevenueLeakageResponse {
  items: LeakageItem[];
  totalLeakageLeads: number;
  estimatedRecoverablePipelinePaise: number;
  estimatedRecoverableRevenuePaise: number;
  computedAt: string;
}

export interface RoleplayEmployeeStat {
  userId: string;
  name: string;
  sessionsCompleted: number;
  avgScore: number;
  band: string;
  needsCoaching: boolean;
}

export interface RoleplayScoreTrendPoint {
  date: string;
  averageScore: number;
  sessions: number;
}

export interface LanguagePerformanceItem {
  language: string;
  sessions: number;
  averageScore: number;
}

export interface RoleplayPerformanceResponse {
  totalSessionsCompleted: number;
  avgScore: number | null;
  employeesTrained: number;
  employeesNeedingCoaching: number;
  completionRate: number | null;
  avgDurationSeconds: number | null;
  strongestSkill: string | null;
  weakestSkill: string | null;
  scoreChange: number | null;
  commonWeakSkills: string[];
  topPerformers: RoleplayEmployeeStat[];
  needsCoachingList: RoleplayEmployeeStat[];
  scoreTrend: RoleplayScoreTrendPoint[];
  languagePerformance: LanguagePerformanceItem[];
  computedAt: string;
}

export interface ProjectPerformanceItem {
  projectId: string;
  projectName: string;
  city: string;
  locality: string;
  bookingValuePaise: number;
  collectionsPaise: number;
  pipelineValuePaise: number;
  bookingsCount: number;
  conversionRate: number;
  collectionRate: number;
  totalInventory: number;
  soldUnits: number;
  soldPercent: number;
  previousBookingValuePaise: number;
  bookingValueTrend: number;
  riskStatus: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface ProjectPerformanceResponse {
  projects: ProjectPerformanceItem[];
  period: string;
  computedAt: string;
}

// ── Lead Response Heatmap ──────────────────────────────────────────────────

export interface LeadResponseHeatmapCell {
  xIndex: number;
  yIndex: number;
  value: number;
  displayValue: string;
  sampleSize: number;
  severity: 'GOOD' | 'NORMAL' | 'WARNING' | 'CRITICAL' | 'NO_DATA';
}

export interface LeadResponseHeatmapResponse {
  xAxis: string[];
  yAxis: string[];
  cells: LeadResponseHeatmapCell[];
  metric: string;
  viewMode: string;
  overallValue: number;
  overallDisplayValue: string;
  totalSampleSize: number;
  dateFrom: string;
  dateTo: string;
  computedAt: string;
}

export interface DashboardSnapshotResponse {
  tickers: TickersResponse;
  kpis: KpisResponse;
  funnel: FunnelResponse;
  bookingConversion: BookingConversionResponse;
  collectionsProgress: CollectionsProgressResponse;
  revenueLeakage: RevenueLeakageResponse;
  computedAt: string;
}

// ── Session Builder ─────────────────────────────────────────────────────────

export type BuilderRunStatus =
  | 'ANALYSING'
  | 'SESSION_READY'
  | 'CREATING_SESSION'
  | 'SESSION_CREATED'
  | 'FAILED'
  | 'CANCELLED';

export type SkillCategory =
  | 'OPENING'
  | 'QUALIFICATION'
  | 'LISTENING'
  | 'PROJECT_KNOWLEDGE'
  | 'VALUE_EXPLANATION'
  | 'OBJECTION_HANDLING'
  | 'COMPETITOR_COMPARISON'
  | 'COMMUNICATION'
  | 'COMPLIANCE'
  | 'SITE_VISIT_CLOSING'
  | 'FOLLOW_UP'
  | 'NEGOTIATION';

export type WeaknessPriority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface BuilderSkillScore {
  skillCategory: SkillCategory;
  score: number;
  confidence: number;
  sourceCount: number;
}

export interface BuilderWeakness {
  skillCategory: SkillCategory;
  priority: WeaknessPriority;
  skillScore: number;
  businessImpact: number;
  evidence: string[];
  rank: number;
}

export interface BuilderRecommendation {
  scenarioId: string | null;
  scenarioName: string | null;
  personaId: string | null;
  personaName: string | null;
  difficulty: RolePlayDifficulty;
  projectId: string | null;
  projectName: string | null;
  targetScore: number;
  durationSeconds: number;
  focusAreas: string[];
  languageCode: string;
  avatarGender: AvatarGender;
  conversationStartMode: ConversationStartMode;
}

export interface BuilderEvidence {
  title: string;
  evidenceSummary: string;
  impact: string;
}

export interface BuilderPreview {
  customerOpening: string;
  expectedObjections: number;
  keyChallenges: string[];
  successCriteria: string[];
}

export interface BuilderRunResponse {
  builderRunId: string;
  status: BuilderRunStatus;
  employee: {
    id: string;
    name: string;
    role: string;
  };
  analysis: {
    overallPerformanceScore: number;
    confidence: number;
    processedSources: number;
    availableSources: number;
    skillScores: BuilderSkillScore[];
  };
  weaknesses: BuilderWeakness[];
  recommendation: BuilderRecommendation | null;
  explanation: BuilderEvidence[];
  preview: BuilderPreview | null;
}

export interface BuilderAnalyseRequest {
  employeeId?: string;
  projectId?: string;
  idempotencyKey?: string;
}

/** Self-service variant — no employeeId accepted from the client. */
export interface BuilderAnalyseMeRequest {
  projectId?: string;
  idempotencyKey?: string;
}

export interface BuilderCustomiseRequest {
  projectId?: string;
  scenarioId?: string;
  personaId?: string;
  difficulty?: RolePlayDifficulty;
  languageCode?: string;
  avatarGender?: AvatarGender;
  conversationStartMode?: ConversationStartMode;
  durationSeconds?: number;
  targetScore?: number;
  focusAreas?: string[];
}
