import { useEffect, useRef, useState } from 'react'
import { ScrollView, Text, Textarea, View } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { Api } from '../../utils/api'
import './index.scss'

type Props = {
  open: boolean
  onClose: () => void
  onImported?: () => void | Promise<void>
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : '请求失败'
}

export default function ImportAnnouncementModal({ open, onClose, onImported }: Props) {
  const [content, setContent] = useState('')
  const [formError, setFormError] = useState('')
  const [importing, setImporting] = useState(false)
  const [closing, setClosing] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!open) return

    setContent('')
    setFormError('')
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

  async function submitImport() {
    if (!content.trim()) {
      setFormError('请输入通告内容')
      return
    }

    setImporting(true)
    setFormError('')
    try {
      await Api.importAnnouncement({ raw_content: content.trim() })
      Taro.showToast({ title: '导入成功', icon: 'success' }).catch(() => {})
      requestClose()
      await onImported?.()
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setImporting(false)
    }
  }

  return (
    <View
      className={`announcement-modal${closing ? ' announcement-modal--closing' : ''}`}
      catchMove
      onClick={close}
    >
      <View className='announcement-modal__panel' onClick={(e) => e.stopPropagation()}>
        <View className='announcement-modal__head'>
          <View>
            <Text className='announcement-modal__title'>导入通告</Text>
            <Text className='announcement-modal__subtitle'>
              粘贴通告文本，自动提取标题和标签
            </Text>
          </View>
          <View className='announcement-modal__close' onClick={close}>
            ×
          </View>
        </View>

        <ScrollView scrollY className='announcement-modal__body'>
          <Text className='announcement-modal__label'>通告内容</Text>
          <Textarea
            className='announcement-modal__textarea'
            value={content}
            maxlength={20000}
            placeholder='粘贴通告文本'
            onInput={(e) => setContent(e.detail.value)}
          />

          {formError ? <Text className='announcement-modal__error'>{formError}</Text> : null}
        </ScrollView>

        <View className='announcement-modal__footer'>
          <View className='announcement-modal__cancel' onClick={close}>
            取消
          </View>
          <View
            className={`announcement-modal__confirm${importing ? ' announcement-modal__confirm--disabled' : ''}`}
            onClick={() => {
              if (!importing) void submitImport()
            }}
          >
            {importing ? '导入中…' : '导入通告'}
          </View>
        </View>
      </View>
    </View>
  )
}
