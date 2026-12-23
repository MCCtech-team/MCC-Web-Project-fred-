export type PublishStatus = "draft" | "published" | "hidden" | "archived";
export type AdminRole =
  | "super_admin"
  | "admin"
  | "pastor"
  | "technical_admin"
  | "secretariat"
  | "follow_up_unit"
  | "department_leader"
  | "growth_group_leader"
  | "finance_admin"
  | "media_admin"
  | "general_admin";

export type AdminUser = {
  id: string;
  displayName: string;
  email: string;
  role: AdminRole;
  active: boolean;
  mustChangePassword: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type SiteSection = {
  id: string;
  key: string;
  title: string;
  subtitle: string;
  body: string;
  metadata?: Record<string, unknown>;
  status: PublishStatus;
  sortOrder: number;
  updatedAt: string;
};

export type EventItem = {
  id: string;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  category: string;
  startsAt?: string;
  endsAt?: string;
  eventType?: string;
  visibility?: "public" | "private" | "admin_only";
  displayOnHomepage?: boolean;
  status: PublishStatus;
  reminder: string;
  recurrence: "none" | "weekly" | "monthly" | "yearly";
  recurrenceRule?: string;
  imageUrl?: string;
};

export type Department = {
  id: string;
  name: string;
  leader: string;
  purpose: string;
  meetingSchedule: string;
  status: PublishStatus;
  imageUrl?: string;
};

export type Member = {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  gender: string;
  address: string;
  location: string;
  departmentId: string;
  growthGroupId: string;
  dateJoined: string;
  membershipStatus: "pending_review" | "active" | "inconsistent" | "relocated" | "graduated" | "inactive" | "transferred" | "archived";
  baptismStatus: string;
  leadershipRole: string;
  serviceUnit: string;
  emergencyContact: string;
  notes: string;
  profileType?: "existing_member" | "first_timer" | "visitor" | "new_member";
  /** A repeat public submission that matched an existing member. Stored, not collapsed. */
  possibleDuplicate?: boolean;
  isPublic: boolean;
  createdAt?: string;
  updatedAt?: string;
  /** Soft-delete marker. Set = the member is in admin Trash and is filtered out of every read path. */
  deletedAt?: string;
};

export type FirstTimer = {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  preferredContactMethod: "whatsapp" | "email" | "phone" | "none";
  prayerRequest: string;
  departmentInterest: string;
  location: string;
  invitedBy: string;
  eventId: string;
  serviceDate: string;
  followUpStatus: "new" | "contacted" | "invited_again" | "joined" | "inactive" | "closed";
  assignedTo: string;
  followUpNotes: string;
  convertedMemberId: string;
  createdAt: string;
  updatedAt?: string;
};

export type FollowUpAction = {
  id: string;
  targetType: "first_timer" | "member" | "growth_group_member";
  targetId: string;
  assignedTo: string;
  actionType: "call" | "whatsapp" | "email" | "visit" | "prayer" | "admin_note";
  message: string;
  outcome: string;
  nextFollowUpDate: string;
  status: "pending" | "completed" | "overdue" | "cancelled";
  createdAt: string;
  updatedAt?: string;
};

export type AttendanceSession = {
  id: string;
  title: string;
  // Kept in step with the attendance_sessions CHECK constraint. It previously
  // also declared "saturday_morning_glory" and "other", which the database
  // rejects -- saving either returned a raw 23514 to the admin.
  sessionType: "sunday_service" | "bible_study" | "prayer_meeting" | "growth_group" | "department_meeting" | "special_event" | "service";
  eventDate: string;
  startTime: string;
  startsAt?: string;
  endsAt?: string;
  location: string;
  qrToken: string;
  /**
   * draft     - created, QR generated, not yet reachable by congregants
   * published - live; the QR resolves and records check-ins
   * closed    - finished or auto-expired; the QR refuses new check-ins
   */
  status: "draft" | "published" | "closed";
  publishedAt?: string;
  /** A published QR stops working 15h after publish, or at endsAt if sooner. */
  expiresAt?: string;
  /** Derived: published, not past expiry. Never write this. */
  isActive: boolean;
  enableOfferingPrompt: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
};

export type AttendanceRecord = {
  id: string;
  sessionId: string;
  personType: "member" | "first_timer" | "visitor" | "pending_profile" | "manual";
  personId: string;
  memberId?: string;
  firstTimerId?: string;
  profileSubmissionId?: string;
  fullNameSnapshot: string;
  phoneSnapshot: string;
  emailSnapshot: string;
  scanTime: string;
  attendanceStatus: "present" | "absent" | "late" | "duplicate" | "pending_review" | "voided";
  checkInMethod?: "qr" | "manual" | "admin";
  // "admin" was offered by the manual check-in form and rejected by the
  // attendance_records CHECK constraint.
  source: "qr" | "manual" | "import";
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt?: string;
};

export type MemberHealthSnapshot = {
  id: string;
  memberId: string;
  periodStart: string;
  periodEnd: string;
  attendanceCount: number;
  expectedAttendanceCount: number;
  missedCount: number;
  healthStatus: "green" | "yellow" | "red";
  reason: string;
  generatedAt: string;
};

export type GrowthGroup = {
  id: string;
  name: string;
  leaderId: string;
  meetingDay: string;
  meetingTime: string;
  location: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
};

export type GrowthGroupAttendance = {
  id: string;
  growthGroupId: string;
  memberId: string;
  meetingDate: string;
  attendanceStatus: "present" | "absent" | "late";
  notes: string;
  createdAt: string;
};

export type DepartmentReport = {
  id: string;
  departmentId: string;
  departmentName: string;
  reportingMonth: string;
  submittedBy: string;
  activitiesCompleted: string;
  attendanceParticipation: string;
  achievements: string;
  challenges: string;
  testimonies: string;
  needsSupport: string;
  plansNextMonth: string;
  tasksCompleted: string;
  pendingTasks: string;
  rawVoiceTranscript: string;
  aiStructuredSummary: string;
  status: "not_submitted" | "draft" | "submitted" | "reviewed" | "returned";
  submittedAt: string;
  reviewedAt: string;
  createdAt: string;
  updatedAt?: string;
};

export type SecretariatReportCycle = {
  id: string;
  title: string;
  reportingMonth: string;
  dueDate: string;
  status: "open" | "closed" | "archived";
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
};

export type ConsolidatedReport = {
  id: string;
  reportCycleId: string;
  title: string;
  periodStart: string;
  periodEnd: string;
  summary: string;
  departmentComparisonJson?: Record<string, unknown>;
  insights: string;
  recommendations: string;
  generatedBy: string;
  createdAt: string;
};

export type MeetingMinutes = {
  id: string;
  meetingTitle: string;
  meetingType: string;
  meetingDate: string;
  attendees: string;
  agenda: string;
  discussions: string;
  resolutions: string;
  actionItems: string;
  rawTranscript: string;
  aiGeneratedMinutes: string;
  status: "draft" | "reviewed" | "approved" | "archived";
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
};

export type ChurchTask = {
  id: string;
  title: string;
  description: string;
  sourceType: "meeting" | "department_report" | "manual";
  sourceId: string;
  assignedTo: string;
  assignedDepartmentId: string;
  priority: "low" | "normal" | "high" | "urgent";
  dueDate: string;
  status: "pending" | "in_progress" | "completed" | "overdue" | "cancelled";
  completionNotes: string;
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
};

export type CustomForm = {
  id: string;
  title: string;
  description: string;
  formType: "membership" | "first_timer" | "event_registration" | "questionnaire" | "seminar" | "magazine" | "department_application" | "volunteer" | "prayer_request" | "testimony" | "custom";
  ownerDepartmentId: string;
  createdBy: string;
  schemaJson: { fields?: Array<{ label: string; field_key: string; field_type: string; required?: boolean; options?: string[] }> };
  qrToken: string;
  status: "draft" | "active" | "closed" | "archived";
  visibility: "public" | "private" | "internal";
  createdAt: string;
  updatedAt?: string;
};

export type CustomFormResponse = {
  id: string;
  formId: string;
  respondentName: string;
  respondentEmail: string;
  respondentPhone: string;
  responseJson?: Record<string, unknown>;
  submittedAt: string;
};

export type PaymentQrSetting = {
  id: string;
  label: string;
  paymentMethod: "alipay" | "wechat" | "other";
  qrImageUrl: string;
  storagePath?: string;
  instructions: string;
  isActive: boolean;
  displayOnHomepage?: boolean;
  status?: "active" | "inactive" | "archived";
  createdAt: string;
  updatedAt?: string;
};

export type CommunicationLog = {
  id: string;
  targetType: string;
  targetId: string;
  channel: "email" | "whatsapp_manual" | "whatsapp_api" | "sms" | "phone";
  message: string;
  status: "draft" | "sent" | "failed" | "copied";
  sentBy: string;
  sentAt: string;
  createdAt: string;
};

export type Resource = {
  id: string;
  title: string;
  type: "book" | "sermon" | "bible_study" | "department" | "leadership" | "document";
  accessType: "free" | "external_payment" | "restricted" | "public";
  description: string;
  status: PublishStatus;
  url?: string;
  fileUrl?: string;
  imageUrl?: string;
};

export type Business = {
  id: string;
  name: string;
  owner: string;
  category: string;
  contact: string;
  description: string;
  status: "pending" | "approved" | "rejected";
  publicConsent: boolean;
};

export type GivingItem = {
  id: string;
  label: string;
  purpose: string;
  instructions: string;
  imageHint: string;
  status: PublishStatus;
  qrUrl?: string;
};

export type Announcement = {
  id: string;
  title: string;
  body: string;
  audience: "public" | "admins" | "department";
  status: PublishStatus;
  createdAt: string;
};

export type BibleReading = {
  id: string;
  title: string;
  day: number;
  date: string;
  readings: string;
  reflection: string;
  monthlyTheme: string;
  weeklyAffirmation: string;
  prayerFocus: string;
  actionStep: string;
  status: PublishStatus;
};

export type MessageTemplate = {
  id: string;
  channel: "telegram" | "whatsapp" | "email";
  title: string;
  body: string;
  status: "draft" | "prepared" | "sent";
  createdAt: string;
};

export type Affirmation = {
  id: string;
  week: string;
  theme: string;
  scripture: string;
  affirmation: string;
  prayerFocus: string;
  action: string;
  status: PublishStatus;
};

export type Visitor = {
  id: string;
  name: string;
  email: string;
  phone: string;
  inquiryType: "visit" | "prayer" | "general" | "department";
  message: string;
  createdAt: string;
  status: "new" | "contacted" | "followed_up" | "closed";
  source: string;
  followUpNotes: string;
  adminResponse: string;
};

export type MessageLog = {
  id: string;
  channel: "telegram" | "whatsapp" | "email";
  title: string;
  body: string;
  status: "draft" | "prepared" | "sent";
  createdAt: string;
};

export type MediaAsset = {
  id: string;
  name: string;
  url: string;
  path: string;
  contentType: string;
  size: number;
  visibility?: "public" | "private" | "admin_only";
  linkedTable?: string;
  linkedRecordId?: string;
  uploadedBy?: string;
  createdAt: string;
};

export type AiChatLog = {
  id: string;
  visitorName: string;
  visitorContact: string;
  userMessage: string;
  botResponse: string;
  confidence: "low" | "medium" | "high";
  source: string;
  routed: boolean;
  answered: boolean;
  status: "unread" | "read" | "addressed" | "archived" | "answered" | "routed" | "closed";
  adminNotes: string;
  adminResponse: string;
  createdAt: string;
  updatedAt?: string;
};

export type AiKnowledgeItem = {
  id: string;
  question: string;
  answer: string;
  keywords: string;
  category: string;
  active: boolean;
  status: PublishStatus;
  visibility?: "public" | "internal" | "admin_only";
  createdAt: string;
  updatedAt: string;
};

export type Settings = {
  churchName: string;
  tagline: string;
  serviceTimes: string;
  /** Short label for cards with room for one line only. */
  location: string;
  /** Full street address, English. Copyable on the visit page. */
  locationAddress?: string;
  /** Full street address in Chinese -- the string that resolves in local map apps. */
  locationAddressZh?: string;
  mission: string;
  vision: string;
  /** About page copy. Empty means the page shows a "Coming soon" card. */
  aboutHistory?: string;
  aboutBeliefs?: string;
  aboutPastors?: string;
  aboutMinistries?: string;
  aboutPrograms?: string;
  telegramChannel: string;
  whatsappGroup: string;
  homepageFirstTimerFormId?: string;
  showFirstTimerOnHomepage?: boolean;
  homepageAttendanceSessionId?: string;
  showAttendanceOnHomepage?: boolean;
  /**
   * The permanent check-in code behind /checkin. Minted on first use and kept
   * here rather than in an environment variable so it can be rotated from the
   * admin the day a photograph of the poster ends up somewhere it should not
   * be, without a redeploy.
   */
  attendanceCheckInToken?: string;
  /**
   * What each offering QR encodes, so the code can be tapped as well as
   * scanned -- the person holding the phone cannot scan their own screen.
   * Read out of the uploaded image once; see lib/paymentLinks.ts for why
   * Alipay's link is reliable and WeChat's is best-effort.
   */
  alipayPaymentUrl?: string;
  wechatPaymentUrl?: string;
};

export type DashboardCounts = {
  events: number | null;
  departments: number | null;
  newVisitors: number | null;
  unreadAi: number | null;
  admins: number | null;
  members?: number | null;
  activeMembers?: number | null;
  firstTimersThisMonth?: number | null;
  pendingFollowUps?: number | null;
  attendanceThisWeek?: number | null;
  healthGreen?: number | null;
  healthYellow?: number | null;
  healthRed?: number | null;
  submittedDepartmentReports?: number | null;
  missingDepartmentReports?: number | null;
  openTasks?: number | null;
  overdueTasks?: number | null;
  activeForms?: number | null;
  attendanceSessions?: number | null;
  connected: boolean;
  note: string;
};

/** Bucket size for the Members metrics board. */
export type MemberPeriod = "daily" | "weekly" | "monthly" | "yearly";

export type MemberBucket = {
  /** Sortable bucket key: "2026-08-08" | week start date | "2026-08" | "2026". */
  key: string;
  /** Short display label for the chart axis. */
  label: string;
  /** Members who joined inside this bucket. */
  joined: number;
  /** Running total of members up to and including this bucket. */
  cumulative: number;
};

export type MemberNamedCount = {
  name: string;
  value: number;
};

/**
 * Aggregated membership statistics for the admin Members panel.
 *
 * `null` means "could not be determined" and must render as an em dash, never as
 * a zero. `buckets` is empty rather than fabricated when there is no live data;
 * a bucket that genuinely contains no joins carries a real 0.
 */
export type MemberMetrics = {
  connected: boolean;
  note: string;
  period: MemberPeriod;
  total: number | null;
  newInPeriod: number | null;
  trashed: number | null;
  byStatus: MemberNamedCount[] | null;
  genderSplit: MemberNamedCount[] | null;
  engagement: MemberNamedCount[] | null;
  withDepartment: number | null;
  withGrowthGroup: number | null;
  baptized: number | null;
  publicProfiles: number | null;
  buckets: MemberBucket[];
};

export type MemberLookups = {
  departments: Array<{ id: string; name: string }>;
  growthGroups: Array<{ id: string; name: string }>;
};

export type Database = {
  admins: AdminUser[];
  siteSections: SiteSection[];
  events: EventItem[];
  departments: Department[];
  members: Member[];
  resources: Resource[];
  businesses: Business[];
  givingItems: GivingItem[];
  announcements: Announcement[];
  bibleReadings: BibleReading[];
  affirmations: Affirmation[];
  visitors: Visitor[];
  messageTemplates: MessageTemplate[];
  messages: MessageLog[];
  mediaAssets: MediaAsset[];
  aiChatLogs: AiChatLog[];
  aiKnowledgeBase: AiKnowledgeItem[];
  settings: Settings;
  firstTimers: FirstTimer[];
  followUpActions: FollowUpAction[];
  attendanceSessions: AttendanceSession[];
  attendanceRecords: AttendanceRecord[];
  memberHealthSnapshots: MemberHealthSnapshot[];
  growthGroups: GrowthGroup[];
  growthGroupAttendance: GrowthGroupAttendance[];
  departmentReports: DepartmentReport[];
  secretariatReportCycles: SecretariatReportCycle[];
  consolidatedReports: ConsolidatedReport[];
  meetingMinutes: MeetingMinutes[];
  churchTasks: ChurchTask[];
  customForms: CustomForm[];
  customFormResponses: CustomFormResponse[];
  paymentQrSettings: PaymentQrSetting[];
  communicationLogs: CommunicationLog[];
  /**
   * False when the database could not be read. Consumers must treat the
   * collections as unknown rather than empty, and say so. Never substitute
   * invented content: this flag exists because the app used to fall back to a
   * fictional demo dataset, which silently showed staff fake members.
   */
  connected?: boolean;
  /** Why the read failed, for the admin banner. Never shown publicly. */
  dataError?: string;
  /**
   * Collections whose query errored while the rest of the read succeeded.
   *
   * safeData() converts any failed non-core query into an empty array, which
   * made a broken table indistinguishable from an empty one -- the panel just
   * showed "no records yet". Listing them here lets the UI say "this failed to
   * load" instead, which is the difference between missing data and absent
   * data.
   */
  failedCollections?: string[];
  /**
   * Collections whose table does not exist yet.
   *
   * Distinct from failedCollections: a missing table means the migration has
   * not been applied, which is a deployment step, not a fault. Reporting it
   * separately keeps a pending migration from looking like a broken database.
   */
  missingTables?: string[];
};
