# Miniature Dioramas · 微缩沙盘作品集

**21 个**用 **three.js** 与手写 GLSL 着色器搭建的浏览器端微缩场景，分成 8 个分区。
从一座会下雨也会下雪的北京城、一间夜雨里的街角便利店、一间雪夜森林小屋、一座冬日的小樽邮局，
到东海龙宫、钢厂数字孪生、13 个沙盒小景和一个单文件小游戏。

全部是纯前端静态页面，**双击 HTML 即可运行**，不需要构建、不需要联网、不需要安装任何东西。

<p>
  <img src="01-beijing-night/preview-rain-night.png" width="49%" alt="京华夜梦 · 雨夜">
  <img src="01-beijing-night/preview-snow-night.png" width="49%" alt="京华夜梦 · 雪夜">
</p>
<p>
  <img src="02-hoshikuzu-mart/preview.png" width="49%" alt="夜雨の街角 · STARDUST MART">
  <img src="03-snow-cabin/preview.png" width="49%" alt="雪夜森林小屋 · PINE HOLLOW">
</p>
<p>
  <img src="04-otaru-post-office/preview.png" width="49%" alt="小樽豊川郵便局 · 冬日雪景">
  <img src="04-otaru-post-office/preview-cat.png" width="24.5%" alt="邮局里的猫">
  <img src="04-otaru-post-office/preview-interior.png" width="24.5%" alt="邮局室内细节">
</p>
<p>
  <img src="06-dragon-palace/实机截图/01-东海龙宫.png" width="49%" alt="东海龙宫 · 精绘版">
  <img src="05-sandbox-collection/kyoto-snow-garden/preview.jpg" width="24.5%" alt="京都雪庭">
  <img src="05-sandbox-collection/jacaranda-station/preview.jpg" width="24.5%" alt="蓝花楹车站">
</p>

## 目录

| 分区 | 作品 | 说明 |
|---|---|---|
| `01-beijing-night/` | **京华夜梦 · 北京微缩沙盘** | 城市微缩沙盘，可在雨夜与雪夜两种天气间切换，固定轨道相机环视 |
| `02-hoshikuzu-mart/` | **夜雨の街角 · STARDUST MART** | 雨夜街角的便利店小景，湿地面反光、霓虹灯牌、雨丝与积水涟漪 |
| `03-snow-cabin/` | **雪夜森林小屋 · PINE HOLLOW** | 松林里的木屋，屋内有壁炉火光，屋外落雪与冷雾 |
| `04-otaru-post-office/` | **小樽豊川郵便局 · 冬日雪景** | 北海道小樽的邮局建筑，含室内陈设与一只可以靠近观察的猫 |
| `05-sandbox-collection/` | **13 个沙盒小景** | 京都雪庭、魁地奇球场、樱花河畔、蓝花楹车站、粒子圣诞树等（见下文） |
| `06-dragon-palace/` | **东海龙宫 · 精绘版** | 西游题材的水下宫殿群，含 53 张实机截图与游览说明 |
| `07-ironworks/` | **钢铁工厂 + NEXUS 智能钢厂** | 两个三维钢厂控制台：IRONWORKS 3D 与数字孪生版（含设备档案面板） |
| `08-zero-point-evacuation/` | **零点撤离 · 第 07 区** | 单文件浏览器小游戏，附键盘输入问题的排查与修复说明 |

## 直接观看

每个分区都有**已内联打包好的单文件 HTML**（three.js 与全部源码打成一个文件），
双击用浏览器打开即可，无需任何服务器：

```
01-beijing-night/beijing-miniature-night.html
02-hoshikuzu-mart/hoshikuzu-mart.html
03-snow-cabin/snow-cabin.html
04-otaru-post-office/otaru-post-office.html
05-sandbox-collection/<场景名>/index.html      # 13 个场景各有一个
06-dragon-palace/index.html
07-ironworks/ironworks.html
07-ironworks/nexus-steelworks.html
08-zero-point-evacuation/index.html
```

> 建议用桌面版 Chrome / Edge 打开（需要 WebGL2）。手机浏览器也能运行，但性能与画面细节会下降。

## 操作

- **拖拽**：旋转视角（轨道相机）
- **滚轮 / 双指捏合**：拉近拉远
- 部分场景带**开场动画**，点击或滚动即可跳过
- `08-zero-point-evacuation/` 是横版小游戏：`WASD` / 方向键移动，`Shift` 加速，`F`、`Q`、`R`、`T` 为交互键

## 05 · 沙盒小景（13 个）

每个都是独立可打开的 `index.html`（依赖本地 `vendor/three.min.js`，双击即可运行）：

| 目录 | 场景 |
|---|---|
| `kyoto-snow-garden/` | 京都雪庭 |
| `quidditch-pitch/` | 哈利波特魁地奇球场 |
| `sydney-jacaranda/` | 悉尼蓝花楹 |
| `sakura-riverside/` | 樱花河畔 |
| `sakura-waterside-cabin/` | 樱花水岸小屋 |
| `jacaranda-station/` | 蓝花楹车站 |
| `dot-matrix-jacaranda/` | 点阵蓝花楹 |
| `fluffy-feather-tree/` | 粉绒羽毛树 |
| `particle-christmas-tree/` | 粒子圣诞树 |
| `floating-series/` | 漂浮系列（微缩海洋 / 微缩岛屿） |
| `wind-garden-game-notes/` | 风眠花庭小游戏制作思路 |
| `otaru-post-office-sandbox/` | 小樽丰川邮局（沙盒版） |
| `snow-cabin-sandbox/` | 雪夜森林小屋（沙盒版） |

> `03-snow-cabin/`、`04-otaru-post-office/` 是同样题材的另一套更完整的源码实现，两套并存。

## 07 · 两个钢厂页面

- `ironworks.html` —— **钢铁工厂 · IRONWORKS 3D**，钢厂三维控制台
- `nexus-steelworks.html` —— **NEXUS STEELWORKS · 智能钢厂数字孪生**，含设备组件清单、设备档案与
  高炉/转炉等热点详情面板

## 从源码构建

`02`、`03`、`04` 保留了完整可编辑源码（ES modules + 自写 GLSL 着色器）：

```
02-hoshikuzu-mart/     index.html  src/*.js  package.json  build-inline.mjs
03-snow-cabin/         index.html  src/*.js  package.json  build-inline.mjs
04-otaru-post-office/  index.html  src/*.js  package.json  build-inline.mjs
```

```bash
cd 02-hoshikuzu-mart
npm install          # 只装 esbuild / three / playwright-core
npm run build        # 把 src/main.js 打包成 src/app.js
npm run inline       # 把 app.js 与 three.js 内联进单个 HTML
```

用任意静态服务器打开 `index.html` 就能调试源码版本（`src/` 走 ES module，`file://` 打开会被
浏览器的模块跨域策略拦住）。`04-otaru-post-office/tools/` 里是开发期间用来截图和校准构图的
Playwright 脚本，与最终成品无关。

## 技术要点

- 全部为 **three.js + 手写 GLSL**：雪、雨、湿地面、霓虹、体积雾、水面涟漪都是自定义着色器，
  没有使用任何贴图素材或第三方模型
- 每个大场景是**一次性内联产物**：three.js 运行时与业务代码一起打进 HTML，保证单个文件可离线打开
- 场景由代码程序化建模（`base.js` / `neighborhood.js` / `streetProps.js` / `cabin*.js` /
  `postOffice*.js` 等），没有外部美术资源依赖

## 许可

代码以 MIT 许可发布；three.js 为 MIT（© three.js authors）。