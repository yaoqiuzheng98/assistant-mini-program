import { memo, useEffect, useState } from 'react'
import Taro from '@tarojs/taro'

import TabBarView, { TABS } from '../TabBarView'
import { chooseImportTarget } from '../../utils/importMenu'
import { isH5 } from '../../utils/env'

function currentIndex(): number {
  try {
    const route = window.location.hash.replace(/^#\/?/, '')
    const index = TABS.findIndex((tab) => tab.pagePath.replace(/^\//, '') === route)
    return index >= 0 ? index : 0
  } catch {
    return 0
  }
}

function H5TabBar() {
  const [selected, setSelected] = useState(() => currentIndex())

  useEffect(() => {
    if (!isH5) return

    const sync = (index?: number) => {
      setSelected(typeof index === 'number' ? index : currentIndex())
    }
    sync()
    Taro.eventCenter.on('assistant:tabbar-sync', sync)
    return () => {
      Taro.eventCenter.off('assistant:tabbar-sync', sync)
    }
  }, [])

  if (!isH5) return null

  function switchTab(index: number, url: string) {
    setSelected(index)
    Taro.switchTab({ url }).catch(() => {})
  }

  async function openImport() {
    const target = await chooseImportTarget()
    if (!target) return
    Taro.eventCenter.trigger('assistant:open-import', target)
  }

  return (
    <TabBarView
      selected={selected}
      onSwitch={switchTab}
      onPlus={openImport}
    />
  )
}

export default memo(H5TabBar)
