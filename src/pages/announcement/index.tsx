import { useCallback, useEffect, useRef, useState } from 'react'
import { ScrollView, Switch, Text, View } from '@tarojs/components'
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
type SortFilter = 'default' | 'budget_desc'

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

const SORT_FILTERS: Array<{ value: SortFilter; label: string }> = [
  { value: 'default', label: '创建时间' },
  { value: 'budget_desc', label: '预算降序' }
]

const PAGE_SIZE = 50

export default function Announcement() {
  usePageShare('小红书通告池')

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('unregistered')
  const statusRef = useRef<StatusFilter>('unregistered')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('public')
  const sourceRef = useRef<SourceFilter>('public')
  const [sortFilter, setSortFilter] = useState<SortFilter>('budget_desc')
  const sortRef = useRef<SortFilter>('budget_desc')
  const [contentFormats, setContentFormats] = useState<string[]>([])
  const [formatFilter, setFormatFilter] = useState('')
  const formatRef = useRef('')
  const [matchable, setMatchable] = useState(true)
  const matchableRef = useRef(true)
  const [openFilter, setOpenFilter] = useState<'status' | 'source' | 'format' | 'sort' | null>(null)

  const [items, setItems] = useState<Announcement[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState('')
  const [hasMore, setHasMore] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const refreshingRef = useRef(false)
  const loadingRef = useRef(false)
  const loadingMoreRef = useRef(false)
  const hasMoreRef = useRef(false)
  const pageRef = useRef(0)
  const requestSeq = useRef(0)
  const completingRef = useRef(false)

  const [accountOpen, setAccountOpen] = useState(false)
  const [announcementOpen, setAnnouncementOpen] = useState(false)

  const setHasMoreValue = useCallback((value: boolean) => {
    hasMoreRef.current = value
    setHasMore(value)
  }, [])

  const loadFirst = useCallback(
    async (
      status = statusRef.current,
      source = sourceRef.current,
      sort = sortRef.current,
      onlyMatchable = matchableRef.current,
      format = formatRef.current
    ) => {
      const seq = ++requestSeq.current
      loadingRef.current = true
      setLoading(true)
      setError('')
      setMoreError('')
      setLoadingMore(false)
      loadingMoreRef.current = false
      try {
        const data = await Api.listAnnouncements({
          status: status === 'all' ? undefined : status,
          visibility: source,
          content_format: format || undefined,
          sort: sort === 'default' ? undefined : sort,
          matchable: onlyMatchable ? 1 : undefined,
          page: 1,
          page_size: PAGE_SIZE
        })
        if (seq !== requestSeq.current) return
        const nextItems = data.items || []
        const nextTotal = data.total || 0
        setItems(nextItems)
        setTotal(nextTotal)
        pageRef.current = 1
        setHasMoreValue(nextItems.length > 0 && nextItems.length < nextTotal)
      } catch (err) {
        if (seq !== requestSeq.current) return
        setItems([])
        setTotal(0)
        pageRef.current = 0
        setHasMoreValue(false)
        setError(errorMessage(err))
      } finally {
        if (seq === requestSeq.current) {
          loadingRef.current = false
          setLoading(false)
        }
      }
    },
    [setHasMoreValue]
  )

  const loadMore = useCallback(async () => {
    if (loadingRef.current || loadingMoreRef.current || !hasMoreRef.current) return
    const seq = requestSeq.current
    const nextPage = pageRef.current + 1
    loadingMoreRef.current = true
    setLoadingMore(true)
    setMoreError('')
    try {
      const data = await Api.listAnnouncements({
        status: statusRef.current === 'all' ? undefined : statusRef.current,
        visibility: sourceRef.current,
        content_format: formatRef.current || undefined,
        sort: sortRef.current === 'default' ? undefined : sortRef.current,
        matchable: matchableRef.current ? 1 : undefined,
        page: nextPage,
        page_size: PAGE_SIZE
      })
      if (seq !== requestSeq.current) return
      const nextItems = data.items || []
      const nextTotal = data.total || 0
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id))
        return [...prev, ...nextItems.filter((item) => !seen.has(item.id))]
      })
      setTotal(nextTotal)
      pageRef.current = nextPage
      setHasMoreValue(nextItems.length > 0 && nextPage * PAGE_SIZE < nextTotal)
    } catch (err) {
      if (seq === requestSeq.current) setMoreError(errorMessage(err))
    } finally {
      loadingMoreRef.current = false
      if (seq === requestSeq.current) setLoadingMore(false)
    }
  }, [setHasMoreValue])

  const refresh = useCallback(async () => {
    if (refreshingRef.current) return
    refreshingRef.current = true
    setRefreshing(true)
    await loadFirst()
    refreshingRef.current = false
    setRefreshing(false)
  }, [loadFirst])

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

  useEffect(() => {
    let active = true
    Api.meta()
      .then((meta) => {
        if (!active) return
        setContentFormats((meta.content_formats || []).filter((name) => name !== '全部'))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useDidShow(() => {
    syncTabBar(2)
    void loadFirst()
  })

  useDidHide(() => {
    setOpenFilter(null)
    setAccountOpen(false)
    setAnnouncementOpen(false)
  })

  usePullDownRefresh(async () => {
    await loadFirst()
    Taro.stopPullDownRefresh()
  })

  const toggleFilter = useCallback((name: 'status' | 'source' | 'format' | 'sort') => {
    setOpenFilter((current) => (current === name ? null : name))
  }, [])

  const chooseStatus = useCallback(
    (value: StatusFilter) => {
      setOpenFilter(null)
      if (value === statusRef.current) return
      statusRef.current = value
      setStatusFilter(value)
      void loadFirst(value, sourceRef.current, sortRef.current)
    },
    [loadFirst]
  )

  const chooseSource = useCallback(
    (value: SourceFilter) => {
      setOpenFilter(null)
      if (value === sourceRef.current) return
      sourceRef.current = value
      setSourceFilter(value)
      void loadFirst(statusRef.current, value, sortRef.current)
    },
    [loadFirst]
  )

  const chooseContentFormat = useCallback(
    (value: string) => {
      setOpenFilter(null)
      if (value === formatRef.current) return
      formatRef.current = value
      setFormatFilter(value)
      void loadFirst()
    },
    [loadFirst]
  )

  const chooseSort = useCallback(
    (value: SortFilter) => {
      setOpenFilter(null)
      if (value === sortRef.current) return
      sortRef.current = value
      setSortFilter(value)
      void loadFirst(statusRef.current, sourceRef.current, value)
    },
    [loadFirst]
  )

  const toggleMatchable = useCallback(
    (value: boolean) => {
      matchableRef.current = value
      setMatchable(value)
      setOpenFilter(null)
      void loadFirst(statusRef.current, sourceRef.current, sortRef.current, value)
    },
    [loadFirst]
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
        await loadFirst()
      } catch (err) {
        Taro.showToast({ title: errorMessage(err), icon: 'none' }).catch(() => {})
      } finally {
        completingRef.current = false
      }
    },
    [loadFirst]
  )

  const openImport = useCallback(() => setAnnouncementOpen(true), [])

  const handleImported = useCallback(() => {
    statusRef.current = 'unregistered'
    setStatusFilter('unregistered')
    sourceRef.current = 'private'
    setSourceFilter('private')
    void loadFirst('unregistered', 'private', sortRef.current, matchableRef.current)
  }, [loadFirst])

  const statusLabel = STATUS_FILTERS.find((item) => item.value === statusFilter)?.label || ''
  const sourceLabel = SOURCE_FILTERS.find((item) => item.value === sourceFilter)?.label || ''
  const sortLabel = SORT_FILTERS.find((item) => item.value === sortFilter)?.label || ''
  const formatOptions = [
    { value: '', label: '全部' },
    ...contentFormats.map((name) => ({ value: name, label: name }))
  ]
  const emptyTitle = matchable
    ? '当前筛选下没有可报名账号的通告'
    : formatFilter
      ? `没有内容形式为「${formatFilter}」的通告`
      : statusFilter === 'unregistered'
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

        <View className='announcement__filter-item'>
          <View
            className={`announcement__select${openFilter === 'format' ? ' announcement__select--open' : ''}`}
            onClick={() => toggleFilter('format')}
          >
            <Text className='announcement__select-label'>内容形式</Text>
            <Text className='announcement__select-value'>{formatFilter || '全部'}</Text>
            <Text className='announcement__select-arrow'>
              {openFilter === 'format' ? '▴' : '▾'}
            </Text>
          </View>
          {openFilter === 'format' ? (
            <View className='announcement__dropdown'>
              {formatOptions.map((option) => (
                <View
                  className={`announcement__dropdown-item${
                    option.value === formatFilter ? ' announcement__dropdown-item--active' : ''
                  }`}
                  key={option.value || 'all'}
                  onClick={() => chooseContentFormat(option.value)}
                >
                  <Text>{option.label}</Text>
                  {option.value === formatFilter ? (
                    <Text className='announcement__dropdown-check'>✓</Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <View className='announcement__filter-item'>
          <View
            className={`announcement__select${openFilter === 'sort' ? ' announcement__select--open' : ''}`}
            onClick={() => toggleFilter('sort')}
          >
            <Text className='announcement__select-label'>排序</Text>
            <Text className='announcement__select-value'>{sortLabel}</Text>
            <Text className='announcement__select-arrow'>
              {openFilter === 'sort' ? '▴' : '▾'}
            </Text>
          </View>
          {openFilter === 'sort' ? (
            <View className='announcement__dropdown'>
              {SORT_FILTERS.map((option) => (
                <View
                  className={`announcement__dropdown-item${
                    option.value === sortFilter ? ' announcement__dropdown-item--active' : ''
                  }`}
                  key={option.value}
                  onClick={() => chooseSort(option.value)}
                >
                  <Text>{option.label}</Text>
                  {option.value === sortFilter ? (
                    <Text className='announcement__dropdown-check'>✓</Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </View>

      <View className='announcement__matchable'>
        <View className='announcement__matchable-text'>
          <Text className='announcement__matchable-title'>只看有匹配账号</Text>
          <Text className='announcement__matchable-desc'>按粉丝、受众、城市等级匹配</Text>
        </View>
        <Switch
          checked={matchable}
          color='#0b4f9e'
          onChange={(event) => toggleMatchable(event.detail.value)}
        />
      </View>

      <ScrollView
        key={`${statusFilter}-${sourceFilter}-${formatFilter || 'all'}-${sortFilter}-${matchable ? 'matchable' : 'all'}`}
        scrollY
        className='announcement__scroll'
        refresherEnabled
        refresherTriggered={refreshing}
        onRefresherRefresh={refresh}
        lowerThreshold={120}
        onScrollToLower={loadMore}
      >
        <View className='announcement__scroll-inner'>
          {loading ? <View className='announcement__state'>正在加载通告…</View> : null}

          {!loading && error ? (
            <View className='announcement__state announcement__state--error'>
              <Text>{error}</Text>
              <View className='announcement__retry' onClick={() => void loadFirst()}>
                重新加载
              </View>
            </View>
          ) : null}

          {!loading && !error && items.length === 0 ? (
            <View className='empty-card'>
              <Text className='empty-card__title'>{emptyTitle}</Text>
              <Text className='empty-card__desc'>
                {matchable
                  ? '关闭开关可以查看全部通告，或先到账号池导入账号。'
                  : sourceFilter === 'private'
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

          {!loading && !error && items.length > 0 ? (
            <View className='announcement__more'>
              {loadingMore ? (
                <Text>正在加载更多…</Text>
              ) : moreError ? (
                <View className='announcement__more-retry' onClick={() => void loadMore()}>
                  加载失败，点击重试
                </View>
              ) : !hasMore ? (
                <Text>没有更多了</Text>
              ) : (
                <Text>上拉加载更多</Text>
              )}
            </View>
          ) : null}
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
