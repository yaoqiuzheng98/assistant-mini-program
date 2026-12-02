import Taro from '@tarojs/taro'

import { isWeapp } from './env'

const API_BASE = (process.env.TARO_APP_API_BASE || '').replace(/\/$/, '')
const BASIC_AUTH = process.env.TARO_APP_BASIC_AUTH || ''
const AUTH_MODE = process.env.TARO_APP_AUTH_MODE || 'wechat'
const DEV_OPENID = process.env.TARO_APP_DEV_OPENID || ''
const TOKEN_KEY = 'xhs_token'
const OPENID_KEY = 'xhs_openid'
const USER_ID_KEY = 'xhs_user_id'
const DEV_OPENID_KEY = 'xhs_dev_openid'

export interface Envelope<T> {
  code: number
  msg: string
  data: T
}

export interface PageData<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface Meta {
  categories: string[]
  audiences: string[]
  city_tiers: string[]
  content_formats: string[]
  regions: string[]
}

export interface Account {
  id: string
  red_id: string
  user_id: string
  name: string
  avatar?: string
  fans: number
  note_count?: number
  category?: string
  audience?: string
  city_tier?: string
  tags?: string[]
  note?: string
  status: 'active' | 'paused' | 'archived'
  source?: 'import' | 'manual'
  last_synced_at?: string
  created_at?: string
  updated_at?: string
}

export interface AccountSyncJob {
  id: string
  status: 'running' | 'completed'
  total: number
  done: number
  succeeded: number
  failed: number
  skipped: number
  account_id?: string
  current?: string
  current_account_id?: string
  started_at: string
  finished_at?: string
}

export interface SearchCandidate {
  user_id: string
  red_id: string
  name: string
  avatar?: string
  fans: number
  note_count: number
  exact: boolean
}

export interface Schedule {
  id: string
  account_id: string
  account_name?: string
  title: string
  content?: string
  publish_at: string
  status: 'planned' | 'done' | 'canceled'
  note?: string
}

export interface RegistrationSchedule {
  announcement_id: string
  announcement_title: string
  brand?: string
  account_id: string
  account_name: string
  account_red_id: string
  account_avatar?: string
  scheduled_at: string
  address: string
  status: string
}

export interface RegistrationScheduleResult {
  items: RegistrationSchedule[]
  total: number
}

export type AnnouncementStatus = 'unregistered' | 'registered' | 'completed' | 'removed'

export interface Announcement {
  id: string
  title: string
  content_preview?: string
  raw_content?: string
  content?: string // 兼容旧接口，详情页与 raw_content 同值
  brand?: string
  product?: string
  category?: string
  audience?: string
  city?: string
  city_tier?: string
  fans_min: number
  fans_max: number
  content_format?: string
  budget?: string
  deadline?: string
  contact?: string
  summary?: string
  tags?: string[]
  link?: string
  source: 'text' | 'link' | 'crab'
  visibility: 'public' | 'private'
  status: AnnouncementStatus
  registration_count: number
  registered_count: number
  completed_count: number
  extraction_status: 'ok' | 'failed' | 'skipped'
  extracted_at?: string
  created_at: string
  updated_at: string
}

export interface AnnouncementInput {
  title?: string
  raw_content?: string
  content?: string // 兼容旧接口
  brand?: string
  link?: string
}

export interface MatchAccount extends Account {
  registered: boolean
  registration_status?: 'registered' | 'completed'
  scheduled_at?: string
  address?: string
}

export interface AnnouncementMatch {
  announcement_id: string
  items: MatchAccount[]
  total: number
}

export class ApiError extends Error {
  code: number

