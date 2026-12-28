<!-- markdownlint-disable MD013 MD033 MD041 -->
<div align="center">

<img src="https://github.com/user-attachments/assets/3e5ff102-f817-4f03-9ffe-b141263a4218" alt="用 Ponlai 渲染的小岛：下午、日落和午夜" width="100%">

# Ponlai

**基于物理的浏览器渲染管线，用来做电影级的游戏画面。**

[English](README.md) | **简体中文**

[![Check](https://github.com/HuberyLL/ponlai/actions/workflows/check.yml/badge.svg)](https://github.com/HuberyLL/ponlai/actions/workflows/check.yml)
[![许可证：技术 MIT，内容禁止商用](https://img.shields.io/badge/licence-MIT%20%2B%20noncommercial%20content-blue)](LICENSE)
[![three.js r187](https://img.shields.io/badge/three.js-r187-black?logo=threedotjs)](https://threejs.org/)
[![WebGPU](https://img.shields.io/badge/WebGPU-required-005a9c)](https://www.w3.org/TR/webgpu/)
[![Node.js 26](https://img.shields.io/badge/Node.js-26-5fa04e?logo=nodedotjs&logoColor=white)](https://nodejs.org/)

</div>
<!-- markdownlint-enable MD033 -->

Ponlai 是一套基于物理的 Web 渲染管线，基于 three.js 和 WebGPU 开发。本仓库除了管线，还有搭建游戏世界要用的各个部分：边走边加载的开放世界，由数字生成的植物、地面、建筑、人物和动物，真人动作捕捉的动作库，镜头系统，界面系统，以及 NPC 的 AI。

上面的图和下面的影片是用它做的第一个场景，一座小岛；后来的版本里已经没有它了（保留在标签 `old-picture` 下）。

<!-- markdownlint-disable-next-line MD034 -->
https://github.com/user-attachments/assets/3d383d7f-1f63-4c0b-93e5-de34c9e9061d

## 功能

### 渲染

- **海洋**：FFT 波浪、近岸浪、泡沫、折射、对天空与陆地的平面反射
- **天空**：基于物理的大气、体积云和云影、昼夜循环，以及使用真实星表、带月亮的夜空
- **光照**：柔和的太阳阴影、环境光探针（含反弹光）、分簇局部光源、GTAO、体积光
- **雾**：随距离和高度变化的体积雾
- **植被**：带 LOD 的实例化植物，随风摆动
- **后处理**：带浦肯野效应的自动曝光、局部色调映射、LUT 调色、基于物理的泛光、TAA、FSR 超分、动态分辨率

### 为 AI 自主迭代而生

- **可复现的画面**：暂停的页面每次加载都渲染出同一帧（误差在实测范围内）。智能体改完后对比截图，就能自己证明改动只改了该改的地方。
- **工具**：截图、对比截图、测量帧时间、按渲染 Pass 拆分 GPU 耗时，智能体都能自己完成，不需要人盯着屏幕。
- **技能**：写给智能体的工作流程，从对照参考图调整画面，到验证改动、测性能、排查问题。
- **帧图（Frame Graph）**：每个渲染 Pass 都声明自己读写哪些渲染目标，智能体增加或修改一个 Pass 时不会弄坏其他 Pass。

## 为什么做 Ponlai

Ponlai 希望让每个和 AI 编程智能体一起工作的人，都能做出 3A 游戏和电影水准的游戏画面。渲染管线给智能体一个基于物理的基础，技能教它做游戏画面的完整方法，从美术到工程，工具让它能看到、对比和测量自己的成果，从而自己检查自己的工作。

## 现状

Ponlai 目前只在 ultra 画质预设、原生 4K 分辨率、晴天和少云天气下，从白天、日落到夜晚的全天各个时刻调校和测试。high、medium、low 三档（`?quality=`）以较低的分辨率渲染再放大，并调低各项设置。其他天气（`cloudy`、`overcast`、`rain`、`storm`、`fog`）仍然可以加载，但最近没有调校，画面可能更差，运行也可能更慢。目前还没有可以玩的游戏：每个部分有自己的页面，根路径 `/` 列出了所有页面。一套按电影水准新做的光照、天空和水，暂时放在各自的页面上，以后会取代旧的。这些页面和开放世界用到的数据要先在你自己的机器上生成，资源包里没有（见[测试场景](docs/reference/url-options.md)和 `tools/world/`）。

## 快速开始

你需要 Node.js 26，以及支持 WebGPU 的浏览器，比如较新版本的 Chrome 或 Edge。

```bash
git clone https://github.com/HuberyLL/ponlai.git
cd ponlai
npm ci
npm run dev
```

然后打开 <http://127.0.0.1:5190/>。开发服务器第一次启动时，会把资源（贴图、天空数据、人物和动作）下载到 `public/` 目录，这个目录不进 git。

可以试试这些页面：

| 地址 | 你会看到 |
| --- | --- |
| <http://127.0.0.1:5190/> | 页面的列表 |
| <http://127.0.0.1:5190/scenes.html?scene=sea&weather=fair&preset=sunset> | 渲染管线的测试场景（`ball`、`empty`、`sea` 或 `plants`），日落时分 |
| <http://127.0.0.1:5190/cameras.html> | 镜头系统：院子里的两个人，以及所有视角和运镜 |
| <http://127.0.0.1:5190/create.html> | 捏人：脸、身体、皮肤、头发和衣着（要先生成文件） |
| <http://127.0.0.1:5190/motions.html> | 人物用动作库里的各种方式运动 |
| <http://127.0.0.1:5190/world.html> | 开放世界，可以在里面走（要先生成地形） |

全部选项见 [URL 选项](docs/reference/url-options.md)（英文）。

## 在你自己的项目中使用 Ponlai

要开始一个新项目，复制[空白项目](templates/blank/README.zh-CN.md)就行。它是一个最小场景：天空、海洋、光照和后处理，中间一块等你替换的礁石，工具已经配好，资源也都带上了。在你克隆下来的仓库里运行：

```bash
node tools/repo/assets.mjs pull
cp -RL templates/blank ~/my-project
cd ~/my-project
npm install
npm run dev
```

`cp -RL` 会跟随模板里的符号链接，所以复制出来的项目自带渲染管线、工具和资源，可以独立运行。它的 README 会介绍每个文件、怎么选择画面风格，以及怎么配置工具。

要在已有项目里使用这些工具，请看[工具的 README](tools/kit/README.md)（英文）。智能体技能在任何项目里都能用（[见下文](#智能体技能)）。

如果想参与 Ponlai 本身的开发，[参与说明](.github/CONTRIBUTING.md)（英文）列出了检查和工具额外需要的程序。

### 智能体技能

每个技能都是一套通用的工作流程，适用于任何项目；你项目自己的具体信息写在旁边单独的绑定文件里（本仓库的在 `docs/bindings/`）。其中一个和画面有关：[按参考图调整画面](skills/fitting-a-look-to-reference-images/SKILL.md)，它调整曝光、光照、雾和调色，让渲染结果和你自己的参考图一致，材质则保持真实的数值。

其余技能涉及验证改动、测量性能、排查画面瑕疵和每次运行结果不一致的画面，以及编写着色器、工具和文档（见[文档索引](docs/README.md)中的 Skills 一节）。技能本身是英文的。

在 Claude Code 中安装：

```bash
claude plugin marketplace add HuberyLL/ponlai --sparse .claude-plugin plugins skills
claude plugin install ponlai@ponlai
```

用 `claude plugin marketplace update ponlai` 更新。其他智能体的话，把技能的文件夹复制到该智能体的技能目录即可。无论用哪种方式，都要参照本仓库的绑定文件，按相同的章节写一份你自己的。

## 项目结构

代码分四层，从下到上依次是：渲染管线（`packages/render/`）和它旁边的各个系统（动作、镜头、界面、地形、世界状态），开放世界（`packages/world/` 和 `packages/figure/`），游戏内容和 NPC 的头脑（`game/`），以及页面（`demos/`）。每一层只从它下面的层导入。[架构文档](ARCHITECTURE.md)介绍了各层、数据在层间如何流动，以及跨层的规则；[文档索引](docs/README.md)列出了所有页面。文档都是英文的。

## 一起玩

现在 GitHub 就是 Ponlai 的社区，中文英文都可以。发现 bug，或者想要某个具体的功能，开一个 [issue](https://github.com/HuberyLL/ponlai/issues)。提问、想法、晒作品，或者只是聊聊，都去[讨论区](https://github.com/HuberyLL/ponlai/discussions)。MIT 部分的代码都欢迎来改，[参与说明](.github/CONTRIBUTING.md)（英文）只有短短一页。

## 许可证

Ponlai 分成两部分，各有各的许可证（[LICENSE](LICENSE)）：

- **技术部分开源，用 MIT 许可证**：渲染管线、开放世界的引擎和地形、动作、镜头、界面和世界状态系统、演示页面、工具、skills 和文档。可以用在任何地方，包括商业项目。
- **游戏内容公开源码，但禁止商用，用 [PolyForm Noncommercial 1.0.0](LICENSES/PolyForm-Noncommercial-1.0.0.txt)**：`game/` 里的全部内容（植物、地面、建筑、动物、NPC 的头脑和它们的工具），以及资源包里 Ponlai 自己的文件。只要不是商业用途，都可以学习、修改、做 mod 和分享。想出售或用于商业项目，请先征得作者同意。

以上是概括，以许可证原文为准。以前按 MIT 许可证发布过的内容，仍然可以按 MIT 使用。

许可证不授予 Ponlai（蓬莱）这个名字的使用权：欢迎发布修改版，但请用自己的名字。第三方的代码、字体和资源保留各自的许可证，[致谢](CREDITS.md)列出了它们。
