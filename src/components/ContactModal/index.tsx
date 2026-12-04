import { Image, Text, View } from '@tarojs/components'

import qrImage from '../../assets/contact-qr.png'
import './index.scss'

type Props = {
  open: boolean
  onClose: () => void
}

export default function ContactModal({ open, onClose }: Props) {
  if (!open) return null

  return (
    <View className='contact-modal' catchMove onClick={onClose}>
      <View className='contact-modal__panel' onClick={(event) => event.stopPropagation()}>
        <View className='contact-modal__close' onClick={onClose}>
          ×
        </View>
        <Text className='contact-modal__title'>报名咨询</Text>
        <Text className='contact-modal__subtitle'>长按识别二维码，添加后沟通报名方式</Text>
        <Image
          className='contact-modal__qr'
          src={qrImage}
          mode='aspectFit'
          showMenuByLongpress
        />
        <Text className='contact-modal__tip'>长按图片可识别二维码</Text>
      </View>
    </View>
  )
}
