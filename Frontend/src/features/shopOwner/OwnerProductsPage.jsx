import { useEffect, useRef, useState } from 'react'
import {
  Plus,
  Trash2,
  Edit2,
  Search,
  Camera,
  X,
  CheckCircle2,
  AlertCircle,
  PackageSearch,
  Upload,
} from 'lucide-react'
import { shopOwnerApi } from '../../services/api'
import {
  findExactCatalogueMatch,
  isUsableCatalogueImage,
  normalizeCatalogueName,
} from '../../services/normalizers'
import PageHeader from '../../components/shared/PageHeader'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import { formatCurrency } from '../../utils/format'
import ProductImage from '../../components/shared/ProductImage'
import BarcodeScannerModal from '../../components/shared/BarcodeScannerModal'
import { OwnerProductRowSkeleton } from '../../components/ui/SkeletonLayouts'
import ErrorState from '../../components/ui/ErrorState'

const CATEGORIES = [
  'Rice, Grains & Cereals',
  'Atta, Flours & Staples',
  'Dals & Pulses',
  'Edible Oils & Ghee',
  'Spices & Masalas',
  'Dairy & Eggs',
  'Sugar, Salt & Sweeteners',
  'Snacks & Biscuits',
  'Beverages & Tea/Coffee',
  'Breakfast & Packaged Food',
  'Personal Care',
  'Household & Cleaning',
  'Grocery & Kirana',
  'Snacks & Munchies',
  'Beverages',
  'Staples & Grains',
  'Household Essentials',
]

const UNITS = ['kg', 'g', 'ltr', 'ml', 'packet', 'piece']

const DEFAULT_FORM = {
  name: '',
  category: 'Grocery & Kirana',
  price: '',
  unit: 'packet',
  packSize: '',
  quantity: '20',
  description: '',
  brand: '',
  image: '',
  canonicalProductId: null,
  barcode: '',
  barcodeFormat: '',
  qrPayload: '',
}

