import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, Text, View } from '@tarojs/components'
import type { ITouchEvent } from '@tarojs/components'
import Taro, { useDidHide, useDidShow, usePullDownRefresh } from '@tarojs/taro'

import Avatar from '../../components/Avatar'
import H5TabBar from '../../components/H5TabBar'
import ImportAccountModal from '../../components/ImportAccountModal'
import ImportAnnouncementModal from '../../components/ImportAnnouncementModal'
import PageHeader from '../../components/PageHeader'
import ScheduleCalendar from '../../components/ScheduleCalendar'
import type { ImportTarget } from '../../utils/importMenu'
import { isCurrentPage } from '../../utils/page'
import { usePageShare } from '../../utils/share'
import { syncTabBar } from '../../utils/tabbar'
import {
  Api,
  ensureLogin,
  getUserID,
  mediaURL,
  type RegistrationSchedule
} from '../../utils/api'
import {
  addDays,
  formatShanghaiDateTime,
  monthDay,
  rangeDays,
  shanghaiDateKey,
  todayKey,
  weekdayShort
} from '../../utils/datetime'
import './index.scss'

const DAYS_BEFORE = 30
const DAYS_COUNT = 61
const DRAG_START = 6
const ANIMATION_MS = 220

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : '请求失败'
}

function initialWindowWidth(): number {
  try {
    return Taro.getWindowInfo().windowWidth || 375
  } catch {
    return 375
  }
}

const EMPTY_DAY_ITEMS: RegistrationSchedule[] = []

type DayColumnProps = {
  items: RegistrationSchedule[]
  width: number
  onOpen: (announcementID: string) => void
}

