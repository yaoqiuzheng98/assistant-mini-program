import Taro from '@tarojs/taro'

/** 运行端：weapp 需要额外避让右上角胶囊。 */
export const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP

/** H5 端需要页面内自绘 tabBar。 */
export const isH5 = process.env.TARO_ENV === 'h5'
