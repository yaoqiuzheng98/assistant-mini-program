import { useEffect, useState } from 'react'
import { Image, Text, View } from '@tarojs/components'

import { initial } from '../../utils/format'

type Props = {
  src?: string
  name: string
  className: string
}

export default function Avatar({ src, name, className }: Props) {
  const [failed, setFailed] = useState(false)
  const showImage = Boolean(src) && !failed

  useEffect(() => {
    setFailed(false)
  }, [src])

  return (
    <View className={className}>
      {showImage ? (
        <Image
          className={`${className}-img`}
          src={src || ''}
          mode='aspectFill'
          onError={() => setFailed(true)}
        />
      ) : (
        <Text className={`${className}-text`}>{initial(name)}</Text>
      )}
    </View>
  )
}
