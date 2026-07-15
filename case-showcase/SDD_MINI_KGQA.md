# SDD: 本地跨文档多跳推理问答系统（Mini KGQA Web）

> 目标：在本机跑通「文档→本体约束抽取→三层存储→NL→DSL→确定性执行→溯源回答」全链路，并提供可交互的 Web 界面。  
> 由 **Claude Code** 落地实现，人工只做验收与微调。

---

## 1. 系统范围与非目标

| 范围内 | 范围外 |
|--------|--------|
| PDF/HTML/Markdown/TXT → 实体/关系抽取 | 大规模分布式图计算、增量增量索引 |
| 27 实体类型 + 32 关系类型本体白名单 | 复杂 NLU 意图识别、多轮对话管理 |
| SQLite + NetworkX + ChromaDB 三层存储 | 向量数据库集群、GPU 推理加速 |
| 5-step DSL (locate/traverse/filter/aggregate/compare) | 自然语言生成微调、RLHF |
| FastAPI + 单页 Web UI（上传/提问/溯源可视化） | 多租户、权限体系、审计日志 |
| 单机单进程，进程内三库零拷贝 | 高可用、水平扩展、熔断限流 |

---

## 2. 架构总览

```mermaid
flowchart TD
    subgraph UI[Web UI - Vite+React]
        U1[文档上传区]
        U2[提问输入框]
        U3[答案卡片]
        U4[溯源图谱可视化]
        U5[推理链路步骤条]
    end

    subgraph API[FastAPI :8000]
        A1[POST /ingest] --> B1
        A2[POST /ask] --> B2
        A3[GET /graph/subgraph] --> B3
    end

    subgraph Core[Core Pipeline]
        B1[Ingest Pipeline] --> C1[HTML/PDF Parser]
        C1 --> C2[13通道抽取器]
        C2 --> C3[三层类型推断]
        C3 --> C4[本体约束校验]
        C4 --> KB[(KnowledgeBase)]
        
        B2[Ask Pipeline] --> D1[LLM: NL→DSL]
        D1 --> D2[DSL 校验器]
        D2 --> D3[确定性执行引擎]
        D3 --> D4[溯源聚合器]
        D4 --> D5[LLM: Result→NL]
        D5 --> A2
    end

    subgraph KB[(KnowledgeBase 单句柄)]
        KB1[SQLite WAL\nentities/relations/attrs]
        KB2[NetworkX DiGraph\n内存遍历]
        KB3[ChromaDB\n语义入口]
    end

    KB -.-> KB1 & KB2 & KB3
```

---

## 3. 数据模型（核心契约）

### 3.1 本体 Schema（`ontology.yaml` 单一来源）

```yaml
entity_types:  # 27 类，Wing/Room 两级
  Person:
    subtypes: [Athlete, Executive, Politician, Artist]
  Organization:
    subtypes: [Company, University, Government, SportsTeam]
  Product:
    subtypes: [Software, Hardware, Vehicle, Drug]
  Event:
    subtypes: [Conference, SportsMatch, Election, Acquisition]
  Place:
    subtypes: [City, Country, Venue, Facility]
  DateTime:
    subtypes: [Date, Quarter, Year]
  Metric:
    subtypes: [Revenue, Profit, Score, Price]
  Document: {}

relation_types:  # 32 类，全大写
  - WORKS_FOR
  - FOUNDED
  - ACQUIRED
  - LAUNCHED
  - PARTICIPATED_IN
  - LOCATED_IN
  - HAPPENED_ON
  - HAS_METRIC
  - MENTIONED_IN
  # ... 其余 24 类

edge_attributes:  # 允许出现在边上的属性键
  - year
  - quarter
  - role
  - value
  - unit
  - surface
  - round
  - source_doc
  - confidence
```

> **约束**：LLM 抽取/推理只能从白名单中选择，`_validate_steps` 直接丢弃非白名单步骤。

### 3.2 运行时实体/关系（内存/数据库同构）

```python
# Python TypedDict 供类型检查
Entity = TypedDict('Entity', {
    'id': str,                    # UUID
    'name': str,                  # 规范化名称
    'type': str,                  # 本体 entity_type
    'description': str,           # 短描述
    'source_locator': str,        # 8前缀溯源：doc#section/table[row]/attr
    'attributes': Dict[str, Any]  # EAV 任意键值
})

Relation = TypedDict('Relation', {
    'id': int,                    # SQLite PK
    'src': str, 'dst': str,       # Entity.id
    'rel_type': str,              # 本体 relation_type
    'attrs': Dict[str, Any],      # 边属性（filter 抓手）
    'source_locator': str,
    'confidence': float           # 0~1
})
```

