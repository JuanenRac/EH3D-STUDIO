<!-- =============================================================================
EH3D-STUDIO
Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
GPL-3.0-or-later - see LICENSE
============================================================================= -->

<p align="center">
  <img src="images/EH3D_BANNER.svg" alt="EH3D-STUDIO banner" width="100%">
</p>

# 🧭 EH3D-STUDIO

<p align="center"><a href="README.md">🇺🇸 English</a> | <a href="README_spa.md">🇪🇸 Español</a> | <a href="README_fra.md">🇫🇷 Français</a> | <a href="README_ita.md">🇮🇹 Italiano</a> | <a href="README_deu.md">🇩🇪 Deutsch</a> | 🇨🇳 <b>中文</b> | <a href="README_jpn.md">🇯🇵 日本語</a> | <a href="README_por.md">🇵🇹 Português</a></p>

### EH3D 服务器的配置面板：机床及其工位、作业、用户和程序令牌，结构清晰，外观与 BUNGARD-GUI 一致，支持 8 种语言。

<p align="center">
  <img src="https://img.shields.io/badge/License-GPL%203.0--or--later-blue.svg" alt="GPL 3.0 or later">
  <img src="https://img.shields.io/badge/Stack-React%20%2B%20TypeScript-00599C.svg" alt="React and TypeScript">
  <img src="https://img.shields.io/badge/Languages-8-00E5FF.svg" alt="Languages">
  <img src="https://img.shields.io/badge/Version-0.3.2-0f6cbd.svg" alt="Version">
  <img src="https://img.shields.io/badge/Maturity-functional-4CAF50.svg" alt="Maturity">
</p>

---

**诚实检查 - 今天实际能运行的内容：** 一个用 React 和 TypeScript 编写的网页应用，登录 EH3D-SERVER 并显示和修改其内容：带工位、节点和配置文件的机床、作业、用户和令牌、实时事件。API 客户端、表单规则、按角色划分的菜单和8 种语言由 908 个测试覆盖，页面已在浏览器中对接带模拟机床的本地服务器查看过。**尚未在试验台的真实机床上使用过**，服务器也尚未终结 TLS。

---

> **安全状态（safety 与信息安全）：** 这不是安全系统。Studio 会修改一台驱动机床的服务器所保存的内容：错误的节点地址或令牌、错误的工位或被删除的机床，可能使车间停工或把作业发到错误的机床，而在此创建的令牌允许某个程序发送作业。服务器在每次请求时都会检查该人的角色；隐藏按钮只是为了方便。在未加密的网络上令牌以明文传输（服务器尚未终结 TLS）：请在家庭网络内或通过 VPN 使用。本项目是独立的：并非由 Bungard Elektronik 制造、认可或支持。

## 📋 速览

| | |
|---|---|
| 版本 | `0.3.2` |
| 成熟度 | 可用 |
| 测试 | 908 个测试（`npm test`） |
| 技术栈 | React 19, TypeScript, Vite |
| 真实硬件 | 未在试验台上用真实机床：已在浏览器中对接带模拟机床的本地服务器查看 |

