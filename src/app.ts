import { PropsWithChildren } from 'react'
import { useLaunch } from '@tarojs/taro'

import { ensureLogin } from './utils/api'
import './app.scss'

function App({ children }: PropsWithChildren<any>) {
  useLaunch(() => {
    ensureLogin().catch((err) => {
      console.warn('登录失败', err)
    })
  })

  // children 是将要渲染的页面
  return children
}

export default App
