import { useEffect, useState } from 'react'
import { Input, ScrollView, Switch, Text, View } from '@tarojs/components'

import {
  ANNOUNCEMENT_SOURCE_OPTIONS,
  ANNOUNCEMENT_STATUS_OPTIONS,
  type AnnouncementMoreFilters,
  type AnnouncementSort,
  type AnnouncementSourceFilter,
  type AnnouncementStatusFilter
} from '../../utils/announcement'
import './index.scss'

type Props = {
  open: boolean
  status: AnnouncementStatusFilter
  category: string
  source: AnnouncementSourceFilter
  region: string
  contentFormat: string
  sort: AnnouncementSort
  matchable: boolean
  categories: string[]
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
  status: 'unregistered',
  category: '美食',
  source: 'public',
  region: '',
  contentFormat: '',
  sort: 'budget_desc',
  matchable: true
}

export default function AnnouncementFilterModal({
  open,
  status,
  category,
  source,
  region,
  contentFormat,
  sort,
  matchable,
  categories,
  regions,
  contentFormats,
  onClose,
  onApply
}: Props) {
  const [draft, setDraft] = useState<AnnouncementMoreFilters>({
    status,
    category,
    source,
    region,
    contentFormat,
    sort,
    matchable
  })
  const [regionOpen, setRegionOpen] = useState(false)
  const [regionKeyword, setRegionKeyword] = useState('')
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [categoryKeyword, setCategoryKeyword] = useState('')

  useEffect(() => {
    if (!open) return
    setDraft({ status, category, source, region, contentFormat, sort, matchable })
    setRegionOpen(false)
    setRegionKeyword('')
    setCategoryOpen(false)
    setCategoryKeyword('')
  }, [open, status, category, source, region, contentFormat, sort, matchable])

  if (!open) return null

  const formats = contentFormats.filter((name) => name !== '全部')
  const categoryNames = categories.filter((name) => name && name !== '全部')
  const categorySearch = categoryKeyword.trim()
  const visibleCategories = categorySearch
    ? categoryNames.filter((name) => name.includes(categorySearch))
    : categoryNames
  const regionNames = regions.filter((name) => name && name !== '全部' && name !== '全国')
  const keyword = regionKeyword.trim()
  const visibleRegions = keyword
    ? regionNames.filter((name) => name.includes(keyword))
    : regionNames

  function toggleRegion() {
    setRegionOpen((current) => !current)
    setCategoryOpen(false)
    setCategoryKeyword('')
  }

  function toggleCategory() {
    setCategoryOpen((current) => !current)
    setRegionOpen(false)
    setRegionKeyword('')
  }

  function selectCategory(value: string) {
    setDraft((current) => ({ ...current, category: value }))
    setCategoryOpen(false)
    setCategoryKeyword('')
  }

  function selectRegion(value: string) {
    setDraft((current) => ({ ...current, region: value }))
    setRegionOpen(false)
    setRegionKeyword('')
  }

  function resetDraft() {
    setDraft(DEFAULT_FILTERS)
    setRegionOpen(false)
    setRegionKeyword('')
    setCategoryOpen(false)
    setCategoryKeyword('')
  }

  return (
    <View className='filter-modal' catchMove onClick={onClose}>
      <View className='filter-modal__panel' onClick={(event) => event.stopPropagation()}>
        <View className='filter-modal__handle' />

        <View className='filter-modal__head'>
          <View>
            <Text className='filter-modal__title'>更多筛选</Text>
            <Text className='filter-modal__subtitle'>
              状态、分类、来源、地区、内容形式、排序和账号匹配
            </Text>
          </View>
          <View className='filter-modal__close' onClick={onClose}>
            ×
          </View>
        </View>

        <ScrollView scrollY className='filter-modal__body'>
          <Text className='filter-modal__label'>状态</Text>
          <View className='filter-modal__chips'>
            {ANNOUNCEMENT_STATUS_OPTIONS.map((option) => (
              <View
                className={`filter-modal__chip${
                  draft.status === option.value ? ' filter-modal__chip--active' : ''
                }`}
                key={option.value}
                onClick={() => setDraft((current) => ({ ...current, status: option.value }))}
              >
                {option.label}
              </View>
            ))}
          </View>

          <Text className='filter-modal__label'>分类</Text>
          <View className='filter-modal__region'>
            <View
              className={`filter-modal__region-select${
                categoryOpen ? ' filter-modal__region-select--open' : ''
              }`}
              onClick={toggleCategory}
            >
              <Text
                className={`filter-modal__region-value${
                  draft.category ? ' filter-modal__region-value--active' : ''
                }`}
              >
                {draft.category || '全部分类'}
              </Text>
              <Text className='filter-modal__region-arrow'>{categoryOpen ? '▴' : '▾'}</Text>
            </View>

            {categoryOpen ? (
              <View className='filter-modal__region-panel'>
                <Input
                  className='filter-modal__region-search'
                  value={categoryKeyword}
                  placeholder='搜索分类'
                  onInput={(event) => setCategoryKeyword(event.detail.value)}
                />
                <View className='filter-modal__region-list'>
                  <View className='filter-modal__chips'>
                    <View
                      className={`filter-modal__chip${
                        draft.category === '' ? ' filter-modal__chip--active' : ''
                      }`}
                      onClick={() => selectCategory('')}
                    >
                      全部分类
                    </View>
                    {visibleCategories.map((name) => (
                      <View
                        className={`filter-modal__chip${
                          draft.category === name ? ' filter-modal__chip--active' : ''
                        }`}
                        key={name}
                        onClick={() => selectCategory(name)}
                      >
                        {name}
                      </View>
                    ))}
                  </View>
                  {visibleCategories.length === 0 ? (
                    <Text className='filter-modal__region-empty'>没有找到分类</Text>
                  ) : null}
                </View>
              </View>
            ) : null}
          </View>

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
              onClick={toggleRegion}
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

          {!regionOpen && !categoryOpen ? (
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
