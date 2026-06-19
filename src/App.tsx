import { useCallback, useEffect, useRef, useState } from 'react'
import { removeBackground, type LoadProgress } from './lib/matting'
import { composeToCanvas, canvasToBlob, downloadBlob } from './lib/compose'
import { DEFAULT_SPEC, BG_COLORS, type BgColor } from './lib/specs'

type Stage = 'idle' | 'processing' | 'ready' | 'error'

const BG_ORDER: BgColor[] = ['white', 'blue', 'red']

export default function App() {
  const [stage, setStage] = useState<Stage>('idle')
  const [progress, setProgress] = useState<LoadProgress>({ percent: 0, status: '' })
  const [error, setError] = useState<string>('')
  const [bg, setBg] = useState<BgColor>('white')
  const cutoutRef = useRef<ImageData | null>(null)
  const previewRef = useRef<HTMLCanvasElement | null>(null)

  const spec = DEFAULT_SPEC

  // 根据当前 cutout + 底色重绘预览
  const redraw = useCallback(async () => {
    if (!cutoutRef.current || !previewRef.current) return
    const canvas = await composeToCanvas(cutoutRef.current, spec, bg)
    const target = previewRef.current
    target.width = canvas.width
    target.height = canvas.height
    target.getContext('2d')!.drawImage(canvas, 0, 0)
  }, [bg, spec])

  useEffect(() => {
    if (stage === 'ready') void redraw()
  }, [stage, bg, redraw])

  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('请上传图片文件(JPG / PNG 等)')
      setStage('error')
      return
    }
    setStage('processing')
    setError('')
    setProgress({ percent: 0, status: '准备中' })
    const url = URL.createObjectURL(file)
    try {
      const cutout = await removeBackground(url, setProgress)
      cutoutRef.current = cutout
      setStage('ready')
    } catch (e) {
      setError(e instanceof Error ? e.message : '处理失败,请换一张图片重试')
      setStage('error')
    } finally {
      URL.revokeObjectURL(url)
    }
  }, [])

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) void handleFile(file)
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files?.[0]
    if (file) void handleFile(file)
  }

  const onExport = async () => {
    if (!previewRef.current) return
    const blob = await canvasToBlob(previewRef.current)
    downloadBlob(blob, `证件照_${spec.name}_${spec.pxWidth}x${spec.pxHeight}.png`)
  }

  const reset = () => {
    cutoutRef.current = null
    setStage('idle')
    setError('')
  }

  return (
    <div className="min-h-full bg-slate-50 text-slate-800">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <h1 className="text-lg font-semibold">证件照工具</h1>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            🔒 本地处理 · 图片不上传
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-8">
        {stage === 'idle' && (
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={onDrop}
            className="flex min-h-72 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 bg-white text-center transition hover:border-emerald-400 hover:bg-emerald-50/40"
          >
            <span className="text-4xl">📷</span>
            <span className="font-medium">点击或拖入一张照片</span>
            <span className="text-sm text-slate-500">
              自动抠图 · 换底色 · 导出{spec.name}（{spec.pxWidth}×{spec.pxHeight}px @ {spec.dpi}dpi）
            </span>
            <input type="file" accept="image/*" className="hidden" onChange={onInputChange} />
          </label>
        )}

        {stage === 'processing' && (
          <div className="flex min-h-72 flex-col items-center justify-center gap-4 rounded-2xl border border-slate-200 bg-white">
            <div className="w-64">
              <div className="mb-2 flex justify-between text-sm text-slate-600">
                <span>{progress.status || '处理中'}</span>
                <span>{progress.percent}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
            <p className="max-w-xs text-center text-xs text-slate-400">
              首次使用需下载 AI 模型到你的设备,之后会缓存、秒开。模型在本地运行,照片不会离开你的浏览器。
            </p>
          </div>
        )}

        {stage === 'ready' && (
          <div className="flex flex-col items-center gap-6">
            <canvas
              ref={previewRef}
              className="rounded-lg shadow-md ring-1 ring-slate-200"
              style={{ maxHeight: 420, width: 'auto' }}
            />
            <div className="flex items-center gap-3">
              <span className="text-sm text-slate-500">底色</span>
              {BG_ORDER.map((c) => (
                <button
                  key={c}
                  onClick={() => setBg(c)}
                  aria-label={BG_COLORS[c].label}
                  className={`h-8 w-8 rounded-full ring-2 transition ${
                    bg === c ? 'ring-emerald-500 ring-offset-2' : 'ring-slate-200'
                  }`}
                  style={{ backgroundColor: BG_COLORS[c].css }}
                />
              ))}
            </div>
            <div className="flex gap-3">
              <button
                onClick={onExport}
                className="rounded-lg bg-emerald-600 px-5 py-2.5 font-medium text-white transition hover:bg-emerald-700"
              >
                导出 {spec.name}（{spec.pxWidth}×{spec.pxHeight}）
              </button>
              <button
                onClick={reset}
                className="rounded-lg border border-slate-300 px-5 py-2.5 font-medium text-slate-600 transition hover:bg-slate-100"
              >
                换一张
              </button>
            </div>
          </div>
        )}

        {stage === 'error' && (
          <div className="flex min-h-72 flex-col items-center justify-center gap-4 rounded-2xl border border-red-200 bg-red-50">
            <p className="text-red-600">{error}</p>
            <button
              onClick={reset}
              className="rounded-lg border border-red-300 px-5 py-2.5 font-medium text-red-600 transition hover:bg-red-100"
            >
              重试
            </button>
          </div>
        )}

        <p className="mt-8 text-center text-xs text-slate-400">
          规格仅供参考,正式使用前请核对官方要求。
        </p>
      </main>
    </div>
  )
}
