// ============================================================
// AprovaVídeo — Shared Types
// Usado por web e api para garantir consistência de contratos
// ============================================================

// ─── ENUMS ──────────────────────────────────────────────────

export enum UserPlan {
  STARTER  = "starter",
  PRO      = "pro",
  AGENCY   = "agency",
  ENTERPRISE = "enterprise",
}

export enum UserRole {
  OWNER  = "owner",
  EDITOR = "editor",
  VIEWER = "viewer",
}

export enum ProjectStatus {
  EDITING   = "editing",
  REVIEWING = "reviewing",
  APPROVED  = "approved",
  LATE      = "late",
  ARCHIVED  = "archived",
}

export enum VideoStatus {
  PENDING    = "pending",
  PROCESSING = "processing",
  READY      = "ready",
  FAILED     = "failed",
}

export enum CommentStatus {
  OPEN     = "open",
  RESOLVED = "resolved",
}

export enum NotificationType {
  NEW_COMMENT     = "new_comment",
  NEW_APPROVAL    = "new_approval",
  NEW_VERSION     = "new_version",
  DEADLINE_ALERT  = "deadline_alert",
  REVISION_LIMIT  = "revision_limit",
}

export enum Persona {
  EDITOR      = "editor",
  AGENCY      = "agency",
  SOCIAL_MEDIA = "social_media",
  STUDENT     = "student",
}

// ─── USER ───────────────────────────────────────────────────

export interface User {
  id:           string
  email:        string
  name:         string
  avatarUrl?:   string
  persona?:     Persona
  plan:         UserPlan
  planExpiresAt?: string
  storageUsedBytes: number
  createdAt:    string
  updatedAt:    string
}

export interface AuthTokens {
  accessToken:  string
  refreshToken: string
  expiresIn:    number
}

export interface LoginDTO {
  email:    string
  password: string
}

export interface RegisterDTO {
  name:     string
  email:    string
  password: string
  persona?: Persona
}

// ─── PROJECT ────────────────────────────────────────────────

export interface Project {
  id:               string
  ownerId:          string
  name:             string
  clientName:       string
  clientEmail:      string
  deadline?:        string
  status:           ProjectStatus
  maxRevisions:     number
  revisionsUsed:    number
  reviewLinkToken:  string
  linkPassword?:    string
  linkExpiresAt?:   string
  currentVersionId?: string
  openCommentsCount: number
  versionsCount:     number
  members:          ProjectMember[]
  createdAt:        string
  updatedAt:        string
}

export interface ProjectMember {
  userId: string
  user:   Pick<User, "id" | "name" | "email" | "avatarUrl">
  role:   UserRole
}

export interface CreateProjectDTO {
  name:          string
  clientName:    string
  clientEmail:   string
  deadline?:     string
  maxRevisions?: number
  linkPassword?: string
  linkExpiresAt?: string
}

export interface UpdateProjectDTO extends Partial<CreateProjectDTO> {
  status?: ProjectStatus
}

// ─── VIDEO VERSION ──────────────────────────────────────────

export interface VideoVersion {
  id:              string
  projectId:       string
  versionNumber:   number
  label:           string         // e.g. "v1", "v2"
  originalFilename: string
  fileSizeBytes:   number
  durationSeconds: number
  status:          VideoStatus
  hlsUrl?:         string         // streaming URL (CloudFront)
  thumbnailUrl?:   string
  fileHash:        string         // SHA-256 do arquivo original
  isCurrent:       boolean
  uploadedAt:      string
}

export interface UploadInitDTO {
  projectId:       string
  filename:        string
  fileSizeBytes:   number
  mimeType:        string
}

export interface UploadInitResponse {
  uploadId:        string
  versionId:       string
  presignedUrl?:   string         // para upload direto ao S3
  tusEndpoint?:    string         // para uploads TUS grandes
}

// ─── COMMENT ────────────────────────────────────────────────

export interface Comment {
  id:               string
  projectId:        string
  versionId:        string
  authorName:       string
  authorEmail:      string
  isEditorComment:  boolean
  timestampSeconds: number        // ponto exato no vídeo
  content:          string
  status:           CommentStatus
  parentCommentId?: string
  replies:          Comment[]
  resolvedBy?:      string
  resolvedAt?:      string
  createdAt:        string
}

