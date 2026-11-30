'use client'

import { useConfirm } from '@/hooks/use-confirm'
import { Transaction } from '@/interfaces'
import { getTransactionTypeConfig } from '@/lib/transaction-types'
import { fmtDate } from '@/lib/utils'
import { Trash } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Badge } from '../../ui/badge'
import { Button } from '../../ui/button'
import { Checkbox } from '../../ui/checkbox'
import { GroupedTable, type GroupedTableColumn, type GroupedTableGroup } from '../grouped-table'
import { BulkCategoryDrawer } from './BulkCategoryDrawer'
import { CategoryColumn } from './CategoryColumn'
import Pagination from './Pagination'
import { Actions } from './actions'

interface DataTableProps {
  data: Transaction[]
  categories: { id: string; name: string }[]
  onBulkDelete: (ids: string[]) => void | Promise<void>
  onBulkCategoryChange: (categoryId: string, ids: string[]) => void | Promise<void>
  disabled?: boolean
  totalPages: number
  currentPage: number
}

// Reset selection when the URL filters, sort or page change.
export function DataTable(props: DataTableProps) {
  const searchParams = useSearchParams()
  return <DataTableContent key={`${props.currentPage}:${searchParams.toString()}`} {...props} />
}

function DataTableContent({
  data,
  categories,
  onBulkDelete,
  onBulkCategoryChange,
  disabled,
  totalPages,
  currentPage,
}: DataTableProps) {
  const t = useTranslations('handledmoney.transaction')
  const router = useRouter()
  const searchParams = useSearchParams()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isCategoryDrawerOpen, setIsCategoryDrawerOpen] = useState(false)
  const [ConfirmDialog, confirm] = useConfirm(
    t('table.confirm_title'),
    t('table.confirm_description'),
  )

  // Never submit IDs that are no longer on the visible page after a refresh.
  const visibleSelectedIds = data.filter(row => selectedIds.has(row.id)).map(row => row.id)
  const count = visibleSelectedIds.length
  const isAllSelected = data.length > 0 && count === data.length
  const isSomeSelected = count > 0 && !isAllSelected

  function handlePageChange(page: number) {
    const params = new URLSearchParams(searchParams.toString())
    params.set('page', String(page))
    router.push(`?${params.toString()}`)
  }

  function toggleRow(id: string) {
    setSelectedIds(previous => {
      const next = new Set(data.filter(row => previous.has(row.id)).map(row => row.id))
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    setSelectedIds(isAllSelected ? new Set() : new Set(data.map(row => row.id)))
  }

  async function handleBulkDelete() {
    if (!count || disabled) return
    if (await confirm()) {
      await onBulkDelete(visibleSelectedIds)
      setSelectedIds(new Set())
    }
  }

  function handleBulkCategoryChange(categoryId: string, ids: string[]) {
    const visible = new Set(visibleSelectedIds)
    const validIds = ids.filter(id => visible.has(id))
    if (!validIds.length || disabled) return
    // Preserve the existing drawer callback contract (void).
    void onBulkCategoryChange(categoryId, validIds)
    setSelectedIds(new Set())
  }

  function renderType(row: Transaction) {
    const config = getTransactionTypeConfig(row.type)
    return <Badge variant={config.variant}>{t(config.labelKey)}</Badge>
  }

  const columns: GroupedTableColumn<Transaction>[] = [
    {
      id: 'select',
      header: (
        <Checkbox
          checked={isAllSelected || (isSomeSelected && 'indeterminate')}
          onCheckedChange={toggleAll}
          disabled={disabled || !data.length}
          aria-label={t('table.select_all')}
        />
      ),
      width: '1.25rem',
      cell: row => (
        <Checkbox
          checked={selectedIds.has(row.id)}
          onCheckedChange={() => toggleRow(row.id)}
          disabled={disabled}
          aria-label={t('table.select_row')}
        />
      ),
    },
    {
      id: 'date',
      header: t('table.header_date'),
      width: 'minmax(0, 1.1fr)',
      cell: row => (
        <div className='min-w-0'>
          <div className='truncate' title={fmtDate(row.date)}>
            {fmtDate(row.date)}
          </div>
          <div className='mt-1 min-w-0 @min-[39.5rem]:hidden'>
            <CategoryColumn categoryName={row.categoryName} />
          </div>
        </div>
      ),
    },
    {
      id: 'type',
      header: t('table.header_type'),
      visibility: 'medium',
      width: 'minmax(0, .8fr)',
      cell: renderType,
    },
    {
      id: 'amount',
      header: t('table.header_amount'),
      width: 'minmax(5rem, 1fr)',
      align: 'right',
      cell: row => (
        <div className='min-w-0'>
          <div className='break-all font-medium tabular-nums'>{row.amount}</div>
          <div className='mt-1 flex justify-end @min-[39.5rem]:hidden'>{renderType(row)}</div>
        </div>
      ),
    },
    {
      id: 'account',
      header: t('table.header_account'),
      visibility: 'medium',
      width: 'minmax(0, 1.1fr)',
      cell: row => (
        <span className='block truncate' title={row.accountName ?? undefined}>
          {row.accountName}
        </span>
      ),
    },
    {
      id: 'category',
      header: t('table.header_category'),
      visibility: 'medium',
      width: 'minmax(0, 1.2fr)',
      cell: row => <CategoryColumn categoryName={row.categoryName} />,
    },
    {
      id: 'notes',
      header: t('table.header_notes'),
      visibility: 'wide',
      width: 'minmax(0, 1.3fr)',
      cell: row => (
        <span className='block truncate' title={row.notes ?? undefined}>
          {row.notes}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      width: '4.375rem',
      align: 'right',
      cell: row => (
        <div className='flex justify-end'>
          <Actions id={row.id} />
        </div>
      ),
    },
  ]

  const groups: GroupedTableGroup<Transaction>[] = []
  const sort = searchParams.get('sort')
  if (data.length && sort && sort !== 'date') {
    // Do not reorder server results when sorting by amount or creation date.
    groups.push({ id: 'all', title: '', rows: data, hideHeader: true })
  } else {
    // Group consecutive dates without changing the order received from the server.
    let current: { date: string; rows: Transaction[] } | undefined
    for (const row of data) {
      const date = fmtDate(row.date)
      if (!current || current.date !== date) {
        current = { date, rows: [] }
        groups.push({ id: `date-${row.id}`, title: date, rows: current.rows })
      }
      current.rows.push(row)
    }
  }

  return (
    <div className='min-w-0'>
      <ConfirmDialog />
      {count > 0 && (
        <div className='flex flex-wrap items-center gap-2 py-4'>
          <Button
            onClick={handleBulkDelete}
            disabled={disabled}
            size='sm'
            variant='outline'
            className='font-normal text-xs'
          >
            <Trash className='size-4 mr-2' />
            {t('table.delete', { count })}
          </Button>
          <Button
            onClick={() => setIsCategoryDrawerOpen(true)}
            disabled={disabled}
            size='sm'
            variant='outline'
            className='font-normal text-xs'
          >
            {t('table.bulk_category', { count })}
          </Button>
        </div>
      )}
      <GroupedTable
        columns={columns}
        groups={groups}
        getRowId={row => row.id}
        getRowClassName={row => (selectedIds.has(row.id) ? 'bg-muted' : '')}
        emptyMessage={t('table.no_results')}
      />
      <div className='mt-2 text-sm text-muted-foreground'>
        {t('table.rows_selected', { selected: count, total: data.length })}
      </div>
      <Pagination
        page={currentPage}
        totalPages={totalPages}
        total={totalPages * data.length}
        shown={data.length}
        onPageChange={handlePageChange}
      />
      <BulkCategoryDrawer
        isOpen={isCategoryDrawerOpen && count > 0}
        onClose={() => setIsCategoryDrawerOpen(false)}
        selectedIds={visibleSelectedIds}
        categories={categories}
        onSubmit={handleBulkCategoryChange}
      />
    </div>
  )
}

// interface DataTableProps {
//   data: Transaction[]
//   categories: { id: string; name: string }[]
//   onBulkDelete: (ids: string[]) => void
//   onBulkCategoryChange: (categoryId: string, ids: string[]) => void
//   disabled?: boolean
//   totalPages: number
//   currentPage: number
// }

// export function DataTable({
//   data,
//   categories,
//   onBulkDelete,
//   onBulkCategoryChange,
//   disabled,
//   totalPages,
//   currentPage,
// }: DataTableProps) {
//   const t = useTranslations('handledmoney.transaction')
//   const router = useRouter()
//   const searchParams = useSearchParams()
//   const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
//   const [isCategoryDrawerOpen, setIsCategoryDrawerOpen] = useState(false)

//   const [ConfirmDialog, confirm] = useConfirm(
//     t('table.confirm_title'),
//     t('table.confirm_description'),
//   )

//   const createQueryString = useCallback(
//     (params: Record<string, string | null>) => {
//       const urlParams = new URLSearchParams(searchParams.toString())
//       Object.entries(params).forEach(([key, value]) => {
//         if (value === null) urlParams.delete(key)
//         else urlParams.set(key, value)
//       })
//       return urlParams.toString()
//     },
//     [searchParams],
//   )

//   function handlePageChange(page: number) {
//     router.push(`?${createQueryString({ page: page.toString() })}`)
//   }

//   function toggleRow(id: string) {
//     setSelectedIds(prev => {
//       const next = new Set(prev)
//       if (next.has(id)) {
//         next.delete(id)
//       } else {
//         next.add(id)
//       }
//       return next
//     })
//   }

//   function toggleAll() {
//     if (data.every(t => selectedIds.has(t.id))) {
//       setSelectedIds(new Set())
//     } else {
//       setSelectedIds(new Set(data.map(t => t.id)))
//     }
//   }

//   const isAllSelected = data.length > 0 && data.every(t => selectedIds.has(t.id))
//   const isSomeSelected = data.some(t => selectedIds.has(t.id)) && !isAllSelected

//   async function handleBulkDelete() {
//     const ok = await confirm()
//     if (ok) {
//       onBulkDelete(Array.from(selectedIds))
//       setSelectedIds(new Set())
//     }
//   }

//   function handleBulkCategoryChange(categoryId: string, ids: string[]) {
//     onBulkCategoryChange(categoryId, ids)
//     setSelectedIds(new Set())
//   }

//   return (
//     <div>
//       <ConfirmDialog />
//       {/* Bulk action bar */}
//       <div className='flex items-center gap-2 py-4'>
//         {selectedIds.size > 0 && (
//           <>
//             <Button
//               onClick={handleBulkDelete}
//               disabled={disabled}
//               size='sm'
//               variant='outline'
//               className='font-normal text-xs'
//             >
//               <Trash className='size-4 mr-2' />
//               {t('table.delete', { count: selectedIds.size })}
//             </Button>
//             <Button
//               onClick={() => setIsCategoryDrawerOpen(true)}
//               disabled={disabled}
//               size='sm'
//               variant='outline'
//               className='font-normal text-xs'
//             >
//               {t('table.bulk_category', { count: selectedIds.size })}
//             </Button>
//           </>
//         )}
//       </div>
//       <div className='rounded-md border'>
//         <Table>
//           <TableHeader>
//             <TableRow>
//               <TableHead className='w-10'>
//                 <Checkbox
//                   checked={isAllSelected || (isSomeSelected && 'indeterminate')}
//                   onCheckedChange={toggleAll}
//                   aria-label={t('table.select_all')}
//                 />
//               </TableHead>
//               <TableHead>{t('table.header_date')}</TableHead>
//               <TableHead>{t('table.header_type')}</TableHead>
//               <TableHead>{t('table.header_amount')}</TableHead>
//               <TableHead>{t('table.header_account')}</TableHead>
//               <TableHead>{t('table.header_category')}</TableHead>
//               <TableHead>{t('table.header_notes')}</TableHead>
//               <TableHead className='w-17.5'></TableHead>
//             </TableRow>
//           </TableHeader>
//           <TableBody>
//             {data.length > 0 ? (
//               data.map(transaction => {
//                 const config = getTransactionTypeConfig(transaction.type)
//                 return (
//                   <TableRow
//                     key={transaction.id}
//                     data-state={selectedIds.has(transaction.id) ? 'selected' : undefined}
//                   >
//                     <TableCell>
//                       <Checkbox
//                         checked={selectedIds.has(transaction.id)}
//                         onCheckedChange={() => toggleRow(transaction.id)}
//                         aria-label={t('table.select_row')}
//                       />
//                     </TableCell>
//                     <TableCell>{fmtDate(transaction.date)}</TableCell>
//                     <TableCell>
//                       <Badge variant={config.variant}>{t(config.labelKey)}</Badge>
//                     </TableCell>
//                     <TableCell>{transaction.amount}</TableCell>
//                     <TableCell>{transaction.accountName}</TableCell>
//                     <TableCell>
//                       <CategoryColumn categoryName={transaction.categoryName} />
//                     </TableCell>
//                     <TableCell className='max-w-50 truncate'>{transaction.notes}</TableCell>
//                     <TableCell>
//                       <Actions id={transaction.id} />
//                     </TableCell>
//                   </TableRow>
//                 )
//               })
//             ) : (
//               <TableRow>
//                 <TableCell colSpan={8} className='h-24 text-center'>
//                   {t('table.no_results')}
//                 </TableCell>
//               </TableRow>
//             )}
//           </TableBody>
//         </Table>
//       </div>
//       <div className='flex-1 text-sm mt-2 text-muted-foreground'>
//         {t('table.rows_selected', {
//           selected: selectedIds.size,
//           total: data.length,
//         })}
//       </div>
//       <Pagination
//         page={currentPage}
//         totalPages={totalPages}
//         total={totalPages * data.length}
//         shown={data.length}
//         onPageChange={handlePageChange}
//       />

//       <BulkCategoryDrawer
//         isOpen={isCategoryDrawerOpen}
//         onClose={() => setIsCategoryDrawerOpen(false)}
//         selectedIds={Array.from(selectedIds)}
//         categories={categories}
//         onSubmit={handleBulkCategoryChange}
//       />
//     </div>
//   )
// }
