/**
 * Centralized Chinese copy & structural metadata for vlm-explainer (L2).
 * Keeping all copy centralized makes future i18n (zh/en) straightforward.
 */

export const SITE_META = {
  brand: 'Remus Tang',
  product: 'VLM EXPLAINER',
  homeUrl: 'https://mavericreate.top/',
  atlasUrl: 'https://mavericreate.top/ai/',
  dlUrl: 'https://mavericreate.top/dl-foundations/',
  llmUrl: 'https://mavericreate.top/llm-explainer/',
  infraUrl: 'https://mavericreate.top/ai-infra/',
  agentUrl: 'https://mavericreate.top/ai-agent/',
  blogUrl: 'https://www.mavericreate.top/Blogs',
  githubUrl: 'https://github.com/MaverickTang/vlm-explainer',
  footerLeft: 'Remus (Haotian) Tang · 多模态与视觉（VLM Explainer）零基础交互图解',
};

export const HERO_CONTENT = {
  eyebrow: 'INTERACTIVE GUIDE · L2 MULTIMODAL · 6 CHAPTERS · 37 STEPS',
  title: '多模态与视觉：从图像切块到生成与统一',
  subtitle:
    '顺着 6 章交互图解，一次聚焦 1 章：从 ViT 切块、CLIP/SigLIP 对齐、VLM 融合，到潜空间扩散、DiT 流匹配与统一多模态。',
};

export const VLM_GROUPS = [
  {
    id: 'encoding',
    code: 'PART 01 · VISION ENCODING',
    shortCode: 'PART 01',
    title: '视觉编码',
    question: '图片怎么变成 Transformer 能读的 Token？',
    tone: 'q',
    chapters: [
      { chId: 'ch1', num: '01', label: 'CNN 到 ViT', role: '切 Patch、2D 位置与双向注意力' },
      { chId: 'ch2', num: '02', label: 'CLIP 与 SigLIP', role: '双塔对齐、对比损失与零样本' },
    ],
  },
  {
    id: 'fusion',
    code: 'PART 02 · MULTIMODAL VLM',
    shortCode: 'PART 02',
    title: '跨模态理解',
    question: '视觉向量怎么插进 LLM 看懂空间？',
    tone: 'v',
    chapters: [
      { chId: 'ch3', num: '03', label: 'VLM 融合架构', role: 'Projector、混合掩码与高分切片' },
    ],
  },
  {
    id: 'generation',
    code: 'PART 03 · GEN & UNIFIED',
    shortCode: 'PART 03',
    title: '生成与统一',
    question: '模型怎么反向画图并走向统一骨干？',
    tone: 'w',
    chapters: [
      { chId: 'ch4', num: '04', label: '潜空间扩散模型', role: 'VAE 压缩、加噪去噪与 CFG 引导' },
      { chId: 'ch5', num: '05', label: 'DiT 与流匹配', role: '潜空间切块、adaLN-Zero 与直线流' },
      { chId: 'ch6', num: '06', label: 'Any-to-Any 统一', role: 'VQ 自回归、混合扩散与双编码解耦' },
    ],
  },
];

export const KNOWLEDGE_EDGES = [
  { id: 'e-cnn-1', from: 'cnn', to: 'ch1', label: '局部视野' },
  { id: 'e-llm-1', from: 'llm', to: 'ch1', label: 'Transformer' },
  { id: 'e-1-2', from: 'ch1', to: 'ch2', label: '视觉特征塔' },
  { id: 'e-2-3', from: 'ch2', to: 'ch3', label: '图文空间对齐' },
  { id: 'e-1-5', from: 'ch1', to: 'ch5', label: 'Patchify 复用' },
  { id: 'e-3-4', from: 'ch3', to: 'ch4', label: '文本条件引导' },
  { id: 'e-4-5', from: 'ch4', to: 'ch5', label: '潜空间去噪' },
  { id: 'e-3-6', from: 'ch3', to: 'ch6', label: '理解支路' },
  { id: 'e-5-6', from: 'ch5', to: 'ch6', label: '生成支路' },
  { id: 'e-6-vla', from: 'ch6', to: 'vla', label: '加动作 Token' },
];

const PIPELINE_SHORT_LABELS = {
  ch1: '① ViT 切块',
  ch2: '② CLIP/SigLIP',
  ch3: '③ VLM 融合',
  ch4: '④ 潜空间扩散',
  ch5: '⑤ DiT 流匹配',
  ch6: '⑥ Any-to-Any',
};

const PIPELINE_TONES = {
  ch1: 'q',
  ch2: 'q',
  ch3: 'v',
  ch4: 'w',
  ch5: 'w',
  ch6: 'ok',
};

export const PIPELINE_NODES = VLM_GROUPS.flatMap((group) =>
  group.chapters.map((ch) => ({
    id: ch.chId,
    chId: ch.chId,
    partCode: group.shortCode,
    label: ch.label,
    shortLabel: PIPELINE_SHORT_LABELS[ch.chId] || ch.label,
    tone: PIPELINE_TONES[ch.chId] || group.tone,
  })),
);

