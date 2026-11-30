'use client'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Edit, Eye, MoreHorizontal, Trash } from 'lucide-react'
import { useRouter } from 'next/navigation'

interface Props {
  id: string
  disabled?: boolean
  onDelete?: (id: string) => void
}

export const Actions = ({ id, disabled, onDelete }: Props) => {
  const router = useRouter()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant='ghost'
          className='size-8 p-0'
          disabled={disabled}
          aria-label='Category actions'
        >
          <MoreHorizontal className='size-4' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuItem
          onClick={() => router.push(`/category/${id}`)}
          className='p-2 cursor-pointer'
        >
          <Eye className='size-4 mr-2' />
          View details
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => router.push(`/category/${id}/edit`)}
          className='p-2 cursor-pointer'
        >
          <Edit className='size-4 mr-2' />
          Edit category
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant='destructive'
          disabled={!onDelete}
          onClick={() => onDelete?.(id)}
          className='p-2 cursor-pointer'
        >
          <Trash className='size-4 mr-2' />
          Delete category
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
