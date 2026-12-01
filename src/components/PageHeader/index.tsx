import { memo, ReactNode } from 'react'
import { Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { isWeapp } from '../../utils/env'
import './index.scss'

type Props = {
  title: string
  subtitle?: string
  center?: string
  centerClickable?: boolean
  onCenterClick?: () => void
  action?: ReactNode
  back?: boolean
}

function navMetrics() {
  let statusBarHeight = 20
  let navBarHeight = 44

  try {
    const info = Taro.getWindowInfo()
    if (info && info.statusBarHeight) statusBarHeight = info.statusBarHeight
  } catch {
    // H5 或旧基础库没有 getWindowInfo，用默认值
  }

  try {
    const rect = Taro.getMenuButtonBoundingClientRect()
    if (rect && rect.height > 0) {
      navBarHeight = (rect.top - statusBarHeight) * 2 + rect.height
    }
  } catch {
    // H5 没有胶囊，保持默认高度
  }

  return { statusBarHeight, navBarHeight }
}

function PageHeader({
  title,
  subtitle,
  center,
  centerClickable = false,
  onCenterClick,
  action,
  back = false
}: Props) {
  const { statusBarHeight, navBarHeight } = navMetrics()

  return (
    <>
      <View className='page-header' style={{ paddingTop: `${statusBarHeight}px` }}>
        <View
          className={`page-header__bar${isWeapp ? ' page-header__bar--weapp' : ''}`}
          style={{ minHeight: `${navBarHeight}px` }}
        >
          {back ? (
            <View className='page-header__back' onClick={() => Taro.navigateBack().catch(() => {})}>
              <View className='page-header__chevron' />
            </View>
          ) : null}
          <View className='page-header__titles'>
            <Text className='page-header__title'>{title}</Text>
            {subtitle ? <Text className='page-header__subtitle'>{subtitle}</Text> : null}
          </View>
          {center ? (
            <Text
              className={`page-header__center${
                centerClickable ? ' page-header__center--clickable' : ''
              }`}
              onClick={centerClickable ? onCenterClick : undefined}
            >
              {center}
            </Text>
          ) : null}
          {action ? <View className='page-header__action'>{action}</View> : null}
        </View>
      </View>
      <View
        className='page-header__placeholder'
        style={{ height: `${statusBarHeight + navBarHeight}px` }}
      />
    </>
  )
}

export default memo(PageHeader)
