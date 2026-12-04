import Taro from '@tarojs/taro'

import type { Announcement, AnnouncementStatus } from './api'

export type AnnouncementStatusFilter = AnnouncementStatus | 'all'
export type AnnouncementSourceFilter = 'public' | 'private'
export type AnnouncementSort = 'default' | 'budget_desc'

/** 「更多筛选」弹窗里的条件。 */
export interface AnnouncementMoreFilters {
  source: AnnouncementSourceFilter
  region: string
  contentFormat: string
  sort: AnnouncementSort
  matchable: boolean
}

/** 通告池完整筛选状态，会持久化到本地。 */
export interface AnnouncementFilterState extends AnnouncementMoreFilters {
  status: AnnouncementStatusFilter
  category: string
}

export const ANNOUNCEMENT_SOURCE_OPTIONS: Array<{
  value: AnnouncementSourceFilter
  label: string
}> = [
  { value: 'public', label: '系统通告' },
  { value: 'private', label: '个人导入' }
]

export const DEFAULT_ANNOUNCEMENT_FILTERS: AnnouncementFilterState = {
  status: 'unregistered',
  category: '美食',
  source: 'public',
  region: '',
  contentFormat: '',
  sort: 'budget_desc',
  matchable: true
}

const ANNOUNCEMENT_FILTERS_KEY = 'xhs_announcement_filters_v1'
const STATUS_VALUES: AnnouncementStatusFilter[] = [
  'unregistered',
  'registered',
  'completed',
  'removed',
  'all'
]
const SOURCE_VALUES: AnnouncementSourceFilter[] = ['public', 'private']
const SORT_VALUES: AnnouncementSort[] = ['default', 'budget_desc']

function hasValue<T extends string>(values: T[], value: unknown): value is T {
  return typeof value === 'string' && (values as string[]).includes(value)
}

/** 读取上次保存的筛选项；数据不合法时回退到默认值。 */
export function loadAnnouncementFilters(): AnnouncementFilterState {
  try {
    let stored: unknown = Taro.getStorageSync(ANNOUNCEMENT_FILTERS_KEY)
    if (typeof stored === 'string' && stored) {
      try {
        stored = JSON.parse(stored) as unknown
      } catch {
        return DEFAULT_ANNOUNCEMENT_FILTERS
      }
    }
    if (!stored || typeof stored !== 'object') {
      return DEFAULT_ANNOUNCEMENT_FILTERS
    }
    const value = stored as Record<string, unknown>
    return {
      status: hasValue(STATUS_VALUES, value.status)
        ? value.status
        : DEFAULT_ANNOUNCEMENT_FILTERS.status,
      category:
        typeof value.category === 'string'
          ? value.category
          : DEFAULT_ANNOUNCEMENT_FILTERS.category,
      source: hasValue(SOURCE_VALUES, value.source)
        ? value.source
        : DEFAULT_ANNOUNCEMENT_FILTERS.source,
      region: typeof value.region === 'string' ? value.region : '',
      contentFormat: typeof value.contentFormat === 'string' ? value.contentFormat : '',
      sort: hasValue(SORT_VALUES, value.sort)
        ? value.sort
        : DEFAULT_ANNOUNCEMENT_FILTERS.sort,
      matchable:
        typeof value.matchable === 'boolean'
          ? value.matchable
          : DEFAULT_ANNOUNCEMENT_FILTERS.matchable
    }
  } catch {
    return DEFAULT_ANNOUNCEMENT_FILTERS
  }
}

/** 保存当前筛选项，下次打开小程序时恢复。 */
export function saveAnnouncementFilters(filters: AnnouncementFilterState): void {
  try {
    Taro.setStorageSync(ANNOUNCEMENT_FILTERS_KEY, filters)
  } catch {
    // 本地存储不可用时不影响筛选。
  }
}

export const ANNOUNCEMENT_STATUS_LABELS: Record<AnnouncementStatus, string> = {
  unregistered: '未报名',
  registered: '已报名',
  completed: '已完成',
  removed: '已移除'
}

/** 兼容早期数据里的 active / 空值，统一按未报名展示。 */
export function normalizeAnnouncementStatus(status?: string): AnnouncementStatus {
  if (status === 'registered' || status === 'completed' || status === 'removed') {
    return status
  }
  return 'unregistered'
}

export function announcementStatusLabel(status?: string): string {
  return ANNOUNCEMENT_STATUS_LABELS[normalizeAnnouncementStatus(status)]
}

export function formatFans(fans: number): string {
  if (!fans || fans <= 0) return '0'
  if (fans >= 10000) {
    return `${(fans / 10000).toFixed(1).replace(/\.0$/, '')}w`
  }
  return String(fans)
}

export function fansRange(min: number, max: number): string {
  if (!min && !max) return ''
  if (min && max) return `${formatFans(min)}-${formatFans(max)}`
  if (min) return `${formatFans(min)}+`
  return `≤${formatFans(max)}`
}

export function isUnlimited(value?: string): boolean {
  if (!value) return true
  const parts = value
    .split(/[\/、,，|；;+＆&]/)
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length === 0) return true
  return parts.every(
    (part) =>
      part.includes('不限') ||
      part.includes('泛人群') ||
      part.includes('大众') ||
      part.includes('全人群') ||
      part.includes('全年龄')
  )
}

/** 共享通告的统一说明模板：只用结构化字段，不展示供应商原文。 */
export function buildSharedAnnouncementText(announcement: Announcement): string {
  const lines: string[] = []
  const title = (announcement.title || '').trim()
  if (title) lines.push(`【${title}】`)

  const fields: Array<[string, string]> = [
    ['品牌', announcement.brand || ''],
    ['产品', announcement.product || ''],
    ['赛道', announcement.category || ''],
    ['受众', announcement.audience || ''],
    ['地区', announcement.city || ''],
    ['城市等级', announcement.city_tier || ''],
    ['粉丝要求', fansRange(announcement.fans_min, announcement.fans_max)],
    ['内容形式', announcement.content_format || ''],
    ['预算', announcement.budget || ''],
    ['截止时间', announcement.deadline || ''],
    ['联系方式', announcement.contact || '']
  ]
  for (const [label, value] of fields) {
    const text = value.trim()
    if (text) lines.push(`${label}：${text}`)
  }

  lines.push(
    '报名方式：在通告池点击「匹配账号」，选择账号并填写报名时间与地址；如需咨询，请点击匹配页顶部的「报名咨询」。'
  )
  return lines.join('\n')
}

/** 通告门槛摘要，例如：受众 女性向 · 地区 上海 · 粉丝 1w-5w。 */
export function announcementThresholdText(announcement: Announcement): string {
  const parts: string[] = []
  if (!isUnlimited(announcement.audience)) {
    parts.push(`受众 ${announcement.audience}`)
  }
  if (!isUnlimited(announcement.city)) {
    parts.push(`地区 ${announcement.city}`)
  } else if (!isUnlimited(announcement.city_tier)) {
    parts.push(`城市 ${announcement.city_tier}`)
  }
  const fans = fansRange(announcement.fans_min, announcement.fans_max)
  if (fans) {
    parts.push(`粉丝 ${fans}`)
  }
  return parts.length ? parts.join(' · ') : '无门槛'
}
