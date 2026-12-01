import { useEffect, useMemo, useRef, useState } from 'react'
import { Text, View } from '@tarojs/components'
import type { ITouchEvent } from '@tarojs/components'

import Avatar from '../Avatar'
import { mediaURL, type RegistrationSchedule } from '../../utils/api'
import {
  addDays,
  formatShanghaiTime,
  formatWeekRange,
  isTodayKey,
  monthDay,
  rangeDays,
  shanghaiDateKey,
  shanghaiHour,
  startOfWeek,
  todayKey,
  weekdayShort
} from '../../utils/datetime'
import './index.scss'

type Props = {
  open: boolean
  items: RegistrationSchedule[]
  selectedDate: string
  onClose: () => void
  onSelectDate: (date: string) => void
}

type Half = 'am' | 'pm'

const HALF_LABEL: Record<Half, string> = {
  am: '上午',
  pm: '下午'
}

function halfOf(iso: string): Half {
  return shanghaiHour(iso) < 12 ? 'am' : 'pm'
}

export default function ScheduleCalendar({
  open,
  items,
  selectedDate,
  onClose,
  onSelectDate
}: Props) {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(todayKey()))
  const [weekMotion, setWeekMotion] = useState<'' | 'next' | 'prev'>('')
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)

  useEffect(() => {
    if (!open) return
    setWeekMotion('')
    setWeekStart(startOfWeek(todayKey()))
  }, [open])

  const weekDays = useMemo(() => rangeDays(weekStart, 7), [weekStart])

  const groups = useMemo(() => {
    const map: Record<string, RegistrationSchedule[]> = {}
    items.forEach((item) => {
      const key = `${shanghaiDateKey(item.scheduled_at)}-${halfOf(item.scheduled_at)}`
      if (!map[key]) map[key] = []
      map[key].push(item)
    })
    Object.values(map).forEach((list) => {
      list.sort(
        (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
      )
    })
    return map
  }, [items])

  if (!open) return null

  function pickDay(day: string) {
    if (swiped.current) return
    onSelectDate(day)
  }

  function handleClose() {
    if (swiped.current) return
    onClose()
  }

  function shiftWeek(delta: number) {
    setWeekMotion(delta > 0 ? 'next' : 'prev')
    setWeekStart((prev) => addDays(prev, delta * 7))
  }

  function handleTouchStart(event: ITouchEvent) {
    const touch = event.touches[0]
    if (!touch) return
    touchStart.current = { x: touch.clientX, y: touch.clientY }
    swiped.current = false
  }

  function handleTouchEnd(event: ITouchEvent) {
    const start = touchStart.current
    touchStart.current = null
    const touch = event.changedTouches[0]
    if (!start || !touch) return

    const dx = touch.clientX - start.x
    const dy = touch.clientY - start.y
    // 日历整体旋转 90°，横屏视角下的左右滑动对应物理纵向；取主轴兼容两种握持方向。
    const delta = Math.abs(dy) > Math.abs(dx) ? dy : dx
    if (Math.abs(delta) < 40) return

    swiped.current = true
    shiftWeek(delta < 0 ? 1 : -1)
    setTimeout(() => {
      swiped.current = false
    }, 300)
  }

  return (
    <View
      className='calendar-screen'
      catchMove
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <View className='calendar-screen__stage'>
        <View className='calendar-screen__head'>
          <View className='calendar-screen__nav-group'>
            <View className='calendar-screen__nav-btn' onClick={() => shiftWeek(-1)}>
              ‹ 上周
            </View>
            <Text className='calendar-screen__range'>{formatWeekRange(weekStart)}</Text>
            <View className='calendar-screen__nav-btn' onClick={() => shiftWeek(1)}>
              下周 ›
            </View>
          </View>
          <View className='calendar-screen__close' onClick={handleClose}>
            ×
          </View>
        </View>

        <View
          className={`calendar-screen__table${
            weekMotion ? ` calendar-screen__table--${weekMotion}` : ''
          }`}
          key={weekStart}
        >
          <View className='calendar-screen__row calendar-screen__row--head'>
            <View className='calendar-screen__time calendar-screen__time--head'>时段</View>
            {weekDays.map((day) => (
              <View
                className={`calendar-screen__day-head${
                  isTodayKey(day) ? ' calendar-screen__day-head--today' : ''
                }${selectedDate === day ? ' calendar-screen__day-head--selected' : ''}`}
                key={day}
                onClick={() => pickDay(day)}
              >
                <Text className='calendar-screen__day-name'>{weekdayShort(day)}</Text>
                <Text className='calendar-screen__day-date'>{monthDay(day)}</Text>
              </View>
            ))}
          </View>

          {(['am', 'pm'] as Half[]).map((half) => (
            <View className='calendar-screen__row calendar-screen__row--slot' key={half}>
              <View className='calendar-screen__time'>{HALF_LABEL[half]}</View>
              {weekDays.map((day) => {
                const list = groups[`${day}-${half}`] || []
                return (
                  <View className='calendar-screen__cell' key={day} onClick={() => pickDay(day)}>
                    {list.slice(0, 2).map((item) => (
                      <View
                        className='calendar-screen__event'
                        key={`${item.announcement_id}-${item.account_id}-${item.scheduled_at}`}
                      >
                        <Text className='calendar-screen__event-time'>
                          {formatShanghaiTime(item.scheduled_at)}
                        </Text>
                        <Text className='calendar-screen__event-title'>
                          {item.announcement_title || '未命名通告'}
                        </Text>
                        <View className='calendar-screen__event-account-row'>
                          <Avatar
                            className='calendar-screen__event-avatar'
                            src={mediaURL(item.account_avatar)}
                            name={item.account_name}
                          />
                          <Text className='calendar-screen__event-account'>
                            {item.account_name}
                          </Text>
                        </View>
                      </View>
                    ))}
                    {list.length > 2 ? (
                      <Text className='calendar-screen__more'>+{list.length - 2}</Text>
                    ) : null}
                  </View>
                )
              })}
            </View>
          ))}
        </View>
      </View>
    </View>
  )
}
