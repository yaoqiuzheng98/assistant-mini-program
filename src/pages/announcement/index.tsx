import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, Text, View } from '@tarojs/components'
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

type StatusFilter = AnnouncementStatus | 'all'
type SourceFilter = 'public' | 'private'

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'unregistered', label: ANNOUNCEMENT_STATUS_LABELS.unregistered },
  { value: 'registered', label: ANNOUNCEMENT_STATUS_LABELS.registered },
  { value: 'completed', label: ANNOUNCEMENT_STATUS_LABELS.completed },
  { value: 'removed', label: ANNOUNCEMENT_STATUS_LABELS.removed },
  { value: 'all', label: '全部' }
]

const SOURCE_FILTERS: Array<{ value: SourceFilter; label: string }> = [
  { value: 'public', label: '系统通告' },
  { value: 'private', label: '个人导入' }
]

export default function Announcement() {
  usePageShare('小红书通告池')

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('unregistered')
  const statusRef = useRef<StatusFilter>('unregistered')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('public')
  const sourceRef = useRef<SourceFilter>('public')
  const [openFilter, setOpenFilter] = useState<'status' | 'source' | null>(null)

  const [items, setItems] = useState<Announcement[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const refreshingRef = useRef(false)
  const requestSeq = useRef(0)
  const completingRef = useRef(false)

  const [accountOpen, setAccountOpen] = useState(false)
  const [announcementOpen, setAnnouncementOpen] = useState(false)

  const load = useCallback(
    async (status = statusRef.current, source = sourceRef.current) => {
      const seq = ++requestSeq.current
      setLoading(true)
      setError('')
      try {
        const data = await Api.listAnnouncements({
          status: status === 'all' ? undefined : status,
          visibility: source,
          page: 1,
          page_size: 50
        })
        if (seq !== requestSeq.current) return
        setItems(data.items || [])
        setTotal(data.total || 0)
      } catch (err) {
        if (seq !== requestSeq.current) return
        setItems([])
        setTotal(0)
        setError(errorMessage(err))
      } finally {
        if (seq === requestSeq.current) setLoading(false)
      }
    },
    []
  )

  const refresh = useCallback(async () => {
    if (refreshingRef.current) return
    refreshingRef.current = true
    setRefreshing(true)
    await load()
    refreshingRef.current = false
    setRefreshing(false)
  }, [load])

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

  useDidShow(() => {
    syncTabBar(2)
    void load()
  })

  useDidHide(() => {
    setOpenFilter(null)
    setAccountOpen(false)
    setAnnouncementOpen(false)
  })

  usePullDownRefresh(async () => {
    await load()
    Taro.stopPullDownRefresh()
  })

  const toggleFilter = useCallback((name: 'status' | 'source') => {
    setOpenFilter((current) => (current === name ? null : name))
  }, [])

  const chooseStatus = useCallback(
    (value: StatusFilter) => {
      setOpenFilter(null)
      if (value === statusRef.current) return
      statusRef.current = value
      setStatusFilter(value)
      void load(value, sourceRef.current)
    },
    [load]
  )

  const chooseSource = useCallback(
    (value: SourceFilter) => {
      setOpenFilter(null)
      if (value === sourceRef.current) return
      sourceRef.current = value
      setSourceFilter(value)
      void load(statusRef.current, value)
    },
    [load]
  )

  const goDetail = useCallback((id: string) => {
    Taro.navigateTo({ url: `/pages/announcement/detail/index?id=${encodeURIComponent(id)}` }).catch(
      () => {}
    )
  }, [])

  const goMatches = useCallback((id: string) => {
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
        await load()
      } catch (err) {
        Taro.showToast({ title: errorMessage(err), icon: 'none' }).catch(() => {})
      } finally {
        completingRef.current = false
      }
    },
    [load]
  )

  const openImport = useCallback(() => setAnnouncementOpen(true), [])

  const handleImported = useCallback(() => {
    statusRef.current = 'unregistered'
    setStatusFilter('unregistered')
    sourceRef.current = 'private'
    setSourceFilter('private')
    void load('unregistered', 'private')
  }, [load])

  const statusLabel = STATUS_FILTERS.find((item) => item.value === statusFilter)?.label || ''
  const sourceLabel = SOURCE_FILTERS.find((item) => item.value === sourceFilter)?.label || ''
  const emptyTitle =
    statusFilter === 'unregistered'
      ? sourceFilter === 'public'
        ? '还没有未报名的系统通告'
        : '还没有未报名的个人通告'
      : statusFilter === 'all'
        ? sourceFilter === 'public'
          ? '还没有系统通告'
          : '还没有个人导入的通告'
        : `没有${statusLabel}的通告`

  return (
    <View className='page announcement'>
      <PageHeader title='通告池' center={`共${total}条`} />

      {openFilter ? (
        <View
          className='announcement__filter-overlay'
          catchMove
          onClick={() => setOpenFilter(null)}
        />
      ) : null}

      <View className='announcement__filter'>
        <View className='announcement__filter-item'>
          <View
            className={`announcement__select${openFilter === 'status' ? ' announcement__select--open' : ''}`}
            onClick={() => toggleFilter('status')}
          >
            <Text className='announcement__select-label'>状态</Text>
            <Text className='announcement__select-value'>{statusLabel}</Text>
            <Text className='announcement__select-arrow'>
              {openFilter === 'status' ? '▴' : '▾'}
            </Text>
          </View>
          {openFilter === 'status' ? (
            <View className='announcement__dropdown'>
              {STATUS_FILTERS.map((option) => (
                <View
                  className={`announcement__dropdown-item${
                    option.value === statusFilter ? ' announcement__dropdown-item--active' : ''
                  }`}
                  key={option.value}
                  onClick={() => chooseStatus(option.value)}
                >
                  <Text>{option.label}</Text>
                  {option.value === statusFilter ? (
                    <Text className='announcement__dropdown-check'>✓</Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <View className='announcement__filter-item'>
          <View
            className={`announcement__select${openFilter === 'source' ? ' announcement__select--open' : ''}`}
            onClick={() => toggleFilter('source')}
          >
            <Text className='announcement__select-label'>来源</Text>
            <Text className='announcement__select-value'>{sourceLabel}</Text>
            <Text className='announcement__select-arrow'>
              {openFilter === 'source' ? '▴' : '▾'}
            </Text>
          </View>
          {openFilter === 'source' ? (
            <View className='announcement__dropdown'>
              {SOURCE_FILTERS.map((option) => (
                <View
                  className={`announcement__dropdown-item${
                    option.value === sourceFilter ? ' announcement__dropdown-item--active' : ''
                  }`}
                  key={option.value}
                  onClick={() => chooseSource(option.value)}
                >
                  <Text>{option.label}</Text>
                  {option.value === sourceFilter ? (
                    <Text className='announcement__dropdown-check'>✓</Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </View>

      <ScrollView
        scrollY
        className='announcement__scroll'
        refresherEnabled
        refresherTriggered={refreshing}
        onRefresherRefresh={refresh}
      >
        <View className='announcement__scroll-inner'>
          {loading ? <View className='announcement__state'>正在加载通告…</View> : null}

          {!loading && error ? (
            <View className='announcement__state announcement__state--error'>
              <Text>{error}</Text>
              <View className='announcement__retry' onClick={() => void load()}>
                重新加载
              </View>
            </View>
          ) : null}

          {!loading && !error && items.length === 0 ? (
            <View className='empty-card'>
              <Text className='empty-card__title'>{emptyTitle}</Text>
              <Text className='empty-card__desc'>
                {sourceFilter === 'private'
                  ? '可以导入一段品牌合作通告。'
                  : '系统会定时采集公开通告，稍后再来看看。'}
              </Text>
              <View className='ghost-btn' onClick={openImport}>
                导入个人通告
              </View>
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
                  onClick={() => goDetail(item.id)}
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
                            goMatches(item.id)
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
                            void completeAnnouncement(item.id)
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

      <H5TabBar />

      <ImportAccountModal open={accountOpen} onClose={() => setAccountOpen(false)} />

      <ImportAnnouncementModal
        open={announcementOpen}
        onClose={() => setAnnouncementOpen(false)}
        onImported={handleImported}
      />
    </View>
  )
}
