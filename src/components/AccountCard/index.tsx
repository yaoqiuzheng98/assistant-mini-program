import { memo, useEffect, useRef, useState } from 'react'
import { Text, View } from '@tarojs/components'
import type { ITouchEvent } from '@tarojs/components'
import Taro from '@tarojs/taro'

import Avatar from '../Avatar'
import { mediaURL, type Account } from '../../utils/api'
import { formatFans } from '../../utils/format'
import { formatShanghaiDateTime } from '../../utils/datetime'

const DELETE_ACTION_RPX = 150

function rpxToPx(value: number): number {
  try {
    const info = Taro.getWindowInfo()
    if (info?.windowWidth) return (value * info.windowWidth) / 750
  } catch {
    // 旧基础库没有 getWindowInfo 时按 375 宽度估算。
  }
  return value / 2
}

const DELETE_ACTION_WIDTH = rpxToPx(DELETE_ACTION_RPX)

type SwipeState = {
  startX: number
  startY: number
  baseOffset: number
  horizontal: boolean
  vertical: boolean
}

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
  const [offset, setOffset] = useState(open ? -DELETE_ACTION_WIDTH : 0)
  const [dragging, setDragging] = useState(false)
  const offsetRef = useRef(open ? -DELETE_ACTION_WIDTH : 0)
  const swipeRef = useRef<SwipeState | null>(null)
  const justSwipedRef = useRef(false)
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const next = open ? -DELETE_ACTION_WIDTH : 0
    offsetRef.current = next
    setOffset(next)
  }, [open])

  useEffect(() => {
    return () => {
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current)
    }
  }, [])

  function handleTouchStart(event: ITouchEvent) {
    const touch = event.touches[0]
    if (!touch) return
    onStart(account.id)
    const base = open ? -DELETE_ACTION_WIDTH : offsetRef.current
    offsetRef.current = base
    swipeRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      baseOffset: base,
      horizontal: false,
      vertical: false
    }
    setDragging(false)
    setOffset(base)
  }

  function handleTouchMove(event: ITouchEvent) {
    const state = swipeRef.current
    const touch = event.touches[0]
    if (!state || !touch) return

    const dx = touch.clientX - state.startX
    const dy = touch.clientY - state.startY
    if (!state.horizontal && !state.vertical) {
      if (Math.abs(dx) < 8) return
      if (Math.abs(dx) <= Math.abs(dy)) {
        state.vertical = true
        return
      }
      state.horizontal = true
      setDragging(true)
    }
    if (!state.horizontal) return

    const next = Math.max(-DELETE_ACTION_WIDTH, Math.min(0, state.baseOffset + dx))
    offsetRef.current = next
    setOffset(next)
  }

  function handleTouchEnd() {
    const state = swipeRef.current
    swipeRef.current = null
    setDragging(false)
    if (!state || !state.horizontal) return

    justSwipedRef.current = true
    if (clickTimerRef.current) clearTimeout(clickTimerRef.current)
    clickTimerRef.current = setTimeout(() => {
      clickTimerRef.current = null
      justSwipedRef.current = false
    }, 300)

    if (offsetRef.current <= -DELETE_ACTION_WIDTH / 2) {
      offsetRef.current = -DELETE_ACTION_WIDTH
      setOffset(-DELETE_ACTION_WIDTH)
      onOpen(account.id)
    } else {
      offsetRef.current = 0
      setOffset(0)
      onClose()
    }
  }

  function handleClick() {
    if (justSwipedRef.current) {
      justSwipedRef.current = false
      return
    }
    if (open) {
      onClose()
      return
    }
    onDetail(account.id)
  }

  return (
    <View className='account-swipe' id={`account-${account.id}`}>
      <View
        className={`account-swipe__action${
          deleteDisabled ? ' account-swipe__action--disabled' : ''
        }`}
        hoverClass='account-swipe__action--pressed'
        hoverStayTime={60}
        onClick={(event) => {
          event.stopPropagation()
          if (!deleteDisabled) onDelete(account)
        }}
      >
        {deleting ? '删除中…' : '删除'}
      </View>

      <View
        className='account-card'
        style={{
          transform: `translate3d(${offset}px, 0, 0)`,
          transition: dragging ? 'none' : 'transform 0.2s ease'
        }}
        catchMove={dragging}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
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
    </View>
  )
}

export default memo(AccountCard)
