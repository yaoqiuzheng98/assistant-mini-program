import type { Announcement, AnnouncementStatus } from './api'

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
