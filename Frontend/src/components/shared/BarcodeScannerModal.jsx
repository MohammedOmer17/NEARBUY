import { useEffect, useRef, useState } from 'react'
import { Camera, ScanLine, X, AlertCircle } from 'lucide-react'
import Button from '../ui/Button'
import Input from '../ui/Input'

const formatMap = {
  ean_13: 'ean_13',
  upc_a: 'upc_a',
  ean_8: 'ean_8',
  qr_code: 'qr_code',
  code_128: 'unknown',
  code_39: 'unknown',
  itf: 'unknown',
  pdf417: 'unknown',
  aztec: 'unknown',
  data_matrix: 'unknown',
}

export default function BarcodeScannerModal({ open, onClose, onDetected }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const frameRef = useRef(null)
  const detectorRef = useRef(null)
  const stoppedRef = useRef(false)
  const detectedRef = useRef(false)
  const timeoutRef = useRef(null)
  const [status, setStatus] = useState('')
  const [manualCode, setManualCode] = useState('')

  useEffect(() => {
    if (!open) return

    stoppedRef.current = false
    detectedRef.current = false
    setStatus('Starting camera...')
    setManualCode('')

    const cleanup = () => {
      stoppedRef.current = true
      if (frameRef.current) cancelAnimationFrame(frameRef.current)
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
    }

    const start = async () => {
      if (!window.isSecureContext) {
        setStatus('Camera scanning requires HTTPS or localhost. Enter the barcode manually.')
        return
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('Camera access is unavailable in this browser. Enter the barcode manually.')
        return
      }
      if (!('BarcodeDetector' in window)) {
        setStatus('Automatic detection is not supported in this browser. Enter the barcode manually.')
        return
      }

      try {
        detectorRef.current = new window.BarcodeDetector({
          formats: ['ean_13', 'upc_a', 'ean_8', 'qr_code'],
        })
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
        if (stoppedRef.current) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }
        setStatus('Point the camera at a barcode')

        const scan = async () => {
          if (stoppedRef.current || detectedRef.current || !videoRef.current) return
          try {
            if (videoRef.current.readyState >= 2) {
              const results = await detectorRef.current.detect(videoRef.current)
              if (results?.length && !detectedRef.current) {
                const result = results.find((item) => item.rawValue)
                if (result?.rawValue) {
                  detectedRef.current = true
                  cleanup()
                  onDetected({
                    code: String(result.rawValue).trim(),
                    format: formatMap[String(result.format || '').toLowerCase()] || 'unknown',
                    qrPayload: String(result.format || '').toLowerCase() === 'qr_code'
                      ? String(result.rawValue)
                      : '',
                  })
                  return
                }
              }
            }
          } catch {
            // Keep the scan loop alive for transient detection failures.
          }
          frameRef.current = requestAnimationFrame(scan)
        }
        frameRef.current = requestAnimationFrame(scan)
        timeoutRef.current = setTimeout(() => {
          if (!detectedRef.current) {
            setStatus('No barcode detected yet. Keep it centered, or enter the barcode manually.')
          }
        }, 20000)
      } catch (error) {
        if (error?.name === 'NotAllowedError') {
          setStatus('Camera permission was denied. Allow camera access or enter the barcode manually.')
        } else if (error?.name === 'NotFoundError') {
          setStatus('No camera was found. Enter the barcode manually.')
        } else if (error?.name === 'NotReadableError') {
          setStatus('Camera is unavailable or already in use. Close other apps or enter manually.')
        } else {
          setStatus('Camera could not be started. Enter the barcode manually.')
        }
      }
    }

    start()
    return cleanup
  }, [open])

  if (!open) return null

  const submitManual = (event) => {
    event.preventDefault()
    const code = manualCode.trim()
    if (!code) return
    onDetected({
      code,
      format: /^\d+$/.test(code) ? 'unknown' : 'qr_code',
      qrPayload: /^\d+$/.test(code) ? '' : code,
    })
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FFFFFF] border border-[#E5E7EB] shadow-2xl overflow-hidden text-ink">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <h3 className="text-base font-extrabold text-ink flex items-center gap-2">
            <ScanLine className="h-5 w-5 text-[#F97316]" />
            Scan Barcode
          </h3>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-[#FFFFFF] text-[#6B7280]" aria-label="Close scanner">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="relative h-56 rounded-2xl overflow-hidden bg-[#111827] border border-[#E5E7EB] grid place-items-center">
            <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
            <div className="absolute inset-8 border-2 border-[#F97316] rounded-xl pointer-events-none" />
          </div>
          {status && (
            <div className="rounded-2xl bg-[#FFF7ED] border border-[#FDBA74] p-3 text-xs font-semibold text-[#6B7280] flex gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#F97316]" />
              <span>{status}</span>
            </div>
          )}
          <form onSubmit={submitManual} className="space-y-2">
            <Input
              label="Enter barcode manually"
              value={manualCode}
              onChange={(event) => setManualCode(event.target.value)}
              placeholder="EAN-13, UPC-A, EAN-8 or QR payload"
              inputMode="text"
            />
            <Button type="submit" full disabled={!manualCode.trim()} className="text-xs py-3">
              Look Up Barcode
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
