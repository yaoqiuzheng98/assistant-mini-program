import Taro from '@tarojs/taro'

type TabBarInstance = {
  setSelected?: (index: number) => void
}

export function syncTabBar(selected: number) {
  const run = () => {
    try {
      const page = Taro.getCurrentInstance().page
      const tabBar = (Taro as any).getTabBar?.(page) as TabBarInstance | undefined
      tabBar?.setSelected?.(selected)
    } catch {
      // ignore
    }
  }

  try {
    Taro.eventCenter.trigger('assistant:tabbar-sync', selected)
  } catch {
    // ignore
  }

  run()
  setTimeout(run, 50)
}
