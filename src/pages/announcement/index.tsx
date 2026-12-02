import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, Text, View } from '@tarojs/components'
import type { ITouchEvent } from '@tarojs/components'
import Taro, { useDidHide, useDidShow, usePullDownRefresh } from '@tarojs/taro'

import H5TabBar from '../../components/H5TabBar'
import ImportAccountModal from '../../components/ImportAccountModal'
import ImportAnnouncementModal from '../../components/ImportAnnouncementModal'
import PageHeader from '../../components/PageHeader'
import type { ImportTarget } from '../../utils/importMenu'
import { isCurrentPage } from '../../utils/page'
import { usePageShare } from '../../utils/share'
import { syncTabBar } from '../../utils/tabbar'
import { Api, type Announcement, type AnnouncementStatus } from '../../utils/api'
import {
  ANNOUNCEMENT_STATUS_LABELS,
  announcementStatusLabel,
  fansRange,
  isUnlimited,
  normalizeAnnouncementStatus
} from '../../utils/announcement'
import './index.scss'

const DRAG_START = 6
const ANIMATION_MS = 220
const EMPTY_ITEMS: Announcement[] = []

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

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

type StatusFilter = AnnouncementStatus | 'all'

type StatusCache = {
  items: Announcement[]
  total: number
}

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'unregistered', label: ANNOUNCEMENT_STATUS_LABELS.unregistered },
  { value: 'registered', label: ANNOUNCEMENT_STATUS_LABELS.registered },
  { value: 'completed', label: ANNOUNCEMENT_STATUS_LABELS.completed },
  { value: 'removed', label: ANNOUNCEMENT_STATUS_LABELS.removed },
  { value: 'all', label: '全部' }
]

type StatusPageProps = {
  status: StatusFilter
  width: number
  items: Announcement[]
  loading: boolean
  error: string
  active: boolean
  refreshing: boolean
  onRetry: () => void
  onRefresh: () => void
  onImport: () => void
  onViewAll: () => void
  onDetail: (id: string) => void
  onMatches: (id: string) => void
  onComplete: (id: string) => void
  onTouchStart: (event: ITouchEvent) => void
  onTouchMove: (event: ITouchEvent) => void
  onTouchEnd: (event: ITouchEvent) => void
}

