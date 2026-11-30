'use client'

import { useId, useState, type CSSProperties, type ReactNode } from 'react'

export type ColumnVisibility = 'always' | 'medium' | 'wide'

export type GroupedTableColumn<T> = {
  id: string
  header: ReactNode
  /** Accessible name for a cell when the header is not plain text. */
  label?: string
  cell: (row: T) => ReactNode
  visibility?: ColumnVisibility
  /** CSS Grid track, e.g. minmax(0, 1fr) or 6rem. */
  width?: string
  align?: 'left' | 'right'
}

export type GroupedTableGroup<T> = {
  id: string
  title: ReactNode
  rows: readonly T[]
  summary?: ReactNode
  defaultOpen?: boolean
  hideHeader?: boolean
}

export type GroupedTableProps<T> = {
  columns: readonly GroupedTableColumn<T>[]
  groups: readonly GroupedTableGroup<T>[]
  getRowId: (row: T) => string | number
  className?: string
  getRowClassName?: (row: T) => string
  emptyMessage?: string
}

// Keep the classes literal so Tailwind v4 can discover them at build time.
const visibilityClasses: Record<ColumnVisibility, string> = {
  always: 'block',
  medium: 'hidden @min-[39.5rem]:block',
  wide: 'hidden @min-[47.5rem]:block',
}

const gridClass = [
  'grid min-w-0 items-center gap-x-2 px-2 @min-[39.5rem]:gap-x-3 @min-[39.5rem]:px-3',
  'grid-cols-[var(--gt-compact)]',
  '@min-[39.5rem]:grid-cols-[var(--gt-medium)]',
  '@min-[47.5rem]:grid-cols-[var(--gt-wide)]',
].join(' ')

function tracks<T>(columns: readonly GroupedTableColumn<T>[], level: number) {
  const rank = { always: 0, medium: 1, wide: 2 }
  return columns
    .filter(column => rank[column.visibility ?? 'always'] <= level)
    .map(column => column.width ?? 'minmax(0, 1fr)')
    .join(' ')
}

function cellClass<T>(column: GroupedTableColumn<T>) {
  return [
    'min-w-0 ',
    visibilityClasses[column.visibility ?? 'always'],
    column.align === 'right' ? 'text-right tabular-nums' : 'text-left',
  ].join(' ')
}

function GroupSection<T>({
  group,
  columns,
  getRowId,
  emptyMessage,
  getRowClassName,
}: {
  group: GroupedTableGroup<T>
  columns: readonly GroupedTableColumn<T>[]
  getRowId: (row: T) => string | number
  emptyMessage: string
  getRowClassName?: (row: T) => string
}) {
  const [open, setOpen] = useState(group.defaultOpen ?? true)
  const id = useId()

  return (
    <section aria-labelledby={group.hideHeader ? undefined : `${id}-heading`} className='min-w-0'>
      {!group.hideHeader && (
        <h3 id={`${id}-heading`}>
          <button
            type='button'
            aria-expanded={open}
            aria-controls={`${id}-rows`}
            onClick={() => setOpen(previous => !previous)}
            className='flex w-full min-w-0 items-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-left text-sm font-medium text-primary-foreground hover:bg-primary/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
          >
            <svg
              aria-hidden='true'
              viewBox='0 0 24 24'
              fill='none'
              stroke='currentColor'
              strokeWidth='2'
              strokeLinecap='round'
              strokeLinejoin='round'
              className={`size-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`}
            >
              <path d='m9 18 6-6-6-6' />
            </svg>
            <span className='min-w-0 flex-1 truncate'>{group.title}</span>
            <span className='shrink-0 rounded-full bg-background px-2 py-0.5 text-xs tabular-nums text-muted-foreground'>
              {group.rows.length}
            </span>
            {group.summary != null && (
              <span className='shrink-0 tabular-nums'>{group.summary}</span>
            )}
          </button>
        </h3>
      )}

      <div id={`${id}-rows`} hidden={!group.hideHeader && !open}>
        {group.rows.length === 0 ? (
          <p className='px-3 py-4 text-sm text-muted-foreground'>{emptyMessage}</p>
        ) : (
          <ul role='list' className='min-w-0 divide-y divide-border/60 py-1'>
            {group.rows.map(row => (
              <li
                key={getRowId(row)}
                className={`${gridClass} rounded-md py-3 text-sm hover:bg-muted/50 focus-within:bg-muted/50 ${getRowClassName?.(row) ?? ''}`}
              >
                {columns.map(column => (
                  <div key={column.id} className={cellClass(column)}>
                    {(column.label ?? (typeof column.header === 'string' ? column.header : '')) && (
                      <span className='sr-only'>{column.label ?? column.header}: </span>
                    )}
                    <div className='min-w-0'>{column.cell(row)}</div>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

/** Responsive grouped list using CSS Grid and container queries. */
export function GroupedTable<T>({
  columns,
  groups,
  getRowId,
  className = '',
  getRowClassName,
  emptyMessage = 'No hay registros.',
}: GroupedTableProps<T>) {
  const style = {
    '--gt-compact': tracks(columns, 0),
    '--gt-medium': tracks(columns, 1),
    '--gt-wide': tracks(columns, 2),
  } as CSSProperties

  return (
    <div className={`@container w-full min-w-0 ${className}`} style={style}>
      <div className='min-w-0 space-y-3 rounded-xl border border-border bg-card p-2 text-card-foreground'>
        <div className={`${gridClass} py-2 text-base font-medium text-muted-foreground`}>
          {columns.map(column => (
            <div key={column.id} className={cellClass(column)}>
              {column.header}
            </div>
          ))}
        </div>
        {groups.length === 0 ? (
          <p className='px-3 py-6 text-center text-sm text-muted-foreground'>{emptyMessage}</p>
        ) : (
          groups.map(group => (
            <GroupSection
              key={group.id}
              group={group}
              columns={columns}
              getRowId={getRowId}
              emptyMessage={emptyMessage}
              getRowClassName={getRowClassName}
            />
          ))
        )}
      </div>
    </div>
  )
}
