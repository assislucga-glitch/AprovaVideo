import axios, { AxiosInstance, AxiosRequestConfig, AxiosError } from "axios"
import axiosRetry from "axios-retry"
import type {
  ApiResponse,
  PaginatedResponse,
  AuthTokens,
  LoginDTO,
  RegisterDTO,
  User,
  Project,
  CreateProjectDTO,
  UpdateProjectDTO,
  VideoVersion,
  UploadInitDTO,
  UploadInitResponse,
  Comment,
  CreateCommentDTO,
  Approval,
  CreateApprovalDTO,
  ReviewPageData,
  Notification,
  DashboardStats,
} from "@aprovavideo/shared-types"

// ─── Instância do Axios ──────────────────────────────────────

const api: AxiosInstance = axios.create({
  baseURL:         process.env.NEXT_PUBLIC_API_URL + "/api/v1",
  timeout:         30_000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    "Accept":       "application/json",
  },
})

// Retry automático em falhas de rede (não em 4xx)
axiosRetry(api, {
  retries:            3,
  retryDelay:         axiosRetry.exponentialDelay,
  retryCondition:     (error) => axiosRetry.isNetworkOrIdempotentRequestError(error),
  onRetry:            (count, error) => console.warn(`Retry ${count}:`, error.message),
})

// ─── Interceptors ───────────────────────────────────────────

// Injeta access token em todas as requisições
api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Refresh automático do token em 401
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as AxiosRequestConfig & { _retry?: boolean }

    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      try {
        const refreshToken = getRefreshToken()
        if (!refreshToken) throw new Error("No refresh token")

        const { data } = await api.post<ApiResponse<AuthTokens>>(
          "/auth/refresh",
          { refreshToken }
        )
        setTokens(data.data)
        if (original.headers) {
          original.headers.Authorization = `Bearer ${data.data.accessToken}`
        }
        return api(original)
      } catch {
        clearTokens()
        window.location.href = "/auth/login"
      }
    }

    return Promise.reject(error)
  }
)

// ─── Token helpers (localStorage) ───────────────────────────

const TOKEN_KEY         = "av_access_token"
const REFRESH_TOKEN_KEY = "av_refresh_token"

export function getAccessToken():  string | null { return localStorage.getItem(TOKEN_KEY) }
export function getRefreshToken(): string | null { return localStorage.getItem(REFRESH_TOKEN_KEY) }
export function setTokens(tokens: AuthTokens): void {
  localStorage.setItem(TOKEN_KEY,         tokens.accessToken)
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken)
}
export function clearTokens(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
}

// ─── API methods ─────────────────────────────────────────────

// AUTH
export const authApi = {
  login: (dto: LoginDTO) =>
    api.post<ApiResponse<{ user: User; tokens: AuthTokens }>>("/auth/login", dto),

  register: (dto: RegisterDTO) =>
    api.post<ApiResponse<{ user: User; tokens: AuthTokens }>>("/auth/register", dto),

  logout: () =>
    api.post("/auth/logout"),

  me: () =>
    api.get<ApiResponse<User>>("/auth/me"),

  refreshToken: (refreshToken: string) =>
    api.post<ApiResponse<AuthTokens>>("/auth/refresh", { refreshToken }),

  forgotPassword: (email: string) =>
    api.post("/auth/forgot-password", { email }),

  resetPassword: (token: string, password: string) =>
    api.post("/auth/reset-password", { token, password }),
}

// PROJECTS
export const projectsApi = {
  list: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<PaginatedResponse<Project>>("/projects", { params }),

  get: (id: string) =>
    api.get<ApiResponse<Project>>(`/projects/${id}`),

  create: (dto: CreateProjectDTO) =>
    api.post<ApiResponse<Project>>("/projects", dto),

  update: (id: string, dto: UpdateProjectDTO) =>
    api.patch<ApiResponse<Project>>(`/projects/${id}`, dto),

  delete: (id: string) =>
    api.delete(`/projects/${id}`),

  archive: (id: string) =>
    api.patch(`/projects/${id}/archive`),

  stats: () =>
    api.get<ApiResponse<DashboardStats>>("/projects/stats"),

  regenerateLink: (id: string) =>
    api.post<ApiResponse<{ token: string }>>(`/projects/${id}/regenerate-link`),
}