const AnnouncementStatusPage = memo(function AnnouncementStatusPage({
  status,
  width,
  items,
  loading,
  error,
  active,
  refreshing,
  onRetry,
  onRefresh,
  onImport,
  onViewAll,
  onDetail,
  onMatches,
  onComplete,
  onTouchStart,
  onTouchMove,
  onTouchEnd
}: StatusPageProps) {
  const emptyTitle =
    status === 'unregistered'
      ? '还没有未报名的通告'
      : status === 'all'
        ? '还没有通告'
        : `没有${STATUS_FILTERS.find((item) => item.value === status)?.label || ''}的通告`

  return (
    <View className='announcement__status-page' style={{ width: `${width}px` }}>
      <ScrollView
        scrollY
        className='announcement__page-scroll'
        refresherEnabled={active}
        refresherTriggered={active && refreshing}
        onRefresherRefresh={onRefresh}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <View className='announcement__scroll-inner'>
          {loading ? <View className='announcement__state'>正在加载通告…</View> : null}

          {!loading && error ? (
            <View className='announcement__state announcement__state--error'>
              <Text>{error}</Text>
              <View className='announcement__retry' onClick={onRetry}>
                重新加载
              </View>
            </View>
          ) : null}

          {!loading && !error && items.length === 0 ? (
            <View className='empty-card'>
              <Text className='empty-card__title'>{emptyTitle}</Text>
              <Text className='empty-card__desc'>
                {status === 'unregistered'
                  ? '粘贴一段品牌合作通告，或直接导入通告链接。'
                  : '切换到全部，看看其他状态的通告。'}
              </Text>
              {status === 'unregistered' || status === 'all' ? (
                <View className='ghost-btn' onClick={onImport}>
                  导入第一条通告
                </View>
              ) : (
                <View className='ghost-btn' onClick={onViewAll}>
                  查看全部通告
                </View>
              )}
            </View>
          ) : null}

          <View className='announcement__list'>
            {items.map((item) => {
              const fans = fansRange(item.fans_min, item.fans_max)
              const itemStatus = normalizeAnnouncementStatus(item.status)
              const thresholdTags = [
                !isUnlimited(item.audience) ? `受众 ${item.audience}` : '',
                !isUnlimited(item.city)
                  ? `地区 ${item.city}`
                  : !isUnlimited(item.city_tier)
                    ? `城市 ${item.city_tier}`
                    : '',
                fans ? `粉丝 ${fans}` : ''
              ].filter(Boolean)

              return (
                <View
                  className='announcement-card'
                  key={item.id}
                  hoverClass='announcement-card--active'
                  hoverStayTime={80}
                  onClick={() => onDetail(item.id)}
                >
                  <View className='announcement-card__top'>
                    <Text className='announcement-card__title'>
                      {item.title || '未命名通告'}
                    </Text>
                    <View className='announcement-card__badges'>
                      <Text
                        className={`announcement-card__badge announcement-card__badge--${itemStatus}`}
                      >
                        {announcementStatusLabel(itemStatus)}
                      </Text>
                    </View>
                  </View>

                  <View className='announcement-card__meta'>
                    {item.brand ? (
                      <Text className='announcement-card__brand'>{item.brand}</Text>
                    ) : null}
                    {item.product ? <Text>{item.product}</Text> : null}
                    {item.budget ? <Text>预算 {item.budget}</Text> : null}
                    {item.deadline ? <Text>截止 {item.deadline}</Text> : null}
                    <Text>{formatDate(item.created_at)}</Text>
                  </View>

                  {thresholdTags.length > 0 ? (
                    <View className='announcement-card__tags'>
                      {thresholdTags.map((tag) => (
                        <Text className='announcement-card__tag' key={tag}>
                          {tag}
                        </Text>
                      ))}
                    </View>
                  ) : null}

                  <View className='announcement-card__footer'>
                    <View className='announcement-card__actions'>
                      {itemStatus !== 'removed' ? (
                        <View
                          className='announcement-card__match'
                          onClick={(e) => {
                            e.stopPropagation()
                            onMatches(item.id)
                          }}
                        >
                          {itemStatus === 'unregistered' ? '匹配账号' : '继续报名'}
                        </View>
                      ) : null}
                      {itemStatus === 'registered' ? (
                        <View
                          className='announcement-card__complete'
                          onClick={(e) => {
                            e.stopPropagation()
                            onComplete(item.id)
                          }}
                        >
                          点击完成
                        </View>
                      ) : null}
                      {itemStatus === 'registered' ? (
                        <Text className='announcement-card__count'>
                          待完成 {item.registered_count} · 已完成 {item.completed_count}
                        </Text>
                      ) : itemStatus === 'completed' ? (
                        <Text className='announcement-card__count'>
                          已完成 {item.completed_count} 个账号
                        </Text>
                      ) : null}
                    </View>
                    <Text className='announcement-card__more'>查看详情 ›</Text>
                  </View>
                </View>
              )
            })}
          </View>
        </View>
      </ScrollView>
    </View>
  )
})

