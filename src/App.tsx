import { useCallback, useEffect, useRef, useState } from 'react'
import { removeBackground, type LoadProgress } from './lib/matting'
import { detectFace, type FaceGeometry } from './lib/face'
import { compose, canvasToBlob, downloadBlob } from './lib/compose'
import { composeSheet, type SheetLayout } from './lib/sheet'
import { SPECS, BG_COLORS, getSpec, DEFAULT_SPEC, type BgColor } from './lib/specs'

type Stage = 'idle' | 'processing' | 'ready' | 'sheet' | 'error'

export default function App() {
  const [stage, setStage] = useState<Stage>('idle')
  const [progress, setProgress] = useState<LoadProgress>({ percent: 0, status: '' })
  const [error, setError] = useState('')
  const [specId, setSpecId] = useState(DEFAULT_SPEC.id)
  const [bg, setBg] = useState<BgColor>('white')
  const [faceDetected, setFaceDetected] = useState(false)
  const [sheetUrl, setSheetUrl] = useState('')
  const [sheetLayout, setSheetLayout] = useState<SheetLayout | null>(null)
  const cutoutRef = useRef<ImageData | null>(null)
  const faceRef = useRef<FaceGeometry | null>(null)
  const previewRef = useRef<HTMLCanvasElement | null>(null)
  const sheetCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const spec = getSpec(specId)

  // 切换规格时,把底色钳到该规格允许的范围
  useEffect(() => {
    if (!spec.bgColors.includes(bg)) setBg(spec.bgColors[0])
  }, [spec, bg])

  const redraw = useCallback(async () => {
    if (!cutoutRef.current || !previewRef.current) return
    const canvas = await compose(cutoutRef.current, spec, bg, faceRef.current)
    const target = previewRef.current
    target.width = canvas.width
    target.height = canvas.height
    target.getContext('2d')!.drawImage(canvas, 0, 0)
  }, [spec, bg])

  useEffect(() => {
    if (stage === 'ready') void redraw()
  }, [stage, redraw])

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

      setProgress({ percent: 100, status: '正在识别人脸' })
      let face: FaceGeometry | null = null
      try {
        const bitmap = await createImageBitmap(file)
        face = await detectFace(bitmap, cutout.width, cutout.height)
        bitmap.close()
      } catch {
        face = null // 人脸识别失败不阻断流程,退回默认排版
      }
      faceRef.current = face
      setFaceDetected(!!face)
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
  const openSheet = () => {
    if (!previewRef.current) return
    const { canvas, layout } = composeSheet(previewRef.current)
    sheetCanvasRef.current = canvas
    setSheetLayout(layout)
    setSheetUrl(canvas.toDataURL('image/png'))
    setStage('sheet')
  }
  const onDownloadSheet = async () => {
    if (!sheetCanvasRef.current) return
    const blob = await canvasToBlob(sheetCanvasRef.current)
    downloadBlob(blob, `相纸排版_${spec.name}_6寸.png`)
  }
  const reset = () => {
    cutoutRef.current = null
    faceRef.current = null
    sheetCanvasRef.current = null
    setSheetUrl('')
    setStage('idle')
    setError('')
  }

  return (
    <>
    <div className="min-h-full bg-slate-50 text-slate-800 print:hidden">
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
              自动抠图 · 人脸居中 · 多规格导出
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
          <div className="flex flex-col items-center gap-5">
            <canvas
              ref={previewRef}
              className="rounded-lg shadow-md ring-1 ring-slate-200"
              style={{ maxHeight: 420, width: 'auto' }}
            />

            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                faceDetected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              {faceDetected ? '✓ 已按人脸自动居中排版' : '未检测到清晰人脸 · 使用默认排版'}
            </span>

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
              <label className="flex items-center gap-2 text-sm text-slate-500">
                规格
                <select
                  value={specId}
                  onChange={(e) => setSpecId(e.target.value)}
                  className="rounded-md border border-slate-300 px-2 py-1 text-sm text-slate-700"
                >
                  {SPECS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}（{s.pxWidth}×{s.pxHeight}）
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-500">底色</span>
                {spec.bgColors.map((c) => (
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
            </div>

            <div className="flex gap-3">
              <button
                onClick={onExport}
                className="rounded-lg bg-emerald-600 px-5 py-2.5 font-medium text-white transition hover:bg-emerald-700"
              >
                导出 {spec.name}（{spec.pxWidth}×{spec.pxHeight}）
              </button>
              <button
                onClick={openSheet}
                className="rounded-lg border border-emerald-600 px-5 py-2.5 font-medium text-emerald-700 transition hover:bg-emerald-50"
              >
                排版打印（6 寸相纸）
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

        {stage === 'sheet' && (
          <div className="flex flex-col items-center gap-5">
            <img
              src={sheetUrl}
              alt="相纸排版预览"
              className="max-h-[420px] w-auto rounded-lg shadow-md ring-1 ring-slate-200"
            />
            {sheetLayout && (
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                6 寸相纸 · {sheetLayout.cols}×{sheetLayout.rows} · 共 {sheetLayout.count} 张（{spec.name}）
              </span>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => window.print()}
                className="rounded-lg bg-emerald-600 px-5 py-2.5 font-medium text-white transition hover:bg-emerald-700"
              >
                打印
              </button>
              <button
                onClick={onDownloadSheet}
                className="rounded-lg border border-emerald-600 px-5 py-2.5 font-medium text-emerald-700 transition hover:bg-emerald-50"
              >
                下载排版图
              </button>
              <button
                onClick={() => setStage('ready')}
                className="rounded-lg border border-slate-300 px-5 py-2.5 font-medium text-slate-600 transition hover:bg-slate-100"
              >
                返回
              </button>
            </div>
            <p className="max-w-sm text-center text-xs text-slate-400">
              打印时请在打印对话框选择 6 寸（6×4 英寸）相纸、边距设为「无」,以保证尺寸准确。
            </p>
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

    {/* 打印专用:仅在相纸视图下渲染,避免其它阶段误触 Cmd+P 打出旧排版图 */}
    {stage === 'sheet' && sheetUrl && (
      <div className="hidden print:block">
        <img src={sheetUrl} alt="相纸排版" className="w-full" />
      </div>
    )}
    </>
  )
}
