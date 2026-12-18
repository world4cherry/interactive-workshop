# 项目架构与开源依赖

项目由同一套源码构建多个静态 HTML：**游戏只负责玩，工坊只负责制作开局；两者共用关卡数据和物理规则。** 没有服务器、账号或运行时 CDN。

~~~text
src/snow/levels/aurora.json
        + 通用播放器模板 → aurora.html
                 └──────→ snow-editor.html 内嵌播放器
                                  ├─ 试玩：隔离的 iframe
                                  └─ 导出：通用播放器 + 新关卡 JSON
~~~

## 上手维护：从哪里改

| 路径 | 职责 |
| --- | --- |
| [`pack.cjs`](../pack.cjs) | 用 esbuild 打包。读取 HTML/CSS 模板并内嵌 JS、素材、Rapier 运行时与许可。先在内存中构建通用播放器，再产出工坊、《极光快递》、层板、办公桌和铅笔试摆 HTML；不写出独立的 `snow.html`。 |
| [`src/snow/app.js`](../src/snow/app.js)、`index.html`、`snow.css` | 玩家入口、页面与流程：开局、整理、发车、演出、再摆和收好。`interaction.js` 处理拾取、推、拿、转和取消手势。 |
| [`src/snow/spec.js`](../src/snow/spec.js)、[`levels.js`](../src/snow/levels.js)、[`levels/`](../src/snow/levels/) | 预制体、底盘与格式校验。版本 1 关卡仅描述 `version/title/theme/items`；摆件实例只有 `id/kind/x/y/angle`，不读取任意模型路径、碰撞体或脚本。`aurora.json` 是首发开局，`original.json` 是通用播放器与工坊的默认示例。 |
| [`src/snow/physics.js`](../src/snow/physics.js)、`rail.js`、`scene.js` | 形状查询、碰撞与合法落位、停靠列车、整圈轨道占用，以及转成游戏会话用的场景数据。游戏和工坊共用判定。 |
| [`src/snow/stage.js`](../src/snow/stage.js)、`landscape.js`、`box.js`、`models.js`、`assets.js`、`thumbnails.js`、`music.js` | 渲染、视角、拾取、底盘、预制体、素材、缩略图与发车音乐。实际模型和贴图位于 `src/snow/assets/`。 |
| [`src/snow-editor/app.js`](../src/snow-editor/app.js)、`index.html`、`editor.css` | 工坊入口和界面。`model.js` 管编辑模型与命令；`gestures.js` 和 `placement.js` 管操作和摆放；`files.js` 管本机草稿、导入与下载；[`vendor/`](../src/snow-editor/vendor/README.md) 是裁剪后的编辑器核心。 |
| [`src/snow/publication.js`](../src/snow/publication.js) | 把校验后的数据写入播放器的 JSON 节点。命令行构建与工坊导出使用同一函数；试玩也复用该播放器。 |
| `src/session.js`、`progress.js`、`buttonTap.js`、`audio.js`、`foley.js`、`kit.js`、`manipulation/rod.js` | 共享会话与撤销、进度保存、按钮输入、声音与材质、渲染辅助及角度计算。雪景进度沿用 `sessionStorage`；工坊草稿与整理成果用各自的 `localStorage` 键。 |
| [`tests/`](../tests/) | JavaScript 测试覆盖格式、排齐、碰撞、物件库、手势、编辑和存档；另有 Python/Playwright 浏览器回归。 |

## 开源库、资源及实际版本

npm 版本以 [`package-lock.json`](../package-lock.json) 为准，用 `npm ci` 复现。下表不是版本范围，而是本包实际安装的版本。

| 组件 | 锁定版本或来源 | 用途 | 许可 |
| --- | --- | --- | --- |
| Three.js（`three`） | **0.174.0（r174）** | WebGL 2 场景、相机、模型、材质与拾取 | [MIT](../licenses/three.txt) |
| Three.js Editor（随源码裁剪） | **r174**，不是额外的 npm 包 | 工坊的场景、选择、命令和撤销/重做 | [MIT](../licenses/three-editor.txt)；[上游文件与修改范围](../src/snow-editor/vendor/README.md) |
| Rapier 3D（`@dimforge/rapier3d-compat`） | **0.21.0** | WebAssembly 形状查询、碰撞与合法落位 | [Apache-2.0](../licenses/rapier.txt) |
| esbuild | **0.25.12** | 构建期打包，不作为游戏运行时框架 | [MIT](../licenses/esbuild.txt) |
| Kenney Holiday Kit | [Holiday Kit](https://kenney.nl/assets/holiday-kit)，资产非 npm 包，未声明版本号 | 部分 glTF 模型与配套贴图 | [CC0 1.0](../licenses/kenney-snow.txt)；文件清单见该声明 |

构建需要 Node.js **22.13+**，本包用 Node.js **24.24.0** 和 npm **11.21.3** 验证。页面使用原生 JavaScript、HTML/CSS、Web Audio；未引入 React、服务器框架、Rapier 2D 或其他物理库。

整理模式的格式、编辑操作和测试见 [通用整理编辑及验收](organize.md)。该模式不增加 npm 依赖。
