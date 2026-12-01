import { useEffect, useRef, useState } from 'react'
import { Input, ScrollView, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'

import Avatar from '../Avatar'
import { Api, mediaURL, type SearchCandidate } from '../../utils/api'
import { formatFans } from '../../utils/format'
import './index.scss'

type Props = {
  open: boolean
  onClose: () => void
  onImported?: () => void | Promise<void>
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : '请求失败'
}

export default function ImportAccountModal({ open, onClose, onImported }: Props) {
  const [keyword, setKeyword] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [results, setResults] = useState<SearchCandidate[]>([])
  const [selectedUserID, setSelectedUserID] = useState('')
  const [importing, setImporting] = useState(false)
  const [closing, setClosing] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!open) return

    setKeyword('')
    setSearching(false)
    setSearchError('')
    setResults([])
    setSelectedUserID('')
    setImporting(false)
    setClosing(false)
  }, [open])

  useEffect(() => {
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current)
    }
  }, [])

  if (!open) return null

  function requestClose() {
    if (closing) return

    setClosing(true)
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => {
      closeTimer.current = null
      onClose()
    }, 280)
  }

  function close() {
    if (importing) return
    requestClose()
  }

  async function searchAccounts() {
    const value = keyword.trim()
    if (!value) {
      Taro.showToast({ title: '请输入小红书号', icon: 'none' }).catch(() => {})
      return
    }

    setSearching(true)
    setSearchError('')
    setSelectedUserID('')
    try {
      const data = await Api.searchAccounts(value)
      setResults(data.items || [])
      if (!data.items || data.items.length === 0) {
        setSearchError('没有找到账号，换个小红书号试试')
      }
    } catch (err) {
      setResults([])
      setSearchError(errorMessage(err))
    } finally {
      setSearching(false)
    }
  }

  async function importSelected() {
    const selected = results.find((item) => item.user_id === selectedUserID)
    if (!selected) {
      Taro.showToast({ title: '请先选择一个账号', icon: 'none' }).catch(() => {})
      return
    }

    setImporting(true)
    try {
      await Api.importAccount(selected.user_id, selected.red_id)
      Taro.showToast({ title: '导入成功', icon: 'success' }).catch(() => {})
      requestClose()
      await onImported?.()
    } catch (err) {
      const msg = errorMessage(err)
      Taro.showToast({ title: msg, icon: 'none' }).catch(() => {})
      if (msg.includes('已导入')) {
        requestClose()
        await onImported?.()
      }
    } finally {
      setImporting(false)
    }
  }

  return (
    <View
      className={`import-modal${closing ? ' import-modal--closing' : ''}`}
      catchMove
      onClick={close}
    >
      <View className='import-modal__panel' onClick={(e) => e.stopPropagation()}>
        <View className='import-modal__head'>
          <View>
            <Text className='import-modal__title'>导入账号</Text>
            <Text className='import-modal__subtitle'>按小红书号搜索，选中后导入账号池</Text>
          </View>
          <View className='import-modal__close' onClick={close}>
            ×
          </View>
        </View>

        <View className='import-modal__search'>
          <Input
            className='import-modal__input'
            value={keyword}
            maxlength={64}
            placeholder='输入小红书号'
            confirmType='search'
            onInput={(e) => {
              setKeyword(e.detail.value)
              if (results.length > 0 || searchError) {
                setResults([])
                setSelectedUserID('')
                setSearchError('')
              }
            }}
            onConfirm={searchAccounts}
          />
          <View
            className={`import-modal__search-btn${searching ? ' import-modal__search-btn--disabled' : ''}`}
            onClick={() => {
              if (!searching) void searchAccounts()
            }}
          >
            {searching ? '搜索中' : '搜索'}
          </View>
        </View>

        <ScrollView scrollY className='import-modal__results'>
          {searching ? <View className='import-modal__state'>正在搜索账号…</View> : null}

          {!searching && searchError ? (
            <View className='import-modal__state'>{searchError}</View>
          ) : null}

          {!searching && !searchError && results.length === 0 ? (
            <View className='import-modal__state'>输入小红书号开始搜索</View>
          ) : null}

          {!searching
            ? results.map((item) => {
                const selected = selectedUserID === item.user_id
                return (
                  <View
                    key={item.user_id}
                    className={`import-result${selected ? ' import-result--selected' : ''}`}
                    onClick={() => setSelectedUserID(item.user_id)}
                  >
                    <Avatar
                      className='import-result__avatar'
                      src={mediaURL(item.avatar)}
                      name={item.name}
                    />

                    <View className='import-result__main'>
                      <View className='import-result__name-line'>
                        <Text className='import-result__name'>{item.name || '未命名'}</Text>
                        {item.exact ? <Text className='import-result__badge'>精确</Text> : null}
                      </View>
                      <Text className='import-result__meta'>
                        小红书号 {item.red_id} · 粉丝 {formatFans(item.fans)} · 笔记 {item.note_count}
                      </Text>
                    </View>

                    <View className={`import-result__radio${selected ? ' import-result__radio--selected' : ''}`}>
                      {selected ? '✓' : ''}
                    </View>
                  </View>
                )
              })
            : null}
        </ScrollView>

        <View className='import-modal__footer'>
          <View className='import-modal__cancel' onClick={close}>
            取消
          </View>
          <View
            className={`import-modal__confirm${!selectedUserID || importing ? ' import-modal__confirm--disabled' : ''}`}
            onClick={() => {
              if (selectedUserID && !importing) void importSelected()
            }}
          >
            {importing ? '导入中…' : '导入选中账号'}
          </View>
        </View>
      </View>
    </View>
  )
}
