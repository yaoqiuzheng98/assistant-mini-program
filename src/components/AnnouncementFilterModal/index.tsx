import { useEffect, useState } from 'react'
import { Input, ScrollView, Switch, Text, View } from '@tarojs/components'

import type {
  AnnouncementMoreFilters,
  AnnouncementSort,
  AnnouncementSourceFilter
} from '../../utils/announcement'
import { ANNOUNCEMENT_SOURCE_OPTIONS } from '../../utils/announcement'
import './index.scss'

type Props = {
  open: boolean
  source: AnnouncementSourceFilter
  region: string
  contentFormat: string
  sort: AnnouncementSort
  matchable: boolean
  regions: string[]
  contentFormats: string[]
  onClose: () => void
  onApply: (value: AnnouncementMoreFilters) => void
}

const SORT_OPTIONS: Array<{ value: AnnouncementSort; label: string }> = [
  { value: 'default', label: '创建时间' },
  { value: 'budget_desc', label: '预算降序' }
]

const DEFAULT_FILTERS: AnnouncementMoreFilters = {
  source: 'public',
  region: '',
  contentFormat: '',
  sort: 'budget_desc',
  matchable: true
}

export default function AnnouncementFilterModal({
  open,
  source,
  region,
  contentFormat,
  sort,
  matchable,
  regions,
  contentFormats,
  onClose,
  onApply
}: Props) {
  const [draft, setDraft] = useState<AnnouncementMoreFilters>({
    source,
    region,
    contentFormat,
    sort,
    matchable
  })
  const [regionOpen, setRegionOpen] = useState(false)
  const [regionKeyword, setRegionKeyword] = useState('')

  useEffect(() => {
    if (!open) return
    setDraft({ source, region, contentFormat, sort, matchable })
  }, [open, source, region, contentFormat, sort, matchable])

  if (!open) return null

  const formats = contentFormats.filter((name) => name !== '全部')
  const regionNames = regions.filter((name) => name && name !== '全部' && name !== '全国')
  const keyword = regionKeyword.trim()
  const visibleRegions = keyword
    ? regionNames.filter((name) => name.includes(keyword))
    : regionNames

  function selectRegion(value: string) {
    setDraft((current) => ({ ...current, region: value }))
    setRegionOpen(false)
    setRegionKeyword('')
  }

  function resetDraft() {
    setDraft(DEFAULT_FILTERS)
    setRegionOpen(false)
    setRegionKeyword('')
  }

  return (
    <View className='filter-modal' catchMove onClick={onClose}>
      <View className='filter-modal__panel' onClick={(event) => event.stopPropagation()}>
        <View className='filter-modal__handle' />

        <View className='filter-modal__head'>
          <View>
            <Text className='filter-modal__title'>更多筛选</Text>
            <Text className='filter-modal__subtitle'>来源、地区、内容形式、排序和账号匹配</Text>
          </View>
          <View className='filter-modal__close' onClick={onClose}>
            ×
          </View>
        </View>

        <ScrollView scrollY className='filter-modal__body'>
          <Text className='filter-modal__label'>来源</Text>
          <View className='filter-modal__chips'>
            {ANNOUNCEMENT_SOURCE_OPTIONS.map((option) => (
              <View
                className={`filter-modal__chip${
                  draft.source === option.value ? ' filter-modal__chip--active' : ''
                }`}
                key={option.value}
                onClick={() =>
                  setDraft((current) => ({ ...current, source: option.value }))
                }
              >
                {option.label}
              </View>
            ))}
          </View>

          <Text className='filter-modal__label'>地区</Text>
          <View className='filter-modal__region'>
            <View
              className={`filter-modal__region-select${
                regionOpen ? ' filter-modal__region-select--open' : ''
              }`}
              onClick={() => setRegionOpen((current) => !current)}
            >
              <Text
                className={`filter-modal__region-value${
                  draft.region ? ' filter-modal__region-value--active' : ''
                }`}
              >
                {draft.region || '全部地区'}
              </Text>
              <Text className='filter-modal__region-arrow'>{regionOpen ? '▴' : '▾'}</Text>
            </View>

            {regionOpen ? (
              <View className='filter-modal__region-panel'>
                <Input
                  className='filter-modal__region-search'
                  value={regionKeyword}
                  placeholder='搜索地区'
                  onInput={(event) => setRegionKeyword(event.detail.value)}
                />
                <View className='filter-modal__region-list'>
                  <View className='filter-modal__chips'>
                    <View
                      className={`filter-modal__chip${
                        draft.region === '' ? ' filter-modal__chip--active' : ''
                      }`}
                      onClick={() => selectRegion('')}
                    >
                      全部地区
                    </View>
                    {visibleRegions.map((name) => (
                      <View
                        className={`filter-modal__chip${
                          draft.region === name ? ' filter-modal__chip--active' : ''
                        }`}
                        key={name}
                        onClick={() => selectRegion(name)}
                      >
                        {name}
                      </View>
                    ))}
                  </View>
                  {visibleRegions.length === 0 ? (
                    <Text className='filter-modal__region-empty'>没有找到地区</Text>
                  ) : null}
                </View>
              </View>
            ) : null}
          </View>

          {!regionOpen ? (
            <>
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
            </>
          ) : null}
        </ScrollView>

        <View className='filter-modal__footer'>
          <View className='filter-modal__reset' onClick={resetDraft}>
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
