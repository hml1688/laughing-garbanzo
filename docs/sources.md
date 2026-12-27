# 素材与授权说明

## 人物与作品

个人信息、中文和英文履历、联系方式、项目经历和照片取自本站原有作品集。说明文字按新版结构做了节选和改写。两种布局共用同一份照片和作品资源。

- [原始照片](../public/portraits/portrait.jpg) 用于关于页和简历。首页使用内置 ImageGen 依照原照、旧站肖像和参考站的风格生成的[透明头像](../public/portraits/avatar.webp)，另有[微笑](../public/portraits/smile.webp)和[嘟嘴](../public/portraits/pout.webp)两种表情。它们是风格化插画。可查阅[头像提示词](avatar.md)、[表情提示词](expressions.md)和[旧站肖像生成记录](portrait-notes.md)。
- [中文简历](../public/files/jiajie-zh.pdf)和[英文简历](../public/files/jiajie-en.pdf)根据已有作品集中的信息重新排成单页。请在投递或公开前核对经历、时间和联系方式。
- [项目目录](../public/projects/)沿用旧站的六张封面。Bevolution、BondNote、Bandroid、PomodoZone、GreenRhythm 的封面是 AI 概念图，详情页已标明。[原有生成记录](prompts.json)随本地项目保留。
- ProjecTo 沿用原版的互动案例，原案例来自 qijie.wang。保留了视频、三维模型和案例内的署名，包括 SantosGabriel 的 [Hand animation test，CC BY 4.0](../public/projects/projecto/models/hand-animation-test.license.txt)。[Geist](../public/fonts/Geist-LICENSE.txt) 和 [Orbitron](../public/fonts/Orbitron-LICENSE.txt) 的字体许可随文件保留。

## 参考站

[dayeon.design](https://dayeon.design/) 是桌面及移动版的布局、动效和组件样式参考。本地原型的 `src/desktop/styles.css` 适配了参考站样式。浅蓝背景、标志选框及控制点、交通灯、PDF 和 Figma 标识、部分控件图形取自参考页。标志文字换为 jj.h，导航、项目、个人信息与联系人均使用郝佳杰的内容。

本地英文字体 `TestDieGroteskB-Regular.woff2` 来自参考站，是试用字体。Die Grotesk C 仅在本机已安装时使用。中文采用系统字体。当前未核实公开分发参考站素材、样式和试用字体的许可。对外发布前需确认授权或更换相关资源。

## 泳池版

[泳池版](../src/pool-edition/)源自本地泳池原型。页面样式、角标及字体子集参考或取自 [Kia Bai](https://kiabai.me/) 的网站，水面、光照、景深及互动代码复用并改编了其公开前端中的 `pool-core.js`、`pool-water.js`、`pool-deck.js`、`pool-lens.js`、`pool-scenes.js`，入场节奏参考 `pool-motion.js`。正式发布前需核实参考代码、样式、标志及字体等素材的使用授权。

人物模型按郝佳杰的风格化头像独立建模。备用头像和六枚浮块正面图案用 ImageGen 制作。[Rubber Duck](https://sketchfab.com/3d-models/rubber-duck-3c0615273e9f4322bef8723f52bfb6b9) 由 ElOsitoAzul 制作，[Clouds](https://sketchfab.com/3d-models/clouds-1aff77425682440d989bfa0beaf9a566) 由 vanissa 制作，均使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。使用参考站优化的模型，调整了方向、大小、材质与灯光。导航的小黄鸭使用同一泳池原型的鸭子图。界面图标来自 [Phosphor](https://github.com/phosphor-icons/react)。

## 图标

项目图标采用本地 SVG。选用图形和色彩表达各个项目的用途，不代表项目的官方商标。以下许可来自所用 Iconify 图标包的元数据。

| 图标库 | 使用位置 | 许可 |
| --- | --- | --- |
| Remix Design · Remix Icon | ProjecTo、BondNote、PomodoZone | [Apache 2.0](https://github.com/cyberalien/RemixIcon/blob/master/License) |
| Pictogrammers · Material Design Icons | Bevolution | [Apache 2.0](https://github.com/Templarian/MaterialDesign/blob/master/LICENSE) |
| Phosphor Icons | GreenRhythm、Bandroid | [MIT](https://github.com/phosphor-icons/core/blob/main/LICENSE) |
| Simple Icons Collaborators | Arduino、Espressif、GitHub、Node.js、MongoDB、MQTT | [CC0 1.0](https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md) |