export const CHAPTERS = [
  {
    id: 'ch1',
    groupId: 'encoding',
    code: '01 / CNN TO VIT',
    num: '第 1 章',
    title: '视觉编码：从 CNN 感受野到 ViT 切 Patch',
    short: 'CNN 到 ViT',
    lead: '在 dl-foundations 第 8 章，我们用 3×3 卷积核解决“拉平毁结构”；可当你想让左上角的猫耳和右下角的蓝杯直接对话时，CNN 得叠好多层才能慢慢凑出全局视野。ViT 做了一个极简又大胆的改造：把整张图切成方块（Patch），直接当成“视觉词元”喂给去掉因果掩码的 Transformer。',
    analogy: 'CNN 像拿着放大镜逐格扫完报纸，再一层层汇总结论；ViT 直接把照片剪成 4×4 拼图块，排成一排进会议室自由聊天，第 1 层就能让左上角和右下角直接握手。',
    quiz: {
      question: '相比自回归 LLM 中的 Self-Attention，视觉编码器 ViT 在注意力机制和位置信息上做了哪两项关键改动？',
      options: [
        '保留右上角因果掩码，并完全去掉位置编码',
        '去掉因果掩码改为全双向互看，并注入 2D 空间位置编码（及可选 [CLS] 汇聚符）',
        '把 Softmax 替换成最大池化，不再使用矩阵乘法',
      ],
      answerIndex: 1,
      explanation: '图像没有“从左往右不能偷看未来”的因果限制，所有 Patch 必须双向全局互看；同时注意力本身对顺序不敏感，必须加位置编码才能区分“左猫右杯”和“左杯右猫”。',
    },
  },
  {
    id: 'ch2',
    groupId: 'encoding',
    code: '02 / CLIP & SIGLIP',
    num: '第 2 章',
    title: '跨模态对齐：CLIP 与 SigLIP 共享空间',
    short: 'CLIP 与 SigLIP',
    lead: 'ViT 读懂了图像，LLM 读懂了文字，可它俩各说各的“外语”——一个住在 768 维视觉坐标系，一个住在 512 维语言坐标系，点积根本没法比。CLIP 用海量图文对把两座塔拉进同一张单位圆超球面；SigLIP 则把沉重的全局 Softmax 换成更省显存的逐对 Sigmoid。',
    analogy: '双塔对齐就像给两位只懂各自方言的翻译官建一本共同词典：同一张“白天橘猫”的照片和句子会被拉成指向同一个方向的箭头，错配的图文则彼此推远。',
    quiz: {
      question: 'SigLIP 相比传统 CLIP 在训练损失函数上的核心改进是什么？',
      options: [
        '把图像编码器替换成单层感知机',
        '将需要跨卡汇总整批分母的对称 Softmax（InfoNCE）改成彼此独立的逐对二元 Sigmoid 损失',
        '完全取消温度系数与向量归一化',
      ],
      answerIndex: 1,
      explanation: 'CLIP 的 InfoNCE 需要把全 Batch 所有图文相似度汇总进 Softmax 分母，非常依赖超大 Batch 与跨卡同步；SigLIP 把每个 (图 i, 文 j) 对都视作独立的“是否匹配”二分类，显著降低通讯开销并在中小 Batch 更稳。',
    },
  },
  {
    id: 'ch3',
    groupId: 'fusion',
    code: '03 / VLM ARCHITECTURE',
    num: '第 3 章',
    title: '视觉语言模型：ViT + Projector + LLM',
    short: 'VLM 融合架构',
    lead: 'CLIP 擅长给整张图打总分，却因为把全图挤成 1 个 [CLS] 向量，一问“左边是什么、右边是什么”就抓瞎。现代 VLM 保留完整的空间 Patch Tokens，通过 Projector 翻译进 LLM 词向量空间，再用混合注意力掩码让模型边看全图边逐字回答。',
    analogy: '把 [CLS] 单向量交给 LLM 就像只递给它一张写着“猫和杯子”的便利贴；保留空间 Patch Tokens 则是把整张高分拼图直接摊在桌面上，让 LLM 答到“左边”时眼神能精准瞄准左半张图。',
    quiz: {
      question: '在典型 VLM（如 LLaVA）的两阶段训练中，为什么 Stage 1 要先冻结 ViT 和 LLM，只训练中间的 Projector？',
      options: [
        '因为 Projector 是刚随机初始化的“翻译官”，先单独对齐它能防止随机噪声梯度直接冲毁已经学好的 LLM 语言能力',
        '因为 ViT 和 LLM 在数学上无法求导',
        '因为 Stage 1 不需要任何图像输入',
      ],
      answerIndex: 0,
      explanation: '随机初始化的 Projector 在第 0 步会输出毫无意义的向量；若此时直接解冻 LLM 一起反传，巨大的异常梯度会严重破坏预训练语言与视觉表征（灾难性遗忘）。',
    },
  },
  {
    id: 'ch4',
    groupId: 'generation',
    code: '04 / LATENT DIFFUSION',
    num: '第 4 章',
    title: '潜空间扩散：VAE 压缩、加噪去噪与 CFG',
    short: '潜空间扩散模型',
    lead: '看懂图片之后，模型怎么反过来“画图”？直接用均方误差（MSE）一步预测像素，遇到“朝左猫 / 朝右猫”两个合理答案时会吐出模糊重影。潜空间扩散模型先用自编码器把大图压小 48 倍进“草稿纸”，再从纯噪一步步擦除噪点，并用 CFG 把画面稳稳拉向文字提示。',
    analogy: '画家从不在像素点上一次性算出照片，而是先在一张紧凑草稿纸（潜空间）上从一团乱麻开始逐步擦出轮廓；CFG 就像在耳边说“不要随便画，要比平时更偏离无条件平均画风一点”。',
    quiz: {
      question: 'Classifier-Free Guidance (CFG) 的核心公式 ε̃ = ε_∅ + w(ε_c − ε_∅) 中，当引导强度 w 调得过大（如 w = 15）时通常会出现什么现象？',
      options: [
        '画面彻底变成纯白，完全忽略文字提示',
        '过度外推导致色彩过饱和、边缘锐化过猛并出现失真伪影',
        '采样速度自动提升 10 倍',
      ],
      answerIndex: 1,
      explanation: 'w 越大相当于把预测方向沿着“条件 − 无条件”差向量猛推得越远，虽强化了提示对齐，但超出数据流形边界后会引起高对比度过饱和与局部崩坏。',
    },
  },
  {
    id: 'ch5',
    groupId: 'generation',
    code: '05 / DIT & FLOW MATCHING',
    num: '第 5 章',
    title: 'DiT 与流匹配：潜空间切块、adaLN-Zero 与直线流',
    short: 'DiT 与流匹配',
    lead: '老一代扩散模型靠卷积 U-Net 去噪，一放大规模就遇到瓶颈。DiT 直接把 ViT 的 Patchify 搬进潜空间，让纯 Transformer 当去噪器，并用 adaLN-Zero 稳稳注入时间与文字条件；配合 Flow Matching 把弯弯曲曲的去噪路径拉直，几步就能出高清图。',
    analogy: 'DDPM 像在迷雾森林里绕弯下山，必须走几十小步才不迷路；Flow Matching 直接在起点噪声和终点照片之间拉一条笔直索道，哪怕只滑 4～8 步也能稳稳落地。',
    quiz: {
      question: 'DiT 在 adaLN-Zero 设计中，为什么把残差分支门控 α 初始化为 0？',
      options: [
        '为了让模型在训练第 0 步时，每个 DiT Block 都近似退化成恒等直通（h_out = h_in），极大稳定深层训练起步',
        '为了永久关闭 Self-Attention 分支',
        '为了让所有时间步输出完全相同的纯噪声',
      ],
      answerIndex: 0,
      explanation: '残差输出写作 h + α·F(h)，初始化 α = 0 让初始网络不会把随机扰动逐层放大，相当于在起步阶段免费获得像 ResNet 一样通畅的梯度高速路。',
    },
  },
  {
    id: 'ch6',
    groupId: 'generation',
    code: '06 / UNIFIED ANY-TO-ANY',
    num: '第 6 章',
    title: '统一多模态：VQ 自回归、混合扩散与双编码解耦',
    short: 'Any-to-Any 统一',
    lead: '理解走 VLM，生成走 DiT，两套大脑拼在一起不仅占双份显存，还难以完成“看图 → 改图 → 再解释”的连续多轮交错任务。本章拆解当今 Any-to-Any 统一模型的三条主流路线：VQ 离散自回归、Transfusion 混合掩码扩散，以及 Janus-Pro 双编码解耦。',
    analogy: '语义理解想抓“这是只猫”的抽象共性（丢掉像素细节），像素生成想记住“第 3 根胡须在哪”的底层纹理。统一模型的核心课题，就是让同一颗 Transformer 大脑同时兼顾这两件拧巴的事。',
    quiz: {
      question: 'Janus-Pro 等双编码解耦统一架构为什么选择给“理解”和“生成”配两套不同的视觉编码器，却共用同一个 LLM 主干？',
      options: [
        '因为理解任务需要高抽象语义（如 SigLIP），生成任务需要高保真细节（如 VQ/VAE），解耦入口才能消除目标冲突同时保留统一推理主干',
        '因为 LLM 主干无法接收连续向量',
        '因为理解模型不能使用位置编码',
      ],
      answerIndex: 0,
      explanation: '单一视觉编码器同时承担语义抽象和像素重建容易互相掣肘（语义好则细节糊，细节好则推理弱）；解耦视觉入口后，同一颗 Transformer 就能兼得理解与生成所长。',
    },
  },
];
