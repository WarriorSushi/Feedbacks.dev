'use client'

import { ArrowUpDown, Search } from 'lucide-react'
import { CustomSelect } from '@/components/ui/custom-select'
import { cn } from '@/lib/utils'
import { typeConfig, type FilterType, type SortMode } from './board-types'

interface BoardFiltersProps {
  showTypes: string[]
  filter: FilterType
  sort: SortMode
  search: string
  onFilterChange: (filter: FilterType) => void
  onSortChange: (sort: SortMode) => void
  onSearchChange: (search: string) => void
}

export function BoardFilters({
  showTypes,
  filter,
  sort,
  search,
  onFilterChange,
  onSortChange,
  onSearchChange,
}: BoardFiltersProps) {
  const filterTabs: Array<{ value: FilterType; label: string }> = [
    { value: 'all', label: 'All' },
    ...showTypes.map((type) => ({
      value: type as FilterType,
      label: typeConfig[type]?.label || type,
    })),
  ]

  return (
    <section className="border border-border bg-card p-2.5 shadow-[var(--shadow-card)] sm:px-3.5">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1">
          {filterTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => onFilterChange(tab.value)}
              className={cn(
                'cursor-pointer border px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.04em] transition-colors',
                filter === tab.value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border/60 bg-surface-raised/65 text-muted-foreground hover:border-border hover:text-foreground',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Search requests..."
              aria-label="Search board requests"
              className="h-8 w-full border border-border bg-surface-overlay pl-8 pr-2.5 font-mono text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring dark:bg-surface-inset"
            />
          </div>
          <div className="min-w-[154px]">
            <CustomSelect<SortMode>
              ariaLabel="Sort board requests"
              mono
              triggerClassName="h-8 text-xs"
              leadingIcon={<ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground" />}
              value={sort}
              onChange={onSortChange}
              options={[
                { value: 'votes', label: 'Most voted' },
                { value: 'newest', label: 'Newest' },
                { value: 'status', label: 'By status' },
              ]}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
