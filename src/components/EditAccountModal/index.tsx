import { useEffect, useRef, useState } from 'react'
import { Input, Picker, ScrollView, Text, Textarea, View } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { Api, type Account, type Meta } from '../../utils/api'
import './index.scss'

type Props = {
  open: boolean
  account: Account | null
  onClose: () => void
  onSaved: (account: Account) => void
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : '请求失败'
}

function parseTags(value: string): string[] {
  return value
    .split(/[,，\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
}

function pickerIndex(value: string, options: string[]): number {
  const index = options.indexOf(value)
  return index >= 0 ? index : 0
}

function optionValue(options: string[], index: number): string {
  return index > 0 ? options[index] || '' : ''
}

export default function EditAccountModal({ open, account, onClose, onSaved }: Props) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [audience, setAudience] = useState('')
  const [cityTier, setCityTier] = useState('')
  const [tagsText, setTagsText] = useState('')
  const [note, setNote] = useState('')
  const [meta, setMeta] = useState<Meta | null>(null)
  const [saving, setSaving] = useState(false)
  const [closing, setClosing] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!open || !account) return

    setName(account.name || '')
    setCategory(account.category || '')
    setAudience(account.audience || '')
    setCityTier(account.city_tier || '')
    setTagsText((account.tags || []).join('，'))
    setNote(account.note || '')
    setSaving(false)
    setClosing(false)

    if (!meta) {
      Api.meta()
        .then((data) => setMeta(data))
        .catch((err) => {
          Taro.showToast({ title: errorMessage(err), icon: 'none' }).catch(() => {})
        })
    }
  }, [open, account?.id])

  useEffect(() => {
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current)
    }
  }, [])

  if (!open || !account) return null

  const categoryOptions = ['不设置', ...(meta?.categories || [])]
  const audienceOptions = ['不设置', ...(meta?.audiences || [])]
  const cityOptions = ['不设置', ...(meta?.city_tiers || [])]

  function requestClose() {
    if (closing || saving) return
    setClosing(true)
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null
      onClose()
    }, 280)
  }

  async function save() {
    if (!account || saving) return

    const trimmedName = name.trim()
    if (!trimmedName) {
      Taro.showToast({ title: '请输入账号名称', icon: 'none' }).catch(() => {})
      return
    }
    const tags = parseTags(tagsText)
    if (tags.length > 10) {
      Taro.showToast({ title: '标签最多 10 个', icon: 'none' }).catch(() => {})
      return
    }

    setSaving(true)
    try {
      const updated = await Api.updateAccount(account.id, {
        name: trimmedName,
        category,
        audience,
        city_tier: cityTier,
        tags,
        note: note.trim()
      })
      onSaved(updated)
      Taro.showToast({ title: '已保存', icon: 'success' }).catch(() => {})
      setSaving(false)
      requestClose()
    } catch (err) {
      Taro.showToast({ title: errorMessage(err), icon: 'none' }).catch(() => {})
      setSaving(false)
    }
  }

  return (
    <View
      className={`edit-account${closing ? ' edit-account--closing' : ''}`}
      catchMove
      onClick={requestClose}
    >
      <View className='edit-account__panel' onClick={(e) => e.stopPropagation()}>
        <View className='edit-account__head'>
          <View>
            <Text className='edit-account__title'>编辑账号资料</Text>
            <Text className='edit-account__subtitle'>{account.name || '未命名账号'}</Text>
          </View>
          <View className='edit-account__close' onClick={requestClose}>
            ×
          </View>
        </View>

        <ScrollView scrollY className='edit-account__body'>
          <View className='edit-account__field'>
            <Text className='edit-account__label'>名称</Text>
            <Input
              className='edit-account__input'
              value={name}
              maxlength={64}
              placeholder='账号名称'
              onInput={(e) => setName(e.detail.value)}
            />
          </View>

          <View className='edit-account__field'>
            <Text className='edit-account__label'>赛道</Text>
            <Picker
              mode='selector'
              range={categoryOptions}
              value={pickerIndex(category, categoryOptions)}
              onChange={(e) => setCategory(optionValue(categoryOptions, Number(e.detail.value)))}
            >
              <View className='edit-account__picker'>{category || '不设置'}</View>
            </Picker>
          </View>

          <View className='edit-account__field'>
            <Text className='edit-account__label'>受众</Text>
            <Picker
              mode='selector'
              range={audienceOptions}
              value={pickerIndex(audience, audienceOptions)}
              onChange={(e) => setAudience(optionValue(audienceOptions, Number(e.detail.value)))}
            >
              <View className='edit-account__picker'>{audience || '不设置'}</View>
            </Picker>
          </View>

          <View className='edit-account__field'>
            <Text className='edit-account__label'>城市等级</Text>
            <Picker
              mode='selector'
              range={cityOptions}
              value={pickerIndex(cityTier, cityOptions)}
              onChange={(e) => setCityTier(optionValue(cityOptions, Number(e.detail.value)))}
            >
              <View className='edit-account__picker'>{cityTier || '不设置'}</View>
            </Picker>
          </View>

          <View className='edit-account__field'>
            <Text className='edit-account__label'>标签</Text>
            <Input
              className='edit-account__input'
              value={tagsText}
              maxlength={200}
              placeholder='多个标签用逗号分隔'
              onInput={(e) => setTagsText(e.detail.value)}
            />
          </View>

          <View className='edit-account__field'>
            <Text className='edit-account__label'>备注</Text>
            <Textarea
              className='edit-account__textarea'
              value={note}
              maxlength={500}
              placeholder='投放备注'
              onInput={(e) => setNote(e.detail.value)}
            />
          </View>
        </ScrollView>

        <View className='edit-account__footer'>
          <View className='edit-account__cancel' onClick={requestClose}>
            取消
          </View>
          <View
            className={`edit-account__save${saving ? ' edit-account__save--disabled' : ''}`}
            onClick={() => {
              if (!saving) void save()
            }}
          >
            {saving ? '保存中…' : '保存'}
          </View>
        </View>
      </View>
    </View>
  )
}
