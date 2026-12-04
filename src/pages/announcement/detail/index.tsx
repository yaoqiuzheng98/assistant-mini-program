import { useEffect, useState } from 'react'
import { Text, View } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'

import PageHeader from '../../../components/PageHeader'
import { usePageShare } from '../../../utils/share'
import { Api, type Announcement } from '../../../utils/api'
import {
  announcementStatusLabel,
  buildSharedAnnouncementText,
  fansRange,
  normalizeAnnouncementStatus
} from '../../../utils/announcement'
import './index.scss'

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : '请求失败'
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function extractionLabel(status: Announcement['extraction_status']): string {
  if (status === 'ok') return '已提取'
  if (status === 'failed') return '提取失败'
  return '未提取'
}

export default function AnnouncementDetail() {
  usePageShare(() => (item?.title ? `${item.title} - 通告详情` : '通告详情'))

  const router = useRouter()
  const id = router.params.id || ''
  const [item, setItem] = useState<Announcement | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [removing, setRemoving] = useState(false)

  useEffect(() => {
    void loadAnnouncement()
  }, [id])

  async function loadAnnouncement() {
    if (!id) {
      setLoading(false)
      setError('缺少通告 ID')
      return
    }

    setLoading(true)
    setError('')
    try {
      const data = await Api.getAnnouncement(id)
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

  async function removeAnnouncement() {
    if (!item || removing) return

    let confirmed = false
    try {
      const result = await Taro.showModal({
        title: '移除通告',
        content: '只可以移除自己导入的私有通告，移除后可在「已移除」中查看，确认移除？',
        confirmText: '移除',
        cancelText: '取消',
        confirmColor: '#c0392b'
      })
      confirmed = result.confirm
    } catch {
      return
    }
    if (!confirmed) return

    setRemoving(true)
    try {
      await Api.removeAnnouncement(item.id)
      Taro.showToast({ title: '已移除', icon: 'success' }).catch(() => {})
      setTimeout(() => {
        Taro.navigateBack().catch(() => {})
      }, 500)
    } catch (err) {
      Taro.showToast({ title: errorMessage(err), icon: 'none' }).catch(() => {})
      setRemoving(false)
    }
  }

  const rows = item
    ? [
        { label: '赛道', value: item.category || '' },
        { label: '受众', value: item.audience || '' },
        { label: '地区', value: item.city || '' },
        { label: '城市等级', value: item.city_tier || '' },
        { label: '粉丝要求', value: fansRange(item.fans_min, item.fans_max) },
        { label: '内容形式', value: item.content_format || '' },
        { label: '预算', value: item.budget || '' },
        { label: '截止时间', value: item.deadline || '' },
        { label: '联系方式', value: item.contact || '' }
      ].filter((row) => row.value)
    : []
  const status = normalizeAnnouncementStatus(item?.status)
  const rawContent = item?.raw_content || item?.content || ''
  const sharedTemplate =
    item && item.visibility !== 'private' ? buildSharedAnnouncementText(item) : ''

  return (
    <View className='page announcement-detail'>
      <PageHeader title='通告详情' back />

      {loading ? <View className='announcement-detail__state'>正在加载通告…</View> : null}

      {!loading && error ? (
        <View className='announcement-detail__state announcement-detail__state--error'>
          <Text>{error}</Text>
          <View className='announcement-detail__retry' onClick={loadAnnouncement}>
            重新加载
          </View>
        </View>
      ) : null}

      {!loading && item ? (
        <>
          <View className='announcement-detail__hero'>
            <View className='announcement-detail__badges'>
              <Text className={`announcement-detail__badge announcement-detail__badge--${status}`}>
                {announcementStatusLabel(status)}
              </Text>
              <Text
                className={`announcement-detail__badge${
                  item.extraction_status === 'failed'
                    ? ' announcement-detail__badge--warn'
                    : item.extraction_status === 'skipped'
                      ? ' announcement-detail__badge--muted'
                      : ''
                }`}
              >
                {extractionLabel(item.extraction_status)}
              </Text>
              <Text className='announcement-detail__badge announcement-detail__badge--muted'>
                {item.source === 'crab'
                  ? '共享'
                  : item.source === 'tungea'
                    ? '探鲸'
                    : item.source === 'bowl'
                      ? '一碗'
                      : item.source === 'link'
                        ? '链接'
                        : '文本'}
              </Text>
            </View>

            <Text className='announcement-detail__title'>{item.title || '未命名通告'}</Text>

            <View className='announcement-detail__meta'>
              {item.brand ? <Text className='announcement-detail__brand'>{item.brand}</Text> : null}
              {item.product ? <Text>{item.product}</Text> : null}
              <Text>{formatDate(item.created_at)}</Text>
            </View>
          </View>

          {item.visibility === 'private' && rows.length > 0 ? (
            <View className='announcement-detail__card'>
              <Text className='announcement-detail__card-title'>通告信息</Text>
              {rows.map((row) => (
                <View className='announcement-detail__row' key={row.label}>
                  <Text className='announcement-detail__row-label'>{row.label}</Text>
                  <Text className='announcement-detail__row-value'>{row.value}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {item.visibility !== 'private' && sharedTemplate ? (
            <View className='announcement-detail__card'>
              <View className='announcement-detail__card-head'>
                <Text className='announcement-detail__card-title'>合作要求</Text>
                <View className='announcement-detail__text-btn' onClick={() => copy(sharedTemplate)}>
                  复制说明
                </View>
              </View>
              <Text className='announcement-detail__content'>{sharedTemplate}</Text>
            </View>
          ) : null}

          {item.tags && item.tags.length > 0 ? (
            <View className='announcement-detail__card'>
              <Text className='announcement-detail__card-title'>标签</Text>
              <View className='announcement-detail__tags'>
                {item.tags.map((tag) => (
                  <Text className='announcement-detail__tag' key={tag}>
                    {tag}
                  </Text>
                ))}
              </View>
            </View>
          ) : null}

          {item.visibility === 'private' && item.summary ? (
            <View className='announcement-detail__card'>
              <Text className='announcement-detail__card-title'>摘要</Text>
              <Text className='announcement-detail__text'>{item.summary}</Text>
            </View>
          ) : null}

          {item.visibility === 'private' ? (
            <View className='announcement-detail__card'>
              <View className='announcement-detail__card-head'>
                <Text className='announcement-detail__card-title'>通告原文</Text>
                <View className='announcement-detail__text-btn' onClick={() => copy(rawContent)}>
                  复制全文
                </View>
              </View>
              <Text className='announcement-detail__content'>{rawContent}</Text>
            </View>
          ) : null}

          {item.link ? (
            <View className='announcement-detail__card'>
              <Text className='announcement-detail__card-title'>通告链接</Text>
              <Text className='announcement-detail__link'>{item.link}</Text>
              <View className='announcement-detail__link-btn' onClick={() => copy(item.link)}>
                复制链接
              </View>
            </View>
          ) : null}

          {status === 'unregistered' && item.visibility === 'private' ? (
            <View
              className={`announcement-detail__remove${
                removing ? ' announcement-detail__remove--disabled' : ''
              }`}
              onClick={() => {
                if (!removing) void removeAnnouncement()
              }}
            >
              {removing ? '移除中…' : '移除通告'}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  )
}
