/*
 * Interview Lab 题库
 * 字段说明见 README.md
 * type: "choice" 选择题（answer 为正确选项下标）| "open" 问答题（answer 为参考答案）
 */
const QUESTION_BANK = [
  /* ==================== JavaScript ==================== */
  {
    id: "js-01",
    category: "JavaScript",
    difficulty: "基础",
    type: "choice",
    question: "关于 let、const、var，以下说法正确的是？",
    options: [
      "var 声明存在块级作用域",
      "const 声明的对象，其属性不能被修改",
      "let 声明的变量存在暂时性死区（TDZ）",
      "const 和 let 一样，可以先使用后声明"
    ],
    answer: 2,
    explanation:
      "let/const 具有块级作用域，并且从进入作用域到声明语句执行前处于暂时性死区，访问会抛 ReferenceError。const 只限制绑定不能被重新赋值，对象内容仍可修改。var 是函数作用域并会提升。",
    tags: ["作用域", "变量声明", "TDZ"]
  },
  {
    id: "js-02",
    category: "JavaScript",
    difficulty: "进阶",
    type: "choice",
    question: "以下代码的输出顺序是？\n\nconsole.log('A');\nsetTimeout(() => console.log('B'), 0);\nPromise.resolve().then(() => console.log('C'));\nconsole.log('D');",
    options: ["A B C D", "A D C B", "A D B C", "C A D B"],
    answer: 1,
    explanation:
      "同步代码先执行，输出 A、D。当前宏任务结束后清空微任务队列，Promise.then 输出 C。setTimeout 属于宏任务，最后输出 B。",
    tags: ["事件循环", "微任务", "宏任务"]
  },
  {
    id: "js-03",
    category: "JavaScript",
    difficulty: "基础",
    type: "choice",
    question: "typeof null 的结果是什么？",
    options: ["\"null\"", "\"object\"", "\"undefined\"", "抛出 TypeError"],
    answer: 1,
    explanation:
      "这是 JavaScript 早期实现遗留的 bug：null 的类型标签与对象相同，因此 typeof null 返回 \"object\"。判断 null 应使用 value === null。",
    tags: ["类型", "typeof"]
  },
  {
    id: "js-04",
    category: "JavaScript",
    difficulty: "基础",
    type: "choice",
    question: "以下哪个数组方法会直接修改原数组？",
    options: ["map", "slice", "push", "concat"],
    answer: 2,
    explanation:
      "push 会原地追加元素并返回新长度。map、slice、concat 都返回新数组，不会修改原数组。类似的变异方法还有 pop、shift、splice、sort、reverse。",
    tags: ["数组", "可变方法"]
  },
  {
    id: "js-05",
    category: "JavaScript",
    difficulty: "进阶",
    type: "choice",
    question: "需要等待所有 Promise 都结束（无论成功或失败）再统一处理结果，应该用？",
    options: ["Promise.all", "Promise.allSettled", "Promise.race", "Promise.any"],
    answer: 1,
    explanation:
      "Promise.all 遇到第一个 reject 就整体失败；Promise.race 返回最先结束的结果；Promise.any 返回第一个成功的结果；只有 allSettled 会等待全部结束，并给出每项的状态与值/原因。",
    tags: ["Promise", "异步"]
  },
  {
    id: "js-06",
    category: "JavaScript",
    difficulty: "高频",
    type: "open",
    question: "什么是闭包？它有哪些典型应用场景，又可能带来什么问题？",
    answer:
      "闭包是函数与其词法环境的组合：内部函数引用了外部函数的变量，即使外部函数已经返回，这些变量仍然被保留。\n\n典型用途：\n1. 封装私有变量，避免全局污染；\n2. 函数工厂、柯里化；\n3. 防抖、节流等需要持久状态的工具函数；\n4. 模块模式（ESM 之前）。\n\n风险：闭包长期持有外部变量（尤其是大对象、DOM 节点），可能导致内存无法释放。不再使用时及时解除引用，并避免在循环中无意创建大量闭包。",
    explanation:
      "面试时建议同时说明「词法作用域」和「变量生命周期」，再举一个防抖或私有计数器的例子。",
    tags: ["闭包", "作用域", "内存"]
  },
  {
    id: "js-07",
    category: "JavaScript",
    difficulty: "高频",
    type: "open",
    question: "JavaScript 中 this 的指向由什么决定？箭头函数有什么不同？",
    answer:
      "this 在运行时由调用方式决定，而不是定义位置。常见规则：\n1. 默认绑定：普通函数直接调用时，严格模式为 undefined，非严格模式为全局对象；\n2. 隐式绑定：obj.fn() 中 this 指向 obj；\n3. 显式绑定：call / apply / bind 指定；\n4. new 绑定：this 指向新创建的对象；\n5. 箭头函数没有自己的 this，继承外层词法作用域的 this，且无法被 call/apply/bind 改变，也不能作为构造函数。",
    explanation:
      "优先级：new > 显式绑定 > 隐式绑定 > 默认绑定。箭头函数不适用这套规则。",
    tags: ["this", "箭头函数", "调用绑定"]
  },
  {
    id: "js-08",
    category: "JavaScript",
    difficulty: "进阶",
    type: "open",
    question: "简述 JavaScript 的原型链，以及它如何实现继承。",
    answer:
      "每个对象都有一个内部属性 [[Prototype]]（可通过 Object.getPrototypeOf 访问），指向另一个对象。读取属性时先查自身，找不到就沿原型链向上查找，直到 null。\n\n函数拥有 prototype 属性，通过 new 创建实例时，实例的 [[Prototype]] 指向 Constructor.prototype。class 是原型继承的语法糖。\n\n常见继承方式：原型链继承、构造函数继承、组合继承、寄生组合继承，以及 ES6 class extends。核心目标都是让子类实例能访问父类原型上的方法，同时正确设置 constructor。",
    explanation:
      "可以补充：instanceof 沿原型链判断，Object.create(null) 创建无原型对象。",
    tags: ["原型链", "继承", "class"]
  },

  /* ==================== Python ==================== */
  {
    id: "py-01",
    category: "Python",
    difficulty: "高频",
    type: "choice",
    question: "下面代码两次调用分别返回什么？\n\ndef add(x, items=[]):\n    items.append(x)\n    return items\n\nprint(add(1))\nprint(add(2))",
    options: ["[1] 和 [2]", "[1] 和 [1, 2]", "[1, 2] 和 [1, 2]", "抛出异常"],
    answer: 1,
    explanation:
      "默认参数在函数定义时只求值一次，列表对象被所有调用共享，因此第二次调用会复用第一次追加过的列表。正确写法是 items=None，在函数体内再创建新列表。",
    tags: ["默认参数", "可变对象", "陷阱"]
  },
  {
    id: "py-02",
    category: "Python",
    difficulty: "进阶",
    type: "choice",
    question: "对嵌套列表执行浅拷贝后，修改内层列表会发生什么？\n\nimport copy\na = [[1, 2], [3, 4]]\nb = copy.copy(a)\nb[0].append(9)",
    options: [
      "只有 b 被修改，a 不受影响",
      "a 和 b 的内层列表都会被修改",
      "a 被修改，b 不受影响",
      "抛出异常"
    ],
    answer: 1,
    explanation:
      "浅拷贝只复制外层容器，内层元素仍是同一对象的引用。因此 b[0] 与 a[0] 指向同一个列表。需要完全独立时使用 copy.deepcopy。",
    tags: ["拷贝", "深浅拷贝", "引用"]
  },
  {
    id: "py-03",
    category: "Python",
    difficulty: "基础",
    type: "choice",
    question: "[i * i for i in range(4) if i % 2 == 0] 的结果是？",
    options: ["[0, 1, 4, 9]", "[0, 4]", "[1, 9]", "[0, 2, 4]"],
    answer: 1,
    explanation:
      "range(4) 产生 0、1、2、3，筛选偶数得到 0 和 2，再平方得到 [0, 4]。注意 for 与 if 的顺序：先迭代再过滤，最后计算表达式。",
    tags: ["列表推导式", "推导式"]
  },
  {
    id: "py-04",
    category: "Python",
    difficulty: "进阶",
    type: "choice",
    question: "a = [1, 2]，b = [1, 2]，则 (a == b, a is b) 的结果是？",
    options: ["(True, True)", "(True, False)", "(False, True)", "(False, False)"],
    answer: 1,
    explanation:
      "== 比较值是否相等，两个列表内容相同，所以为 True；is 比较是否为同一个对象，a 和 b 是两个独立列表，所以为 False。",
    tags: ["is", "==", "对象身份"]
  },
  {
    id: "py-05",
    category: "Python",
    difficulty: "高频",
    type: "choice",
    question: "关于 Python 的 GIL，以下说法正确的是？",
    options: [
      "GIL 让多线程可以并行利用多核 CPU",
      "GIL 是 Python 语言规范强制要求的",
      "GIL 使多线程难以加速 CPU 密集型任务，但对 I/O 密集型任务影响较小",
      "使用多进程也无法绕过 GIL"
    ],
    answer: 2,
    explanation:
      "CPython 的全局解释器锁保证同一时刻只有一个线程执行字节码，因此 CPU 密集任务用多线程难以利用多核，应改用多进程；I/O 等待时会释放 GIL，所以多线程仍适合 I/O 密集场景。GIL 是 CPython 实现细节，不是语言规范。",
    tags: ["GIL", "并发", "多进程"]
  },
  {
    id: "py-06",
    category: "Python",
    difficulty: "进阶",
    type: "open",
    question: "迭代器和生成器有什么区别？yield 的作用是什么？",
    answer:
      "迭代器是实现了 __iter__ 和 __next__ 的对象，能逐个返回元素，结束时抛出 StopIteration。\n\n生成器是创建迭代器的简洁方式：包含 yield 的函数调用后返回生成器对象，函数体不会立即执行；每次 next() 运行到下一个 yield 并暂停，同时保存局部变量与执行位置。\n\nyield 让函数具备惰性求值能力，适合处理大文件、数据流和无限序列，避免一次性占用大量内存。生成器还支持 send() 向暂停点传值。",
    explanation:
      "一句话：生成器一定是迭代器，迭代器不一定是生成器。",
    tags: ["生成器", "迭代器", "yield"]
  },
  {
    id: "py-07",
    category: "Python",
    difficulty: "高频",
    type: "open",
    question: "解释 Python 装饰器的原理，并说明 functools.wraps 的作用。",
    answer:
      "装饰器本质是接收函数并返回新函数的高阶函数。@decorator 等价于 func = decorator(func)。\n\n典型结构是在内部定义 wrapper(*args, **kwargs)，在调用原函数前后加入日志、计时、缓存、权限校验、重试等逻辑，最后返回 wrapper。\n\nfunctools.wraps 把原函数的 __name__、__doc__、__module__ 等元数据复制到 wrapper 上，避免调试和文档工具看到错误信息。带参数的装饰器还需要再包一层，形成「装饰器工厂」。",
    explanation:
      "可以补充类装饰器、装饰器叠加顺序（由内向外装饰，由外向内执行）。",
    tags: ["装饰器", "闭包", "高阶函数"]
  },
  {
    id: "py-08",
    category: "Python",
    difficulty: "进阶",
    type: "open",
    question: "with 语句和上下文管理器是如何工作的？",
    answer:
      "上下文管理器实现 __enter__ 和 __exit__ 两个方法。进入 with 块时调用 __enter__，其返回值绑定给 as 变量；离开时无论正常结束还是异常都会调用 __exit__，用于释放资源。\n\n__exit__(exc_type, exc_val, tb) 返回 True 可以吞掉异常（一般不推荐滥用）。文件、线程锁、数据库事务都使用这一机制。\n\n更简洁的写法是 contextlib.contextmanager 配合 yield：yield 之前是进入逻辑，yield 之后是清理逻辑，异常会抛回生成器。",
    explanation:
      "核心价值：把资源清理从业务代码中解耦，保证异常安全。",
    tags: ["with", "上下文管理器", "资源管理"]
  },

  /* ==================== 计算机网络 ==================== */
  {
    id: "net-01",
    category: "计算机网络",
    difficulty: "基础",
    type: "choice",
    question: "浏览器收到哪个 HTTP 状态码表示「资源未修改，可以使用本地缓存」？",
    options: ["200", "301", "304", "401"],
    answer: 2,
    explanation:
      "304 Not Modified 表示协商缓存命中，服务器允许客户端继续使用本地副本。200 是正常成功，301 是永久重定向，401 是未认证。",
    tags: ["HTTP", "状态码", "缓存"]
  },
  {
    id: "net-02",
    category: "计算机网络",
    difficulty: "进阶",
    type: "choice",
    question: "以下 HTTP 方法中，通常不具备幂等性的是？",
    options: ["GET", "PUT", "DELETE", "POST"],
    answer: 3,
    explanation:
      "幂等指执行一次和执行多次对服务器状态的最终影响相同。GET、PUT、DELETE 都是幂等的；POST 通常会创建新资源，重复提交可能产生多条记录，因此不具幂等性。",
    tags: ["HTTP", "REST", "幂等"]
  },
  {
    id: "net-03",
    category: "计算机网络",
    difficulty: "高频",
    type: "open",
    question: "TCP 为什么需要三次握手？两次握手不行吗？",
    answer:
      "三次握手流程：\n1. 客户端发送 SYN，携带初始序列号，进入 SYN_SENT；\n2. 服务端回复 SYN + ACK，携带自己的初始序列号；\n3. 客户端回复 ACK，双方进入 ESTABLISHED。\n\n目的：确认双方的发送与接收能力都正常，并同步初始序列号。只握手两次时，服务端无法确认客户端是否收到了自己的 SYN；网络中滞留的旧 SYN 还可能让服务端建立无效连接、浪费资源。三次是满足可靠同步的最小次数。",
    explanation:
      "可补充 SYN 洪泛攻击、SYN Cookie、半连接队列等延伸问题。",
    tags: ["TCP", "握手", "可靠传输"]
  },
  {
    id: "net-04",
    category: "计算机网络",
    difficulty: "基础",
    type: "open",
    question: "TCP 和 UDP 有什么区别？各自适合什么场景？",
    answer:
      "TCP：面向连接、可靠、有序、有流量控制和拥塞控制，头部开销大，传输效率相对低。适合网页、文件传输、邮件等对完整性要求高的场景。\n\nUDP：无连接、不保证可靠与顺序、头部小、延迟低，支持广播/组播。适合实时音视频、在线游戏、DNS 查询等能容忍少量丢包的场景。\n\nHTTP/3 基于 QUIC（运行在 UDP 上），在用户态实现可靠传输与多路复用，兼顾低延迟和可靠性。",
    explanation:
      "回答时最好给出「可靠性 vs 实时性」的取舍，而不是只背特性列表。",
    tags: ["TCP", "UDP", "传输层"]
  },
  {
    id: "net-05",
    category: "计算机网络",
    difficulty: "高频",
    type: "open",
    question: "HTTPS 的握手过程做了什么？为什么它能防止中间人攻击？",
    answer:
      "HTTPS = HTTP + TLS。TLS 握手主要完成：\n1. 协商协议版本与加密套件；\n2. 服务器出示证书，客户端验证证书链、域名和有效期，确认服务器身份；\n3. 通过 ECDHE 等密钥交换算法协商出会话密钥（TLS 1.3 通常 1-RTT）；\n4. 之后使用对称加密传输应用数据，兼顾安全与性能。\n\n防中间人依赖证书体系：攻击者无法伪造受信任 CA 签发的证书；密钥交换的签名校验保证双方协商的密钥未被篡改。证书校验失败时浏览器会告警。",
    explanation:
      "对称加密快，非对称加密用于身份认证和密钥交换，这是 HTTPS 的核心设计。",
    tags: ["HTTPS", "TLS", "证书"]
  },
  {
    id: "net-06",
    category: "计算机网络",
    difficulty: "高频",
    type: "open",
    question: "在浏览器输入一个 URL 到页面展示，中间发生了什么？",
    answer:
      "1. URL 解析，检查缓存（浏览器、系统、DNS）；\n2. DNS 解析域名得到 IP；\n3. 建立 TCP 连接（三次握手），HTTPS 还要进行 TLS 握手；\n4. 发送 HTTP 请求，经过代理、负载均衡到达服务器；\n5. 服务器处理并返回响应（HTML、状态码、缓存头）；\n6. 浏览器解析 HTML 构建 DOM，解析 CSS 构建 CSSOM，遇到 JS 可能需要下载并执行；\n7. 合成渲染树，进行布局（layout）、绘制（paint）、合成（composite），最终显示页面；\n8. 页面继续加载图片、字体等子资源，可能触发重排与重绘。",
    explanation:
      "这是开放式高频题，可按「网络 → 解析 → 渲染」三段回答，再补充缓存与性能优化。",
    tags: ["浏览器", "DNS", "渲染", "HTTP"]
  },

  /* ==================== AI / LLM ==================== */
  {
    id: "ai-01",
    category: "AI / LLM",
    difficulty: "基础",
    type: "choice",
    question: "希望大模型输出更稳定、更确定，通常应该怎样调整参数？",
    options: [
      "提高 temperature",
      "降低 temperature",
      "把 top_p 设为 1 并提高 temperature",
      "增大 max_tokens"
    ],
    answer: 1,
    explanation:
      "temperature 越低，概率分布越尖锐，采样越保守、输出越确定；越高则越发散。事实问答、代码生成通常用低温；创意写作用高温。top_p 控制候选集合，一般与 temperature 只调其中一个。",
    tags: ["temperature", "采样", "推理参数"]
  },
  {
    id: "ai-02",
    category: "AI / LLM",
    difficulty: "基础",
    type: "choice",
    question: "Embedding（嵌入）在 LLM 应用中主要用来做什么？",
    options: [
      "把文本无损压缩后传输",
      "把文本切分成 token",
      "把文本映射为向量，用于语义相似度计算和检索",
      "对模型输出进行加密"
    ],
    answer: 2,
    explanation:
      "Embedding 将文本映射到高维向量空间，语义相近的文本向量距离更近。常见用途：语义搜索、RAG 召回、聚类、去重、推荐。分词是 tokenizer 的职责，两者不同。",
    tags: ["Embedding", "向量", "RAG"]
  },
  {
    id: "ai-03",
    category: "AI / LLM",
    difficulty: "高频",
    type: "open",
    question: "简述 Transformer 中自注意力机制的计算过程。",
    answer:
      "1. 输入 token 的表示分别乘以三个可学习矩阵，得到 Query、Key、Value；\n2. 用 Q 与所有 K 做点积，除以 √d_k 缩放，得到相关性分数；\n3. 经 softmax 归一化为注意力权重；\n4. 用权重对 V 加权求和，得到每个位置的输出；\n5. 多头注意力并行执行多组上述计算，拼接后再做线性变换，以捕捉不同子空间的关系；\n6. 叠加残差连接、LayerNorm 和前馈网络，并加入位置编码提供顺序信息。\n\n计算复杂度随序列长度平方增长，这是长上下文成本高的原因之一。",
    explanation:
      "关键点：Q/K/V、缩放点积、softmax、多头、位置编码。",
    tags: ["Transformer", "注意力", "QKV"]
  },
  {
    id: "ai-04",
    category: "AI / LLM",
    difficulty: "高频",
    type: "open",
    question: "什么是 RAG？它的完整流程和主要优势是什么？",
    answer:
      "RAG（检索增强生成）在生成前先从外部知识库检索相关内容，把证据拼进提示词，再让模型基于证据回答。\n\n离线阶段：文档采集 → 清洗 → 切块（chunk）→ 生成 embedding → 写入向量数据库。\n在线阶段：查询改写/embedding → 向量或混合检索召回 top-k → 重排（可选）→ 组装上下文与问题 → LLM 生成 → 返回答案与引用。\n\n优势：知识可随时更新、无需重新训练模型、降低幻觉、答案可溯源、支持私有数据。难点：切块策略、召回质量、上下文长度限制、评估体系。",
    explanation:
      "面试中常与微调对比：RAG 解决「不知道」，微调解决「不会按格式/风格做」。",
    tags: ["RAG", "检索", "向量数据库"]
  },
  {
    id: "ai-05",
    category: "AI / LLM",
    difficulty: "进阶",
    type: "open",
    question: "Prompt Engineering、RAG、微调分别适合什么场景？如何选择？",
    answer:
      "Prompt Engineering：成本最低、迭代最快，适合通用能力已具备、只需约束输出格式或补充少量说明的场景。\n\nRAG：适合知识频繁更新、私有文档问答、需要引用来源的场景；不改模型参数，工程重点是检索质量。\n\n微调：适合稳定的领域风格、特定输出格式、专有任务模式，或需要用小模型替代大模型的场景；需要高质量标注数据和算力，知识更新仍需重新训练。\n\n实践中通常组合使用：先用高质量 Prompt 建立基线，再用 RAG 补知识，最后在数据充足且 Prompt/RAG 遇到瓶颈时考虑 LoRA 等参数高效微调。",
    explanation:
      "选择顺序可以总结为：Prompt → RAG → 微调，按成本从低到高逐步验证。",
    tags: ["Prompt", "RAG", "微调", "选型"]
  },
  {
    id: "ai-06",
    category: "AI / LLM",
    difficulty: "高频",
    type: "open",
    question: "大模型为什么会产生幻觉？有哪些缓解手段？",
    answer:
      "原因：模型本质是在做下一个 token 的概率预测，目标是「像真的」而不是「是真的」；训练数据有噪声和知识截止；上下文不足或提示模糊；模型可能编造引用与细节。\n\n缓解：\n1. RAG 提供可验证的外部证据；\n2. 要求模型引用来源，并做事后校验；\n3. 使用结构化输出、工具调用、代码执行来约束结果；\n4. 降低 temperature，减少随机性；\n5. 让模型显式表达不确定性，设置兜底话术；\n6. 建立评估集与人工审核闭环。\n\n注意：这些手段只能降低概率，无法完全消除幻觉。",
    explanation:
      "回答时区分「事实性幻觉」和「忠实性幻觉」，会显得更有深度。",
    tags: ["幻觉", "可靠性", "评估"]
  },

  /* ==================== 算法与数据结构 ==================== */
  {
    id: "algo-01",
    category: "算法与数据结构",
    difficulty: "基础",
    type: "choice",
    question: "以下排序算法中，平均时间复杂度为 O(n log n) 的是？",
    options: ["快速排序", "冒泡排序", "插入排序", "计数排序"],
    answer: 0,
    explanation:
      "快速排序平均 O(n log n)，最坏 O(n²)；冒泡和插入平均 O(n²)；计数排序在值域较小时是 O(n + k)，不属于比较排序。归并排序、堆排序的平均复杂度也是 O(n log n)。",
    tags: ["排序", "复杂度"]
  },
  {
    id: "algo-02",
    category: "算法与数据结构",
    difficulty: "基础",
    type: "choice",
    question: "哈希表查找的平均时间复杂度和最坏时间复杂度分别是？",
    options: ["O(1) 和 O(log n)", "O(n) 和 O(n)", "O(1) 和 O(n)", "O(n) 和 O(1)"],
    answer: 2,
    explanation:
      "理想情况下哈希函数均匀分布，平均查找为 O(1)；当大量键冲突、退化为链表时最坏为 O(n)。Java 8 的 HashMap 在链表过长时会转为红黑树，将最坏情况改善到 O(log n)。",
    tags: ["哈希表", "复杂度", "冲突"]
  },
  {
    id: "algo-03",
    category: "算法与数据结构",
    difficulty: "高频",
    type: "open",
    question: "写二分查找时容易踩哪些坑？如何正确实现「查找左边界」？",
    answer:
      "常见坑：\n1. 数组未排序；\n2. 区间定义与循环条件不一致（[lo, hi] 用 lo <= hi，[lo, hi) 用 lo < hi）；\n3. mid 计算溢出，应写 lo + (hi - lo) // 2；\n4. 边界收缩错误导致死循环；\n5. 有重复元素时直接返回 mid，无法保证是第一个。\n\n查找左边界：当 nums[mid] >= target 时令 hi = mid（或记录答案后 hi = mid - 1），否则 lo = mid + 1；循环结束后检查 lo 是否越界以及 nums[lo] 是否等于 target。核心是保持「循环不变量」清晰。",
    explanation:
      "建议先明确搜索区间是闭区间还是半开区间，再写循环条件与收缩逻辑。",
    tags: ["二分查找", "边界", "循环不变量"]
  },
  {
    id: "algo-04",
    category: "算法与数据结构",
    difficulty: "进阶",
    type: "open",
    question: "动态规划的一般解题步骤是什么？以爬楼梯为例说明。",
    answer:
      "五个步骤：\n1. 定义状态：dp[i] 表示到达第 i 阶的方法数；\n2. 推导转移方程：最后一步可能跨 1 阶或 2 阶，dp[i] = dp[i-1] + dp[i-2]；\n3. 初始化：dp[1] = 1，dp[2] = 2；\n4. 确定遍历顺序：从小到大；\n5. 返回结果 dp[n]，必要时做空间压缩，只保留前两个状态。\n\n识别信号：最优子结构、重叠子问题、无后效性。与贪心的区别在于，动态规划会保留多个子问题的解并比较。",
    explanation:
      "复杂度：时间 O(n)，空间 O(1)（滚动变量优化后）。",
    tags: ["动态规划", "状态转移", "爬楼梯"]
  }
];

// 便于在控制台检查数据完整性
if (typeof window !== "undefined") {
  window.QUESTION_BANK = QUESTION_BANK;
}
