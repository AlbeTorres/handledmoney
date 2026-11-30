'use client'

import {
  GroupedTable,
  type GroupedTableColumn,
  type GroupedTableGroup,
} from '@/components/shared/grouped-table'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useConfirm } from '@/hooks/use-confirm'
import type { CategorySelect } from '@/repository/categories'
import { Edit, Search, Trash } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Actions } from './actions'

type CategoryType = 'expense' | 'income'
type CategoryId = CategorySelect['id']
type ActionResult = { success: boolean }

interface CategoryListProps {
  categories: CategorySelect[]
  activeType?: string | string[]
  search: string
  sort: string
  disabled?: boolean
  // Wire these to your real category Server Actions when available.
  deleteCategoriesAction?: (ids: CategoryId[]) => Promise<ActionResult>
  updateCategoriesAction?: (
    ids: CategoryId[],
    changes: { type: CategoryType },
  ) => Promise<ActionResult>
}

function toDate(value: Date | string) {
  return value instanceof Date ? value : new Date(value)
}

export function CategoryList(props: CategoryListProps) {
  const searchParams = useSearchParams()
  return <CategoryListContent key={searchParams.toString()} {...props} />
}

function CategoryListContent({
  categories,
  activeType,
  search,
  sort,
  disabled,
  deleteCategoriesAction,
  updateCategoriesAction,
}: CategoryListProps) {
  const t = useTranslations('handledmoney.category')
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [selectedIds, setSelectedIds] = useState<Set<CategoryId>>(new Set())
  const [isBulkEditOpen, setIsBulkEditOpen] = useState(false)
  const [newType, setNewType] = useState<CategoryType | null>(null)
  const [pending, setPending] = useState(false)
  const locked = useRef(false)
  const busy = Boolean(disabled || pending)
  const [ConfirmDialog, confirm] = useConfirm(
    'Delete categories?',
    'Are you sure you want to delete the selected categories?',
  )

  const types = (Array.isArray(activeType) ? activeType : activeType ? [activeType] : [])
    .map(type => (type === 'expenses' ? 'expense' : type))
    .filter(type => type === 'expense' || type === 'income')

  const filteredCategories = categories
    .filter(category => {
      const matchesType = !types.length || types.includes(category.type)
      const matchesSearch =
        !search || (category.name ?? '').toLowerCase().includes(search.toLowerCase())
      return matchesType && matchesSearch
    })
    .sort((a, b) => {
      if (sort === 'category_name') return (a.name ?? '').localeCompare(b.name ?? '', locale)
      if (sort === 'recently_added')
        return toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime()
      return 0
    })

  const visibleIds = filteredCategories.map(row => row.id)
  const visibleSet = new Set(visibleIds)
  const visibleSelectedIds = visibleIds.filter(id => selectedIds.has(id))
  const count = visibleSelectedIds.length
  const isAllSelected = visibleIds.length > 0 && count === visibleIds.length
  const isSomeSelected = count > 0 && !isAllSelected

  function clearFilters() {
    const params = new URLSearchParams(searchParams.toString())
    params.delete('type')
    params.delete('search')
    params.delete('sort')
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname)
  }

  function toggleRow(id: CategoryId) {
    setSelectedIds(previous => {
      const next = new Set([...previous].filter(id => visibleSet.has(id)))
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    setSelectedIds(isAllSelected ? new Set() : new Set(visibleIds))
  }

  function toggleGroup(ids: CategoryId[]) {
    setSelectedIds(previous => {
      const next = new Set([...previous].filter(id => visibleSet.has(id)))
      const all = ids.every(id => next.has(id))
      ids.forEach(id => (all ? next.delete(id) : next.add(id)))
      return next
    })
  }

  async function handleBulkDelete(ids: CategoryId[] = visibleSelectedIds) {
    const action = deleteCategoriesAction
    const validIds = [...new Set(ids)].filter(id => visibleSet.has(id))
    if (!action || !validIds.length || busy || locked.current) return
    locked.current = true
    setPending(true)
    try {
      if (!(await confirm())) return
      const result = await action(validIds)
      if (!result.success) {
        toast.error('Could not delete categories')
        return
      }
      toast.success('Categories deleted')
      setSelectedIds(previous => new Set([...previous].filter(id => !validIds.includes(id))))
      router.refresh()
    } catch {
      toast.error('Could not delete categories')
    } finally {
      locked.current = false
      setPending(false)
    }
  }

  async function handleBulkEdit() {
    const action = updateCategoriesAction
    if (!action || !count || !newType || busy || locked.current) return
    locked.current = true
    setPending(true)
    try {
      const result = await action(visibleSelectedIds, { type: newType })
      if (!result.success) {
        toast.error('Could not update categories')
        return
      }
      toast.success('Categories updated')
      setSelectedIds(new Set())
      setIsBulkEditOpen(false)
      router.refresh()
    } catch {
      toast.error('Could not update categories')
    } finally {
      locked.current = false
      setPending(false)
    }
  }

  const columns: GroupedTableColumn<CategorySelect>[] = [
    {
      id: 'select',
      header: (
        <Checkbox
          checked={isAllSelected || (isSomeSelected && 'indeterminate')}
          onCheckedChange={toggleAll}
          disabled={busy || !visibleIds.length}
          aria-label='Select all categories'
        />
      ),
      width: '1.5rem',
      visibility: 'always',
      cell: row => (
        <Checkbox
          checked={selectedIds.has(row.id)}
          onCheckedChange={() => toggleRow(row.id)}
          disabled={busy}
          aria-label={`Select ${row.name ?? 'category'}`}
        />
      ),
    },
    {
      id: 'name',
      header: 'Category',
      width: 'minmax(0, 2fr)',
      cell: row => (
        <div className='flex min-w-0 items-center gap-2.5'>
          <span
            aria-hidden='true'
            className={`size-2.5 shrink-0 rounded-full ${row.type === 'expense' ? 'bg-destructive' : 'bg-primary'}`}
          />
          <span className='truncate font-medium' title={row.name ?? undefined}>
            {row.name || 'Unnamed category'}
          </span>
        </div>
      ),
    },
    {
      id: 'type',
      header: 'Type',
      visibility: 'wide',
      width: 'minmax(0, 1fr)',
      cell: row => (
        <span className='text-muted-foreground'>
          {row.type === 'expense' ? t('filter.expenses') : t('filter.income')}
        </span>
      ),
    },
    {
      id: 'createdAt',
      header: 'Created at',
      visibility: 'medium',
      width: 'minmax(0, 1fr)',
      cell: row => {
        const date = toDate(row.createdAt)
        return Number.isNaN(date.getTime()) ? (
          '—'
        ) : (
          <time
            dateTime={date.toISOString()}
            className='block truncate text-muted-foreground tabular-nums'
          >
            {new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(date)}
          </time>
        )
      },
    },
    {
      id: 'actions',
      header: <span className='sr-only'>Actions</span>,
      visibility: 'always',
      width: '2.5rem',
      align: 'right',
      cell: row => (
        <div className='flex justify-end'>
          <Actions
            id={row.id}
            disabled={busy}
            onDelete={
              deleteCategoriesAction
                ? id => {
                    void handleBulkDelete([id])
                  }
                : undefined
            }
          />
        </div>
      ),
    },
  ]

  const groups: GroupedTableGroup<CategorySelect>[] = (['expense', 'income'] as const)
    .map(type => {
      const rows = filteredCategories.filter(category => category.type === type)
      const ids = rows.map(row => row.id)
      const selected = ids.filter(id => selectedIds.has(id)).length
      const title = type === 'expense' ? t('filter.expenses') : t('filter.income')
      return {
        id: type,
        title,
        rows,
        defaultOpen: true,
        leading: (
          <Checkbox
            checked={selected > 0 && (selected === ids.length ? true : 'indeterminate')}
            disabled={busy || !ids.length}
            onCheckedChange={() => toggleGroup(ids)}
            aria-label={`Select ${title}`}
          />
        ),
      }
    })
    .filter(group => group.rows.length > 0)

  if (!filteredCategories.length)
    return (
      <div className='mt-14 flex h-full w-full flex-col items-center justify-center gap-5'>
        <div className='flex flex-col items-center justify-center'>
          <Search size={32} className='mb-4 text-muted-foreground' />
          <p className='text-center text-sm text-muted-foreground'>
            No categories match your filters
          </p>
        </div>
        <Button onClick={clearFilters}>Clear Filters</Button>
      </div>
    )

  return (
    <div className='min-w-0 w-full pb-8'>
      <ConfirmDialog />
      <div className='flex flex-wrap items-center gap-2 py-4'>
        <Button
          onClick={() => {
            void handleBulkDelete()
          }}
          disabled={busy || !count || !deleteCategoriesAction}
          size='sm'
          variant='outline'
          className='font-normal text-xs'
        >
          <Trash className='size-4 mr-2' />
          Delete ({count})
        </Button>
        <Button
          onClick={() => {
            setNewType(null)
            setIsBulkEditOpen(true)
          }}
          disabled={busy || !count || !updateCategoriesAction}
          size='sm'
          variant='outline'
          className='font-normal text-xs'
        >
          <Edit className='size-4 mr-2' />
          Edit ({count})
        </Button>
      </div>
      <GroupedTable
        columns={columns}
        groups={groups}
        getRowId={row => row.id}
        getRowClassName={row => (selectedIds.has(row.id) ? 'bg-muted' : '')}
        emptyMessage='No categories match your filters'
      />
      <div className='mt-2 text-sm text-muted-foreground'>
        {count} of {filteredCategories.length} categories selected
      </div>
      <Dialog
        open={isBulkEditOpen}
        onOpenChange={open => {
          if (!pending) setIsBulkEditOpen(open)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit categories ({count})</DialogTitle>
            <DialogDescription>Change the type of the selected categories.</DialogDescription>
          </DialogHeader>
          <div className='flex flex-wrap gap-2'>
            {(['expense', 'income'] as const).map(type => (
              <Button
                key={type}
                type='button'
                variant={newType === type ? 'default' : 'outline'}
                aria-pressed={newType === type}
                disabled={busy}
                onClick={() => setNewType(type)}
              >
                {type === 'expense' ? t('filter.expenses') : t('filter.income')}
              </Button>
            ))}
          </div>
          <DialogFooter>
            <Button variant='outline' disabled={pending} onClick={() => setIsBulkEditOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={busy || !newType || !count || !updateCategoriesAction}
              onClick={() => {
                void handleBulkEdit()
              }}
            >
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