  constructor(code: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

export interface LoginSession {
  token: string
  openid: string
  user_id: string
}

export function getToken(): string {
  try {
    return (Taro.getStorageSync(TOKEN_KEY) as string) || ''
  } catch {
    return ''
  }
}

export function getOpenID(): string {
  try {
    return (Taro.getStorageSync(OPENID_KEY) as string) || ''
  } catch {
    return ''
  }
}

export function getUserID(): string {
  try {
    return (Taro.getStorageSync(USER_ID_KEY) as string) || ''
  } catch {
    return ''
  }
}

function saveSession(session: LoginSession) {
  Taro.setStorageSync(TOKEN_KEY, session.token)
  Taro.setStorageSync(OPENID_KEY, session.openid)
  Taro.setStorageSync(USER_ID_KEY, session.user_id)
}

export function clearToken() {
  Taro.removeStorageSync(TOKEN_KEY)
  Taro.removeStorageSync(OPENID_KEY)
  Taro.removeStorageSync(USER_ID_KEY)
}

function randomHex(length: number): string {
  const chars = '0123456789abcdef'
  let out = ''
  for (let i = 0; i < length; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)]
  }
  return out
}

function devOpenID(): string {
  if (DEV_OPENID) return DEV_OPENID
  try {
    const stored = (Taro.getStorageSync(DEV_OPENID_KEY) as string) || ''
    if (stored) return stored
    const generated = `dev_${randomHex(24)}`
    Taro.setStorageSync(DEV_OPENID_KEY, generated)
    return generated
  } catch {
    return `dev_${Date.now().toString(16)}`
  }
}

async function loginCode(): Promise<string> {
  if (AUTH_MODE === 'dev' || !isWeapp) {
    return `dev:${devOpenID()}`
  }
  const result = await Taro.login()
  if (!result.code) throw new ApiError(-1, '微信登录失败，请重新进入小程序')
  return result.code
}

async function loginRequest(code: string): Promise<LoginSession> {
  if (!API_BASE) throw new ApiError(-1, '未配置 TARO_APP_API_BASE')

  const res = await Taro.request<Envelope<LoginSession>>({
    url: `${API_BASE}/auth/login`,
    method: 'POST',
    data: { code },
    header: {
      'Content-Type': 'application/json',
      ...(BASIC_AUTH ? { Authorization: BASIC_AUTH } : {})
    }
  })
  const body = res.data
  if (!body || typeof body.code !== 'number') {
    throw new ApiError(-1, `登录接口返回异常（HTTP ${res.statusCode}）`)
  }
  if (body.code !== 0) {
    throw new ApiError(body.code, body.msg || '登录失败')
  }
  if (!body.data || !body.data.token || !body.data.openid || !body.data.user_id) {
    throw new ApiError(-1, '登录返回缺少 token、openid 或 user_id')
  }
  saveSession(body.data)
  return body.data
}

let loginPromise: Promise<LoginSession> | null = null

export function ensureLogin(): Promise<LoginSession> {
  const token = getToken()
  const openid = getOpenID()
  const userID = getUserID()
  if (token && openid && userID) return Promise.resolve({ token, openid, user_id: userID })

  if (loginPromise) return loginPromise
  loginPromise = loginCode()
    .then((code) => loginRequest(code))
    .finally(() => {
      loginPromise = null
    })
  return loginPromise
}

