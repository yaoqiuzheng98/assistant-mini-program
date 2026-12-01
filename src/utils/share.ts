import Taro, { useDidShow, useShareAppMessage, useShareTimeline } from '@tarojs/taro'

import { isWeapp } from './env'

type TitleSource = string | (() => string)

function currentRouter() {
  try {
    return Taro.getCurrentInstance().router
  } catch {
    return null
  }
}

function queryString(params: Record<string, string | undefined>): string {
  const parts: string[] = []
  Object.entries(params).forEach(([key, value]) => {
    if (!value) return
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
  })
  return parts.join('&')
}

function sharePath(): string {
  const router = currentRouter()
  if (!router?.path) return ''
  const path = router.path.startsWith('/') ? router.path : `/${router.path}`
  const query = queryString(router.params || {})
  return query ? `${path}?${query}` : path
}

function shareQuery(): string {
  const router = currentRouter()
  return router ? queryString(router.params || {}) : ''
}

/**
 * 开启右上角「转发给朋友 / 分享到朋友圈 / 复制链接」。
 * 每个页面必须注册分享回调，否则微信菜单项会置灰。
 */
export function usePageShare(title: TitleSource = '小红书账号池') {
  const titleOf = () => (typeof title === 'function' ? title() : title)

  useDidShow(() => {
    if (!isWeapp) return
    try {
      Taro.showShareMenu({
        withShareTicket: true,
        showShareItems: ['shareAppMessage', 'shareTimeline']
      }).catch(() => {})
    } catch {
      // 低版本基础库或 H5 不支持时忽略
    }
  })

  useShareAppMessage(() => {
    const path = sharePath()
    return {
      title: titleOf(),
      ...(path ? { path } : {})
    }
  })

  useShareTimeline(() => ({
    title: titleOf(),
    query: shareQuery()
  }))
}
