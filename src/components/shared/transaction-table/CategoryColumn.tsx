'use client'

import { ICONS } from '@/lib/data'
import { TriangleAlertIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'

type Props = {
  categoryName?: string
  icon?: string | null
  categoryColor?: string | null
}

export const CategoryColumn = ({ categoryName, icon, categoryColor }: Props) => {
  const t = useTranslations('handledmoney.category')
  const IconData = ICONS.find(i => i.name === icon)
  const Icon = IconData?.icon || ICONS[0].icon

  const color = '#' + categoryColor || '#94a3b8'

  return (
    <div className='group flex items-center cursor-pointer'>
      {categoryName ? (
        <div className='flex items-center gap-1' style={{ color }}>
          <Icon className={` size-4 transition-transform group-hover:scale-115`} />
          <span className={` group-hover:text-lg transition-all duration-300`}>{categoryName}</span>
        </div>
      ) : (
        <span className='flex gap-1 text-red-500'>
          <TriangleAlertIcon className='size-4' /> {t('column.uncategorized')}
        </span>
      )}
    </div>
  )
}