export default function Announcement() {
  usePageShare('小红书通告池')

  const [cache, setCache] = useState<Partial<Record<StatusFilter, StatusCache>>>({})
  const [errors, setErrors] = useState<Partial<Record<StatusFilter, string>>>({})
  const [loadingAll, setLoadingAll] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const refreshingRef = useRef(false)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('unregistered')
  const statusRef = useRef<StatusFilter>('unregistered')
  const [windowWidth] = useState(initialWindowWidth)
  const [dragX, setDragX] = useState(0)
  const [animating, setAnimating] = useState(false)
  const dragXRef = useRef(0)
  const dragState = useRef<{ startX: number; startY: number; horizontal: boolean } | null>(
    null
  )
  const animatingRef = useRef(false)
  const pendingDelta = useRef<1 | -1 | 0>(0)
  const animationTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const justDragged = useRef(false)
  const completingRef = useRef(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [announcementOpen, setAnnouncementOpen] = useState(false)

  const loadAllStatuses = useCallback(async () => {
    setLoadingAll(true)
    try {
      const results = await Promise.all(
        STATUS_FILTERS.map(({ value }) =>
          Api.listAnnouncements({
            status: value === 'all' ? undefined : value,
            page: 1,
            page_size: 50
          })
            .then((data) => ({ value, data, error: null as unknown }))
            .catch((error) => ({ value, data: null, error }))
        )
      )

      const nextCache: Partial<Record<StatusFilter, StatusCache>> = {}
      const nextErrors: Partial<Record<StatusFilter, string>> = {}
      results.forEach((result) => {
        if (result.data) {
          nextCache[result.value] = {
            items: result.data.items || [],
            total: result.data.total || 0
          }
        } else {
          nextErrors[result.value] = errorMessage(result.error)
        }
      })
      setCache(nextCache)
      setErrors(nextErrors)
    } finally {
      setLoadingAll(false)
    }
  }, [])

  const refreshAnnouncements = useCallback(async () => {
    if (refreshingRef.current) return
    refreshingRef.current = true
    setRefreshing(true)
    await loadAllStatuses()
    refreshingRef.current = false
    setRefreshing(false)
  }, [loadAllStatuses])

  useEffect(() => {
    return () => {
      if (animationTimer.current) clearTimeout(animationTimer.current)
    }
  }, [])

  useDidShow(() => {
    syncTabBar(2)
    void loadAllStatuses()
  })

  useDidHide(() => {
    setAccountOpen(false)
    setAnnouncementOpen(false)
  })

  useEffect(() => {
    const handler = (target: ImportTarget) => {
      if (!isCurrentPage('pages/announcement/index')) return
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
    await loadAllStatuses()
    Taro.stopPullDownRefresh()
  })

  const selectStatus = useCallback((next: StatusFilter) => {
    if (next === statusRef.current) return
    if (animatingRef.current) {
      if (animationTimer.current) {
        clearTimeout(animationTimer.current)
        animationTimer.current = null
      }
      pendingDelta.current = 0
      animatingRef.current = false
      dragXRef.current = 0
      setDragX(0)
      setAnimating(false)
    }
    statusRef.current = next
    setStatusFilter(next)
  }, [])

  const switchStatusBy = useCallback((delta: 1 | -1) => {
    const index = STATUS_FILTERS.findIndex((item) => item.value === statusRef.current)
    const target = index + delta
    if (target < 0 || target >= STATUS_FILTERS.length) return false
    const next = STATUS_FILTERS[target].value
    statusRef.current = next
    setStatusFilter(next)
    return true
  }, [])

  const endAnimation = useCallback(() => {
    const delta = pendingDelta.current
    pendingDelta.current = 0
    if (delta) switchStatusBy(delta)
    dragXRef.current = 0
    setDragX(0)
    animatingRef.current = false
    setAnimating(false)
  }, [switchStatusBy])

  const animateToStatus = useCallback(
    (delta: 1 | -1) => {
      if (animatingRef.current) return
      const index = STATUS_FILTERS.findIndex((item) => item.value === statusRef.current)
      const valid = index + delta >= 0 && index + delta < STATUS_FILTERS.length

      pendingDelta.current = valid ? delta : 0
      animatingRef.current = true
      setAnimating(true)
      dragXRef.current = valid ? (delta > 0 ? -windowWidth : windowWidth) : 0
      setDragX(dragXRef.current)

      animationTimer.current = setTimeout(() => {
        animationTimer.current = null
        endAnimation()
      }, ANIMATION_MS)
    },
    [endAnimation, windowWidth]
  )

  const handleTouchStart = useCallback(
    (event: ITouchEvent) => {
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
    },
    [endAnimation]
  )

  const handleTouchMove = useCallback(
    (event: ITouchEvent) => {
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
    },
    [windowWidth]
  )

  const finishDrag = useCallback(() => {
    const state = dragState.current
    dragState.current = null
    if (!state?.horizontal || animatingRef.current) return

    justDragged.current = true
    setTimeout(() => {
      justDragged.current = false
    }, 300)

    const threshold = windowWidth * 0.2
    if (dragXRef.current <= -threshold) {
      animateToStatus(1)
    } else if (dragXRef.current >= threshold) {
      animateToStatus(-1)
    } else {
      pendingDelta.current = 0
      animatingRef.current = true
      setAnimating(true)
      dragXRef.current = 0
      setDragX(0)
      animationTimer.current = setTimeout(() => {
        animationTimer.current = null
        endAnimation()
      }, ANIMATION_MS)
    }
  }, [animateToStatus, endAnimation, windowWidth])

  const goDetail = useCallback((id: string) => {
    if (justDragged.current) return
    Taro.navigateTo({ url: `/pages/announcement/detail/index?id=${encodeURIComponent(id)}` }).catch(
      () => {}
    )
  }, [])

  const goMatches = useCallback((id: string) => {
    if (justDragged.current) return
    Taro.navigateTo({
      url: `/pages/announcement/matches/index?id=${encodeURIComponent(id)}`
    }).catch(() => {})
  }, [])

  const completeAnnouncement = useCallback(
    async (id: string) => {
      if (completingRef.current) return
      let confirmed = false
      try {
        const result = await Taro.showModal({
          title: '标记已完成',
          content: '确认将该通告下你报名的所有账号标记为已完成？',
          confirmText: '确认完成',
          cancelText: '取消',
          confirmColor: '#1e7f4f'
        })
        confirmed = result.confirm
      } catch {
        return
      }
      if (!confirmed) return

      completingRef.current = true
      try {
        await Api.completeAnnouncement(id)
        Taro.showToast({ title: '已标记完成', icon: 'success' }).catch(() => {})
        await loadAllStatuses()
      } catch (err) {
        Taro.showToast({ title: errorMessage(err), icon: 'none' }).catch(() => {})
      } finally {
        completingRef.current = false
      }
    },
    [loadAllStatuses]
  )

  const openImport = useCallback(() => setAnnouncementOpen(true), [])
  const viewAll = useCallback(() => selectStatus('all'), [selectStatus])
  const retry = useCallback(() => void loadAllStatuses(), [loadAllStatuses])
  const handleRefresh = useCallback(() => {
    void refreshAnnouncements()
  }, [refreshAnnouncements])

  const handleImported = useCallback(() => {
    statusRef.current = 'unregistered'
    setStatusFilter('unregistered')
    dragXRef.current = 0
    setDragX(0)
    void loadAllStatuses()
  }, [loadAllStatuses])

  const statusIndex = useMemo(
    () => STATUS_FILTERS.findIndex((item) => item.value === statusFilter),
    [statusFilter]
  )
  const pageStatuses = useMemo<Array<StatusFilter | null>>(() => {
    const prev = statusIndex > 0 ? STATUS_FILTERS[statusIndex - 1].value : null
    const next =
      statusIndex >= 0 && statusIndex < STATUS_FILTERS.length - 1
        ? STATUS_FILTERS[statusIndex + 1].value
        : null
    return [prev, STATUS_FILTERS[statusIndex]?.value || 'unregistered', next]
  }, [statusIndex])

  const currentData = cache[statusFilter]
  const total = currentData?.total || 0
  const trackOffset = -windowWidth + dragX

  return (
    <View className='page announcement'>
      <PageHeader title='通告池' center={`共${total}条`} />

      <View className='announcement__filter'>
        {STATUS_FILTERS.map((option) => (
          <View
            className={`announcement__filter-item pill-btn${
              statusFilter === option.value ? ' pill-btn--active' : ''
            }`}
            key={option.value}
            onClick={() => selectStatus(option.value)}
          >
            {option.label}
          </View>
        ))}
      </View>

      <View className='announcement__pager'>
        <View
          className='announcement__track'
          style={{
            width: `${windowWidth * 3}px`,
            transform: `translate3d(${trackOffset}px, 0, 0)`,
            transition: animating
              ? `transform ${ANIMATION_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)`
              : 'none'
          }}
        >
          {pageStatuses.map((status, index) =>
            status ? (
              <AnnouncementStatusPage
                key={status}
                status={status}
                width={windowWidth}
                items={cache[status]?.items || EMPTY_ITEMS}
                loading={!cache[status] && loadingAll}
                error={errors[status] || ''}
                active={status === statusFilter}
                refreshing={status === statusFilter ? refreshing : false}
                onRetry={retry}
                onRefresh={handleRefresh}
                onImport={openImport}
                onViewAll={viewAll}
                onDetail={goDetail}
                onMatches={goMatches}
                onComplete={completeAnnouncement}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={finishDrag}
              />
            ) : (
              <View
                className='announcement__status-page'
                key={`blank-${index}`}
                style={{ width: `${windowWidth}px` }}
              />
            )
          )}
        </View>
      </View>

      <H5TabBar />

      <ImportAccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
      />

      <ImportAnnouncementModal
        open={announcementOpen}
        onClose={() => setAnnouncementOpen(false)}
        onImported={handleImported}
      />
    </View>
  )
}
