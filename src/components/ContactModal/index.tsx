import { Image, Text, View } from '@tarojs/components'

import { mediaURL } from '../../utils/api'
import './index.scss'

type Props = {
  open: boolean
  variant?: 'consult' | 'apply'
  onClose: () => void
}

export default function ContactModal({ open, variant = 'consult', onClose }: Props) {
  if (!open) return null

  const title = variant === 'apply' ? '获取报名方式' : '报名咨询'
  const subtitle =
    variant === 'apply'
      ? '长按识别二维码，添加客服获取报名方式'
      : '长按识别二维码，添加后沟通报名方式'

  return (
    <View className='contact-modal' catchMove onClick={onClose}>
      <View className='contact-modal__panel' onClick={(event) => event.stopPropagation()}>
        <View className='contact-modal__close' onClick={onClose}>
          ×
        </View>
        <Text className='contact-modal__title'>{title}</Text>
        <Text className='contact-modal__subtitle'>{subtitle}</Text>
        <Image
          className='contact-modal__qr'
          src={mediaURL('/api/contact-qr')}
          mode='aspectFit'
          showMenuByLongpress
        />
        <Text className='contact-modal__tip'>长按图片可识别二维码</Text>
      </View>
    </View>
  )
}
