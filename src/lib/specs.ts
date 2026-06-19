// 证件照规格库(China)。数据驱动:加规格只改这里。
// 注意:px 为 300dpi 下的通用实践值;headHeightRatio 为头高占成品高度比例,
// 留待 L2 接入人脸定位时逐条核对官方来源(见 PLAN.md Unknowns)。

export type BgColor = 'white' | 'blue' | 'red'

export interface PhotoSpec {
  id: string
  name: string
  widthMm: number
  heightMm: number
  dpi: number
  pxWidth: number
  pxHeight: number
  bgColors: BgColor[]
  /** 头高占成品高度比例,L2 用于自动裁切;L1 暂不使用 */
  headHeightRatio?: number
  sourceUrl?: string
}

export const BG_COLORS: Record<BgColor, { label: string; css: string }> = {
  white: { label: '白底', css: '#ffffff' },
  blue: { label: '蓝底', css: '#438edb' },
  red: { label: '红底', css: '#ff0000' },
}

// L1 只暴露一寸;L2 再开放下面注释掉的其余规格。
export const SPECS: PhotoSpec[] = [
  {
    id: 'cn-1in',
    name: '一寸',
    widthMm: 25,
    heightMm: 35,
    dpi: 300,
    pxWidth: 295,
    pxHeight: 413,
    bgColors: ['white', 'blue', 'red'],
    headHeightRatio: 0.7,
    sourceUrl: 'https://www.gov.cn/', // L2 替换为具体官方来源
  },
  // L2 开放:
  // { id: 'cn-2in', name: '二寸', widthMm: 35, heightMm: 49, dpi: 300, pxWidth: 413, pxHeight: 579, bgColors: ['white','blue','red'] },
  // { id: 'cn-small-1in', name: '小一寸', widthMm: 22, heightMm: 32, dpi: 300, pxWidth: 260, pxHeight: 378, bgColors: ['white'] },
  // { id: 'cn-id', name: '居民身份证', widthMm: 26, heightMm: 32, dpi: 300, pxWidth: 358, pxHeight: 441, bgColors: ['white'] },
  // { id: 'cn-passport', name: '护照', widthMm: 33, heightMm: 48, dpi: 300, pxWidth: 390, pxHeight: 567, bgColors: ['white'] },
]

export const DEFAULT_SPEC = SPECS[0]
