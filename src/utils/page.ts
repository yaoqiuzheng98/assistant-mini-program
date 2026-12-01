import Taro from '@tarojs/taro'

/**
 * 全局导入事件只允许当前可见页面处理。
 * tab 页切换后旧页面仍然挂载，若不加判断，隐藏页会在后台打开模态框。
 */
function normalize(route: string): string {
  return route.replace(/^\/+/, '')
}

export function isCurrentPage(route: string): boolean {
  try {
    const pages = Taro.getCurrentPages()
    const current = pages[pages.length - 1]?.route || ''
    return normalize(current) === normalize(route)
  } catch {
    return false
  }
}
