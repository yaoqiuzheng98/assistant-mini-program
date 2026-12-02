import { memo, useEffect, useRef, useState } from 'react'
import { ScrollView, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'

import Avatar from '../Avatar'
import { mediaURL, type Account } from '../../utils/api'
import { formatFans } from '../../utils/format'
import { formatShanghaiDateTime } from '../../utils/datetime'

const DELETE_ACTION_RPX = 150
const PAGE_SIDE_RPX = 64

function windowWidthPx(): number {
  try {
    const info = Taro.getWindowInfo()
    if (info?.windowWidth) return info.windowWidth
  } catch {
    // 旧基础库没有 getWindowInfo 时按 375 宽度估算。
  }
  return 375
}

function rpxToPx(value: number): number {
  return (value * windowWidthPx()) / 750
}

const WINDOW_WIDTH = windowWidthPx()
const ACTION_WIDTH = rpxToPx(DELETE_ACTION_RPX)
const CARD_WIDTH = Math.max(0, WINDOW_WIDTH - rpxToPx(PAGE_SIDE_RPX))
// 卡片比可视区域多出几像素压住删除按钮，避免右侧露出红线。
const SEAM_OVERLAP = 4
const CARD_BOX_WIDTH = CARD_WIDTH + SEAM_OVERLAP
const OPEN_OFFSET = ACTION_WIDTH + SEAM_OVERLAP

type Props = {
  account: Account
  open: boolean
  syncRunning: boolean
  syncingThis: boolean
  deleting: boolean
  deleteDisabled: boolean
  onStart: (id: string) => void
  onOpen: (id: string) => void
  onClose: () => void
  onDetail: (id: string) => void
  onSync: (id: string) => void
  onDelete: (account: Account) => void
}

type BodyProps = {
  account: Account
  syncRunning: boolean
  syncingThis: boolean
  onSync: (id: string) => void
}

const AccountCardBody = memo(function AccountCardBody({
  account,
  syncRunning,
  syncingThis,
  onSync
}: BodyProps) {
  return (
    <>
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
          {account.category ? (
            <Text className='account-card__tag'>{account.category}</Text>
          ) : null}
          <Text className='account-card__tag'>粉丝 {formatFans(account.fans)}</Text>
          {account.audience ? (
            <Text className='account-card__tag'>{account.audience}</Text>
          ) : null}
          {account.city_tier ? (
            <Text className='account-card__tag'>{account.city_tier}</Text>
          ) : null}
        </View>

        <View className='account-card__footer'>
          <Text className='account-card__synced'>
            上次同步：{formatShanghaiDateTime(account.last_synced_at) || '未同步'}
          </Text>
          <View
            className={`account-card__sync${
              syncRunning ? ' account-card__sync--disabled' : ''
            }`}
            onClick={(event) => {
              event.stopPropagation()
              if (!syncRunning) onSync(account.id)
            }}
          >
            {syncingThis ? (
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
    </>
  )
})

function AccountCard({
  account,
  open,
  syncRunning,
  syncingThis,
  deleting,
  deleteDisabled,
  onStart,
  onOpen,
  onClose,
  onDetail,
  onSync,
  onDelete
}: Props) {
  const [scrollLeft, setScrollLeft] = useState(open ? OPEN_OFFSET : 0)
  const scrollLeftRef = useRef(open ? OPEN_OFFSET : 0)
  const lastScrollAtRef = useRef(0)
  const snapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const snapAnimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const snappingRef = useRef(false)

  function scrollTo(target: number) {
    if (Math.abs(scrollLeftRef.current - target) < 0.5) return
    snappingRef.current = true
    scrollLeftRef.current = target
    setScrollLeft(target)
    if (snapAnimTimerRef.current) clearTimeout(snapAnimTimerRef.current)
    snapAnimTimerRef.current = setTimeout(() => {
      snapAnimTimerRef.current = null
      snappingRef.current = false
    }, 80)
  }

  useEffect(() => {
    scrollTo(open ? OPEN_OFFSET : 0)
    // scrollTo 只依赖 ref 和 setState，不需要进入依赖数组。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    return () => {
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current)
      if (snapAnimTimerRef.current) clearTimeout(snapAnimTimerRef.current)
    }
  }, [])

  function handleTouchStart() {
    if (snapAnimTimerRef.current) {
      clearTimeout(snapAnimTimerRef.current)
      snapAnimTimerRef.current = null
    }
    snappingRef.current = false
    onStart(account.id)
  }

  function snap() {
    const nextOpen = scrollLeftRef.current > OPEN_OFFSET / 2
    scrollTo(nextOpen ? OPEN_OFFSET : 0)
    if (nextOpen) onOpen(account.id)
    else onClose()
  }

  function handleScroll(left: number) {
    if (Math.abs(left - scrollLeftRef.current) > 0.5) {
      lastScrollAtRef.current = Date.now()
    }
    scrollLeftRef.current = left
    if (snappingRef.current) return

    if (snapTimerRef.current) clearTimeout(snapTimerRef.current)
    snapTimerRef.current = setTimeout(() => {
      snapTimerRef.current = null
      snap()
    }, 140)
  }

  function handleClick() {
    if (Date.now() - lastScrollAtRef.current < 250) return
    if (scrollLeftRef.current > OPEN_OFFSET / 2) {
      scrollTo(0)
      onClose()
      return
    }
    onDetail(account.id)
  }

  return (
    <View className='account-swipe' id={`account-${account.id}`}>
      <ScrollView
        scrollX
        enhanced
        enableFlex
        showScrollbar={false}
        scrollLeft={scrollLeft}
        className='account-swipe__scroller'
        onTouchStart={handleTouchStart}
        onScroll={(event) => handleScroll(event.detail.scrollLeft)}
      >
        <View
          className='account-swipe__track'
          style={{ width: `${CARD_BOX_WIDTH + ACTION_WIDTH}px` }}
        >
          <View
            className='account-card'
            style={{ width: `${CARD_BOX_WIDTH}px` }}
            hoverClass='account-card--active'
            hoverStayTime={80}
            onClick={handleClick}
          >
            <AccountCardBody
              account={account}
              syncRunning={syncRunning}
              syncingThis={syncingThis}
              onSync={onSync}
            />
          </View>

          <View
            className={`account-swipe__action${
              deleteDisabled ? ' account-swipe__action--disabled' : ''
            }`}
            style={{ width: `${ACTION_WIDTH}px` }}
            hoverClass='account-swipe__action--pressed'
            hoverStayTime={60}
            onClick={(event) => {
              event.stopPropagation()
              if (!deleteDisabled) onDelete(account)
            }}
          >
            {deleting ? '删除中…' : '删除'}
          </View>
        </View>
      </ScrollView>
    </View>
  )
}

export default memo(AccountCard)
