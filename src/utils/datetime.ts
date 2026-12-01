const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000

function two(value: number): string {
  return String(value).padStart(2, '0')
}

/** 当前上海时间的日期和时间，用于报名表单默认值。 */
export function shanghaiNowParts(): { date: string; time: string } {
  const now = new Date(Date.now() + SHANGHAI_OFFSET_MS)
  return {
    date: `${now.getUTCFullYear()}-${two(now.getUTCMonth() + 1)}-${two(now.getUTCDate())}`,
    time: `${two(now.getUTCHours())}:${two(now.getUTCMinutes())}`
  }
}

/** 把上海本地的日期和时间拼成 UTC RFC3339。 */
export function shanghaiDateTimeISO(date: string, time: string): string {
  const parsed = new Date(`${date}T${time}:00+08:00`)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toISOString()
}

/** 把 UTC 时间格式化为上海时间展示。 */
export function formatShanghaiDateTime(iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''

  const local = new Date(date.getTime() + SHANGHAI_OFFSET_MS)
  return `${local.getUTCFullYear()}-${two(local.getUTCMonth() + 1)}-${two(
    local.getUTCDate()
  )} ${two(local.getUTCHours())}:${two(local.getUTCMinutes())}`
}

function keyFromUTCDate(date: Date): string {
  return `${date.getUTCFullYear()}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())}`
}

function dateFromKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

/** 把 UTC 时间转成上海日期键 YYYY-MM-DD。 */
export function shanghaiDateKey(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return keyFromUTCDate(new Date(date.getTime() + SHANGHAI_OFFSET_MS))
}

export function todayKey(): string {
  return keyFromUTCDate(new Date(Date.now() + SHANGHAI_OFFSET_MS))
}

export function addDays(key: string, days: number): string {
  const date = dateFromKey(key)
  date.setUTCDate(date.getUTCDate() + days)
  return keyFromUTCDate(date)
}

export function startOfWeek(key: string): string {
  const date = dateFromKey(key)
  const day = date.getUTCDay() || 7
  return addDays(key, 1 - day)
}

export function rangeDays(start: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addDays(start, index))
}

export function weekdayShort(key: string): string {
  const labels = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return labels[dateFromKey(key).getUTCDay()]
}

export function monthDay(key: string): string {
  const [, month, day] = key.split('-')
  return `${Number(month)}/${Number(day)}`
}

export function formatWeekRange(start: string): string {
  return `${monthDay(start)} - ${monthDay(addDays(start, 6))}`
}

export function isTodayKey(key: string): boolean {
  return key === todayKey()
}

/** 上海时间的小时，用于上午/下午分档。 */
export function shanghaiHour(iso: string): number {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return -1
  return new Date(date.getTime() + SHANGHAI_OFFSET_MS).getUTCHours()
}

export function formatShanghaiTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const local = new Date(date.getTime() + SHANGHAI_OFFSET_MS)
  return `${two(local.getUTCHours())}:${two(local.getUTCMinutes())}`
}
