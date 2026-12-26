# 多模态与视觉交互图解（VLM Explainer）

> Mavericreate AI 交互科普系列 **L2 多模态与视觉篇**，部署地址：[https://mavericreate.top/vlm-explainer/](https://mavericreate.top/vlm-explainer/)。

全站 6 章均采用 **真实 CPU 训练 PyTorch 迷你权重（纯 JS 浏览器实时推理） + 离线 KaTeX `FormulaFlow` 逐步数学推导**：用同一个可手算的具象场景（**橘猫与蓝杯 / 海边日落 / 昼夜风景**），从 CNN 局部感受野一路演进到 ViT、CLIP/SigLIP、VLM、Latent Diffusion、DiT/Flow Matching，以及 Any-to-Any 统一多模态架构与具身 VLA 动作分桶。

## 6 章结构

1. **01 / CNN 到 ViT**：感受野瓶颈、Patchify 切块投影、2D 位置编码、双向全局注意力、`[CLS]` 汇总、1,194 参餐桌实测与 `ViT-B/16` (`86,567,656` 参) 精确账本
2. **02 / CLIP 与 SigLIP**：单位超球面归一化、对比拉力与无负样本坍缩、对称 InfoNCE vs SigLIP Sigmoid、双塔零样本实测与 `CLIP-ViT-B/32` / `SigLIP-SO400M-384` 精确账本
3. **03 / VLM 融合架构**：单 `[CLS]` 空间盲区（对调证明）、Linear/MLP/Q-Former 连接器、`TinyVLM` 5 微步实测、AnyRes / 3D M-RoPE、两阶段训练与 `LLaVA-1.5-7B` (`7,062,902,784` 参) 账本
4. **04 / 潜空间扩散模型**：MSE 双峰均值陷阱、`TinyAE` 与 KL 闭式、前向加噪方差守恒与 SNR、DDIM 2 步真实去噪、CFG 贝叶斯得分与 `SD 1.5` (`1,066,235,307` 参) 账本
5. **05 / DiT 与流匹配**：U-Net 到 DiT 潜空间切块、6 旋钮 `adaLN-Zero` 零初始化恒等证明、DDPM 曲线 vs Flow Matching 直线流、MM-DiT 双流、3D 时空视频与 `DiT-XL/2` (`674,834,720` 参) 账本
6. **06 / Any-to-Any 统一**：信息漏斗数据处理不等式、VQ 码本查表与 STE 直通梯度、2,930 参单骨干双任务自回归、Transfusion 混合掩码与 Janus-Pro 双入口、`Chameleon-7B` / `Janus-Pro-7B` 账本与 VLA 动作分桶

## 特色

- **离线 KaTeX 排版**：每章公式阶梯与全部推导均采用 `FormulaStepCard` + `FormulaBridge` 衔接 + 默认折叠的 `FormulaDetailFold` 细部原理抽屉，数学字体随 `dist/` 离线打包。
- **真实小模型权重推理**：`scripts/train_demos/` 产出 6 份权重 JSON（`src/data/trained/`），前端纯 JS 实时前向推理。

## 本地开发与构建

```bash
npm install
npm run dev
npm run build
npm run preview
```

## 系列导航

- 总门户：[Mavericreate AI 星图](https://mavericreate.top/ai/)
- 上游地基：[DL Foundations（8 章）](https://mavericreate.top/dl-foundations/)
- 核心主干：[LLM Explainer（7 章）](https://mavericreate.top/llm-explainer/)
- 论文解读：[HeteroSpec（6 章）](https://mavericreate.top/heterospec--explainer/)

> 部署提醒：GitHub 仓库 **Settings → Pages → Build and deployment → Source** 须选择 **GitHub Actions**。