### 3.3 DSL 步骤（5 类，JSON Schema 校验）

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "steps": {
      "type": "array",
      "items": {
        "type": "object",
        "oneOf": [
          {"$ref": "#/definitions/locate"},
          {"$ref": "#/definitions/traverse"},
          {"$ref": "#/definitions/filter"},
          {"$ref": "#/definitions/aggregate"},
          {"$ref": "#/definitions/compare"}
        ]
      }
    }
  },
  "definitions": {
    "locate": {
      "type": "object",
      "required": ["type", "entity_name", "entity_type"],
      "properties": {
        "type": {"const": "locate_entity"},
        "entity_name": {"type": "string"},
        "entity_type": {"type": "string", "enum": ["Person","Company",...]}
      }
    },
    "traverse": {
      "type": "object",
      "required": ["type", "relation_type", "direction"],
      "properties": {
        "type": {"const": "traverse_relation"},
        "relation_type": {"type": "string", "enum": ["WORKS_FOR","FOUNDED",...]},
        "direction": {"enum": ["out","in","both"]}
      }
    },
    "filter": {
      "type": "object",
      "required": ["type", "condition"],
      "properties": {
        "type": {"const": "filter"},
        "condition": {"type": "string"}  # 简易表达式：attrs.year=2023 AND node.type=Company
      }
    },
    "aggregate": {
      "type": "object",
      "required": ["type", "operation"],
      "properties": {
        "type": {"const": "aggregate"},
        "operation": {"enum": ["count","sum","avg","max","min","collect"]},
        "attr_key": {"type": "string"}
      }
    },
    "compare": {
      "type": "object",
      "required": ["type", "operator", "value"],
      "properties": {
        "type": {"const": "compare"},
        "operator": {"enum": [">","<",">=","<=","==","!="]},
        "value": {"type": ["number","string"]}
      }
    }
  }
}
```

---

## 4. 模块拆解与接口契约

| 模块 | 文件/目录 | 核心职责 | 对外接口 |
|------|-----------|----------|----------|
| **ingest** | `pipeline/ingest.py` | 文件→文档→实体/关系→入库 | `ingest_file(path: Path, kb: KB) -> IngestReport` |
| **parser** | `pipeline/parsers/` | 13 通道解析器（html_parser.py 等） | `parse(html: str, fname: str) -> List[RawChunk]` |
| **extractor** | `pipeline/extractor.py` | LLM+规则三层类型推断+本体校验 | `extract(chunks, kb) -> List[Entity], List[Relation]` |
| **kb** | `core/kb.py` | SQLite/NetworkX/Chroma 单句柄 | 见 4.1 |
| **reasoning** | `core/reasoning.py` | DSL 执行引擎+状态机 | `execute(plan: QueryPlan, kb: KB) -> ExecutionResult` |
| **nl2dsl** | `core/nl2dsl.py` | LLM NL→DSL（JSON Mode+重试） | `parse(question: str, kb: KB) -> QueryPlan` |
| **dsl2nl** | `core/dsl2nl.py` | LLM 执行结果→自然语言+溯源卡片 | `render(result: ExecutionResult) -> AnswerCard` |
| **api** | `api/main.py` | FastAPI 路由 + 静态文件挂载 | REST 见 4.2 |
| **web** | `web/` | Vite+React+Ant Design + Cytoscape.js | 单页应用 |

### 4.1 KnowledgeBase 核心接口（单例，进程内零拷贝）

```python
class KnowledgeBase:
    def __init__(self, sqlite_path: str, chroma_dir: str): ...
    
    # 写入（仅 Ingest 管道调用）
    def add_entity(self, e: Entity) -> str: ...
    def add_relation(self, r: Relation) -> int: ...
    
    # 读取/遍历（推理引擎调用）
    def locate_entity(self, name: str, etype: Optional[str], top_k=5) -> List[Tuple[str, float]]: ...
    def traverse(self, eids: List[str], rel_type: Optional[str], direction="out") -> List[str]: ...
    def filter(self, eids: List[str], condition: str) -> List[str]: ...
    def aggregate(self, eids: List[str], op: str, attr_key: Optional[str]) -> Any: ...
    def get_subgraph(self, eids: List[str], depth=2) -> nx.DiGraph: ...  # 供前端可视化
    
    # 内部维护
    def _load_graph_from_sqlite(self): ...
    def _validate_ontology(self, e: Entity, r: Relation) -> bool: ...
