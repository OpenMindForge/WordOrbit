# WordOrbit 架构与设计模式

[中文说明](../README.md) · [English guide](../README.en.md)

## 边界与运行流程

```mermaid
flowchart LR
  UI[Vue App / Evolution] --> Learn[Learning modules]
  Learn --> Storage[Browser localStorage]
  Learn -->|same origin| API[FastAPI]
  API --> Lex[Lexicon / Corpus]
  API --> Memo[MaiMemo]
  API --> Voice[Windows Zira]
  API --> Tutor
  Tutor --> Xing[Xing4.1-Preview]
  Xing -->|3 failures| Local[Ollama Qwen]
  Tutor -->|local only or missing key| Local
```

- [main.js](../frontend/main.js) 挂载 [App.vue](../frontend/App.vue)，主站按导航状态显示 [Evolution.vue](../frontend/Evolution.vue)。首页、导航、统计和 [WordList.vue](../frontend/WordList.vue) 使用 Vue 响应式状态。演进史使用 #evolution，与学习区共享导航和查词。旧路径 /evolution 重定向至主站。
- [learning/app.js](../frontend/learning/app.js) 在挂载后装配练习、教练和探索模块。部分原生 dialog、划词与练习反馈仍由 JavaScript 更新 DOM。将来迁移成 Vue 组件时，先将相应节点的所有权整体移交，避免同时由两套渲染逻辑修改。
- [main.py](../backend/main.py) 负责请求校验、生命周期、路由、静态文件和语音调用。生产入口只暴露 dist 内的静态文件。开发时 [vite.config.js](../vite.config.js) 将 API 代理到 Python。
- [lexicon.py](../backend/lexicon.py) 从 ECDICT、课程、补充表和 cmn.txt 建立进程内索引。[cloud.py](../backend/cloud.py) 读取个人资料，允许部分资料缺失，并约束五类账号写入。
- [models.py](../backend/models.py) 将任务参数转换为模型消息，调用后校验内容。任务提示词独立保存在 [prompts.json](../backend/prompts.json)。模型不持有墨墨令牌，也不能发起账号写入。

### 模型调用顺序

正常请求先查 Xing 的成功缓存。未命中时发起一次远程请求，失败后分别等待 350 和 900 毫秒再试。任意一次成功都立即返回，连续三次失败后才查询 Qwen 的缓存并按需调用本机一次。计数属于当前任务，并发请求互不影响。下一次请求重新优先 Xing。明确选择仅本机或未配置远程密钥时跳过 Xing。失败结果不缓存。

词典任务的远程和本地单次超时分别为 45 秒和 120 秒。其余任务远程翻译每次限制 12 秒，其他请求限制 24 秒，本机调用限制 60 秒。重试可能增加远程调用费用。严禁把推理重试策略套用到非幂等的账号写入上。

[SmartDictionary.vue](../frontend/SmartDictionary.vue) 通过 Teleport 挂载在详情弹窗内，随词条切换销毁旧组件。词典和墨墨的异步更新复用挂载节点，避免覆盖 AI 内容。组件发起一次 dictionary 任务，后端用 [dictionary.py](../backend/dictionary.py) 校验字段、场景与目标词形。DictionaryCache 按版本、引擎和词条隔离 SQLite 缓存，合并同一进程内的并发请求。刷新绕过读取，成功后再替换旧记录。缓存不可写时仍返回有效结果。

## GoF 23 种模式对照

以下按职责列出实现位置。部分模式由函数、闭包、生成器或框架能力承担，同一段代码可承担几种互补职责。表中说明了作用范围，便于定位和维护。

