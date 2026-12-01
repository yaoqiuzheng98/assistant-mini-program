/// <reference types="@tarojs/taro" />

declare module '*.png'
declare module '*.gif'
declare module '*.jpg'
declare module '*.jpeg'
declare module '*.svg'
declare module '*.css'
declare module '*.less'
declare module '*.scss'
declare module '*.sass'
declare module '*.styl'

declare namespace NodeJS {
  interface ProcessEnv {
    /** NODE 内置环境变量，会影响最终构建产物 */
    NODE_ENV: 'development' | 'production'
    /** 当前构建平台 */
    TARO_ENV: 'weapp' | 'swan' | 'alipay' | 'h5' | 'rn' | 'tt' | 'qq' | 'jd' | 'harmony' | 'jdrn'
    /** 当前构建的小程序 appid */
    TARO_APP_ID: string
    /** 后端 API 根地址，例如 http://127.0.0.1:8080/api */
    TARO_APP_API_BASE: string
    /** H5 联调兜底 appid */
    TARO_APP_APPID: string
    /** 测试环境 Caddy Basic Auth，例如 Basic base64(user:pass)；仅测试包使用 */
    TARO_APP_BASIC_AUTH: string
  }
}
