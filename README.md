# 证件照工具 · 浏览器本地抠图

中国证件照生成器,**全程在浏览器本地处理,照片不上传任何服务器**。上传随手拍 → AI 抠图 → 换标准底色 → 导出精确尺寸的证件照。

> 功能完整(L1–L3):上传 → 抠图 → 人脸自动居中(按规格控制头高占比)→ 选规格(一寸/二寸/小一寸/身份证/护照/签证)→ 换底色 → 精确像素导出 → 6 寸相纸排版打印。无清晰人脸时退回默认排版。
> 分期与设计见 [`PLAN.md`](./PLAN.md)。

## 技术

- **Vite + React + TS + Tailwind** — 纯静态 SPA
- **[RMBG-1.4](https://huggingface.co/briaai/RMBG-1.4) via [transformers.js](https://github.com/huggingface/transformers.js)** — 浏览器端抠图,WebGPU 优先、WASM 兜底
- **[MediaPipe FaceLandmarker](https://ai.google.dev/edge/mediapipe)** — 浏览器端人脸定位,按规格自动居中、控制头高占比
- 模型权重首次从各 CDN 拉取后由浏览器缓存,二次访问秒开

## 本地运行

```bash
npm install
npm run dev      # http://localhost:5173/id-photo-app/
npm run build    # 产物在 dist/
npm run preview  # 预览生产构建
```

> 抠图依赖 **WebGPU**(Chrome/Edge 113+ 默认开启)以获得最佳速度;不支持时自动退回 WASM(较慢但可用)。首次会下载模型,请留意进度条。

## 部署

推送到 `main` 触发 `.github/workflows/deploy.yml` 自动构建并发布到 GitHub Pages。
仓库 Settings → Pages → Source 选 **GitHub Actions** 即可。
`vite.config.ts` 的 `base` 已设为 `/id-photo-app/`(项目页路径)。

## 说明

- 许可:RMBG-1.4 为**非商用**模型,本项目仅用于学习/作品集。
- 证件照规格仅供参考,正式使用前请核对官方要求。