```

### 4.2 REST API（OpenAPI 片段）

```yaml
openapi: 3.0.1
info: {title: Mini KGQA API, version: "0.1.0"}
paths:
  /ingest:
    post:
      summary: 上传文档并入库
      requestBody:
        content:
          multipart/form-data:
            schema:
              type: object
              properties:
                files: {type: array, items: {type: string, format: binary}}
      responses:
        '200': {description: IngestReport}
  /ask:
    post:
      summary: 自然语言提问
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required: [question]
              properties:
                question: {type: string}
                max_steps: {type: integer, default: 10}
      responses:
        '200': {description: AnswerCard}
  /graph/subgraph:
    get:
      summary: 取子图供可视化
      parameters:
        - name: entity_ids
          in: query
          schema: {type: array, items: {type: string}}
        - name: depth
          in: query
          schema: {type: integer, default: 2}
      responses:
        '200': {description: Cytoscape.js elements JSON}
```

### 4.3 AnswerCard 返回结构（前端直接渲染）

```json
{
  "answer": "Maria Sharapova 在 2019 年红土赛季共参加了 7 场比赛。",
  "confidence": 0.92,
  "reasoning_trace": [
    {"step": 1, "type": "locate_entity", "input": "Maria Sharapova", "output": ["Person:Maria_Sharapova"], "locator": "vector:0.89"},
    {"step": 2, "type": "traverse_relation", "relation": "COMPETED_AGAINST", "direction": "out", "input_count": 1, "output_count": 42},
    {"step": 3, "type": "filter", "condition": "attrs.surface='clay' AND attrs.year=2019", "input_count": 42, "output_count": 7},
    {"step": 4, "type": "aggregate", "operation": "count", "result": 7}
  ],
  "evidence_cards": [
    {"entity": "Person:Maria_Sharapova", "locator": "Maria_Sharapova.html#WikiLinks/Maria_Sharapova"},
    {"relation": "COMPETED_AGAINST", "locator": "French_Open_2019.html#Tables/Table[2]/Row[Surface=Clay]"}
  ],
  "subgraph_query": "/graph/subgraph?entity_ids=[...]&depth=2"
}
```

---

## 5. Web UI 设计（单页，三栏布局）

```
┌─────────────────────────────────────────────────────────────┐
│ 顶栏：Logo | 上传区(拖拽/点选) | 模型选择器 | 索引进度条        │
├──────────────┬──────────────────────────────┬────────────────┤
│ 左栏 300px   │ 中栏 自适应                   │ 右栏 360px     │
│ 历史会话列表  │ 问题输入框 + 发送             │ 答案卡片       │
│              │ 气泡式对话记录                │  - 自然语言回答│
│              │ 每条气泡可展开「推理步骤条」   │  - 置信度环形图│
│              │                              │  - 证据卡片列表 │
│              │                              │  - 子图可视化   │
└──────────────┴──────────────────────────────┴────────────────┘
```

**关键交互**  
- 点击证据卡片 → 右侧子图高亮对应节点/边  
- 推理步骤条悬停 → 高亮当前步骤输入/输出实体集  
- 子图支持拖拽、缩放、点击节点弹出实体详情侧滑板

**技术栈**：`Vite + React 18 + TypeScript + Ant Design 5 + Cytoscape.js (cose-bilkent 布局)`

---

## 6. 外部服务与资源清单（必须提前准备）

| 类别 | 资源 | 说明 | 备选/回退 |
|------|------|------|-----------|
| **LLM API** | OpenAI 兼容端点 | 需支持 `response_format: {type: "json_object"}` | DeepSeek / 硅基流动 / 智谱 / Ollama 本地 |
| | `OPENAI_API_KEY` | 写入 `.env` | `DASHSCOPE_API_KEY` / `DEEPSEEK_API_KEY` |
| | `OPENAI_BASE_URL` | 可选，指向代理/网关 | 留空走官方 |
| **嵌入模型** | BGE-M3 API | 首选远程，失败 3 次回退 | `sentence-transformers/all-MiniLM-L6-v2` 本地 |
| | `EMBEDDING_API_KEY/URL` | 同 LLM 兼容端点 | 本地 CPU 推理 |
| **文档解析** | 无外部依赖 | `pdfplumber` + `lxml` + `beautifulsoup4` 纯 Python | - |
| **向量库** | ChromaDB 本地持久化 | `chromadb.PersistentClient(path="./chroma_kb")` | - |
| **图数据库** | NetworkX 内存图 | 启动时从 SQLite 全量加载 | - |
| **关系型存储** | SQLite (WAL 模式) | `kb.sqlite3` 单文件 | - |
| **前端构建** | Node.js 18+ / pnpm | `pnpm install && pnpm build` 产出 `dist/` | - |
| **运行时** | Python 3.11+ | `uvicorn api.main:app --reload` | - |
| **环境变量** | `.env` | 见 6.1 | - |

### 6.1 `.env` 模板

```bash
# LLM (OpenAI 兼容)
OPENAI_API_KEY=sk-xxx
OPENAI_BASE_URL=https://api.deepseek.com/v1   # 可选
MODEL_NAME=deepseek-chat                       # 或 gpt-4o-mini