export async function logout() {
  try {
    await request<{ logout: boolean }>('/auth/logout', { method: 'POST' })
  } catch {
    // 退出登录失败不影响本地清理
  }
  clearToken()
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'

async function request<T>(
  path: string,
  options: { method?: Method; data?: unknown; retried?: boolean } = {}
): Promise<T> {
  if (!API_BASE) throw new ApiError(-1, '未配置 TARO_APP_API_BASE')

  const session = await ensureLogin()
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (BASIC_AUTH) {
    // 测试环境 Caddy Basic Auth 占用 Authorization，业务 token 走自定义头。
    headers.Authorization = BASIC_AUTH
    headers['X-Auth-Token'] = `Bearer ${session.token}`
  } else {
    headers.Authorization = `Bearer ${session.token}`
  }

  const res = await Taro.request<Envelope<T>>({
    url: `${API_BASE}${path}`,
    method: options.method || 'GET',
    data: options.data,
    header: headers
  })

  const body = res.data
  if (!body || typeof body.code !== 'number') {
    throw new ApiError(-1, `接口返回异常（HTTP ${res.statusCode}）`)
  }
  if (body.code !== 0) {
    if (res.statusCode === 401) {
      clearToken()
      if (!options.retried) {
        return request<T>(path, { ...options, retried: true })
      }
    }
    throw new ApiError(body.code, body.msg || '请求失败')
  }
  return body.data
}

/** 把后端返回的相对媒体路径拼成完整 URL；已经是 http(s) 的原样返回。 */
export function mediaURL(path?: string): string {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  const origin = API_BASE.replace(/\/api\/?$/, '')
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`
}

function queryString(params: Record<string, string | number | undefined>): string {
  const parts: string[] = []
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
  }
  return parts.length ? `?${parts.join('&')}` : ''
}

export interface AccountQuery {
  keyword?: string
  category?: string
  audience?: string
  city_tier?: string
  fans_min?: number
  fans_max?: number
  status?: string
  page?: number
  page_size?: number
}

export interface AnnouncementQuery {
  keyword?: string
  status?: string
  page?: number
  page_size?: number
}

export const Api = {
  health: () => request<{ status: string; mongo: string; time: string }>('/health'),

  meta: () => request<Meta>('/meta'),

  login: (code: string) => request<{ token: string }>('/auth/login', { method: 'POST', data: { code } }),

  me: () => request<{ id: string; nickname: string; role: string }>('/me'),

  listAccounts: (query: AccountQuery = {}) =>
    request<PageData<Account>>(`/accounts${queryString(query as Record<string, string | number | undefined>)}`),

  searchAccounts: (redID: string) =>
    request<{ red_id: string; items: SearchCandidate[]; total: number }>('/accounts/search', {
      method: 'POST',
      data: { red_id: redID }
    }),

  importAccount: (userID: string, redID: string) =>
    request<Account>('/accounts/import', {
      method: 'POST',
      data: { user_id: userID, red_id: redID }
    }),

  getAccount: (id: string) => request<Account>(`/accounts/${id}`),

  updateAccount: (id: string, patch: Partial<Account>) =>
    request<Account>(`/accounts/${id}`, { method: 'PATCH', data: patch }),

  archiveAccount: (id: string) =>
    request<{ id: string }>(`/accounts/${id}/archive`, { method: 'POST' }),

  startAccountSync: (accountID?: string) =>
    request<AccountSyncJob>('/accounts/sync', {
      method: 'POST',
      data: accountID ? { account_id: accountID } : {}
    }),

  getAccountSyncJob: () =>
    request<{ job: AccountSyncJob | null }>('/accounts/sync'),

  listSchedules: (from?: string, to?: string) =>
    request<PageData<Schedule>>(`/schedules${queryString({ from, to })}`),

  listRegistrationSchedules: () =>
    request<RegistrationScheduleResult>('/schedules'),

  createSchedule: (input: Omit<Schedule, 'id'>) =>
    request<Schedule>('/schedules', { method: 'POST', data: input }),

  updateSchedule: (id: string, patch: Partial<Schedule>) =>
    request<Schedule>(`/schedules/${id}`, { method: 'PATCH', data: patch }),

  removeSchedule: (id: string) =>
    request<{ id: string }>(`/schedules/${id}`, { method: 'DELETE' }),

  listAnnouncements: (query: AnnouncementQuery = {}) =>
    request<PageData<Announcement>>(
      `/announcements${queryString(query as Record<string, string | number | undefined>)}`
    ),

  getAnnouncement: (id: string) => request<Announcement>(`/announcements/${id}`),

  matchAnnouncement: (id: string) =>
    request<AnnouncementMatch>(`/announcements/${id}/matches`),

  removeAnnouncement: (id: string) =>
    request<{ id: string; status: string }>(`/announcements/${id}/remove`, {
      method: 'POST'
    }),

  completeAnnouncement: (id: string) =>
    request<{ id: string; status: string; completed: number }>(
      `/announcements/${id}/complete`,
      {
        method: 'POST'
      }
    ),

  registerAnnouncementAccount: (
    id: string,
    accountID: string,
    scheduledAt: string,
    address: string
  ) =>
    request<{
      announcement_id: string
      account_id: string
      scheduled_at: string
      address: string
      registered: boolean
    }>(`/announcements/${id}/registrations`, {
      method: 'POST',
      data: { account_id: accountID, scheduled_at: scheduledAt, address }
    }),

  importAnnouncement: (input: AnnouncementInput) =>
    request<Announcement>('/announcements/import', { method: 'POST', data: input })
}
