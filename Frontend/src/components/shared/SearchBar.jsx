import { Search, X } from 'lucide-react'

export default function SearchBar({ value, onChange, placeholder = 'Search for products or shops...', className = '' }) {
  return (
    <div className={`flex h-12 items-center gap-3 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] px-4 shadow-card transition focus-within:border-[#F97316] focus-within:ring-2 focus-within:ring-[#F97316]/20 ${className}`}>
      <Search className="h-5 w-5 shrink-0 text-[#6B7280]" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-[#6B7280]/70 [&::-webkit-search-cancel-button]:hidden text-sm"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="text-[#6B7280] hover:text-ink transition"
        >
          <X className="h-5 w-5" />
        </button>
      )}
    </div>
  )
}
