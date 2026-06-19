// 把抠好的前景合成到纯色底,并按规格输出精确像素尺寸。
import type { PhotoSpec, BgColor } from './specs'
import { BG_COLORS } from './specs'

/** 抠图结果(ImageData)→ 可绘制的 ImageBitmap */
async function toBitmap(cutout: ImageData): Promise<ImageBitmap> {
  return createImageBitmap(cutout)
}

/**
 * 合成到指定规格的画布。L1 策略:把前景按"contain"等比放进规格框、底部对齐、
 * 顶部留白,先把闭环跑通;精确的头高占比裁切留到 L2(接入人脸定位后)。
 */
export async function composeToCanvas(
  cutout: ImageData,
  spec: PhotoSpec,
  bg: BgColor,
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas')
  canvas.width = spec.pxWidth
  canvas.height = spec.pxHeight
  const ctx = canvas.getContext('2d')!

  // 1) 铺底色
  ctx.fillStyle = BG_COLORS[bg].css
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // 2) 等比缩放前景,留 4% 上边距,底部贴合
  const bitmap = await toBitmap(cutout)
  const margin = Math.round(canvas.height * 0.04)
  const maxW = canvas.width
  const maxH = canvas.height - margin
  const scale = Math.min(maxW / bitmap.width, maxH / bitmap.height)
  const drawW = bitmap.width * scale
  const drawH = bitmap.height * scale
  const dx = (canvas.width - drawW) / 2
  const dy = canvas.height - drawH // 底部对齐
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, dx, dy, drawW, drawH)

  return canvas
}

/** 导出 PNG blob(像素尺寸即 canvas 尺寸,等于规格的 px@dpi) */
export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('导出失败'))),
      'image/png',
    )
  })
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
