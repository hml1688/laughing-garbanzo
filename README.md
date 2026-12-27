# 郝佳杰的个人网站

React、TypeScript 和 Vite 单页站。中文为默认语言，访客切换后由浏览器保留偏好。项目图片、人像和字体都由本站加载。页面无需服务端数据库或 API 密钥。

## 互动版

原版首页右下方的「互动版」链接与「菜单」并排显示。进入 `/desktop/` 后，可从页脚或手机菜单的「返回原版」切回。两种布局共用语言设置、项目内容与 ProjecTo 案例。互动版源码在 [src/desktop](src/desktop/)，独立构建时无需访问其他项目或端口。托管时需要让 `/desktop/` 及下级页面回退到 `index.html`，现有 Sites worker 已支持。

互动版参考 [dayeon.design](https://dayeon.design/)。发布前请查阅[素材来源与授权说明](docs/sources.md)。

## 泳池版

原版首页导航中，点击带小黄鸭的「泳池版」进入 `/pool/`。泳池首页左上角「返回原版」回到 `/`。进入项目后，左上角标志先回到泳池。支持 `/pool/#about`、`/pool/#playground`、`/pool/#projecto` 等深链接，`/pool/#inquirer` 同样打开 ProjecTo。

[泳池版源码](src/pool-edition/)按路径加载，复用本站的语言偏好、项目资料和完整案例。主题与本地留言分别使用 `pool-theme` 和 `jiajie-pool-notes`。部署时和互动版一样，需将 `/pool/` 的 HTML 请求回退到 `index.html`，模型等静态文件由原路径提供。参考代码及素材说明见[来源记录](docs/sources.md)。

## 档案版

从首页底部带橙色文件夹的「档案版」进入 `/folio/`，房子键返回原版。桌面上拖动空白处可平移，拖动物件可以重新摆放。点击文件夹展开作品，点空白处或按 Esc 收起。纸飞机打开项目展览，小车切换不同版本。右下角可以切换主题和调节光照。手机采用竖向排列，可直接点按文件夹、简历和笔记。

[档案版源码](src/folio/)独立按路由加载，共用项目资料、语言和 ProjecTo 案例。主题偏好保存在 `hjj-folio-theme`。参考 [rickyzhang.me](https://rickyzhang.me/)，详见[素材说明](docs/folio/sources.md)与[视觉验收](docs/folio/design-qa.md)。

## ProjecTo

「精选项目」第一张是从本地 `qijie.wang` 移植的 ProjecTo。轮播使用 [projecto.webp](public/projects/projecto.webp)。点击封面后，本站的详情弹窗按需加载[双语案例](src/projecto/ProjectoCaseStudy.tsx)，可在其中滚动浏览视频、操作三维机械臂和查看原型记录。案例沿用本站的语言、关闭和下一个项目控件。

详情使用[独立素材目录](public/projects/projecto/)，包括高清封面、视频、三维模型和[手部模型署名](public/projects/projecto/models/hand-animation-test.license.txt)。开场的 10 段视频按文件名 `v1_s.mp4` 至 `v10_s.mp4` 排序。动画使用 Framer Motion，字体 Geist、Geist Mono 和 Orbitron 由本站提供。

## 更换其余五个项目的图片

将新图导出为 WebP，建议 16∶9 横图，宽 1600 像素以上，主体靠近中央。用新图覆盖表中同名文件，轮播和详情会同时更新。换成真实作品后，在 [项目内容](src/content.ts) 中将对应项目的 `concept` 改为 `false`，详情页就会隐藏 AI 概念图说明。

| 项目 | 图片 |
| --- | --- |
| Bevolution · 机械臂学习平台 | [bevolution.webp](public/projects/bevolution.webp) |
| BondNote · 手写通信设备 | [bondnote.webp](public/projects/bondnote.webp) |
| Bandroid · 巡检管控平台 | [bandroid.webp](public/projects/bandroid.webp) |
| PomodoZone · 专注计时器 | [pomodozone.webp](public/projects/pomodozone.webp) |
| GreenRhythm · 植物养护 | [greenrhythm.webp](public/projects/greenrhythm.webp) |

上表五张图片均用内置 ImageGen 生成。视觉示意图不代表实物尺寸或最终实现。原始提示词见 [项目图](docs/prompts.json) 和 [首屏人像](docs/portrait-notes.md)。

## 个人资料

- [简历原照](public/portraits/portrait.jpg) 用于关于区域。首屏为同一照片生成的 [低头](public/portraits/hero.webp) 和 [抬眼](public/portraits/hero-end.webp) 两个画面。更换时用同机位的两张 2∶3 竖图。若只有一张照片，可覆盖两份。
- [项目文案及联系方式](src/content.ts) 包含中英文项目资料以及电话、邮箱、GitHub。[首页](src/App.tsx) 包含双语简介、教育经历、菜单与页脚。
- 简历的教育年份和学校列表有差异，站内使用两版共同列出的河北工业大学和 UCL。电话、邮箱和 GitHub 已在本地预览显示。
- 页面参考 [Tom de Koning](https://www.tomdekoning.work/) 的布局和交互。星形图标与 PP Neue Montreal Regular 字体取自参考页面的公开资源，Playfair Display 来自 Google Fonts。发布前请确认参考素材与字体的使用授权，以及联系方式的公开范围。

## 本地开发与构建

使用 npm 安装依赖后执行 `npm run dev`。运行 `npm exec tsc` 检查类型，`npm run build` 生成生产文件，`npm run test:sites` 验证静态资源和路由。可独立托管的静态网站位于 `dist/client`，默认挂载在域名根路径。替换图片后需重新构建并刷新浏览器缓存。

## 交互

- 导航菜单可跳转至资料、关于、作品或联系，左侧 h 标志可返回顶部。
- 拖动、点左右两侧、按左右方向键都能切换作品。点击中图查看详情，Esc 退出。关闭详情会保留最后读到的项目。
- 在支持 WebGL 2 的浏览器里，轮播和立体标志接近视口时加载 Three.js。其他环境保留可点击的平面作品与静态标志。系统开启减少动态效果后，页面关闭平滑滚动、自动轮播和持续动画。