export interface CreateCommentDTO {
  versionId:        string
  authorName:       string
  authorEmail:      string
  timestampSeconds: number
  content:          string
  parentCommentId?: string
}

export interface ResolveCommentDTO {
  commentId: string
}

// ─── APPROVAL ───────────────────────────────────────────────

export interface Approval {
  id:              string
  projectId:       string
  versionId:       string
  approverName:    string
  approverEmail:   string
  approverRole?:   string
  ipAddress:       string
  userAgent:       string
  deviceInfo:      string
  videoHash:       string         // SHA-256 do vídeo aprovado
  certificateUrl?: string         // URL do PDF no S3
  certificateCode: string         // código único ex: AV-2026-001847
  approvedAt:      string
}

export interface CreateApprovalDTO {
  versionId:      string
  approverName:   string
  approverEmail:  string
  approverRole?:  string
  consentGiven:   boolean
}

// ─── REVIEW LINK (sem login) ─────────────────────────────────

export interface ReviewPageData {
  project: {
    id:          string
    name:        string
    clientName:  string
    deadline?:   string
    status:      ProjectStatus
    revisionsUsed: number
    maxRevisions:  number
  }
  currentVersion: VideoVersion
  versions:        Pick<VideoVersion, "id" | "versionNumber" | "label" | "isCurrent" | "uploadedAt">[]
  comments:        Comment[]
  approval?:       Pick<Approval, "id" | "approverName" | "approvedAt" | "certificateCode">
  editorName:      string
}

// ─── NOTIFICATIONS ──────────────────────────────────────────

export interface Notification {
  id:        string
  userId:    string
  type:      NotificationType
  title:     string
  body:      string
  projectId?: string
  read:      boolean
  createdAt: string
}

// ─── STORAGE / PLAN LIMITS ─────────────────────────────────

export const PLAN_LIMITS: Record<UserPlan, {
  maxActiveProjects:   number
  maxStorageBytes:     number
  maxFileSizeBytes:    number
  maxTeamMembers:      number
  whiteLabel:          boolean
  apiAccess:           boolean
}> = {
  [UserPlan.STARTER]: {
    maxActiveProjects: 3,
    maxStorageBytes:   5  * 1024 ** 3,  // 5 GB
    maxFileSizeBytes:  2  * 1024 ** 3,  // 2 GB por vídeo
    maxTeamMembers:    1,
    whiteLabel:        false,
    apiAccess:         false,
  },
  [UserPlan.PRO]: {
    maxActiveProjects: 15,
    maxStorageBytes:   50 * 1024 ** 3,  // 50 GB
    maxFileSizeBytes:  2  * 1024 ** 3,
    maxTeamMembers:    2,
    whiteLabel:        false,
    apiAccess:         false,
  },
  [UserPlan.AGENCY]: {
    maxActiveProjects: Infinity,
    maxStorageBytes:   200 * 1024 ** 3, // 200 GB
    maxFileSizeBytes:  2   * 1024 ** 3,
    maxTeamMembers:    10,
    whiteLabel:        true,
    apiAccess:         true,
  },
  [UserPlan.ENTERPRISE]: {
    maxActiveProjects: Infinity,
    maxStorageBytes:   Infinity,
    maxFileSizeBytes:  2 * 1024 ** 3,
    maxTeamMembers:    Infinity,
    whiteLabel:        true,
    apiAccess:         true,
  },
}

// ─── API RESPONSE WRAPPERS ──────────────────────────────────

export interface ApiResponse<T> {
  data:    T
  message?: string
}

export interface PaginatedResponse<T> {
  data:        T[]
  total:       number
  page:        number
  limit:       number
  totalPages:  number
}

export interface ApiError {
  statusCode: number
  message:    string | string[]
  error:      string
  timestamp:  string
  path:       string
}

// ─── DASHBOARD ──────────────────────────────────────────────

export interface DashboardStats {
  projectsInReview:  number
  approvedThisMonth: number
  lateProjects:      number
  openComments:      number
  storageUsedBytes:  number
  storagePercent:    number
}
