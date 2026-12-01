import { Component } from 'react'
import Taro from '@tarojs/taro'

import TabBarView, { TABS } from '../components/TabBarView'
import { chooseImportTarget } from '../utils/importMenu'

type State = {
  selected: number
}

export default class CustomTabBar extends Component<{}, State> {
  state: State = {
    selected: 0
  }

  componentDidMount() {
    this.syncFromRoute()
  }

  syncFromRoute = () => {
    try {
      const pages = Taro.getCurrentPages()
      const route = (pages[pages.length - 1]?.route || '').replace(/^\/+/, '')
      const index = TABS.findIndex((tab) => tab.pagePath.replace(/^\/+/, '') === route)
      if (index >= 0) this.setSelected(index)
    } catch {
      // ignore
    }
  }

  setSelected = (selected: number) => {
    this.setState({ selected })
  }

  switchTab = (index: number, url: string) => {
    this.setSelected(index)
    Taro.switchTab({ url }).catch(() => {})
  }

  openImport = async () => {
    const target = await chooseImportTarget()
    if (!target) return
    Taro.eventCenter.trigger('assistant:open-import', target)
  }

  render() {
    return (
      <TabBarView
        selected={this.state.selected}
        onSwitch={this.switchTab}
        onPlus={this.openImport}
      />
    )
  }
}
