import { useEffect, useState } from 'react'
import { Text, View } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'

import Avatar from '../../../components/Avatar'
import PageHeader from '../../../components/PageHeader'
import { usePageShare } from '../../../utils/share'
import { Api, mediaURL, type Account } from '../../../utils/api'
import { formatShanghaiDateTime } from '../../../utils/datetime'
import { formatFans } from '../../../utils/format'
import './index.scss'

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : '请求失败'
}

function statusLabel(status: string): string {
  if (status === 'paused') return '暂停'
  if (status === 'archived') return '已归档'
  return '正常'
}

function statusClass(status: string): string {
  if (status === 'paused') return ' account-detail__badge--paused'
  if (status === 'archived') return ' account-detail__badge--archived'
  return ' account-detail__badge--active'
}

export default function AccountDetail() {
  usePageShare(() => (item?.name ? `${item.name} - 账号详情` : '账号详情'))

  const router = useRouter()
  const id = router.params.id || ''
  const [item, setItem] = useState<Account | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    void loadAccount()
  }, [id])

  async function loadAccount() {
    if (!id) {
      setLoading(false)
      setError('缺少账号 ID')
      return
    }

    setLoading(true)
    setError('')
    try {
      const data = await Api.getAccount(id)
      setItem(data)
    } catch (err) {
      setItem(null)
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  function copy(text?: string) {
    if (!text) return
    Taro.setClipboardData({ data: text }).catch(() => {})
  }

  const tags = item
    ? (Array.from(
        new Set([item.category, item.audience, item.city_tier, ...(item.tags || [])])
      ).filter(Boolean) as string[])
    : []

  const rows = item
    ? [
        { label: '小红书号', value: item.red_id },
        { label: '用户 ID', value: item.user_id },
        { label: '赛道', value: item.category || '' },
        { label: '受众', value: item.audience || '' },
        { label: '城市等级', value: item.city_tier || '' },
        { label: '粉丝数', value: formatFans(item.fans) },
        { label: '笔记数', value: String(item.note_count || 0) },
        { label: '来源', value: item.source === 'manual' ? '手动' : '导入' },
        { label: '最近同步', value: formatShanghaiDateTime(item.last_synced_at) },
        { label: '创建时间', value: formatShanghaiDateTime(item.created_at) }
      ].filter((row) => row.value)
    : []

  return (
    <View className='page account-detail'>
      <PageHeader title='账号详情' back />

      {loading ? <View className='account-detail__state'>正在加载账号…</View> : null}

      {!loading && error ? (
        <View className='account-detail__state account-detail__state--error'>
          <Text>{error}</Text>
          <View className='account-detail__retry' onClick={loadAccount}>
            重新加载
          </View>
        </View>
      ) : null}

      {!loading && item ? (
        <>
          <View className='account-detail__hero'>
            <View className='account-detail__hero-top'>
              <Avatar
                className='account-detail__avatar'
                src={mediaURL(item.avatar)}
                name={item.name}
              />

              <View className='account-detail__hero-main'>
                <View className='account-detail__name-row'>
                  <Text className='account-detail__name'>{item.name || '未命名账号'}</Text>
                  <Text className={`account-detail__badge${statusClass(item.status)}`}>
                    {statusLabel(item.status)}
                  </Text>
                </View>
                <Text className='account-detail__redid'>小红书号 {item.red_id}</Text>
                <View className='account-detail__stats'>
                  <Text className='account-detail__stat'>
                    <Text className='account-detail__stat-value'>{formatFans(item.fans)}</Text>
                    粉丝
                  </Text>
                  <Text className='account-detail__stat'>
                    <Text className='account-detail__stat-value'>{item.note_count || 0}</Text>
                    笔记
                  </Text>
                </View>
              </View>
            </View>

            {tags.length > 0 ? (
              <View className='account-detail__tags'>
                {tags.map((tag) => (
                  <Text className='account-detail__tag' key={tag}>
                    {tag}
                  </Text>
                ))}
              </View>
            ) : null}

            <View className='account-detail__actions'>
              <View className='account-detail__action' onClick={() => copy(item.red_id)}>
                复制小红书号
              </View>
            </View>
          </View>

          <View className='account-detail__card'>
            <Text className='account-detail__card-title'>账号信息</Text>
            {rows.map((row) => (
              <View className='account-detail__row' key={row.label}>
                <Text className='account-detail__row-label'>{row.label}</Text>
                <Text className='account-detail__row-value'>{row.value}</Text>
              </View>
            ))}
          </View>

          {item.note ? (
            <View className='account-detail__card'>
              <Text className='account-detail__card-title'>备注</Text>
              <Text className='account-detail__note'>{item.note}</Text>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  )
}