export default function OwnerProductsPage() {
  const [shop, setShop] = useState(null)
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all') // 'all' | 'in_stock' | 'out_of_stock'
  const [modalOpen, setModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [form, setForm] = useState(DEFAULT_FORM)
  const [saving, setSaving] = useState(false)
  const [deleteConfirmId, setDeleteConfirmId] = useState(null)
  const [error, setError] = useState('')
  const [modalError, setModalError] = useState('')

  // Live Autocomplete Suggestions State
  const [suggestions, setSuggestions] = useState([])
  const [suggestionsLoading, setSuggestionsLoading] = useState(false)
  const [suggestionsError, setSuggestionsError] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1)
  const [isTypingName, setIsTypingName] = useState(false)
  const dropdownContainerRef = useRef(null)
  const nameInputRef = useRef(null)
  const fileInputRef = useRef(null)
  const priceInputRef = useRef(null)
  const catalogueImageRef = useRef('')
  const [scannerOpen, setScannerOpen] = useState(false)
  const [barcodeSource, setBarcodeSource] = useState('')
  const [barcodeLookupMessage, setBarcodeLookupMessage] = useState('')
  const [imageReviewMessage, setImageReviewMessage] = useState('')

  const loadData = async () => {
    setLoadError('')
    try {
      setLoading(true)
      const profile = await shopOwnerApi.me()
      const nextShop = profile?.shop ?? null
      setShop(nextShop)
      if (nextShop?._id) {
        const nextProducts = await shopOwnerApi.listProducts(nextShop._id)
        setProducts(Array.isArray(nextProducts) ? nextProducts : [])
      }
      setError('')
    } catch (err) {
      const message = err?.response?.data?.message || 'Unable to load products.'
      setLoadError(message)
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Debounced search for live autocomplete product suggestions
  useEffect(() => {
    if (editingProduct || !modalOpen || !isTypingName) {
      setSuggestions([])
      setShowSuggestions(false)
      setSuggestionsLoading(false)
      return
    }

    const trimmedName = form.name.trim()
    if (trimmedName.length < 2) {
      setSuggestions([])
      setShowSuggestions(false)
      setSuggestionsLoading(false)
      setSuggestionsError(false)
      return
    }

    setSuggestionsLoading(true)
    setSuggestionsError(false)
    setSuggestions([])
    let active = true

    const timer = setTimeout(async () => {
      try {
        const results = await shopOwnerApi.suggestions(trimmedName)
        if (active) {
          const nextSuggestions = Array.isArray(results) ? results : []
          const exactMatch = findExactCatalogueMatch(nextSuggestions, trimmedName)
          setSuggestions(nextSuggestions)
          setActiveSuggestionIndex(-1)
          if (exactMatch.status === 'exact' && exactMatch.image) {
            catalogueImageRef.current = exactMatch.image
            setForm((previous) => (
              normalizeCatalogueName(previous.name) === normalizeCatalogueName(trimmedName) &&
              (!previous.image || previous.image === catalogueImageRef.current)
                ? { ...previous, image: exactMatch.image }
                : previous
            ))
            setImageReviewMessage('Image matched from the existing NearBuy catalogue.')
          } else if (exactMatch.status === 'exact') {
            catalogueImageRef.current = ''
            setImageReviewMessage('This exact catalogue product has no usable image. Image review is needed.')
          } else if (exactMatch.status === 'ambiguous') {
            catalogueImageRef.current = ''
            setImageReviewMessage('Multiple exact catalogue entries match this name. Image review is needed.')
          } else {
            catalogueImageRef.current = ''
            setImageReviewMessage('No exact catalogue image match was found. Image review is needed.')
          }
        }
      } catch (err) {
        if (active) {
          setSuggestionsError(true)
          setSuggestions([])
          catalogueImageRef.current = ''
          setImageReviewMessage('Catalogue image could not be checked. Review the image before saving.')
        }
      } finally {
        if (active) setSuggestionsLoading(false)
      }
    }, 250)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [form.name, modalOpen, editingProduct, isTypingName])

  // Dismiss dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(e.target)
      ) {
        setShowSuggestions(false)
        setIsTypingName(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleOpenAdd = () => {
    setEditingProduct(null)
    setForm(DEFAULT_FORM)
    catalogueImageRef.current = ''
    setImageReviewMessage('')
    setBarcodeSource('')
    setBarcodeLookupMessage('')
    setScannerOpen(false)
    setSuggestions([])
    setShowSuggestions(false)
    setActiveSuggestionIndex(-1)
    setIsTypingName(false)
    setModalError('')
    setModalOpen(true)
  }

  const handleOpenEdit = (p) => {
    setEditingProduct(p)
    const canonicalImage = p.canonicalProduct?.image || ''
    const image = isUsableCatalogueImage(canonicalImage)
      ? canonicalImage
      : isUsableCatalogueImage(p.image)
        ? p.image
        : ''
    catalogueImageRef.current = image === canonicalImage ? image : ''
    setImageReviewMessage(image ? '' : 'This product has no usable image. Image review is needed.')
    setModalError('')
    setSuggestions([])
    setShowSuggestions(false)
    setForm({
      name: p.canonicalProduct?.name || p.name || '',
      category: p.canonicalProduct?.category || p.category || 'Grocery & Kirana',
      price: String(p.price || ''),
      unit: p.canonicalProduct?.unit || p.unit || 'packet',
      packSize: p.canonicalProduct?.packSize || p.packSize || '',
      quantity: String(p.quantity ?? ''),
      description: p.description || '',
      brand: p.canonicalProduct?.brand || p.brand || '',
      image,
      canonicalProductId: p.canonicalProductId || p.canonicalProduct?._id || p.canonicalProduct || null,
      barcode: p.barcode || '',
      barcodeFormat: p.barcodeFormat || '',
      qrPayload: p.qrPayload || '',
    })
    setModalOpen(true)
  }

  const handleSelectSuggestion = (item) => {
    const image = isUsableCatalogueImage(item.image) ? item.image : ''
    catalogueImageRef.current = image
    setImageReviewMessage(
      image
        ? 'Image matched from the existing NearBuy catalogue.'
        : 'This catalogue product has no usable image. Image review is needed.'
    )
    setForm((prev) => ({
      ...prev,
      name: item.name,
      category: item.category || prev.category,
      brand: item.brand || prev.brand,
      unit: item.unit || prev.unit,
      image,
      packSize: item.packSize || '',
      description: item.description || prev.description,
      canonicalProductId: item.canonicalProductId || item._id || item.id,
    }))
    setShowSuggestions(false)
    setIsTypingName(false)
    setActiveSuggestionIndex(-1)
    setModalError('')
  }

  const handleSelectCreateNew = () => {
    const selectedCatalogueImage = catalogueImageRef.current
    catalogueImageRef.current = ''
    setForm((prev) => ({
      ...prev,
      canonicalProductId: null,
      ...(selectedCatalogueImage && prev.image === selectedCatalogueImage ? { image: '' } : {}),
    }))
    setImageReviewMessage('')
    setShowSuggestions(false)
    setIsTypingName(false)
    setActiveSuggestionIndex(-1)
  }

  const handleBarcodeDetected = async ({ code, format, qrPayload }) => {
    setScannerOpen(false)
    catalogueImageRef.current = ''
    setImageReviewMessage('')
    setBarcodeLookupMessage('')
    try {
      const result = await shopOwnerApi.lookupBarcode(code, format, qrPayload)

      if (result?.source === 'shop') {
        setBarcodeSource('shop')
        setBarcodeLookupMessage('This product is already listed in your shop.')
        const existing = products.find((item) =>
          String(item._id) === String(result.existingShopProductId)
        )
        if (existing) {
          handleOpenEdit(existing)
        }
        return
      }

      if (result?.source === 'ambiguous') {
        setBarcodeSource('ambiguous')
        setBarcodeLookupMessage(result.message || 'Multiple catalogue products match this barcode. Resolve it manually.')
      } else if (result?.source === 'canonical') {
        setBarcodeSource('canonical')
        setBarcodeLookupMessage('Existing NearBuy Catalog')
      } else if (result?.source === 'openfoodfacts') {
        setBarcodeSource('openfoodfacts')
        setBarcodeLookupMessage('Found via Open Food Facts')
      } else {
        setBarcodeSource('none')
        setBarcodeLookupMessage(result?.message || 'No catalogue match found. You can enter the product manually.')
      }

      const draft = result?.draft
      catalogueImageRef.current = isUsableCatalogueImage(draft?.image) ? draft.image : ''
      setForm((previous) => ({
        ...previous,
        name: draft?.name || previous.name,
        brand: draft?.brand || previous.brand,
        category: draft?.category || previous.category,
        unit: draft?.unit || previous.unit,
        packSize: draft?.packSize || previous.packSize,
        image: draft?.image || previous.image,
        price: draft?.price !== undefined && draft?.price !== null ? String(draft.price) : previous.price,
        quantity: draft?.quantity !== undefined && draft?.quantity !== null ? String(draft.quantity) : previous.quantity,
        canonicalProductId: result?.canonicalProductId || previous.canonicalProductId,
        barcode: result?.barcode || (/^\d+$/.test(code) ? code : ''),
        barcodeFormat: result?.barcodeFormat || (format === 'ean_13' ? 'EAN_13' : format === 'upc_a' ? 'UPC_A' : format === 'ean_8' ? 'EAN_8' : format === 'qr_code' ? 'QR' : 'UNKNOWN'),
        qrPayload: qrPayload || (format === 'qr_code' ? code : ''),
      }))
      setModalError('')
      setTimeout(() => priceInputRef.current?.focus(), 0)
    } catch (err) {
      setBarcodeSource('none')
      setBarcodeLookupMessage(err?.response?.data?.message || 'Barcode lookup failed. You can continue with manual entry.')
      setForm((previous) => ({
        ...previous,
        barcode: /^\d+$/.test(code) ? code : '',
        barcodeFormat: format === 'ean_13' ? 'EAN_13' : format === 'upc_a' ? 'UPC_A' : format === 'ean_8' ? 'EAN_8' : format === 'qr_code' ? 'QR' : 'UNKNOWN',
        qrPayload: qrPayload || (format === 'qr_code' ? code : ''),
      }))
    }
  }

  const handleNameKeyDown = (e) => {
    if (!showSuggestions || editingProduct) return

    const showCreateOption = !suggestionsLoading && suggestions.length === 0
    const totalOptions = suggestions.length + (showCreateOption ? 1 : 0)

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveSuggestionIndex((prev) => (prev < totalOptions - 1 ? prev + 1 : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveSuggestionIndex((prev) => (prev > 0 ? prev - 1 : totalOptions - 1))
    } else if (e.key === 'Enter') {
      if (activeSuggestionIndex >= 0 && activeSuggestionIndex < suggestions.length) {
        e.preventDefault()
        handleSelectSuggestion(suggestions[activeSuggestionIndex])
      } else if (showCreateOption && activeSuggestionIndex === suggestions.length) {
        e.preventDefault()
        handleSelectCreateNew()
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setShowSuggestions(false)
      setActiveSuggestionIndex(-1)
    }
  }

  const updateField = (key) => (e) => {
    if (key === 'image') {
      catalogueImageRef.current = ''
      setImageReviewMessage('')
    }
    setForm((f) => ({ ...f, [key]: e.target.value }))
  }

  const handleImageFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      setModalError('Choose an image smaller than 5 MB.')
      e.target.value = ''
      return
    }
    setSaving(true)
    shopOwnerApi.imageKitAuth()
      .then(async (auth) => {
        if (!auth?.publicKey) throw new Error('ImageKit upload is not configured')
        const upload = new FormData()
        upload.append('file', file)
        upload.append('fileName', file.name)
        upload.append('publicKey', auth.publicKey)
        upload.append('token', auth.token)
        upload.append('expire', String(auth.expire))
        upload.append('signature', auth.signature)
        upload.append('folder', '/nearbuy/products')
        const response = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
          method: 'POST',
          body: upload,
        })
        const payload = await response.json()
        if (!response.ok || !payload?.url) {
          throw new Error(payload?.message || 'Image upload failed')
        }
        setForm((f) => ({ ...f, image: payload.url }))
        catalogueImageRef.current = ''
        setImageReviewMessage('')
        setModalError('')
      })
      .catch((err) => {
        setModalError(err?.response?.data?.message || err?.message || 'Image upload failed. You can continue without changing the image.')
      })
      .finally(() => setSaving(false))
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setModalError('')

    if (!form.name.trim()) {
      setModalError('Product name is required.')
      return
    }
    const numPrice = Number(form.price)
    if (isNaN(numPrice) || numPrice < 0) {
      setModalError('Enter a valid price.')
      return
    }
    const numQty = Number(form.quantity)
    if (isNaN(numQty) || numQty < 0) {
      setModalError('Enter a valid stock quantity.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        price: numPrice,
        unit: form.unit,
        quantity: numQty,
        description: form.description.trim(),
        brand: form.brand.trim(),
        image: form.image.trim(),
        packSize: form.packSize.trim(),
        canonicalProductId: form.canonicalProductId || undefined,
        barcode: form.barcode || undefined,
        barcodeFormat: form.barcodeFormat || undefined,
        qrPayload: form.qrPayload || undefined,
      }

      if (editingProduct) {
        await shopOwnerApi.updateProduct(editingProduct._id || editingProduct.id, payload)
      } else {
        await shopOwnerApi.createProduct(payload)
      }

      setModalOpen(false)
      setEditingProduct(null)
      setModalError('')
      await loadData()
    } catch (err) {
      setModalError(err?.response?.data?.message || 'Unable to save product.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (productId) => {
    try {
      await shopOwnerApi.deleteProduct(productId)
      setDeleteConfirmId(null)
      await loadData()
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to delete product.')
    }
  }

  // Filter calculations
  const inStockCount = products.filter((p) => p.isAvailable && p.quantity > 0).length
  const outOfStockCount = products.filter((p) => !p.isAvailable || p.quantity <= 0).length

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      !query ||
      (p.canonicalProduct?.name || p.name)?.toLowerCase().includes(query.toLowerCase()) ||
      (p.canonicalProduct?.category || p.category)?.toLowerCase().includes(query.toLowerCase())

    if (!matchesSearch) return false
    if (filter === 'in_stock') return p.isAvailable && p.quantity > 0
    if (filter === 'out_of_stock') return !p.isAvailable || p.quantity <= 0
    return true
  })

  return (
    <div className="min-h-screen bg-[#FFF7ED] text-ink pb-28">
      <PageHeader title="Product Management" back={false} />

      <div className="px-4 pt-3 space-y-3">
        {error && (
          <p role="alert" className="rounded-2xl bg-danger/15 border border-danger/30 p-3 text-xs font-semibold text-danger">
            {error}
          </p>
        )}

        {/* Search input matching Storyboard Screen 7 */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6B7280]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products in inventory..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] text-xs font-medium text-ink outline-none focus:border-[#F97316] shadow-xs"
          />
        </div>

        {/* Filter Chips matching Storyboard Screen 7 */}
        <div className="flex gap-2">
          {[
            ['all', `All (${products.length})`],
            ['in_stock', `In Stock (${inStockCount})`],
            ['out_of_stock', `Out of Stock (${outOfStockCount})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all duration-150 whitespace-nowrap ${
                filter === key
                  ? 'bg-gradient-to-r from-[#F97316] to-[#EA580C] text-ink shadow-md shadow-brand-500/20'
                  : 'bg-[#FFFFFF] text-[#6B7280] border border-[#E5E7EB] hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Products List matching Storyboard Screen 7 */}
        <div className="space-y-2.5 pt-1">
          {loading && products.length === 0 ? (
            <div className="space-y-2.5" aria-busy="true" aria-label="Loading inventory">
              {[0, 1, 2, 3, 4].map((item) => <OwnerProductRowSkeleton key={item} />)}
            </div>
          ) : loadError ? (
            <ErrorState error={new Error(loadError)} onRetry={loadData} title="Could not load products" />
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-[#FFFFFF] p-8 text-center text-xs text-[#6B7280]">
              <PackageSearch className="mx-auto h-8 w-8 text-[#6B7280] mb-2" />
              No products found matching your filter.
            </div>
          ) : (
            filteredProducts.map((p) => {
              const inStock = p.isAvailable && p.quantity > 0
              return (
                <div
                  key={p._id}
                  className="rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] p-3.5 shadow-card flex items-center justify-between gap-3 text-ink"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="h-14 w-14 shrink-0 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] overflow-hidden grid place-items-center text-[#F97316]">
                      <ProductImage
                        src={isUsableCatalogueImage(p.canonicalProduct?.image)
                          ? p.canonicalProduct.image
                          : p.image}
                        alt={p.name}
                        category={p.canonicalProduct?.category || p.category} className="h-full w-full object-contain p-1" />
                    </div>

                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-xs text-ink">{p.canonicalProduct?.name || p.name}</h3>
                      <p className="text-[11px] text-[#6B7280]">
                        {p.canonicalProduct?.unit || p.unit || 'Standard'} · {p.canonicalProduct?.category || p.category}
                      </p>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="font-black text-xs text-ink">{formatCurrency(p.price)}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            inStock
                              ? 'bg-[#16A34A]/15 text-[#16A34A] border border-[#16A34A]/30'
                              : 'bg-[#DC2626]/15 text-[#DC2626] border border-[#DC2626]/30'
                          }`}
                        >
                          {inStock ? `In Stock (${p.quantity})` : 'Out of Stock'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(p)}
                      className="grid h-8 w-8 place-items-center rounded-lg bg-[#FFFFFF] text-[#6B7280] hover:text-[#F97316] transition active:scale-95"
                      aria-label="Edit product"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmId(p._id)}
                      className="grid h-8 w-8 place-items-center rounded-lg bg-[#FFFFFF] text-[#6B7280] hover:text-danger transition active:scale-95"
                      aria-label="Delete product"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Floating Add Product Button matching Storyboard Screen 7 */}
      <div className="fixed inset-x-0 bottom-16 z-30 mx-auto w-full max-w-md lg:max-w-xl px-4">
        <Button
          full
          onClick={handleOpenAdd}
          className="text-xs py-3 shadow-lg shadow-brand-500/30 flex items-center justify-center gap-1.5"
        >
          <Plus className="h-4 w-4" /> Add New Product
        </Button>
      </div>

      {/* Add / Edit Product Modal matching Storyboard Screen 8 */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] border border-[#E5E7EB] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] text-ink">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
              <h3 className="text-base font-extrabold text-ink">
                {editingProduct ? 'Edit Product' : 'Add Product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-full bg-[#FFFFFF] text-[#6B7280] hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-3.5">
              {modalError && (
                <div
                  role="alert"
                  className="rounded-2xl bg-danger/15 border border-danger/30 p-3 text-xs font-semibold text-danger flex items-center gap-2"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-danger" />
                  <span className="flex-1">{modalError}</span>
                  <button
                    type="button"
                    onClick={() => setModalError('')}
                    className="text-danger hover:opacity-75"
                    aria-label="Dismiss error"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {!editingProduct && (
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="w-full rounded-2xl border border-[#FDBA74] bg-[#FFF7ED] px-4 py-3 text-xs font-bold text-[#EA580C] flex items-center justify-center gap-2"
                >
                  <Camera className="h-4 w-4" />
                  Scan Barcode
                </button>
              )}

              {barcodeLookupMessage && (
                <div className="rounded-2xl border border-[#FDBA74] bg-[#FFF7ED] px-3 py-2 text-[11px] font-semibold text-[#6B7280]">
                  {barcodeLookupMessage}
                  {barcodeSource && barcodeSource !== 'none' && barcodeSource !== 'ambiguous' && (
                    <span className="ml-2 inline-flex rounded-full border border-[#F97316]/30 bg-[#F97316]/15 px-2 py-0.5 text-[10px] font-bold text-[#EA580C]">
                      {barcodeSource === 'canonical' ? 'Existing NearBuy Catalog' : barcodeSource === 'openfoodfacts' ? 'Open Food Facts' : 'Existing listing'}
                    </span>
                  )}
                </div>
              )}

              {/* Product Photo preview / upload URL */}
              <div>
                <label className="block text-xs font-semibold text-[#6B7280] mb-1">Product Photo</label>
                <div className="flex items-center gap-3">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="relative h-16 w-16 shrink-0 rounded-2xl bg-[#FFFFFF] border border-[#E5E7EB] grid place-items-center overflow-hidden cursor-pointer hover:border-[#F97316] transition group"
                    title="Click to upload image file"
                  >
                    {form.image ? (
                      <ProductImage src={form.image} alt="Preview" category={form.category}
                        className="h-full w-full object-contain p-1" />
                    ) : (
                      <div className="flex flex-col items-center">
                        <Camera className="h-5 w-5 text-[#6B7280] group-hover:text-[#F97316] transition" />
                        <span className="text-[9px] text-[#6B7280] font-medium mt-0.5">Upload</span>
                      </div>
                    )}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageFileChange}
                    className="hidden"
                  />
                  <div className="flex-1 space-y-1">
                    <input
                      type="url"
                      value={form.image.startsWith('data:') ? '' : form.image}
                      onChange={updateField('image')}
                      placeholder={form.image.startsWith('data:') ? 'Image uploaded from device' : 'Paste image URL (optional)'}
                      className="w-full text-xs p-2.5 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] text-ink outline-none focus:border-[#F97316]"
                    />
                    {form.image && (
                      <button
                        type="button"
                        onClick={() => {
                          catalogueImageRef.current = ''
                          setImageReviewMessage('')
                          setForm((current) => ({ ...current, image: '' }))
                        }}
                        className="text-[10px] text-danger hover:underline font-semibold block"
                      >
                        Remove photo
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Dynamic Product Name Input with Live Autocomplete Suggestions */}
              <div className="relative" ref={dropdownContainerRef}>
                <label className="block text-xs font-semibold text-[#6B7280] mb-1">
                  Product Name
                  {form.canonicalProductId && (
                    <span className="ml-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#FB923C] bg-[#F97316]/15 px-2 py-0.5 rounded-full border border-[#F97316]/30">
                      <CheckCircle2 className="h-3 w-3 text-[#F97316]" />
                      Catalogue Linked
                    </span>
                  )}
                </label>

                <div className="relative">
                  <input
                    ref={nameInputRef}
                    type="text"
                    placeholder="e.g. Maggi, Tata Salt, Eggs"
                    value={form.name}
                    onChange={(e) => {
                      const name = e.target.value
                      const previousCatalogueImage = catalogueImageRef.current
                      catalogueImageRef.current = ''
                      setForm((prev) => ({
                        ...prev,
                        name,
                        canonicalProductId: null,
                        ...(previousCatalogueImage && prev.image === previousCatalogueImage ? { image: '' } : {}),
                      }))
                      setImageReviewMessage('')
                      setShowSuggestions(true)
                      setIsTypingName(true)
                    }}
                    onKeyDown={handleNameKeyDown}
                    className="w-full text-xs p-2.5 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] outline-none focus:border-[#F97316] font-medium text-ink pr-8"
                  />
                  {suggestionsLoading && (
                    <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#F97316] border-t-transparent" />
                    </div>
                  )}
                </div>
                {editingProduct && form.canonicalProductId && (
                  <p className="mt-1 text-[10px] text-[#6B7280]">
                    This name is standardized by the shared catalogue. To list a different product, add it as a new item.
                  </p>
                )}

                {/* Suggestions Dropdown */}
                {showSuggestions && isTypingName && !editingProduct && form.name.trim().length >= 2 && (
                  <div
                    role="listbox"
                    className="absolute left-0 right-0 top-full mt-1 max-h-64 overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-[#FFFFFF] shadow-2xl z-50 p-1.5 space-y-1 animate-in fade-in slide-in-from-top-1 duration-150 text-ink"
                  >
                    {suggestionsLoading && suggestions.length === 0 && (
                      <div className="p-3 text-center text-xs text-[#6B7280] flex items-center justify-center gap-2">
                        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#F97316] border-t-transparent" />
                        Searching shared catalogue...
                      </div>
                    )}

                    {suggestionsError && (
                      <div className="p-2.5 text-[11px] text-[#D97706] bg-[#D97706]/15 rounded-xl border border-[#D97706]/30">
                        Unable to load suggestions. You can still save this as a new product.
                      </div>
                    )}

                    {!suggestionsLoading && suggestions.length === 0 && !suggestionsError && (
                      <div className="p-2.5 text-center text-xs text-[#6B7280]">
                        No matching items in shared catalogue.
                      </div>
                    )}

                    {suggestions.map((item, idx) => {
                      const isActive = activeSuggestionIndex === idx
                      return (
                        <button
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          key={item.id || item._id}
                          onClick={() => handleSelectSuggestion(item)}
                          onMouseEnter={() => setActiveSuggestionIndex(idx)}
                          className={`flex items-center gap-2.5 p-2 rounded-xl cursor-pointer transition w-full text-left ${
                            isActive
                              ? 'bg-[#FFF7ED] border border-[#F97316]'
                              : 'hover:bg-[#FFFFFF] border border-transparent'
                          }`}
                        >
                          <div className="h-10 w-10 shrink-0 rounded-lg bg-[#FFFFFF] border border-[#E5E7EB] overflow-hidden p-0.5 flex items-center justify-center">
                            <ProductImage src={item.image} alt={item.name} category={item.category}
                              className="h-full w-full object-contain" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-xs font-bold text-ink truncate">{item.name}</p>
                              {item.brand && (
                                <span className="text-[10px] font-semibold text-[#FB923C] bg-[#F97316]/15 px-1.5 py-0.2 rounded border border-[#F97316]/30">
                                  {item.brand}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-[10px] text-[#6B7280] mt-0.5">
                              <span>{item.category}</span>
                              {item.unit && <span>• {item.unit}</span>}
                              {item.packSize && <span>({item.packSize})</span>}
                            </div>
                          </div>
                          <span className="text-[10px] font-bold text-[#F97316] bg-[#FFF7ED] px-2 py-0.5 rounded-full border border-[#E5E7EB] shrink-0">
                            Select
                          </span>
                        </button>
                      )
                    })}

                    {/* Create New Product Option */}
                    {!suggestionsLoading && suggestions.length === 0 && (
                      <button
                        type="button"
                        role="option"
                        aria-selected={activeSuggestionIndex === suggestions.length}
                        onClick={handleSelectCreateNew}
                        onMouseEnter={() => setActiveSuggestionIndex(suggestions.length)}
                        className={`flex items-center gap-2 p-2.5 rounded-xl cursor-pointer transition border border-dashed w-full text-left ${
                          activeSuggestionIndex === suggestions.length
                            ? 'bg-[#16A34A]/20 border-[#16A34A] text-ink'
                            : 'bg-[#16A34A]/10 border-[#16A34A]/40 text-[#16A34A] hover:bg-[#16A34A]/20'
                        }`}
                      >
                        <Plus className="h-4 w-4 text-[#16A34A] shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold truncate text-ink">Create New Product</p>
                          <p className="text-[10px] text-[#16A34A]">
                            Add &quot;{form.name.trim()}&quot; to the shared catalogue
                          </p>
                        </div>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {imageReviewMessage && (
                <p
                  role="status"
                  className={`rounded-xl border px-3 py-2 text-[11px] font-semibold ${
                    imageReviewMessage.startsWith('Image matched')
                      ? 'border-[#16A34A]/30 bg-[#16A34A]/10 text-[#15803D]'
                      : 'border-[#FDBA74] bg-[#FFF7ED] text-[#9A3412]'
                  }`}
                >
                  {imageReviewMessage}
                </p>
              )}

              <Input
                label="Brand (Optional)"
                placeholder="e.g. Maggi, Nestle, Tata"
                value={form.brand}
                onChange={updateField('brand')}
              />

              <div>
                <label className="block text-xs font-semibold text-[#6B7280] mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={updateField('category')}
                  className="w-full text-xs font-semibold text-ink bg-[#FFFFFF] border border-[#E5E7EB] p-3 rounded-xl outline-none focus:border-[#F97316]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c} className="bg-[#FFFFFF] text-ink">
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  ref={priceInputRef}
                  label="Price (₹)"
                  type="number"
                  min="0"
                  step="0.5"
                  placeholder="24"
                  value={form.price}
                  onChange={updateField('price')}
                />

                <div>
                  <label className="block text-xs font-semibold text-[#6B7280] mb-1">Measurement Unit</label>
                  <select
                    value={form.unit}
                    onChange={updateField('unit')}
                    className="w-full text-xs font-semibold text-ink bg-[#FFFFFF] border border-[#E5E7EB] p-3 rounded-xl outline-none focus:border-[#F97316]"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u} className="bg-[#FFFFFF] text-ink">
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <Input
                label="Package Size (Optional)"
                placeholder="e.g. 1 kg, 500 ml, 6 pieces"
                value={form.packSize}
                onChange={updateField('packSize')}
              />

              <Input
                label="Stock Quantity"
                type="number"
                min="0"
                placeholder="50"
                value={form.quantity}
                onChange={updateField('quantity')}
              />

              <div>
                <label className="block text-xs font-semibold text-[#6B7280] mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={updateField('description')}
                  placeholder="Iodized salt for daily cooking."
                  className="w-full text-xs p-2.5 rounded-xl border border-[#E5E7EB] bg-[#FFFFFF] text-ink outline-none focus:border-[#F97316]"
                />
              </div>

              <Button
                type="submit"
                full
                loading={saving}
                className="mt-3 text-xs py-3 shadow-md shadow-brand-500/25"
              >
                Save Product
              </Button>
            </form>
          </div>
        </div>
      )}

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleBarcodeDetected}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
        title="Delete Product?"
        footer={
          <div className="space-y-2 w-full">
            <Button
              full
              variant="danger"
              onClick={() => handleDelete(deleteConfirmId)}
              className="text-xs font-bold"
            >
              Confirm Delete
            </Button>
            <Button full variant="ghost" onClick={() => setDeleteConfirmId(null)} className="text-xs">
              Cancel
            </Button>
          </div>
        }
      >
        <p className="text-xs text-[#6B7280] py-1">
          Are you sure you want to remove this product from your shop inventory?
        </p>
      </Modal>
    </div>
  )
}