**跳转到：** [概述](#-概述) · [架构](#-架构) · [快速开始](#-快速开始) · [测试](#-测试) · [结构](#-仓库结构) · [相关项目](#-相关项目)

## 🚦 项目状态

每一行是本仓库的一个部分，灯号表示它今天做到了哪一步。内容依据仓库能够展示的证据（测试、构建、运行），而不是计划。

🟢 已完成并验证 · 🟡 可用，有已知限制 · 🟠 部分完成或尚未验证 · 🔴 未完成或不可用

| 领域 | 状态 | 在这里的含义 |
|---|---|---|
| 软件 | 🟡 | 应用构建无警告（类型检查、lint、构建），由服务器在其地址根路径提供；已在浏览器中对接本地服务器运行过。 |
| 测试 | 🟡 | 908 个测试通过（`npm test`）：带错误处理的 API 客户端、名称/密码/地址规则、按角色划分的菜单、按工位划分的机群、作业的操作、8 种语言，以及面对会宕机、拒绝、无响应、使登录过期或随机失败的模拟服务器的客户端。 |
| 页面 | 🟡 | 概览、按工位的机床、作业、实时事件、机床、用户和令牌、服务器、账户、偏好设置和关于页面均已编写；作业和机床通过服务器的真实 API 管理。尚无作者以外的人试用过任何页面。 |
| 共用服务 | 🟠 | 项目、机床与作业、安全和设计报告已编写，并针对服务器替身测试；尚未对运行中的 EH3D-SERVER 或 CM5 测试。 |
| 语言 | 🟡 | 每条文本都有 8 种语言，包括服务器的拒绝信息；文本由测试读取，但只有英语和其他语言的少数语句被人读过。 |
| 真实机床 | 🔴 | 尚未在试验台上做过任何事：没有添加机床、没有连到节点，也没有通过它在真实机床上运行作业。 |
| 文档 | 🟡 | 八种语言的 README、服务器的设置，以及如何把 Studio 放到 CM5 上。 |

## 🎯 概述

* **监控：** 概览（空闲、运行和等待中的机床，就绪、进行中、已完成和失败的作业）、按工位排列并显示各作业进度的机床、带筛选和操作的作业列表，以及通过服务器 websocket 获得的实时事件。
* **配置：** 机床（标识、名称、型号、工位、带地址和令牌的节点或模拟器、两个配置文件和机床文件的文本）、带角色的用户、程序令牌，以及服务器设置，由其契约生成：每项设置和开关，在服务器允许运行时更改时可在此更改。 非管理员登录会读取只读的精简视图（带 ETag）来获取当前生效的值，并配合 Studio 自带契约副本中的文本显示；当服务器的契约哈希与该副本不一致时，Studio 会给出提示。
* **账户：** 本人的密码、语言、主题，以及页面多久重新询问一次服务器。
* **BUNGARD-GUI 的外观：** 默认 Forge 主题（暖黑、琥珀色、两个切角的卡片、琥珀色轮廓的按钮），另有三个：纸张、霓虹和午夜。
* **由服务器提供：** 在 `server.cfg` 中设置 `studio_dir`，服务器就会在自己地址的根路径提供这些页面，无需再安装任何东西，也无需跨域设置。
* **作业开始前的摘要：** 作业的“开始”按钮会打开一个窗口，显示作业的内容、所需时间、各轴行程范围（服务器测得的精确计划空跑）以及文件中可疑之处（单位可能有误、作业大于工作台、比例不等于 1、某个轴会超出行程）；在窗口中点“开始”即可启动。偏好设置中有对应开关（默认开启）；关闭后，按钮像以前一样只询问“确定？”。
* **贴片机节点与作业授权：** 作业页面的“节点”标签页列出服务器保存的送料器节点和贴装头节点，显示其状态、是否就绪以及最后报告的内容；当服务器通过 websocket 通知某个节点发生变化时，页面会自动刷新。操作员可以立即查询某个节点，管理员可以登记、修改和移除节点（每项都会确认两次，令牌从不显示）。队列显示每个作业的哈希及授权人；拥有 `jobs:authorize` 范围的人可以授权，启动时会发送所展示的哈希，授权之后发生变化的作业会被拒绝，并以新的哈希重新显示。已针对模拟服务器试用；从未在真实的送料器、贴装头或机床上使用。
* **3D 打印机（只读）：** 作业页面的“打印机”标签显示服务器监视的打印机（局域网模式的 Bambu Lab、通过 Moonraker 的 Klipper 或模拟打印机）：状态、带目标值的温度、进度、剩余时间、层数、摄像头和警告框；出现新问题或打印完成时在消息行提示。没有任何控制功能：Studio 无法向打印机发送任何内容。仅在模拟器上查看过。
* **用通俗的话说明打印机状态及最近的打印：** 在打印机表格下方，一张卡片用一句简短的话显示每台打印机的状态和紧急程度，用 Studio 的语言解释每条警报，并显示最近几次打印的结果（从服务器读取，服务器只是把打印机所说的内容转成文字）。对于新出现且服务器标记为需要提示音的内容，Studio 会播放一次警报音；当服务器给出值得朗读的文字且浏览器有语音时，提供朗读。尚不支持的服务器会用一句话说明。仅在模拟器上验证过；没有在真实打印机上运行过。 当服务器表示拥有自己的语音（开关 `voice_engine`，默认关闭）时，第二个按钮会播放其生成的声音，另有一个每次打开页面都处于关闭状态的复选框，可对新的紧急通知自动播放；若被拒绝，则改用浏览器的语音。
* **共享、制品、任务、切片，以及在空闲打印机上放置副本：** Gerber 作业显示其图层和检查发现（只读，分页，可按严重程度、图层和规则筛选）；“共享”标签页列出服务器的项目和制品及其共享对象（共享需确认两次，撤销也需两次），以及从不触碰机器的计算任务；打印机标签页在服务器某台打印机的限制范围内把 STL 或 3MF 切片为 G-code 程序（只生成程序），并把一次打印的多个副本放入空闲打印机的队列，由人逐个启动。此处不提供激光的 jog 和试射：服务器只接受来自车间工位或按住按钮的操作。仅针对模拟服务器测试过。
* **逐台管理服务器上的设备：** Bambu Lab 打印机可按需读取（状态、温度、打印进度、料盘和告警），管理员可让服务器忘记记住的证书；3D 打印机显示加热器和层数，可在上限内设定温度（需确认两次），并可生成、更换或撤销供 Moonraker 和 OctoPrint 程序使用的密钥；CNC 机床显示当前位置（不能点动）；贴片机列出供料器并可补料。服务器设置可搜索，并可只显示与默认值不同的项。仅在模拟服务器上试过。

## 🧩 在 EH3D 中的角色

EH3D-STUDIO 之于 EH3D-SERVER，就像 ARMOR-STUDIO 之于 ARMOR 服务器：服务器所保存的一切都在这里配置和跟踪，结构清晰、分类明确。程序（EH3D-DRILLPRO、EH3D-ROUTEPRO、EH3D-BUNGARD-GUI、机床的触摸屏）使用在此创建的令牌和在此设置的机床；机床本身则通过各自的节点访问。

## 🏛️ 架构

<p align="center">
  <img src="images/architecture.svg" alt="EH3D-STUDIO 的架构：谁在使用、包含什么、依赖什么" width="100%">
</p>

本仓库各部分如何配合：谁与它通信、它包含什么、依赖什么。图由 `docs/architecture.json` 生成，并与代码核对。

## 🖼️ 屏幕截图

<p align="center">
  <img src="images/screenshots/overview.png" alt="overview" width="100%">
</p>

<p align="center"><em>概览：空闲、运行和等待中的机床，以及按状态统计的作业。</em></p>

<p align="center">
  <img src="images/screenshots/fleet.png" alt="fleet" width="100%">
</p>

<p align="center"><em>按工位排列的机床，显示状态和各作业进度。</em></p>

<p align="center">
  <img src="images/screenshots/jobs.png" alt="jobs" width="100%">
</p>

<p align="center"><em>带筛选的作业，以及角色允许的操作。</em></p>

<p align="center">
  <img src="images/screenshots/prepare.png" alt="prepare" width="100%">
</p>

<p align="center"><em>准备作业：输入的加工内容、图形和服务器算出的用时。</em></p>

<p align="center">
  <img src="images/screenshots/job.png" alt="job" width="100%">
</p>

<p align="center"><em>单个作业：已钻孔的图形、进度以及与其状态相符的按钮。</em></p>

<p align="center">
  <img src="images/screenshots/machine.png" alt="machine" width="100%">
</p>

<p align="center"><em>一台机床：正在做什么、等待它的作业以及最近完成的作业。</em></p>

<p align="center">
  <img src="images/screenshots/machines.png" alt="machines" width="100%">
</p>

<p align="center"><em>服务器的机床：工位、节点和配置文件。</em></p>

<p align="center">
  <img src="images/screenshots/access.png" alt="access" width="100%">
</p>

<p align="center"><em>带角色的用户，以及程序令牌。</em></p>

<p align="center">
  <img src="images/screenshots/server.png" alt="server" width="100%">
</p>

<p align="center"><em>服务器设置（根据服务器契约显示）：管理员可以更改服务器允许客户端更改的项。</em></p>

<p align="center">
  <img src="images/screenshots/updates.png" alt="updates" width="100%">
</p>

<p align="center"><em>更新页面：已安装的内容、GitHub 上的最新版本，以及服务器辅助程序所做的事。</em></p>

<p align="center">
  <img src="images/screenshots/preferences.png" alt="preferences" width="100%">
</p>

<p align="center"><em>偏好设置：语言、主题和刷新。</em></p>

## ✨ 功能

* **每个角色看到自己的菜单：** 观察者看到监控页面、服务器页面和账户页面；管理员还能看到机床以及用户和令牌。
* **发送前先检查：** 名称、密码和节点地址在表单中检查，服务器的拒绝信息以该人所用语言的句子显示。
* **令牌只显示一次：** 程序令牌在创建时出现，之后不再显示；节点令牌保存后绝不再显示。未过期的令牌经确认后可以更换密钥：当前密钥立即失效，新密钥只显示一次。
* **跟随服务器：** 机群和作业自动刷新（或仅在请求时刷新），实时页面在连接断开时会重新连接。
* **更新：** 管理员页面将已安装的服务器和 Studio 与 GitHub 上最新版本比较，按需检查并更新较新的部分，并显示服务器辅助程序工作时的动作；服务器自身重启时，页面会自动恢复。更新需要在 `server.cfg` 中设置 `updates_dir` 并安装 EH3D-SERVER 的辅助程序；已用 GitHub 和 systemd 的替身测试过，从未在真实安装上运行。管理员还可以恢复上一次更新留下的版本，并清空更新历史。 当机器上有允许的签名者文件（`/etc/eh3d-update.signers`）时，辅助程序只安装在每个文件旁发布了有效 `.sig` 的版本；本页面不会显示某个版本是否已签名。
* **在这里准备作业：** 选择机床，用程序读取的文件（`.NCD` 加 `.DTD`，`.PLT` 加 `.RTD`）或手工输入的孔位（刀具、x 和 y，以及每把刀具的进给、转速和额外行程）给出加工内容；查看服务器算出的图形、用时和行程，然后把作业保存为就绪。作业不会自行启动。未声明数值书写方式的钻孔文件不会被猜测：下拉框发送所选格式（`drill_format`），被拒绝时以八种语言说明应选什么。
* **每个作业一个页面：** 图形中已钻的孔被填充、下一个孔被圈出，显示进度、创建者和时间、刀具，以及与其状态相符的按钮（启动、确认、停止、删除）。等待操作员的作业显示在概览顶部，并带有确认按钮。
* **开始需要再确认一次：** 作业页面、监控列表和机床队列中的“开始”按钮需要再点一次（第一次点击会把按钮变成“确定？”，离开该按钮即取消），因此误触不会让机床运转起来。
* **可以真正用起来的列表：** 按名称、机床、人员或状态搜索，五种排序，导出当前显示内容的 CSV，一个清除已结束作业的按钮；概览汇总机床完成的工作（作业、孔数、小时）。
* **提醒：** 标签页标题会统计等待操作员的作业数；如果用户开启，新的作业开始等待时还会有声音和浏览器通知。
* **机床可在服务器之间迁移：** 每台机床都可以复制，一台服务器的机床可以导出为文件并导入另一台服务器（节点的访问令牌绝不会被导出）。
* **每台机床一个页面、多份拷贝和服务器掉线提示：** 机床页面显示它正在做什么、等待它的作业及总用时，以及最近完成的作业；一个作业可以一次保存为多份就绪作业（同一块板多次）；图形可保存为 SVG；服务器不再响应时会出现红色提示，直到恢复。
* **机床页面上的钻头节点：** 当机床配置写明节点（`head_address`）时，页面显示它的主轴转速、温度及节点的判断、保护输出和摄像头型号，一个显示其摄像头（MJPEG）的按钮，以及对操作员可用的、测量钻头下方工作台的按钮；一切经由保管节点令牌的 EH3D-SERVER。已用替身测试，从未对真实节点测试。
* **机床页面上的主轴：** 所有人都能看到机床装的是哪个主轴（原装或带变频器的）、作业要求超出其能力时会怎样、当前主轴的限值，以及应在机床节点中设置的最高转速；管理员可更改主轴和安全开关（拒绝作业，这是默认值；或发出警告并把转速限制在主轴最大值）。开关为 `warn` 时准备作业，计划会逐把刀具列出超出主轴的部分；为 `reject` 时服务器拒绝，Studio 会说明原因。尚未在真实机床上试过。
* **自由 G 代码作业与 GRBL 机床：** 机床可以是服务器串口上的 GRBL 控制器（端口和波特率；服务器必须用 `--features serial` 编译），管理员在“配置”中添加或修改。在“准备”中，G 代码程序（粘贴或从文件加载）与其他作业一样可预览并保存为就绪，并带有一个安全开关，用于在继续时重新开启冷却液，默认关闭。主轴不受该开关控制：操作员确认继续后，服务器会启动程序原先开着的主轴，作业会事先说明；当服务器无法自行继续已停止的作业时，作业页面会保留原因。运行中的 G 代码作业可在列表、其自身页面和概览中暂停和继续，它们会显示已到达的行以及它在等待什么（暂停，或继续中的作业在第一次移动前的等待）；已停止的作业会提供从停止处继续的选项：服务器保存了请求内容，无需再次选择文件。钻孔和铣切作业支持已关闭的刀具以及已完成的孔或路径，服务器设置参考中列出了 `gcode_finish_wait_s` 和 `updates_dir`。仅在模拟器和替身上试过，从未在真实 GRBL 控制器上试过。管理员可以在“配置”中用安全开关按机床允许 GRBL 的 `$` 行（如 `$H`），默认关闭并带有警告。
* **暂停钻孔或铣切作业与铣刀半径：**“暂停”也可用于钻孔或铣切作业：它走完当前孔或路径后，加工头离开工件等待；“继续”让它接着做，主轴停止时会询问两次，绝不会一次点击回答两次。铣切作业会说明路径是否已按铣刀半径偏移，按发送内容使用时给出警告，服务器报告路径改变时需重新查看。仅在模拟服务器上检查过，未在机床上试用。
* **机床页面上的 LED 环与最近一次质量检查：** 操作员可以开关 LED 环并设置其亮度和色调，所有人都能看到最近一次工作检查的结论。仅用替身测试过，从未用真实节点测试。
* **每个请求都有时间限制，令牌可审计：** 没有响应的请求会在 5 到 60 秒后作为错误结束，重复询问的页面会等待上一个请求；程序令牌列表显示每个令牌最后使用时间和到期时间（并标出 90 天未使用的令牌，新建令牌时可指定有效天数）；作业显示启动者和停止者；服务器页面显示运行中的服务器报告的开关；服务器的每一种拒绝都有8 种语言的文字，并与服务器发布的代码列表核对。
* **服务器的共用服务（尚未对真实服务器试过）：** 项目存储浏览器（目录树、带 SHA-256 的版本、上传、`.eh3dproj`、编辑锁、以警告形式提示的 `If-Match` 冲突）、插件的机床与作业（含事件流）、换刀器中的刀位、登录的会话与策略，以及项目的设计报告。每个角色只看到并只能做自己被允许的事；最终由服务器决定。
* **电路板、激光和 CAD 插件页面，以及 `.eh3d` 文件的附件：** “机床和作业”为 `pcb`、`laser` 和 `cad` 各设一页，显示其设备、只填写队列表单的示例请求（此处不发送任何内容）以及每个作业的报告；三者都是服务器的模拟器。“项目”可在浏览器中打开 `.eh3d` 文件，列出附件，显示文本和图片，其余内容可另存副本（可执行的内容会先询问）；文件不会发送到任何地方。

## 🔒 安全与防护

| 威胁 | 防御 |
|---|---|
| 未登录的人 | 每个页面都需要登录；服务器拒绝所有没有有效令牌的请求（`401`），连续五次密码错误会暂时锁定该名称 |
| 做了超出其角色权限的事 | 菜单和按钮跟随角色，服务器在每次请求时再次检查角色 |
| 令牌被他人读取 | 程序令牌只显示一次，节点令牌之后绝不再显示；登录令牌只保存在本人的浏览器中（保存在 `sessionStorage`，关闭标签页即消失；仅当本人在登录时勾选“记住我”才保存在 `localStorage`），只发送给提供该页面的服务器；如果服务器开启了 `auth_remember_cookie`，“记住我”不会在页面中留下任何令牌：令牌保存在任何脚本都无法读取的 HttpOnly Cookie 中 |
| 从浏览器中取走的工位密钥 | 工位密钥（`eh3dst_...`，保存在 `localStorage` 的 `eh3d-studio.station-key`）在退出登录后仍然保留，能使用该浏览器的人都可以复制它；可在“安全”页面的工位卡片中让浏览器忘记它，管理员可在服务器上删除该工位 |
| 向服务器发送错误的值 | 名称、密码和地址在发送前检查，服务器会再次检查，并拒绝含有不存在的键的配置 |

**未设防的部分：** 服务器尚未终结 TLS，所以在未加密的网络上令牌和密码以明文传输；别人也能使用的浏览器会一直保持登录，直到本人关闭标签页（若勾选了“记住我”，则直到本人退出）或登录过期（默认 12 小时）。Studio 没有经过独立审查，表单的检查只是为了方便：只有服务器才值得信任。

## 🔌 接口

| 接口 | 内容 | 位置 |
|---|---|---|
| REST API | 页面显示和修改的一切都经由 EH3D-SERVER 的 `/api/v1/`，以登录令牌作为 bearer 令牌 | `src/api.ts` |
| Websocket | 实时页面使用 `/api/v1/events?ticket=...`，每次重连等待更久 | `src/pages/Monitor.tsx` |
| 服务器事件 | 带票据的 `/api/v1/events/stream`、`Last-Event-ID`，以及每次等待更久的重连 | `src/services/events.ts` |
| 浏览器存储 | 登录令牌（`sessionStorage`，勾选“记住我”时为 `localStorage`；登录保存在 Cookie 中时只保存一个标记 `eh3d-studio.cookie`）、语言、主题、刷新间隔、提醒、开始前的摘要（`confirm_start`）、上次选择的钻孔格式（`drillFormat`）和工位密钥（`station-key`），保存在 `eh3d-studio.*` 下；最近 8 个 G-code 程序保存在 `eh3d.gcode.*` 下，退出登录时删除 | `src/App.tsx`、`src/tokenstore.ts`、`src/stationkey.ts`、`src/jobtools.ts` |

## ⚙️ 配置

Studio 没有自己的设置文件：服务器的设置在它的 `server.cfg` 中（“服务器”页面会显示它们，并更改服务器允许运行时更改的那些），个人的选择保存在其浏览器中。

| 设置 | 默认 | 范围 | 作用 |
|---|---|---|---|
| `studio_dir` | none | a folder | 在服务器的 `server.cfg` 中：在其根路径提供此文件夹中的页面 |
| `EH3D_SERVER` | `http://127.0.0.1:18200` | a URL | 开发时（`run.sh`）：页面所对接的服务器 |
| `eh3d-studio.lang` | the browser's | `en es it de fr pt zh ja` | 页面语言 |
| `eh3d-studio.theme` | `forge` | `forge paper neon midnight` | 页面主题 |
| `eh3d-studio.refresh` | 5 | 0, 2, 5, 10, 30 | 两次读取服务器之间的秒数（0：仅在请求时） |

## 🚀 快速开始

需要 Node 22 或更新版本。要在 CM5 上使用 Studio，请构建页面并告诉服务器它们的位置。

```bash
build.bat            # install and build the pages into build/web/  -  ./build.sh on Linux
test.bat             # type check, lint and tests
python -I tools/ci_validate.py
```

把 `build/web/` 复制到 CM5（例如 `/opt/eh3d-studio`），在服务器的 `server.cfg` 中加入 `studio_dir = /opt/eh3d-studio` 并重启服务器：Studio 即在服务器的地址打开，例如 `http://cm5:18200/`。第一次打开时，页面会要求输入服务器在控制台打印的设置码，并创建管理员。

## 🧪 测试

`npm test` 运行 908 个测试，全部通过：API 客户端（令牌、请求体、查询、错误、网络失败、需要转义名称的路径）、名称/密码/节点地址规则、机床的问题所在、各角色的菜单、按工位分组的机床、作业的计数和操作，以及 8 种语言（每种语言都有文本、中文和日文使用各自的文字、各处占位符一致）。`npm run typecheck` 和 `npm run lint` 同样通过。测试还会读取服务器测试生成的响应示例，因此响应发生变化而 Studio 未跟进时，这里会失败。 还测试了每个请求的时间限制（使用手动拨动的时钟）、等待上一个请求的轮询、文字与服务器错误代码目录的对照，以及程序令牌的规则。它还测试插件机器的安全性：只在模拟器上运行过的机器的徽章、红色的互锁、操作员无需确认的急停、仅管理员可用的解除锁定（需要确认两次）、由人启动的 3D 打印机打印，以及服务器上保持关闭的四个开关，分别针对模拟服务器，以及在服务器仓库就在旁边时针对其合约。 它还测试服务器设置页面：其契约的副本与服务器文件的对照、分组、每种类型的控件、使用者语言的文本、可恢复的默认值、发送前检查的范围、需要的重启、可更改设置的角色、永不显示的机密、服务器拒绝及其文本，以及无人描述过的键。还测试：让机器运动的指令只发送一次（双击不会回答下一个问题）；双击的第二次点击不会确认启动；没有响应的指令和未送达的停止会如实提示；数据过时的页面不能启动任何操作。

## 🏗️ 构建与发布

版本保存在 `package.json` 和 `eh3d.project.json` 中，每个版本在 [CHANGELOG.md](CHANGELOG.md) 中都有条目。`build.sh` / `build.bat` 首次安装所需内容并把页面构建到 `build/web/`；`test.sh` / `test.bat` 运行类型检查、lint 和测试；`run.sh` / `run.bat` 以开发模式对接服务器打开 Studio（`run.sh http://cm5:18200`）。

## 🩺 故障排除

| 现象 | 处理方法 |
|---|---|
| 页面提示服务器没有响应 | 在浏览器中打开 `http://地址/api/v1/health`：应返回 `eh3d-server` 和版本号。如果 Studio 由服务器提供，页面地址就是服务器地址。 |
| 页面要求输入设置码 | 服务器还没有用户：设置码在它的控制台中（在 CM5 上：`journalctl -u eh3d-server`）。 |
| 菜单里没有我需要的页面 | 菜单跟随角色：机床以及用户和令牌仅限管理员。 |
| 保存机床时因配置错误被拒绝 | 机床文件中有不存在的键或超出范围的值；服务器会拒绝而不是忽略它。 |

## 📂 仓库结构

<p align="center">
  <img src="images/repository-structure.svg" alt="EH3D-STUDIO 的仓库结构" width="100%">
</p>

<details>
<summary>目录树的文本版</summary>

```text
EH3D-STUDIO/
├── src/
│   ├── App.tsx context.tsx                      框架、分四组的菜单、页面共享的内容
│   ├── api.ts types.ts                          服务器 API 的客户端
│   ├── services/                                四个服务的客户端、规则和事件
│   ├── data/                                    服务器设置契约的副本
│   ├── model.ts                                 角色、表单规则、机群和作业
│   ├── jobtools.ts attention.ts                 作业工具：孔位、请求、图形、搜索、CSV
│   ├── tokenstore.ts                            登录令牌的保存位置：本标签页，选择记住时为浏览器
│   ├── i18n.ts texts.ts                         8 种语言
│   ├── pages/                                   监控、服务、配置、账户和登录
│   └── styles.css                               Forge 主题及另外三个
├── tools/
│   ├── demo_seed.mjs shots.mjs                  演示数据和 README 的图片
│   ├── ci_validate.py                           CI 和 README 检查
│   └── sync_settings_contract.py                检查设置契约的副本
├── docs/                                        两幅图的源文件
├── public/                                      页面图标
├── images/                                      横幅、图和截图
├── .github/                                     CI 工作流和模板
├── index.html                                   加载应用的页面
├── package.json                                 包、脚本和版本
├── vite.config.ts                               构建和 lint 设置
├── eslint.config.js                             构建和 lint 设置
├── tsconfig.json                                类型设置
├── tsconfig.app.json                            类型设置
├── build.sh build.bat                           安装并构建页面
├── run.sh run.bat                               以开发模式打开 Studio
├── eh3d.project.json bump_manifest_version.py   清单和版本工具
├── CHANGELOG.md                                 每个版本的变化
├── SECURITY.md SUPPORT.md                       漏洞与支持
└── CONTRIBUTING.md CODE_OF_CONDUCT.md LICENSE   如何贡献和许可证
```

</details>

## 🗺️ 路线图与已知限制

**目前已知的限制**

* 尚未在试验台的机床上使用过：没有通过它配置过任何车间机床，也没有从它在真实机床上运行过作业。
* 服务器不终结 TLS，因此在未加密的网络上令牌和密码以明文传输。
* Studio 只能更改服务器提供了接口的设置：安全页面中的设置，以及 `server.cfg` 中少数需重启服务器后生效的设置；其余仅以只读方式显示。没有服务器契约时，Studio 以只读方式显示自带的副本。 另有 32 个上限（大小、数量和时间，例如最大请求体或最多任务数）只能调低：页面接受从范围最小值到当前生效值与待生效值中较小者之间的值，说明调高要在 `server.cfg` 中进行，并且在默认值更高时不提供默认值；拒绝 `setting_not_stricter`（`422`）有八种语言的说明。
* 只有所有者看过这些页面；英语以外语言的文本没有经过母语者阅读。
* 还没有作业查看页面（孔位平面图）。
* 共用服务的页面只对服务器替身运行过；它们现在用于设计运行、审计、密钥、策略更改和配额的路由是按 EH3D-SERVER 的契约编写的，尚未对运行中的服务器试过。设计运行需要服务器已为此设置（否则返回 501），也没有用真实的设计程序试过。

**下一步**

* 用试验台的机床试用：添加每台机床、连到其节点，并从作业页面运行作业。
* 增加查看作业的页面（孔位平面图和作业进度）。
* 在服务器中终结 TLS，或写明反向代理的用法，并显示连接状态。
* 当服务器提供接口时，从 Studio 更改 `server.cfg` 中其余的设置。

## 🌍 语言

页面支持生态系统的八种官方语言：英语、西班牙语、意大利语、德语、法语、欧洲葡萄牙语、中文和日语。README 也提供这八种。

语言按以下顺序选择：浏览器中保存的语言（登录页和偏好设置中的选择器，每种语言用自己的名称显示）、浏览器的语言（任何地区都对应其主语言：巴西对应欧洲葡萄牙语，加拿大对应法语），最后是英语；不属于这八种的语言（例如旧版本保存的）会改用浏览器的语言，包括英语或西班牙语。某种语言没有的文本取自英语，然后是西班牙语。八种语言都不是从右向左书写的，所以 Studio 没有从右向左的布局。

| 代码 | 语言 | 代码 | 语言 | 代码 | 语言 |
|---|---|---|---|---|---|
| `en` | English | `es` | Español | `it` | Italiano |
| `de` | Deutsch | `fr` | Français | `pt` | Português (Portugal) |
| `zh` | 中文 | `ja` | 日本語 |  |  |

## 🔗 相关项目

* [EH3D-SERVER](https://github.com/JuanenRac/EH3D-SERVER): 本面板所配置的服务器
* [EH3D-DRILLPRO](https://github.com/JuanenRac/EH3D-DRILLPRO): 钻孔程序，服务器的客户端
* [EH3D-ROUTEPRO](https://github.com/JuanenRac/EH3D-ROUTEPRO): 铣切程序，服务器的客户端
* [EH3D-BUNGARD-GUI](https://github.com/JuanenRac/EH3D-BUNGARD-GUI): Bungard 机床的现代界面，带有机床和工位窗口
* [EH3D-NODE-BUNGARD-HMI](https://github.com/JuanenRac/EH3D-NODE-BUNGARD-HMI): 机床的触摸屏，服务器的又一个客户端
* [EH3D-BUNGARD-GUI](https://github.com/JuanenRac/EH3D-BUNGARD-GUI): 本面板所遵循的外观

## 📚 文档

* Studio 所对接服务器的 API：EH3D-SERVER 的 `docs/API.md`。
* 如何把服务器和 Studio 放到 CM5 上：EH3D-SERVER 的 `docs/DEPLOY.md`。
* 共用服务页面：[项目](docs/PROJECTS_AND_FILES.md)、[机床与作业](docs/MACHINES_AND_JOBS.md)、[安全](docs/USERS_AND_SECURITY.md)、[设计与生产](docs/DESIGN_AND_FACTORY.md)，以及[服务器还需要什么](docs/DESIGN_FACTORY_CONTRACT_NEEDS.md)。
* [更新日志](CHANGELOG.md)

## 🤝 参与贡献与社区

* 提交 pull request 之前请运行 `npm run typecheck`、`npm run lint`、`npm test` 和 `npm run build`，以及 `python -I tools/ci_validate.py`：必须全部通过。参见 [CONTRIBUTING.md](CONTRIBUTING.md) 和[行为准则](CODE_OF_CONDUCT.md)。
* README 有八种语言：文本改动要在八个文件中同时进行，两幅图由 `tools/make_architecture.py` 和 `tools/make_structure.py` 根据 `docs/architecture.json` 和 `docs/structure.json` 绘制。
* 八种语言是 `src/texts.ts` 中每条文本一行八项；测试会读取每种语言的每条文本。
* 请私下报告漏洞：[SECURITY.md](SECURITY.md)。问题、想法和报告：electrohobby3d@gmail.com（[SUPPORT.md](SUPPORT.md)）。

## 👤 作者

**JuanenRac (Electro Hobby 3D)** · electrohobby3d@gmail.com

## 📜 许可证

软件：GPL-3.0-or-later。见 [LICENSE](LICENSE)。套件的硬件设计使用 CERN OHL-S。
