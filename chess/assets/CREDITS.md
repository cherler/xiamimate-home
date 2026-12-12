# 星弈旅团 · 资源

- night.webp 为开场原画，pieces.webp 为 6×4 透明棋子图集。2026-12-12 用内置 ImageGen 生成，图集使用本项目开场图作角色参考。使用 cwebp 编码。cover.webp 为同一张开场原画的 800 像素宽主站缩略图。
- role-C01.webp 至 role-C24.webp 及各自的 -2.webp、-3.webp 为 24 位可招募角色的原创透明动画图集。以本项目棋子原画为参考，模型、骨架、布料、材质、动作和灯光均由 scripts/characters 构建。开发阶段以 Three.js 0.185.1（MIT）在 Chromium 中离线渲染。每个星级单独制作 96 帧，共 72 套、6,912 帧。演武按需加载每帧 320 × 320 的原尺寸图集。board/ 下的同名图集每帧 96 × 96，用于棋盘、商店和演武回退。运行游戏无需 Three.js 或 WebGL。
- street.mp3 是 congusbongus 的 [My Street](https://opengameart.org/content/my-street)，按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。取自微光游戏的 19.954649–64.852608 秒剪辑，保留原作者与出处。

- 棋局音效由 web/tones.mjs 在本机合成，使用轻触、拨弦、金属泛音和带通噪声模拟材质与动作。未引入外部音效采样。