# Embedding (可与 LLM 同端点，也可分离)
EMBEDDING_API_KEY=${OPENAI_API_KEY}
EMBEDDING_BASE_URL=${OPENAI_BASE_URL}
EMBEDDING_MODEL=BAAI/bge-m3

# 存储路径
SQLITE_PATH=./kb.sqlite3
CHROMA_DIR=./chroma_kb

# 运行参数
MAX_DSL_STEPS=10
CONFIDENCE_THRESHOLD=0.8
MAX_ITERATIONS=3
```

### 6.2 示例语料（用于冒烟测试）

放入 `data/samples/`，Ingest API 上传即可：
- `Wikipedia_样例_企业并购.html`（含 Infobox + 多表格）
- `财报_示例_Q3_2023.pdf`（表格跨页）
- `新闻_产品发布会.txt`（非结构化段落）

---

## 7. 实施里程碑（给 Claude Code 的任务拆解）

| 阶段 | 交付物 | 验收标准 |
|------|--------|----------|
| **M1 骨架** | `api/main.py` + `core/kb.py` + `web/` 空壳 | `curl /healthz` 200；前端 `pnpm dev` 能打开页面 |
| **M2 入库** | `pipeline/ingest.py` + 13 解析器 + 抽取器 | 上传样例 HTML/PDF → SQLite 有实体/关系；Chroma 有向量 |
| **M3 推理** | `core/reasoning.py` + `core/nl2dsl.py` + `core/dsl2nl.py` | 问 "Maria 2019 红土多少场" → 返回 AnswerCard，步骤可回放 |
| **M4 可视化** | `/graph/subgraph` + Cytoscape 集成 | 点击证据卡片 → 右侧子图高亮对应路径 |
| **M5 打磨** | 错误边界、加载态、溯源链接可点击、README | 端到端跑通 5 个样例问题无报错 |

---

## 8. 验收用例（冒烟测试集）

| # | 问题 | 预期推理链 | 关键溯源 |
|---|------|------------|----------|
| 1 | Maria Sharapova 2019 年红土赛季打了多少场？ | locate→traverse(COMPETED_AGAINST)→filter(surface=clay,year=2019)→count | 维基表格行定位 |
| 2 | 哪家公司收购了 Instagram？ | locate(Instagram)→traverse(ACQUIRED, in)→filter → collect | Infobox 关系 |
| 3 | 特斯拉 2023 Q3 营收是多少？ | locate(Tesla)→traverse(HAS_METRIC)→filter(metric=Revenue,quarter=Q3,year=2023)→aggregate | 财报表格单元格 |
| 4 | 谁是微软现任 CEO？ | locate(Microsoft)→traverse(WORKS_FOR, in)→filter(role=CEO,current=true) | 任职关系边属性 |
| 5 | 2022 年诺贝尔物理学奖得主有哪些？ | locate(Nobel Prize Physics)→traverse(AWARDED_TO)→filter(year=2022)→collect | 列表页解析 |

---

## 9. 给 Claude Code 的实施约束（Must Follow）

1. **单仓单进程**：`api/`、`core/`、`pipeline/`、`web/` 共用一个 `pyproject.toml` / `package.json`。
2. **零全局状态**：`KnowledgeBase` 实例在 `FastAPI lifespan` 里创建，挂 `app.state.kb`，依赖注入。
3. **本体单一来源**：`ontology.yaml` 只读一次，`Entity/Relation` Pydantic 模型自动生成（用 `pydantic-typer` 或手写）。
4. **LLM 调用统一封装**：`core/llm_client.py` 处理重试/JSON修复/Key轮换，**禁止**在业务代码里裸调 `openai.ChatCompletion`。
5. **DSL 执行器纯函数**：`execute(plan, kb)` 无副作用，易于单测。
6. **前端只读 API**：不直接连 SQLite/Chroma，所有数据经 `/ask` `/graph/subgraph` 获取。
7. **日志结构化**：`structlog` + `request_id` 贯穿，错误含 `step_index`/`entity_ids` 便于复现。
8. **类型检查通过**：`mypy --strict`、`ruff`、`pytest -q` 全绿才能提交。

---

## 10. 目录骨架（生成后应长这样）

```
mini-kgqa/
├── .env.example
├── pyproject.toml
├── package.json
├── pnpm-lock.yaml
├── ontology.yaml
├── README.md
├── api/
│   ├── main.py
│   ├── routes_ingest.py
│   ├── routes_ask.py
│   └── routes_graph.py
├── core/
│   ├── __init__.py
│   ├── kb.py
│   ├── reasoning.py
│   ├── nl2dsl.py
│   ├── dsl2nl.py
│   ├── llm_client.py
│   └── models.py          # Pydantic 模型
├── pipeline/
│   ├── __init__.py
│   ├── ingest.py
│   ├── extractor.py
│   └── parsers/
│       ├── __init__.py
│       ├── html_parser.py
│       ├── pdf_parser.py
│       └── list_page_classifier.py
├── web/
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── components/
│   │   │   ├── UploadZone.tsx
│   │   │   ├── ChatPane.tsx
│   │   │   ├── AnswerCard.tsx
│   │   │   ├── ReasoningTrace.tsx
│   │   │   ├── EvidenceList.tsx
│   │   │   └── GraphCanvas.tsx
│   │   ├── hooks/
│   │   │   ├── useAsk.ts
│   │   │   └── useSubgraph.ts
│   │   └── api.ts
│   └── dist/              # 构建产物，FastAPI 静态挂载
└── data/
    └── samples/
