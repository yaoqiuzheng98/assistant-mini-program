import { useEffect, useState } from 'react'
import { ScrollView, Switch, Text, View } from '@tarojs/components'

import './index.scss'

export type AnnouncementSort = 'default' | 'budget_desc'

export interface AnnouncementFilterValue {
  contentFormat: string
  sort: AnnouncementSort
  matchable: boolean
}

type Props = {
  open: boolean
  contentFormat: string
  sort: AnnouncementSort
  matchable: boolean
  contentFormats: string[]
  onClose: () => void
  onApply: (value: AnnouncementFilterValue) => void
}

const SORT_OPTIONS: Array<{ value: AnnouncementSort; label: string }> = [
  { value: 'default', label: '创建时间' },
  { value: 'budget_desc', label: '预算降序' }
]

const DEFAULT_FILTERS: AnnouncementFilterValue = {
  contentFormat: '',
  sort: 'budget_desc',
  matchable: true
}

export default function AnnouncementFilterModal({
  open,
  contentFormat,
  sort,
  matchable,
  contentFormats,
  onClose,
  onApply
}: Props) {
  const [draft, setDraft] = useState<AnnouncementFilterValue>({ contentFormat, sort, matchable })

  useEffect(() => {
    if (!open) return
    setDraft({ contentFormat, sort, matchable })
  }, [open, contentFormat, sort, matchable])

  if (!open) return null

  const formats = contentFormats.filter((name) => name !== '全部')

  return (
    <View className='filter-modal' catchMove onClick={onClose}>
      <View className='filter-modal__panel' onClick={(event) => event.stopPropagation()}>
        <View className='filter-modal__handle' />

        <View className='filter-modal__head'>
          <View>
            <Text className='filter-modal__title'>更多筛选</Text>
            <Text className='filter-modal__subtitle'>内容形式、排序和账号匹配</Text>
          </View>
          <View className='filter-modal__close' onClick={onClose}>
            ×
          </View>
        </View>

        <ScrollView scrollY className='filter-modal__body'>
          <Text className='filter-modal__label'>内容形式</Text>
          <View className='filter-modal__chips'>
            <View
              className={`filter-modal__chip${
                draft.contentFormat === '' ? ' filter-modal__chip--active' : ''
              }`}
              onClick={() => setDraft((current) => ({ ...current, contentFormat: '' }))}
            >
              全部
            </View>
            {formats.map((name) => (
              <View
                className={`filter-modal__chip${
                  draft.contentFormat === name ? ' filter-modal__chip--active' : ''
                }`}
                key={name}
                onClick={() => setDraft((current) => ({ ...current, contentFormat: name }))}
              >
                {name}
              </View>
            ))}
          </View>

          <Text className='filter-modal__label'>排序</Text>
          <View className='filter-modal__chips'>
            {SORT_OPTIONS.map((option) => (
              <View
                className={`filter-modal__chip${
                  draft.sort === option.value ? ' filter-modal__chip--active' : ''
                }`}
                key={option.value}
                onClick={() => setDraft((current) => ({ ...current, sort: option.value }))}
              >
                {option.label}
              </View>
            ))}
          </View>

          <View className='filter-modal__switch-row'>
            <View className='filter-modal__switch-text'>
              <Text className='filter-modal__switch-title'>只看有匹配账号</Text>
              <Text className='filter-modal__switch-desc'>按粉丝、受众、城市等级匹配</Text>
            </View>
            <Switch
              checked={draft.matchable}
              color='#0b4f9e'
              onChange={(event) =>
                setDraft((current) => ({ ...current, matchable: event.detail.value }))
              }
            />
          </View>
        </ScrollView>

        <View className='filter-modal__footer'>
          <View
            className='filter-modal__reset'
            onClick={() => setDraft(DEFAULT_FILTERS)}
          >
            重置
          </View>
          <View className='filter-modal__confirm' onClick={() => onApply(draft)}>
            确定筛选
          </View>
        </View>
      </View>
    </View>
  )
}