const ScheduleDayColumn = memo(function ScheduleDayColumn({
  items,
  width,
  onOpen
}: DayColumnProps) {
  return (
    <View
      className='schedule-page'
      style={{ width: `${width}px`, flexShrink: 0 }}
    >
      {items.length === 0 ? (
        <View className='empty-card'>
          <Text className='empty-card__title'>还没有排期</Text>
          <Text className='empty-card__desc'>
            账号、通告导入后匹配标记报名即可排期
          </Text>
        </View>
      ) : (
        <View className='schedule__list'>
          {items.map((item) => (
            <View
              className='schedule-card'
              key={`${item.announcement_id}-${item.account_id}-${item.scheduled_at}`}
              hoverClass='schedule-card--active'
              hoverStayTime={80}
              onClick={() => onOpen(item.announcement_id)}
            >
              <View className='schedule-card__head'>
                <Text className='schedule-card__time'>
                  {formatShanghaiDateTime(item.scheduled_at) || '时间待定'}
                </Text>
                <Text className='schedule-card__status'>已报名</Text>
              </View>

              <View className='schedule-card__title-row'>
                <Text className='schedule-card__title'>
                  {item.announcement_title || '未命名通告'}
                </Text>
                {item.brand ? (
                  <Text className='schedule-card__brand'>{item.brand}</Text>
                ) : null}
              </View>

              {item.address ? (
                <Text className='schedule-card__address'>地址：{item.address}</Text>
              ) : null}

              <View className='schedule-card__account'>
                <Avatar
                  className='schedule-card__avatar'
                  src={mediaURL(item.account_avatar)}
                  name={item.account_name}
                />
                <View className='schedule-card__account-main'>
                  <Text className='schedule-card__name'>
                    {item.account_name || '账号已删除'}
                  </Text>
                  {item.account_red_id ? (
                    <Text className='schedule-card__redid'>
                      小红书号 {item.account_red_id}
                    </Text>
                  ) : null}
                </View>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  )
})

type DateStripProps = {
  days: string[]
  selectedDate: string
  today: string
  scrollLeft: number
  onSelect: (day: string) => void
}

const ScheduleDateStrip = memo(function ScheduleDateStrip({
  days,
  selectedDate,
  today,
  scrollLeft,
  onSelect
}: DateStripProps) {
  return (
    <ScrollView
      scrollX
      scrollLeft={scrollLeft}
      scrollWithAnimation={false}
      className='schedule__dates'
    >
      <View className='schedule__dates-inner'>
        {days.map((day) => (
          <View
            className={`schedule__date${day === today ? ' schedule__date--today' : ''}${
              selectedDate === day ? ' schedule__date--selected' : ''
            }`}
            id={`date-${day}`}
            key={day}
            onClick={() => onSelect(day)}
          >
            <Text className='schedule__date-name'>{weekdayShort(day)}</Text>
            <Text className='schedule__date-value'>{monthDay(day)}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  )
})

export default function Schedule() {
  usePageShare('我的小红书投放日程')

  const today = useMemo(todayKey, [])
  const [windowWidth] = useState(initialWindowWidth)
  const [rangeStart, setRangeStart] = useState(() => addDays(today, -DAYS_BEFORE))
  const days = useMemo(() => rangeDays(rangeStart, DAYS_COUNT), [rangeStart])
  const [selectedDate, setSelectedDate] = useState(today)
  const selectedDateRef = useRef(selectedDate)
  const [stripScrollLeft, setStripScrollLeft] = useState(0)
  const [items, setItems] = useState<RegistrationSchedule[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [userID, setUserID] = useState(() => getUserID())
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [announcementOpen, setAnnouncementOpen] = useState(false)
  const [dragX, setDragX] = useState(0)
  const [animating, setAnimating] = useState(false)
  const dragXRef = useRef(0)
  const stripNonce = useRef(0)
  const pendingStripDay = useRef('')

  const itemsByDay = useMemo(() => {
    const map: Record<string, RegistrationSchedule[]> = {}
    for (const item of items) {
      const key = shanghaiDateKey(item.scheduled_at)
      if (!map[key]) map[key] = []
      map[key].push(item)
    }
    return map
  }, [items])
  const dragState = useRef<{ startX: number; startY: number; horizontal: boolean } | null>(
    null
  )
  const justDragged = useRef(false)
  const animatingRef = useRef(false)
  const pendingOffset = useRef<1 | -1 | 0>(0)
  const animationTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (animationTimer.current) clearTimeout(animationTimer.current)
    }
  }, [])

  useEffect(() => {
    ensureLogin()
      .then((session) => setUserID(session.user_id))
      .catch(() => {})
  }, [])

  useEffect(() => {
    Taro.nextTick(() => {
      scrollStripTo(addDays(today, -2))
    })
    const timer = setTimeout(() => {
      scrollStripTo(addDays(today, -2))
    }, 120)
    return () => clearTimeout(timer)
  }, [today])

  useEffect(() => {
    const pending = pendingStripDay.current
    if (!pending) return
    pendingStripDay.current = ''
    applyStripScroll(pending)
  }, [days])

  useDidShow(() => {
    syncTabBar(0)
    void loadSchedules()
  })

  useDidHide(() => {
    setAccountOpen(false)
    setAnnouncementOpen(false)
    setCalendarOpen(false)
  })

  useEffect(() => {
    const handler = (target: ImportTarget) => {
      if (!isCurrentPage('pages/schedule/index')) return
      if (target === 'account') {
        setAccountOpen(true)
      } else {
        setAnnouncementOpen(true)
      }
    }
    Taro.eventCenter.on('assistant:open-import', handler)
    return () => {
      Taro.eventCenter.off('assistant:open-import', handler)
    }
  }, [])

  usePullDownRefresh(async () => {
    await loadSchedules()
    Taro.stopPullDownRefresh()
  })

  async function refreshSchedules() {
    if (refreshing) return
    setRefreshing(true)
    await loadSchedules()
    setRefreshing(false)
  }

  async function loadSchedules() {
    try {
      setLoadError('')
      const data = await Api.listRegistrationSchedules()
      const sorted = [...(data.items || [])].sort(
        (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
      )
      setItems(sorted)
    } catch (err) {
      setLoadError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const ensureRange = useCallback(
    (day: string) => {
      const end = addDays(rangeStart, DAYS_COUNT - 1)
      if (day < rangeStart || day > end) {
        setRangeStart(addDays(day, -DAYS_BEFORE))
      }
    },
    [rangeStart]
  )

  const selectDate = useCallback(
    (day: string) => {
      selectedDateRef.current = day
      setSelectedDate(day)
      ensureRange(day)
    },
    [ensureRange]
  )

  function dateStripStart(day: string): string {
    const defaultStart = addDays(today, -2)
    const defaultEnd = addDays(today, 4)
    if (day >= defaultStart && day <= defaultEnd) return defaultStart
    return addDays(day, -2)
  }

  function stripOffsetFor(day: string): number {
    const index = days.indexOf(day)
    if (index < 0) return 0
    const rpx = windowWidth / 750
    return (32 + index * (96 + 8)) * rpx
  }

  function applyStripScroll(day: string) {
    const offset = stripOffsetFor(day)
    const delta = stripNonce.current % 2 ? 0.5 : 0
    stripNonce.current += 1
    setStripScrollLeft(offset + delta)
  }

  function scrollStripTo(day: string) {
    if (days.includes(day)) {
      pendingStripDay.current = ''
      applyStripScroll(day)
      return
    }
    pendingStripDay.current = day
    applyStripScroll(day)
  }

  function handleCalendarClose() {
    setCalendarOpen(false)
    scrollStripTo(dateStripStart(selectedDate))
  }

  function handleCalendarPick(day: string) {
    selectDate(day)
    scrollStripTo(dateStripStart(day))
    setCalendarOpen(false)
  }

  function goToday() {
    selectDate(today)
    scrollStripTo(addDays(today, -2))
  }

  function endAnimation() {
    const offset = pendingOffset.current
    pendingOffset.current = 0
    if (offset) {
      const nextDate = addDays(selectedDateRef.current, offset)
      selectedDateRef.current = nextDate
      setSelectedDate(nextDate)
      ensureRange(nextDate)
      // 列表滑到日期条可视范围外时，日期条跟着滚动到选中日期附近。
      scrollStripTo(dateStripStart(nextDate))
    }
    dragXRef.current = 0
    setDragX(0)
    animatingRef.current = false
    setAnimating(false)
  }

  function animateToDate(offset: 1 | -1) {
    if (animatingRef.current) return
    pendingOffset.current = offset
    animatingRef.current = true
    setAnimating(true)
    const target = offset === 1 ? -windowWidth : windowWidth
    dragXRef.current = target
    setDragX(target)

    animationTimer.current = setTimeout(() => {
      animationTimer.current = null
      endAnimation()
    }, ANIMATION_MS)
  }

  function handleTouchStart(event: ITouchEvent) {
    // 快速连续滑动时，不等待上一段动画结束，直接落到目标日期开始新拖动。
    if (animatingRef.current) {
      if (animationTimer.current) {
        clearTimeout(animationTimer.current)
        animationTimer.current = null
      }
      endAnimation()
    }
    const touch = event.touches[0]
    if (!touch) return
    dragState.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      horizontal: false
    }
  }

  function handleTouchMove(event: ITouchEvent) {
    const state = dragState.current
    const touch = event.touches[0]
    if (!state || !touch || animatingRef.current) return

    const dx = touch.clientX - state.startX
    const dy = touch.clientY - state.startY
    if (!state.horizontal) {
      if (Math.abs(dx) < DRAG_START) return
      if (Math.abs(dx) <= Math.abs(dy)) {
        dragState.current = null
        return
      }
      state.horizontal = true
    }

    const next = Math.max(-windowWidth, Math.min(windowWidth, dx))
    dragXRef.current = next
    setDragX(next)
  }

  function finishDrag() {
    const state = dragState.current
    dragState.current = null
    if (!state?.horizontal || animatingRef.current) return

    justDragged.current = true
    setTimeout(() => {
      justDragged.current = false
    }, 300)

    const threshold = windowWidth * 0.2
    if (dragXRef.current <= -threshold) {
      animateToDate(1)
    } else if (dragXRef.current >= threshold) {
      animateToDate(-1)
    } else {
      pendingOffset.current = 0
      animatingRef.current = true
      setAnimating(true)
      dragXRef.current = 0
      setDragX(0)
      animationTimer.current = setTimeout(() => {
        animationTimer.current = null
        endAnimation()
      }, ANIMATION_MS)
    }
  }

  const openAnnouncement = useCallback((id: string) => {
    if (justDragged.current) return
    Taro.navigateTo({
      url: `/pages/announcement/detail/index?id=${encodeURIComponent(id)}`
    }).catch(() => {})
  }, [])

  const pages = useMemo(
    () => [-1, 0, 1].map((offset) => addDays(selectedDate, offset)),
    [selectedDate]
  )
  const trackOffset = -windowWidth + dragX

  const copyUserID = useCallback(() => {
    if (!userID) return
    Taro.setClipboardData({ data: userID })
      .then(() => Taro.showToast({ title: '已复制', icon: 'success' }))
      .catch(() => {})
  }, [userID])

  return (
    <View className='page schedule'>
      <PageHeader
        title='日程'
        center={userID}
        centerClickable={Boolean(userID)}
        onCenterClick={copyUserID}
      />

      <View className='schedule__toolbar'>
        <View className='schedule__tool pill-btn' onClick={goToday}>
          回到今天
        </View>
        <View className='schedule__tool pill-btn' onClick={() => setCalendarOpen(true)}>
          日历总览
        </View>
      </View>

      <ScheduleDateStrip
        days={days}
        selectedDate={selectedDate}
        today={today}
        scrollLeft={stripScrollLeft}
        onSelect={selectDate}
      />

      <ScrollView
        scrollY
        className='schedule__scroll'
        refresherEnabled
        refresherTriggered={refreshing}
        onRefresherRefresh={() => void refreshSchedules()}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={finishDrag}
        onTouchCancel={finishDrag}
      >
        <View className='schedule__scroll-inner'>
          {loading && items.length === 0 ? (
            <View className='schedule__state'>正在加载日程…</View>
          ) : null}

          {!loading && loadError && items.length === 0 ? (
            <View className='schedule__state schedule__state--error'>
              <Text>{loadError}</Text>
              <View
                className='schedule__retry'
                onClick={() => {
                  setLoading(true)
                  void loadSchedules()
                }}
              >
                重新加载
              </View>
            </View>
          ) : null}

          {!(loading && items.length === 0) && !(loadError && items.length === 0) ? (
            <View className='schedule__pager'>
              <View
                className='schedule__track'
                style={{
                  width: `${windowWidth * 3}px`,
                  transform: `translate3d(${trackOffset}px, 0, 0)`,
                  transition: animating
                    ? `transform ${ANIMATION_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)`
                    : 'none'
                }}
              >
                {pages.map((day) => (
                  <ScheduleDayColumn
                    key={day}
                    items={itemsByDay[day] || EMPTY_DAY_ITEMS}
                    width={windowWidth}
                    onOpen={openAnnouncement}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <ScheduleCalendar
        open={calendarOpen}
        items={items}
        selectedDate={selectedDate}
        onClose={handleCalendarClose}
        onSelectDate={handleCalendarPick}
      />

      <H5TabBar />

      <ImportAccountModal open={accountOpen} onClose={() => setAccountOpen(false)} />
      <ImportAnnouncementModal
        open={announcementOpen}
        onClose={() => setAnnouncementOpen(false)}
      />
    </View>
  )
}
