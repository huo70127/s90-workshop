# S90 工艺工坊

沃尔沃 S90 B5 48V 轻混前后副车架装配原型。首屏展示最早试玩版的桌面原图。入场时加载精简过的 S90 三维网格，带承托架沿纵轴翻转。翻转结束后直接显示旧版车底原图，透明层绘制活动副车架和定位细节，分层动画表现托架、总成、螺栓和连杆的装配动作。可在装配过程中切换至同步的 Three.js 结构视图。此版本在 `feat/procedural-assembly-v1` 开发。

## 本地试玩

使用 Node.js 22.12+（或 20.19+）。

```sh
git clone --branch feat/procedural-assembly-v1 https://github.com/huo70127/s90-workshop.git
cd s90-workshop
npm ci
npm run dev
```

打开 http://localhost:5173/。也可运行 `npm run build` 和 `npm run preview`，检查构建后的静态网站。3D 结构视图需要支持 WebGL 2 的浏览器。旧版可从页头进入。

页头的「3D 赏车」通往 `/3d/`。拖动旋转，滚轮或双指缩放，也可用方向键和加减键操作。转动时使用较低的渲染分辨率，视角停稳后以更高分辨率重绘。模型来自现有的翻转网格，补回了左前轮。车底使用简化几何，用于查看视角，装配操作在工坊进行。

`/3d/detail/` 从焊接车身开始实时 3D 装配，旁边展示旧版成车参考。预览支持切换 1.5×、3×、4.5× 渲染倍率，或将车身沿托架支点掀起 10°。车漆默认白色，装配途中也可切换到深蓝，链接参数 `?paint=blue` 可直接打开深蓝。界面显示实际画布尺寸，动画播放时用 1.5× 渲染，停稳后恢复预览档位。

用「台灯开／关」可对照黄铜台灯照亮的桌面和车身反光。灯光按灯罩朝向投射，桌面补光的强度和位置经过调整，以减少车门缝的金色亮斑。车漆高光、镀铬和黄铜灯的反射随曲面姿态变化，木桌和座椅使用法线贴图。

装配车模由独立的零件网格组成。左右大灯各有外罩、反射器、投射单元和日行灯导光件，灯腔使用更高分辨率的原始贴图。车身使用较高精度的法线保留窄条反光，格栅、车标和前保险杠可分别上车。以下命令从原始 Blender 文件重新导出该资产。

```sh
blender --background --disable-autoexec downloaded.blend --python tools/prepare-turn-model.py -- /tmp/s90-detail-raw.glb --detail
npm install --prefix /tmp/s90-model-tools @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1 meshoptimizer@1.3.0
NODE_PATH=/tmp/s90-model-tools/node_modules node tools/optimize-detail-model.cjs /tmp/s90-detail-raw.glb src/models/s90-detail.glb
```

## 操作

放上承托架后，拖动滑块或点按两侧的加减按钮。将升降与倾角调入目标区间，再推入车底并校正横向偏移。入位后，按高亮提示逐颗完成预紧与最终紧固，然后降下托台并撤架检查。前副车架检查通过后，点击继续装配，镜头转至同一车身的车尾。后副车架紧固后，逐侧对孔插销，再撤架检查。可切换结构视图和关闭动效。装配音效会在操作后播放，使用设备媒体音量。

从 `/3d/detail/` 的「开始总装」进入，也可直接打开 `/3d/detail/?assembly=1`。趁门洞敞开布线并装内饰。固定换挡选择器与饰板后，再压入 Orrefors 水晶挡杆。将发动机和变速箱预装后，用托台把动力总成和前副车架从车底送入，再装后悬架、散热器并掀盖接上软管和线束。座椅、外部件和车轮安装完成后，打开机盖进行机油和冷却液模拟加注。检查中控屏后，工位回到整车视角。玩家点亮雷神之锤日行灯和主灯，完成总装。

各工位使用螺栓、卡扣、挂钩、铰链或带锁扣的插头。点按模型上的高亮固定点或面板上的同名按钮均可操作。轮圈就位后，每个车轮一键带入五颗轮栓、再一键演示交叉紧固。按住画面拖动可小幅调整观察角度，点击「查看反侧」可切换工位观察侧。切换车漆或返回车身会保留当前页面进度。[前副车架工位](docs/3d-front-subframe.md)

## 模拟范围

本原型标为「简化工艺模拟」。车身涂装后进入总装、换挡选择器的插头检查、前座导轨固定和车轮交叉紧固都有公开资料支持。线体顺序、固定点位置和数量、装配容差与工作台刻度采用模拟设定。资料的车型覆盖范围和游戏简化项见[总装资料与工序依据](docs/s90-assembly-evidence.md)。

## 发布

原试玩 https://huo70127.github.io/s90-workshop/ 由 GitHub Pages 从 `main` 根目录发布。开发分支的构建输出为 `dist/`，使用相对资源路径，可托管在独立静态目录。Vite 在构建时也会复制旧试玩所需的静态文件。

工作台贴图与环境光源来自 Poly Haven，按 CC0 使用。[Wood Table 001](https://polyhaven.com/a/wood_table_001) · [Studio Small 03](https://polyhaven.com/a/studio_small_03)

翻转模型改编自 lazercar 的 [Volvo S90 Recharge (Free)](https://sketchfab.com/3d-models/volvo-s90-recharge-free-9462b07c10244fd4a28d86846dc9e3a9)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。保留短镜头所需的模型零件，调整材质与轮组，并简化和压缩了网格。