| # | 模式 | 代码与实际作用 |
| --- | --- | --- |
| 1 | 单例 Singleton | `lexicon.dictionary` 使用无参缓存，应用启动时初始化一次，共享当前进程的词典。多进程时各有一份。 |
| 2 | 工厂方法 Factory Method | `Provider.decoder()` 由具体模型实现，创建解析该服务响应的函数。 |
| 3 | 抽象工厂 Abstract Factory | `Xing` 与 `Ollama` 分别提供配套的请求编码结果与响应解码器，客户端使用同一服务族。 |
| 4 | 建造者 Builder | `ChatBuilder` 逐条添加 system、user 消息并构造请求体。 |
| 5 | 原型 Prototype | `ChatBuilder` 深复制供应商默认模板，使每次请求的嵌套选项相互独立。 |
| 6 | 适配器 Adapter | 两种解码器把 choices 和 message 两种响应转换成相同的文本接口。 |
| 7 | 桥接 Bridge | `Tutor` 通过可注入的 providers 和统一异步调用接口连接 Lesson 与具体推理服务。任务解析与传输协议可分别变化。 |
| 8 | 组合 Composite | [evolution.js](../frontend/evolution.js) 的 Term 和 Group 共享 accept 接口，构成搜索条件树。 |
| 9 | 装饰器 Decorator | `cached` 包裹每个引擎，`retry_xing` 仅包裹远程调用。外层命中缓存时无需重试。 |
| 10 | 外观 Facade | `MaiMemo.word` 封装词汇 ID 查询及释义、例句、助记、历史的并发聚合。 |
| 11 | 享元 Flyweight | `Corpus.index` 同一条不可变句对元组可被多个词的索引引用，避免为每个词重复储存原句。 |
| 12 | 代理 Proxy | Vite 的 `server.proxy` 在开发期转发同源 API。这里采用框架提供的反向代理。 |
| 13 | 责任链 Chain of Responsibility | `Tutor.ask` 依序尝试可用引擎，成功即结束。仅本机模式链中只有 Ollama。 |
| 14 | 命令 Command | [explore.js](../frontend/learning/explore.js) 的 `TileEdit.execute` 将一次拼图片段操作封装为可撤销对象。 |
| 15 | 解释器 Interpreter | `parseFilter` 解析空格和竖线，结合 compileFilter 对各章节求值。 |
| 16 | 迭代器 Iterator | `Evolution.vue` 的生成器 catalog 按章节顺序产生匹配条目。 |
| 17 | 中介者 Mediator | `mountLearning` 装配模块并分派操作，[study.js](../frontend/learning/study.js) 的 studio 协调视图、错词统计和报告。 |
| 18 | 备忘录 Memento | `TileEdit.before` 保存片段序列快照，undo 直接恢复原先顺序。 |
| 19 | 观察者 Observer | Vue watch 监听漫游状态。[coach.js](../frontend/learning/coach.js) 监听结果容器卸载并取消浏览器请求。 |
| 20 | 状态 State | `paused` 和 `roaming` 提供不同的 tick 与 toggle 行为，控制演进史播放。 |
| 21 | 策略 Strategy | `operators` 按 AND 或 OR 选择 every 或 some 求值算法。 |
| 22 | 模板方法 Template Method | `Provider.create_client` 固定编码、超时、HTTP 调用、解码和任务校验顺序，细节由子类提供。 |
| 23 | 访问者 Visitor | `compileFilter` 和 `describeFilter` 遍历同一条件树，分别生成匹配函数和人类可读摘要。 |

## 设计原则与验证

- **单一职责**　HTTP 边界、词典、账号、推理、语音分开维护。更新课程只需编辑 lessons.json 并重启。
- **开闭原则和里氏替换**　增加供应商时实现 Provider 的编码与解码约定，再接入路由策略。成功返回标准内容，失败抛出可分类异常，不能用错误文本伪装成功。
- **接口隔离和依赖倒置**　上层任务依赖模型调用接口，HTTP 客户端由启动过程注入。测试用 MockTransport 替换网络，前端模块各自解构所需的协作函数。
- **最少知识与组合优先**　Vue 页面只请求项目 API。缓存和重试独立组合，只有推理服务知道远程协议。显式确认、来源检查和字段校验共同约束云端写入。

运行 `conda activate llm_env` 后执行 `npm test`。见 [后端测试](../tests/test_backend.py) 和 [前端查询测试](../tests/evolution.test.js)。再执行 `npm run build` 验证单入口打包。浏览器验收应覆盖学习、划词、AI 各入口、拼图撤销、移动端漫游和云端写入预览，使用模拟响应保护账号。
