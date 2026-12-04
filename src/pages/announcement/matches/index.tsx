import { useEffect, useState } from 'react'
import { Input, Picker, Text, View } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'

import Avatar from '../../../components/Avatar'
import ContactModal from '../../../components/ContactModal'
import PageHeader from '../../../components/PageHeader'
import { usePageShare } from '../../../utils/share'
import {
  Api,
  mediaURL,
  type Announcement,
  type MatchAccount,
  type RegistrationSchedule
} from '../../../utils/api'
import {
  announcementStatusLabel,
  announcementThresholdText,
  formatFans,
  normalizeAnnouncementStatus
} from '../../../utils/announcement'
import {
  formatShanghaiDateTime,
  formatShanghaiTime,
  shanghaiDateKey,
  shanghaiDateTimeISO,
  shanghaiHour,
  shanghaiNowParts
} from '../../../utils/datetime'
import './index.scss'

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : '请求失败'
}

// 微信原生“是否跳转”弹窗点取消也会走 fail，不能当作跳转失败。
function isMiniProgramCancel(err: unknown): boolean {
  if (!err) return false
  const value = err as { errMsg?: string; message?: string }
  const message = value.errMsg || value.message || String(err)
  return /cancel/i.test(message)
}

export default function AnnouncementMatches() {
  usePageShare(() => (announcement?.title ? `${announcement.title} - 匹配账号` : '匹配账号'))

  const router = useRouter()
  const id = router.params.id || ''

  const [announcement, setAnnouncement] = useState<Announcement | null>(null)
  const [pageLoading, setPageLoading] = useState(true)
  const [pageError, setPageError] = useState('')

  const [items, setItems] = useState<MatchAccount[]>([])
  const [total, setTotal] = useState(0)
  const [matchesLoading, setMatchesLoading] = useState(true)
  const [matchesError, setMatchesError] = useState('')

  const [schedules, setSchedules] = useState<RegistrationSchedule[]>([])
  const [slotLoading, setSlotLoading] = useState(true)
  const [slotError, setSlotError] = useState('')

  const [regDate, setRegDate] = useState('')
  const [regTime, setRegTime] = useState('')
  const [registerTarget, setRegisterTarget] = useState<MatchAccount | null>(null)
  const [regAddress, setRegAddress] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)
  const [contactMode, setContactMode] = useState<'consult' | 'apply'>('consult')
  const [applyLoading, setApplyLoading] = useState(false)

  useEffect(() => {
    const now = shanghaiNowParts()
    setRegDate(now.date)
    setRegTime(now.time)
    void loadAnnouncement()
    void loadMatches()
    void loadSchedules()
  }, [id])

  async function loadAnnouncement() {
    if (!id) {
      setPageLoading(false)
      setPageError('缺少通告 ID')
      return
    }

    setPageLoading(true)
    setPageError('')
    try {
      const data = await Api.getAnnouncement(id)
      setAnnouncement(data)
    } catch (err) {
      setAnnouncement(null)
      setPageError(errorMessage(err))
    } finally {
      setPageLoading(false)
    }
  }

  async function loadMatches() {
    if (!id) {
      setMatchesLoading(false)
      setMatchesError('缺少通告 ID')
      return
    }

    setMatchesLoading(true)
    setMatchesError('')
    try {
      const data = await Api.matchAnnouncement(id)
      setItems(data.items || [])
      setTotal(data.total || 0)
    } catch (err) {
      setItems([])
      setTotal(0)
      setMatchesError(errorMessage(err))
    } finally {
      setMatchesLoading(false)
    }
  }

  async function loadSchedules() {
    setSlotLoading(true)
    setSlotError('')
    try {
      const data = await Api.listRegistrationSchedules()
      setSchedules(data.items || [])
    } catch (err) {
      setSlotError(errorMessage(err))
    } finally {
      setSlotLoading(false)
    }
  }

  async function goApply() {
    if (!id || applyLoading) return
    setApplyLoading(true)
    try {
      const link = await Api.getAnnouncementApplyLink(id)
      if (link.available && link.appid) {
        try {
          if (link.short_link) {
            await Taro.navigateToMiniProgram({
              appId: link.appid,
              shortLink: link.short_link
            })
          } else if (link.path) {
            await Taro.navigateToMiniProgram({
              appId: link.appid,
              path: link.path
            })
          } else {
            throw new Error('报名跳转参数缺失')
          }
          return
        } catch (err) {
          if (isMiniProgramCancel(err)) return
          // 目标小程序不可用时回退到客服二维码
        }
      }
      setContactMode('apply')
      setContactOpen(true)
    } catch {
      setContactMode('apply')
      setContactOpen(true)
    } finally {
      setApplyLoading(false)
    }
  }

  function openRegisterForm(account: MatchAccount) {
    setRegisterTarget(account)
    setRegAddress('')
  }

  function closeRegisterForm() {
    if (submitting) return
    setRegisterTarget(null)
  }

  async function submitRegistration() {
    if (!announcement || !registerTarget || submitting) return

    const address = regAddress.trim()
    if (!address) {
      Taro.showToast({ title: '请输入地址', icon: 'none' }).catch(() => {})
      return
    }

    const scheduledAt = shanghaiDateTimeISO(regDate, regTime)
    if (!scheduledAt) {
      Taro.showToast({ title: '日期时间无效', icon: 'none' }).catch(() => {})
      return
    }

    const announcementID = announcement.id
    const target = registerTarget
    setSubmitting(true)
    try {
      await Api.registerAnnouncementAccount(announcementID, target.id, scheduledAt, address)
      setItems((prev) =>
        prev.map((item) =>
          item.id === target.id
            ? {
                ...item,
                registered: true,
                registration_status: 'registered',
                scheduled_at: scheduledAt,
                address
              }
            : item
        )
      )
      setSchedules((prev) => {
        if (
          prev.some(
            (item) =>
              item.announcement_id === announcementID && item.account_id === target.id
          )
        ) {
          return prev
        }
        return [
          ...prev,
          {
            announcement_id: announcementID,
            announcement_title: announcement.title,
            brand: announcement.brand,
            account_id: target.id,
            account_name: target.name,
            account_red_id: target.red_id,
            account_avatar: target.avatar,
            scheduled_at: scheduledAt,
            address,
            status: 'registered'
          }
        ]
      })
      setAnnouncement((prev) => (prev ? { ...prev, status: 'registered' } : prev))
      setRegisterTarget(null)
      Taro.showToast({ title: '已标记报名', icon: 'success' }).catch(() => {})
    } catch (err) {
      Taro.showToast({ title: errorMessage(err), icon: 'none' }).catch(() => {})
    } finally {
      setSubmitting(false)
    }
  }

  const status = normalizeAnnouncementStatus(announcement?.status)
  const slotItems = schedules
    .filter(
      (item) =>
        shanghaiDateKey(item.scheduled_at) === regDate &&
        shanghaiHour(item.scheduled_at) >= 0
    )
    .sort(
      (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
    )

  return (
    <View className='page match-page'>
      <PageHeader title='匹配账号' back center={matchesLoading ? '' : `共${total}个`} />

      {pageLoading ? <View className='match-page__state'>正在加载通告…</View> : null}

      {!pageLoading && pageError ? (
        <View className='match-page__state match-page__state--error'>
          <Text>{pageError}</Text>
          <View className='match-page__retry' onClick={() => void loadAnnouncement()}>
            重新加载
          </View>
        </View>
      ) : null}

      {!pageLoading && !pageError && announcement ? (
        <>
          <View
            className='match-page__contact'
            onClick={() => {
              setContactMode('consult')
              setContactOpen(true)
            }}
          >
            <Text className='match-page__contact-badge'>报名咨询</Text>
            <Text className='match-page__contact-text'>扫码添加，沟通报名方式</Text>
            <Text className='match-page__contact-arrow'>›</Text>
          </View>

          <View className='match-page__hero'>
            <View className='match-page__hero-top'>
              <Text className='match-page__title'>{announcement.title || '未命名通告'}</Text>
              <Text className={`match-page__badge match-page__badge--${status}`}>
                {announcementStatusLabel(status)}
              </Text>
            </View>

            <View className='match-page__meta'>
              {announcement.brand ? (
                <Text className='match-page__brand'>{announcement.brand}</Text>
              ) : null}
              {announcement.product ? <Text>{announcement.product}</Text> : null}
              {announcement.budget ? <Text>预算 {announcement.budget}</Text> : null}
              {announcement.deadline ? <Text>截止 {announcement.deadline}</Text> : null}
            </View>

            <View className='match-page__threshold'>
              <Text className='match-page__threshold-label'>报名门槛</Text>
              <Text className='match-page__threshold-text'>
                {announcementThresholdText(announcement)}
              </Text>
            </View>

            <View
              className={`match-page__apply${
                applyLoading ? ' match-page__apply--loading' : ''
              }`}
              onClick={() => {
                if (!applyLoading) void goApply()
              }}
            >
              {applyLoading ? '获取报名方式…' : '去报名'}
            </View>
          </View>

          <View className='match-page__card'>
            <View className='match-page__card-head'>
              <Text className='match-page__card-title'>选择报名时间</Text>
            </View>
            <View className='match-page__picker-row'>
              <Picker
                mode='date'
                value={regDate}
                onChange={(e) => setRegDate(e.detail.value)}
              >
                <View className='match-page__picker'>{regDate}</View>
              </Picker>
              <Picker
                mode='time'
                value={regTime}
                onChange={(e) => setRegTime(e.detail.value)}
              >
                <View className='match-page__picker'>{regTime}</View>
              </Picker>
            </View>
          </View>

          <View className='match-page__card'>
            <View className='match-page__card-head'>
              <Text className='match-page__card-title'>当天已报名</Text>
              <Text className='match-page__card-summary'>
                {regDate} · {slotLoading ? '查询中' : `${slotItems.length} 个`}
              </Text>
            </View>

            {slotLoading ? (
              <Text className='match-page__slot-note'>正在查询当天报名情况…</Text>
            ) : null}
            {!slotLoading && slotError ? (
              <Text className='match-page__slot-note match-page__slot-note--error'>
                当天报名情况加载失败
                <Text
                  className='match-page__slot-retry'
                  onClick={() => void loadSchedules()}
                >
                  重试
                </Text>
              </Text>
            ) : null}
            {!slotLoading && !slotError && slotItems.length === 0 ? (
              <Text className='match-page__slot-note'>当天暂无报名</Text>
            ) : null}
            {!slotLoading && !slotError && slotItems.length > 0
              ? slotItems.map((item) => (
                  <View
                    className='match-page__slot-item'
                    key={`${item.announcement_id}-${item.account_id}-${item.scheduled_at}`}
                  >
                    <Text className='match-page__slot-time'>
                      {formatShanghaiTime(item.scheduled_at)}
                    </Text>
                    <Avatar
                      className='match-page__slot-avatar'
                      src={mediaURL(item.account_avatar)}
                      name={item.account_name}
                    />
                    <Text className='match-page__slot-account'>{item.account_name}</Text>
                    <Text className='match-page__slot-announcement'>
                      {item.announcement_title || '未命名通告'}
                    </Text>
                  </View>
                ))
              : null}
          </View>

          <View className='match-page__list-head'>
            <Text className='match-page__list-title'>符合报名门槛的账号</Text>
            <Text className='match-page__list-count'>共 {total} 个</Text>
          </View>

          {matchesLoading ? (
            <View className='match-page__loading'>
              <View className='match-page__spinner' />
              <Text className='match-page__loading-text'>正在匹配账号…</Text>
            </View>
          ) : null}

          {!matchesLoading && matchesError ? (
            <View className='match-page__state match-page__state--error'>
              <Text>{matchesError}</Text>
              <View className='match-page__retry' onClick={() => void loadMatches()}>
                重新匹配
              </View>
            </View>
          ) : null}

          {!matchesLoading && !matchesError && items.length === 0 ? (
            <View className='match-page__empty'>
              <Text className='match-page__empty-title'>没有符合条件的账号</Text>
              <Text className='match-page__empty-desc'>
                先到账号池补充账号，或放宽通告的粉丝门槛。
              </Text>
            </View>
          ) : null}

          {!matchesLoading && !matchesError && items.length > 0 ? (
            <View className='match-page__accounts'>
              {items.map((account) => (
                <View className='match-account' key={account.id}>
                  <Avatar
                    className='match-account__avatar'
                    src={mediaURL(account.avatar)}
                    name={account.name}
                  />

                  <View className='match-account__main'>
                    <View className='match-account__top'>
                      <Text className='match-account__name'>{account.name || '未命名'}</Text>
                      <Text className='match-account__fans'>
                        {formatFans(account.fans)} 粉丝
                      </Text>
                    </View>

                    <Text className='match-account__redid'>小红书号 {account.red_id}</Text>

                    <View className='match-account__meta'>
                      {account.category ? (
                        <Text className='match-account__meta-item'>{account.category}</Text>
                      ) : null}
                      {account.audience ? (
                        <Text className='match-account__meta-item'>{account.audience}</Text>
                      ) : null}
                      {account.city_tier ? (
                        <Text className='match-account__meta-item'>{account.city_tier}</Text>
                      ) : null}
                    </View>

                    {account.registered && (account.scheduled_at || account.address) ? (
                      <Text className='match-account__registered-info'>
                        {[formatShanghaiDateTime(account.scheduled_at), account.address]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    ) : null}
                  </View>

                  <View className='match-account__action'>
                    {account.registered ? (
                      <Text className='match-account__registered'>
                        {account.registration_status === 'completed' ? '已完成' : '已报名'}
                      </Text>
                    ) : (
                      <View
                        className='match-account__register'
                        onClick={() => openRegisterForm(account)}
                      >
                        标记报名
                      </View>
                    )}
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </>
      ) : null}

      {registerTarget && announcement ? (
        <View
          className='register-modal'
          catchMove
          onClick={(e) => {
            e.stopPropagation()
            closeRegisterForm()
          }}
        >
          <View className='register-dialog' onClick={(e) => e.stopPropagation()}>
            <View className='register-dialog__head'>
              <Text className='register-dialog__title'>标记已报名</Text>
              <View className='register-dialog__close' onClick={closeRegisterForm}>
                ×
              </View>
            </View>
            <Text className='register-dialog__subtitle'>
              {announcement.title || '未命名通告'}
            </Text>

            <View className='register-form'>
              <View className='register-form__account'>
                <Avatar
                  className='register-form__avatar'
                  src={mediaURL(registerTarget.avatar)}
                  name={registerTarget.name}
                />
                <View className='register-form__account-main'>
                  <Text className='register-form__account-name'>
                    {registerTarget.name || '未命名'}
                  </Text>
                  <Text className='register-form__account-redid'>
                    小红书号 {registerTarget.red_id}
                  </Text>
                </View>
              </View>

              <View className='register-form__schedule'>
                <Text className='register-form__schedule-label'>报名时间</Text>
                <Text className='register-form__schedule-value'>
                  {regDate} {regTime}
                </Text>
              </View>

              <View className='register-form__field'>
                <Text className='register-form__label'>地址</Text>
                <Input
                  className='register-form__input'
                  value={regAddress}
                  maxlength={200}
                  placeholder='请输入活动地址'
                  onInput={(e) => setRegAddress(e.detail.value)}
                />
              </View>

              <Text className='register-form__tip'>确认后将该账号标记为已报名</Text>

              <View className='register-form__footer'>
                <View
                  className='register-form__cancel'
                  onClick={() => {
                    if (!submitting) closeRegisterForm()
                  }}
                >
                  取消
                </View>
                <View
                  className={`register-form__confirm${
                    submitting ? ' register-form__confirm--disabled' : ''
                  }`}
                  onClick={() => {
                    if (!submitting) void submitRegistration()
                  }}
                >
                  {submitting ? '提交中…' : '确认标记'}
                </View>
              </View>
            </View>
          </View>
        </View>
      ) : null}

      <ContactModal open={contactOpen} variant={contactMode} onClose={() => setContactOpen(false)} />
    </View>
  )
}
