# WordOrbit · 单词星球

简体中文 · [English](README.en.md) · [架构与 23 种设计模式](docs/ARCHITECTURE.md)

WordOrbit 是运行在个人电脑上的英语学习网站。用墨墨背单词的今日词单开始学习，在双语例句里辨认用法，听写、填空，再写出自己的句子。没有墨墨账号时也能用本地词典、课程、收藏和互动故事。

[![WordOrbit 宣传片 · 点击预览获取完整版](video/WordOrbit-preview.gif)](https://github.com/OpenMindForge/WordOrbit/raw/refs/heads/main/video/WordOrbit.mp4)

**[下载完整宣传片（MP4）](https://github.com/OpenMindForge/WordOrbit/raw/refs/heads/main/video/WordOrbit.mp4)** · 2 分 49 秒 · 1080p · [中文字幕](video/WordOrbit.zh-CN.srt) · [封面](video/WordOrbit-cover.jpg)

上方是 12 秒无声预览。完整版配有中文旁白和英文跟读，使用演示数据展示从查词到复习的全过程。

[打开学习首页](http://127.0.0.1:3210/#today) · [浏览演进史](http://127.0.0.1:3210/#evolution)（需先启动本地服务）

**新版体验**　搜索 `forge`，对照本地词典与 [AI 智能词典](#ai-智能词典) 的双语释义，再打开「场景例句」比较不同用法。自动解读默认开启。若只想使用本地千问，请在首次查词前点击头像，勾选「AI 仅用本机」。

## 第一次运行

在项目根目录打开 PowerShell。建议使用 Windows 10/11、已初始化 PowerShell 的 Conda、Node.js 22 和近期版本的 Edge 或 Chrome。后端需要 Python 3.11 或更高版本，本机使用 `llm_env` 中的 Python 3.13.9。

```powershell
# 仅当尚未创建环境时执行下一行
# conda create -n llm_env python=3.13
conda activate llm_env
python -c "import sys; print(sys.executable)"
python -m pip install -r requirements.txt
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm start
```

`npm start` 先用 Vite 构建单页应用，再执行 `python -m backend.main`。首次启动需要加载大型词典和句对索引，等终端显示 Uvicorn 已开始监听再打开首页。按 Ctrl+C 停止。**保留 node_modules**，Python 从 `node_modules/ecdict/assets/ecdict.csv` 读取词典。Node.js 用于安装数据、构建和开发，应用接口由 FastAPI 提供。

### 配置服务

用文本编辑器修改根目录 `.env`，然后重启后端。已有系统环境变量优先。复制示例时请保留已有配置。

| 变量 | 用途 | 缺省行为 |
| --- | --- | --- |
| `MAIMEMO_TOKEN` | 墨墨开放平台令牌 | 无法同步个人词单和学习记录，可查本地词 |
| `TELEAI_API_KEY` | 天翼 Xing4.1-Preview 密钥 | 自动尝试本机千问 |
| `PORT` | Python HTTP 端口 | 3210 |
| `WORDORBIT_OLLAMA_PORT` | Python 连接本机 Ollama 的端口 | 11434 |

若 Windows 保留了 11434，可改用 **21434**。如已有 Ollama 在默认端口正常运行，使用默认配置即可。需要另起服务时，在单独的 PowerShell 窗口运行以下命令，同时设置 `.env` 中的 `WORDORBIT_OLLAMA_PORT=21434`。

```powershell
$env:OLLAMA_HOST = "127.0.0.1:21434"
ollama serve
```

另开终端设置同样的 `OLLAMA_HOST` 后运行 `ollama list`，只有缺少模型时才需运行 `ollama pull qwen3:14b`。机器应有足够的磁盘和运行内存。首次加载模型可能较慢。Python 启动命令不会自动拉取或启动 Ollama。

## 从一个词开始

1. **查看今日学习。** 读取墨墨进度和按学习顺序排列的词条。若今日词单为空，可以从每日一词或顶部搜索开始。搜索 `forge`，对比 `forge a signature`、`forge a bond` 和 `forge a key` 的含义。
2. **读例句。** 详情展示音标、中文释义、英文解释、考试标签、词形和搭配，具体字段取决于词条。个人例句来自墨墨，另有手写课程与 32,027 对英汉语料。语料索引按词形检索、去除相似句，单次最多返回 12 条。隐藏译文后先猜意思，再逐句核对。
3. **听和写。** 点击扬声器，可用本机 Microsoft Zira Desktop 美式英语语音朗读单词或句子，支持慢速。语境填空要求写出句中实际词形，听音拼写练习听辨，自由造句可先请 AI 批改再自评。最近一次答错的词进入错词重练。
4. **在阅读时划词。** 双击单词查看本地词义，拖选短语或整句获取中文译文。短语和整句优先使用 Xing，模型均不可用时尝试复用已有译文或本地短语释义。单次限 600 字符。按 Esc 关闭浮窗，练习答案会保留。
5. **探索站。** 在《月背来信》中选择路线，寻找四个结局。将值得复习的句子收藏进句子胶囊，用收藏生成听力拼图，听完后重排片段，必要时撤销。三词微故事会选取最多三个学习词串成可听读的故事。
6. **查看学习分析。** 28 天练习日历来自当前浏览器，未来 7 天计划按北京时间读取墨墨记录，最多 1,000 条。顽固词最多取 50 条。部分接口不可用时，只展示可取得的数据。
7. **回看演进史。** 在主站导航选择「演进史」，可浏览十一个阶段，涵盖词单、发音、语境、练习、分析、划词、探索、翻译、教练、架构和 AI 智能词典。桌面端左侧选阶段、右侧看详情，手机端可横滑目录。支持自动播放、方向键切换和搜索。空格表示同时匹配，竖线表示任选，例如 `AI 例句 | 朗读`。这是功能回顾，不代表精确的提交时间。

<details>
<summary>查看演进史和探索站截图</summary>

![主站内的演进历程与阶段详情](docs/images/timeline.png)
![探索站示例](docs/images/explore.png)

</details>

## 词条内容从哪里来

打开单词详情时，基础词条与 AI 解读分别加载。下表说明基础内容的来源。墨墨个人释义单独显示在「我的墨墨释义」中。

| 栏目 | 默认来源 |
| --- | --- |
| 语境例句 | 依次合并墨墨个人例句、[课程例句](lessons.json)、词卡自带例句和本地 Tatoeba 句对，按英文原句去重。默认显示前 3 条，可展开其余例句。 |
| 核心释义 | 优先显示每日一词或当前词卡已有的释义。查询本地词典时，[补充释义](backend/extras.json) 优先于 ECDICT 的中文释义。 |
| 英文释义 | 来自 ECDICT，个别条目使用[本地校订](backend/lexicon.py)。AI 生成的英文解释在独立卡片显示。 |

**如何读英文释义**　单词详情和划词浮窗都按义项分行，词性单独标注。试着在例句中划选 `house`，再点「展开释义与例句」，即可分别阅读前三条英文释义。查询 `hitherto` 时，词库中的 `r` 会显示为副词标签 `adv.`，释义为“迄今为止，或截至过去某个时点”，肯定句和否定句都可使用。

点击「生成 3 个场景例句」或「AI 精读」会单独请求 AI 教练，结果带有模型标记，原有词典内容保持不变。

## AI 智能词典

试着搜索 **forge**。本地释义先显示，AI 解读随后出现在独立卡片中。点击「收起」可继续阅读词典原文。模型不可用时，原有词典和墨墨内容仍可查看。

| 栏目 | 用法 |
| --- | --- |
| 双语释义 | 按模型估计的常用程度排列义项，先展示两项，可展开其余释义和朗读简明英文定义 |
| 场景例句 | 比较不同场景中的词义，朗读、收藏或精读例句 |
| 搭配辨析 | 查看常见搭配、双语例句、近义词区别和易错点 |
| 记忆拓展 | 学习构词与联想记忆，点击派生词、近义词、反义词或关联表达继续查词 |

**默认开启自动解读。** 对符合格式的英文词条，未命中缓存时会将目标词或短语发送给 Xing，可能产生费用。不会附带个人笔记、账号或学习记录。点击头像可关闭「打开单词详情时自动加载 AI 词典」，改用「加载解读」按需调用，也可以选择「AI 仅用本机」。点击「重新生成」会跳过缓存，失败时保留当前结果。词义排序、词源与辨析由 AI 推断，请结合原文核实。

## AI 教练和数据边界

| 入口 | 输入 | 返回内容 |
| --- | --- | --- |
| 划选翻译 | 英文短语或句子 | 译文及来源 |
| 单词详情 | 目标词 | 3 条不同场景的双语例句 |
| 句子精读 | 目标词与原句 | 中文意思、句子结构、用法和仿写 |
| 自由造句 | 目标词和自己写的句子 | 修改、理由、替代表达和提醒 |
| 三词微故事 | 1 至 3 个词 | 标题与 3 至 5 句双语故事 |

模型请求默认优先 Xing4.1-Preview，翻译超时为 12 秒，智能词典为 45 秒，其他任务为 24 秒。单次任务连续失败 3 次（含首次调用）才切换到本机，重试前分别等待 0.35 和 0.9 秒。网络错误、超时、响应截断和结构校验失败都算失败。任意一次成功立即返回，下个任务重新优先 Xing。没有密钥时直接尝试本机 `qwen3:14b`，智能词典最多等待 120 秒，其他任务最多等待 60 秒。两者都失败时页面显示错误。每个模型在进程内分别缓存最多 100 条成功结果。AI 输出仍可能有误。

**隐私选择**　默认情况下，划选的英文短语和句子会自动发送给天翼，主动提交的练习内容也可能产生调用费用。需要保密时，先点击头像勾选「AI 仅用本机」。这个开关只影响模型请求，墨墨同步和词条详情仍可能访问墨墨。避免选中密码等敏感内容。

收藏、最近 5,000 次练习、最近 100 条个人造句、故事进度、句子胶囊和模型偏好保存在浏览器 localStorage。不同浏览器、主机名或端口有各自的记录。清除站点数据会丢失记录。AI 词典结果按版本、模型和词条保存在本机 `.local/dictionary.sqlite3`，最多 2,000 条，重启后仍可复用。关闭后端后可删除该文件以清空词典缓存。其他模型任务和语音的内存缓存随进程结束而清空。

墨墨写入须先预览再确认，支持加入学习、提前复习、助记、例句及新建未发布云词本。练习自评只记录在本地。遇到写入超时先去墨墨核对，避免重复提交。请勿把 `.env`、个人记录或密钥提交到代码库。本服务仅监听本机，没有多用户认证，请勿直接对公网开放。

## 开发和验证

```powershell
# 终端一
conda activate llm_env
npm run backend

# 终端二
npm run frontend
```

开发环境访问 [Vite 首页](http://127.0.0.1:5173/) 和 [演进史](http://127.0.0.1:5173/#evolution)。Vite 将 `/api` 转发至 Python。修改 Python 后重启后端。若从 3210 查看生产页面，前端变更后执行 `npm run build`。

```powershell
conda activate llm_env
npm test
npm run build
# 后端运行期间可检查本地词条
Invoke-RestMethod 'http://127.0.0.1:3210/api/lexicon?word=forge'
```

`npm test` 运行 Python unittest 和 Node 内置测试。单元测试模拟外部服务，覆盖模型切换、缓存隔离、输入和结果校验、写入确认、日期换算、部分接口失败以及时间线搜索。不会修改真实账号。

### HTTP 接口速查

| 方法与路径 | 参数和结果 |
| --- | --- |
| GET `/api/today` | 进度与当日词条 |
| GET `/api/lexicon?word=forge` | 本地词典、课程和句对 |
| GET `/api/word?word=forge` | 词条与墨墨个人释义、例句、笔记和学习记录 |
| GET `/api/books?offset=0` | 每页 10 本 |
| GET `/api/book?id=…` | 云词本中的单词 |
| GET `/api/report` | 未来计划、顽固词和总量 |
| POST `/api/voice` | `text` 和可选布尔值 `slow`，返回 WAV |
| POST `/api/translate` | `text` 和可选 `provider`，返回 `translation`、`provider`、`fallback` |
| POST `/api/tutor` | `task` 为 dictionary、examples、explain、review 或 story，按任务传 word、text 或 words，返回 result 与模型信息。dictionary 接收 word 和可选布尔值 refresh，另返回 cached 与 persisted |
| POST `/api/commit` | `confirmed: true`、操作 type 与对应字段，返回 ok |

POST 使用 JSON。除语音外还要传匹配当前地址的 Origin 和 `X-WordOrbit` 请求头，模型请求为 `translate`，账号写入为 `confirm`。模型选项 `auto` 和 `xing` 都优先 Xing，`ollama` 只访问本机。写入类型限定 add、advance、note、phrase、book，具体字段见 [cloud.py](backend/cloud.py)。请求格式错误返回 400 或 422，来源检查失败返回 403，墨墨异常可能返回 502，模型或语音不可用返回 503。

## 常见问题

- **找不到 Python 包**　运行 `conda activate llm_env` 和 `python -m pip check`。确认当前 Python 路径属于该环境。
- **页面空白或找不到词典**　确认根目录存在 `cmn.txt`、`lessons.json`，重新执行 `npm ci`、`npm run build`，再重启 Python。
- **千问无法连接**　核对 Ollama 监听端口、模型名与 .env。Windows 可用 `netsh interface ipv4 show excludedportrange protocol=tcp` 查看保留端口。
- **没有声音**　检查 Windows PowerShell、Microsoft Zira Desktop 英文语音、系统播放设备和浏览器站点权限。当前合成适配器依赖 Windows。
- **云端数据显示延迟**　今日进度通常缓存 30 秒，学习记录 3 分钟，普通读取 5 分钟。成功写入后会清理缓存。

## 数据和许可

[墨墨 Open API](https://open.maimemo.com/api_bundle.yaml) · [天翼模型文档](https://www.teleai.com.cn/doc/gWIMlX7SG3URnprakWGF/zBu7z5IBYuEJwcDsFB8g) · [ECDICT](https://github.com/skywind3000/ECDICT) · [Lucide](https://lucide.dev/)

[ManyThings](https://www.manythings.org/anki/) 提供来自 [Tatoeba](https://tatoeba.org/) 的双语语料。`cmn.txt` 第三列保留句子编号与作者，按 [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/) 署名，分发时应保留。第三方依赖和数据适用各自许可。项目代码尚未声明独立许可证。
