import { useEffect, useRef, useState } from 'react'
import { ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidHide, useDidShow, usePullDownRefresh } from '@tarojs/taro'

import Avatar from '../../components/Avatar'
import H5TabBar from '../../components/H5TabBar'
import ImportAccountModal from '../../components/ImportAccountModal'
import ImportAnnouncementModal from '../../components/ImportAnnouncementModal'
import PageHeader from '../../components/PageHeader'
import type { ImportTarget } from '../../utils/importMenu'
import { isCurrentPage } from '../../utils/page'
import { usePageShare } from '../../utils/share'
import { syncTabBar } from '../../utils/tabbar'
import { Api, mediaURL, type Account, type AccountSyncJob } from '../../utils/api'
import { formatFans } from '../../utils/format'
import { formatShanghaiDateTime } from '../../utils/datetime'
import './index.scss'

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : '请求失败'
}

function syncSummary(job: AccountSyncJob): string {
  const lines: string[] = []
  if (job.succeeded > 0) lines.push(`同步成功：${job.succeeded} 个`)
  if (job.failed > 0) lines.push(`同步失败：${job.failed} 个`)
  if (job.skipped > 0) lines.push(`跳过当天已同步：${job.skipped} 个`)
  return lines.join('，')
}

export default function Accounts() {
  usePageShare('小红书账号池')

  const [accounts, setAccounts] = useState<Account[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [accountOpen, setAccountOpen] = useState(false)
  const [announcementOpen, setAnnouncementOpen] = useState(false)
  const [job, setJob] = useState<AccountSyncJob | null>(null)
  const [scrollTarget, setScrollTarget] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [deletingId, setDeletingId] = useState('')
  const [deleteRevealId, setDeleteRevealId] = useState('')
  const longPressAtRef = useRef(0)
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const finishedJob = useRef('')
  const pageVisible = useRef(true)
  const lastScrolledAccount = useRef('')

  useEffect(() => {
    // 只有一键同步（account_id 为空）才跟随滚动；单个同步当前卡片本来就可见。
    const currentID =
      job?.status === 'running' && !job.account_id ? job.current_account_id || '' : ''
    if (!currentID) {
      lastScrolledAccount.current = ''
      setScrollTarget('')
      return
    }
    if (currentID === lastScrolledAccount.current) return
    lastScrolledAccount.current = currentID
    setScrollTarget(`account-${currentID}`)
  }, [job?.status, job?.current_account_id, job?.account_id])

  useDidShow(() => {
    pageVisible.current = true
    syncTabBar(1)
    void loadAccounts()
    void loadSyncJob()
  })

  useDidHide(() => {
    pageVisible.current = false
    setAccountOpen(false)
    setAnnouncementOpen(false)
    stopPolling()
  })

  useEffect(() => {
    return () => stopPolling()
  }, [])

  useEffect(() => {
    const handler = (target: ImportTarget) => {
      if (!isCurrentPage('pages/accounts/index')) return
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
    await loadAccounts()
    Taro.stopPullDownRefresh()
  })

  async function refreshAccounts() {
    if (refreshing) return
    setRefreshing(true)
    await loadAccounts()
    setRefreshing(false)
  }

  async function loadAccounts() {
    try {
      setLoadError('')
      const data = await Api.listAccounts({ page: 1, page_size: 50 })
      setAccounts(data.items || [])
      setTotal(data.total || 0)
    } catch (err) {
      const msg = errorMessage(err)
      setLoadError(msg)
      if (accounts.length > 0) {
        Taro.showToast({ title: msg, icon: 'none' }).catch(() => {})
      }
    } finally {
      setLoading(false)
    }
  }

  function stopPolling() {
    if (pollTimer.current) {
      clearTimeout(pollTimer.current)
      pollTimer.current = null
    }
  }

  function schedulePoll() {
    stopPolling()
    if (!pageVisible.current) return
    pollTimer.current = setTimeout(() => {
      pollTimer.current = null
      void loadSyncJob(true)
    }, 400)
  }

  async function loadSyncJob(fromPoll = false) {
    try {
      const data = await Api.getAccountSyncJob()
      if (data.job?.status === 'running') {
        setJob(data.job)
        schedulePoll()
        return
      }
      setJob(null)
      if (fromPoll && data.job && data.job.id !== finishedJob.current) {
        finishedJob.current = data.job.id
        await loadAccounts()
        if (data.job.account_id) {
          const ok = data.job.succeeded === 1
          Taro.showToast({
            title: ok ? '同步成功' : '同步失败，请稍后重试',
            icon: ok ? 'success' : 'none'
          }).catch(() => {})
        } else {
          const content = syncSummary(data.job)
          if (content) {
            Taro.showToast({
              title: content,
              icon: 'none',
              duration: 3000
            }).catch(() => {})
          }
        }
      }
    } catch {
      if (fromPoll) schedulePoll()
    }
  }

  async function startSync(accountID?: string) {
    if (job?.status === 'running') {
      Taro.showToast({ title: '正在同步，请等待当前任务完成', icon: 'none' }).catch(() => {})
      return
    }
    try {
      const started = await Api.startAccountSync(accountID)
      finishedJob.current = ''
      setJob(started)
      schedulePoll()
    } catch (err) {
      Taro.showToast({ title: errorMessage(err), icon: 'none' }).catch(() => {})
      void loadSyncJob()
    }
  }

  async function deleteAccount(account: Account) {
    if (deletingId) return

    let confirmed = false
    try {
      const result = await Taro.showModal({
        title: '删除账号',
        content: `确认删除「${account.name || account.red_id}」？账号、历史日程和报名记录会一起删除，且不可恢复。`,
        confirmText: '删除',
        cancelText: '取消',
        confirmColor: '#c0392b'
      })
      confirmed = result.confirm
    } catch {
      return
    }
    if (!confirmed) return

    setDeletingId(account.id)
    try {
      await Api.deleteAccount(account.id)
      setAccounts((prev) => prev.filter((item) => item.id !== account.id))
      setTotal((prev) => Math.max(0, prev - 1))
      setDeleteRevealId('')
      Taro.showToast({ title: '已删除', icon: 'success' }).catch(() => {})
      await loadAccounts()
    } catch (err) {
      Taro.showToast({ title: errorMessage(err), icon: 'none' }).catch(() => {})
    } finally {
      setDeletingId('')
    }
  }

  function goDetail(id: string) {
    setDeleteRevealId('')
    Taro.navigateTo({ url: `/pages/account/detail/index?id=${encodeURIComponent(id)}` }).catch(() => {})
  }

  return (
    <View className='page accounts'>
      <PageHeader title='账号池' center={`共${total}条`} />

      <View className='accounts__sync-toolbar'>
        <View
          className={`accounts__sync-all pill-btn${
            job?.status === 'running' ? ' pill-btn--disabled' : ''
          }`}
          onClick={() => {
            if (job?.status !== 'running') void startSync()
          }}
        >
          {job?.status === 'running' ? (
            <>
              <View className='accounts__sync-spinner' />
              <Text>同步中…</Text>
            </>
          ) : (
            '一键同步'
          )}
        </View>
      </View>

      <ScrollView
        scrollY
        className='accounts__scroll'
        scrollIntoView={scrollTarget}
        scrollWithAnimation
        refresherEnabled
        refresherTriggered={refreshing}
        onRefresherRefresh={() => void refreshAccounts()}
      >
        <View className='accounts__scroll-inner'>
      {loading && accounts.length === 0 ? (
        <View className='accounts__state'>正在加载账号…</View>
      ) : null}

      {!loading && loadError && accounts.length === 0 ? (
        <View className='accounts__state accounts__state--error'>
          <Text>{loadError}</Text>
          <View className='accounts__retry' onClick={() => { setLoading(true); void loadAccounts() }}>
            重新加载
          </View>
        </View>
      ) : null}

      {!loading && !loadError && accounts.length === 0 ? (
        <View className='empty-card'>
          <Text className='empty-card__title'>还没有账号</Text>
          <Text className='empty-card__desc'>
            导入一个小红书号，开始管理账号、标签和投放备注。
          </Text>
          <View className='ghost-btn' onClick={() => setAccountOpen(true)}>
            导入第一个账号
          </View>
        </View>
      ) : null}

      <View className='accounts__list'>
        {accounts.map((account) => (
          <View
            className='account-card'
            id={`account-${account.id}`}
            key={account.id}
            hoverClass='account-card--active'
            hoverStayTime={80}
            onLongPress={() => {
              longPressAtRef.current = Date.now()
              setDeleteRevealId(account.id)
            }}
            onClick={() => {
              if (Date.now() - longPressAtRef.current < 500) {
                longPressAtRef.current = 0
                return
              }
              if (deleteRevealId === account.id) {
                setDeleteRevealId('')
                return
              }
              goDetail(account.id)
            }}
          >
            <Avatar
              className='account-card__avatar'
              src={mediaURL(account.avatar)}
              name={account.name}
            />

            <View className='account-card__body'>
              <View className='account-card__top'>
                <Text className='account-card__name'>{account.name || '未命名'}</Text>
              </View>

              <Text className='account-card__redid'>小红书号：{account.red_id}</Text>

              <View className='account-card__tags'>
                {account.category ? <Text className='account-card__tag'>{account.category}</Text> : null}
                <Text className='account-card__tag'>粉丝 {formatFans(account.fans)}</Text>
                {account.audience ? <Text className='account-card__tag'>{account.audience}</Text> : null}
                {account.city_tier ? <Text className='account-card__tag'>{account.city_tier}</Text> : null}
              </View>

              <View className='account-card__footer'>
                <Text className='account-card__synced'>
                  上次同步：{formatShanghaiDateTime(account.last_synced_at) || '未同步'}
                </Text>
                <View className='account-card__actions'>
                  {deleteRevealId === account.id ? (
                    <View
                      className={`account-card__delete${
                        job?.status === 'running' || deletingId !== ''
                          ? ' account-card__delete--disabled'
                          : ''
                      }`}
                      hoverClass='account-card__delete--pressed'
                      hoverStayTime={60}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (job?.status !== 'running' && !deletingId) void deleteAccount(account)
                      }}
                    >
                      {deletingId === account.id ? '删除中…' : '删除'}
                    </View>
                  ) : null}
                  <View
                    className={`account-card__sync${
                      job?.status === 'running' ? ' account-card__sync--disabled' : ''
                    }`}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (job?.status !== 'running') void startSync(account.id)
                    }}
                  >
                    {job?.status === 'running' && job.current_account_id === account.id ? (
                      <>
                        <View className='account-card__sync-spinner' />
                        <Text>同步中</Text>
                      </>
                    ) : (
                      '同步'
                    )}
                  </View>
                </View>
              </View>
            </View>
          </View>
        ))}
      </View>
        </View>
      </ScrollView>

      <H5TabBar />

      <ImportAccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        onImported={loadAccounts}
      />

      <ImportAnnouncementModal
        open={announcementOpen}
        onClose={() => setAnnouncementOpen(false)}
      />
    </View>
  )
}
