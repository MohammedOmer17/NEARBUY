import { useMemo } from 'react'
import { deduplicateCategories } from '../../utils/categories'

export default function CategoryChips({ categories = [], value, onChange }) {
  const cleanCategories = useMemo(() => deduplicateCategories(categories), [categories])

  if (cleanCategories.length < 2) return null

  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1" role="tablist" aria-label="Categories">
      {cleanCategories.map((c) => {
        const active = (c === 'All' && !value) || c === value
        return (
          <button
            key={`category-chip-${c}`}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(c === 'All' ? '' : c)}
            className={`h-9 shrink-0 rounded-full px-4 text-xs font-bold transition-all duration-150 ${
              active
                ? 'bg-gradient-to-r from-[#F97316] to-[#EA580C] text-ink shadow-md shadow-brand-500/25'
                : 'bg-[#FFFFFF] border border-[#E5E7EB] text-[#6B7280] hover:bg-[#FFF7ED] hover:text-ink'
            }`}
          >
            {c}
          </button>
        )
      })}
    </div>
  )
}