```

---

## 11. 启动命令（最终交付可直接跑通）

```bash
# 1. 后端
python -m venv .venv && source .venv/bin/activate
pip install -e .[dev]          # pyproject.toml 含 fastapi, uvicorn, networkx, chromadb, openai, pydantic, pyyaml, pdfplumber, lxml, beautifulsoup4, structlog, python-dotenv
cp .env.example .env           # 填入 KEY
uvicorn api.main:app --reload --port 8000

# 2. 前端（另开终端）
cd web
pnpm install
pnpm dev        # :5173 代理 /api -> :8000

# 3. 生产构建
pnpm build      # 产出 web/dist
# FastAPI 静态挂载: app.mount("/", StaticFiles(directory="../web/dist", html=True), name="web")
# 然后只需访问 http://localhost:8000
```

---

## 12. 风险与对策

| 风险 | 可能性 | 影响 | 对策 |
|------|--------|------|------|
| LLM 返回非 JSON / 字段缺失 | 高 | 推理链中断 | `llm_client` 强制 `response_format=json_object` + 3 次指数退避重试 + 关键字兜底解析 |
| 实体对齐错误（同名异义） | 中 | 答案错误 | 五级定位降级（精确→模糊→向量→文档兜底→动态抽取），`match_method` 透传前端 |
| 图过大导致内存 OOM | 低（样本量<1k文档） | 进程崩溃 | SQLite 只加载必要列；NetworkX 按需子图；Chroma 仅存 name+desc |
| 前端 Cytoscape 渲染卡顿 | 中 | 交互延迟 | `cose-bilkent` 布局仅跑一次；节点>500 强制分页/聚类 |
| 嵌入模型 API 限流 | 中 | 入库/定位失败 | 本地 `all-MiniLM-L6-v2` 做兜底，启动时自动下载缓存 |

---

**文档版本**：v0.1.0  
**维护者**：你（人工）+ Claude Code（实施）  
**下一步**：把这份 SDD 扔给 Claude Code，说“按此文件生成完整工程，跑通冒烟测试”。