import Taro from '@tarojs/taro'

export type ImportTarget = 'account' | 'announcement'

export async function chooseImportTarget(): Promise<ImportTarget | null> {
  try {
    const res = await Taro.showActionSheet({
      itemList: ['导入账号', '导入通告']
    })
    if (res.tapIndex === 0) return 'account'
    if (res.tapIndex === 1) return 'announcement'
    return null
  } catch {
    return null
  }
}