// VIDEOS
export const videosApi = {
  listVersions: (projectId: string) =>
    api.get<ApiResponse<VideoVersion[]>>(`/projects/${projectId}/versions`),

  initUpload: (dto: UploadInitDTO) =>
    api.post<ApiResponse<UploadInitResponse>>("/videos/upload/init", dto),

  getStatus: (versionId: string) =>
    api.get<ApiResponse<VideoVersion>>(`/videos/${versionId}`),

  setCurrentVersion: (projectId: string, versionId: string) =>
    api.patch(`/projects/${projectId}/current-version`, { versionId }),
}

// COMMENTS
export const commentsApi = {
  list: (projectId: string, versionId?: string) =>
    api.get<ApiResponse<Comment[]>>(`/projects/${projectId}/comments`, {
      params: versionId ? { versionId } : undefined,
    }),

  create: (projectId: string, dto: CreateCommentDTO) =>
    api.post<ApiResponse<Comment>>(`/projects/${projectId}/comments`, dto),

  resolve: (commentId: string) =>
    api.patch<ApiResponse<Comment>>(`/comments/${commentId}/resolve`),

  unresolve: (commentId: string) =>
    api.patch<ApiResponse<Comment>>(`/comments/${commentId}/unresolve`),
}

// APPROVALS
export const approvalsApi = {
  create: (projectId: string, dto: CreateApprovalDTO) =>
    api.post<ApiResponse<Approval>>(`/projects/${projectId}/approve`, dto),

  get: (projectId: string) =>
    api.get<ApiResponse<Approval>>(`/projects/${projectId}/approval`),

  getCertificateUrl: (approvalId: string) =>
    api.get<ApiResponse<{ url: string }>>(`/approvals/${approvalId}/certificate`),

  verify: (certificateCode: string) =>
    api.get<ApiResponse<Approval>>(`/approvals/verify/${certificateCode}`),
}

// REVIEW (rota pública — sem auth)
export const reviewApi = {
  getPageData: (token: string, password?: string) =>
    api.get<ApiResponse<ReviewPageData>>(`/review/${token}`, {
      params: password ? { password } : undefined,
    }),

  createComment: (token: string, dto: CreateCommentDTO) =>
    api.post<ApiResponse<Comment>>(`/review/${token}/comments`, dto),

  approve: (token: string, dto: CreateApprovalDTO) =>
    api.post<ApiResponse<Approval>>(`/review/${token}/approve`, dto),
}

// USERS
export const usersApi = {
  updateMe: (data: { name: string; email: string }) =>
    api.patch<ApiResponse<User>>("/users/me", data),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.patch<ApiResponse<{ success: boolean }>>("/users/me/password", data),

  getNotificationPrefs: () =>
    api.get<ApiResponse<{ preferences: Record<string, boolean> }>>("/users/me/notification-preferences"),

  updateNotificationPrefs: (preferences: Record<string, boolean>) =>
    api.patch<ApiResponse<{ preferences: Record<string, boolean> }>>("/users/me/notification-preferences", { preferences }),

  getStorage: () =>
    api.get<ApiResponse<{ storageUsedBytes: number }>>("/users/me/storage"),

  deleteMe: () =>
    api.delete<ApiResponse<{ success: boolean }>>("/users/me"),
}

// SUBSCRIPTIONS
export const subscriptionsApi = {
  createCheckout: (plan: 'pro' | 'agency') =>
    api.post<ApiResponse<{ url: string }>>("/subscriptions/checkout", { plan }),

  createPortal: () =>
    api.post<ApiResponse<{ url: string }>>("/subscriptions/portal"),
}

// NOTIFICATIONS
export const notificationsApi = {
  list: (params?: { read?: boolean; page?: number }) =>
    api.get<PaginatedResponse<Notification>>("/notifications", { params }),

  markRead: (id: string) =>
    api.patch(`/notifications/${id}/read`),

  markAllRead: () =>
    api.patch("/notifications/read-all"),

  getUnreadCount: () =>
    api.get<ApiResponse<{ count: number }>>("/notifications/unread-count"),
}

export default api
