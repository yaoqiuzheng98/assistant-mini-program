import { Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { TAB_ICONS, type TabIconKey } from './icons'
import './index.scss'

export type TabItem = {
  pagePath: string
  text: string
  icon: TabIconKey
}

export const TABS: TabItem[] = [
  { pagePath: '/pages/schedule/index', text: '日程', icon: 'schedule' },
  { pagePath: '/pages/accounts/index', text: '账号池', icon: 'accounts' },
  { pagePath: '/pages/announcement/index', text: '通告池', icon: 'announcement' }
]

type Props = {
  selected: number
  onSwitch: (index: number, pagePath: string) => void
  onPlus: () => void
}

function TabIcon({ type, active }: { type: TabIconKey; active: boolean }) {
  return (
    <View
      style={{
        width: Taro.pxTransform(66),
        height: Taro.pxTransform(66),
        backgroundImage: `url("${TAB_ICONS[type]}")`,
        backgroundSize: 'contain',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        opacity: active ? 1 : 0.55
      }}
    />
  )
}

export default function TabBarView({ selected, onSwitch, onPlus }: Props) {
  return (
    <View className='custom-tab-bar'>
      <View className='custom-tab-bar__items'>
        {TABS.map((tab, index) => {
          const active = selected === index
          return (
            <View
              className={`custom-tab-bar__item${active ? ' custom-tab-bar__item--active' : ''}`}
              key={tab.pagePath}
              onClick={() => onSwitch(index, tab.pagePath)}
            >
              <TabIcon type={tab.icon} active={active} />
              <Text className='custom-tab-bar__text'>{tab.text}</Text>
            </View>
          )
        })}
      </View>

      <View className='custom-tab-bar__plus' onClick={onPlus}>
        <View className='custom-tab-bar__plus-line custom-tab-bar__plus-line--h' />
        <View className='custom-tab-bar__plus-line custom-tab-bar__plus-line--v' />
      </View>
    </View>
  )
}
