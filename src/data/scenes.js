/**
 * Deterministic miniature pixel-art scenes (8x8 and 12x12 RGB) shared across ALL 6 chapters
 * so readers follow the exact same concrete sample ("橘猫与蓝杯", etc.) from ViT to Unified Any-to-Any.
 */

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function buildGrid(rows, palette) {
  return rows.map((row) => row.split('').map((ch) => hexToRgb(palette[ch])));
}

const CAT_CUP_PALETTE = {
  '.': '#16181f', // dark room background
  '_': '#2d2624', // wooden table
  'o': '#e88d4f', // orange cat fur
  'd': '#b8622e', // dark orange stripe / ear edge
  'e': '#f5f0e1', // bright eye / highlight
  'b': '#4f8fe6', // blue coffee cup body
  'c': '#8abef7', // cup rim / highlight
  'h': '#315ea8', // cup shadow / handle
};

const CAT_CUP_8 = buildGrid([
  'o..o....',
  'oooo....',
  'oeoe.cc.',
  'oddo.bbh',
  'oooo.bbh',
  'o..o.hh.',
  '________',
  '________',
], CAT_CUP_PALETTE);

const CAT_CUP_12 = buildGrid([
  'o...o.......',
  'oo.oo.......',
  'ooooo.......',
  'oeoeo...cc..',
  'ooddo..cccc.',
  'ooooo..bbbbh',
  'ododo..bbbbh',
  'ooooo..bbbbh',
  'o...o..hhhh.',
  '____________',
  '____________',
  '____________',
], CAT_CUP_PALETTE);

const SUNSET_PALETTE = {
  'k': '#2d1e38', // upper dusk sky
  'm': '#6b3352', // mauve horizon
  'c': '#d4735e', // coral glow
  's': '#f2b857', // golden sun
  'w': '#f8df9c', // bright sun core
  'b': '#1c3b66', // deep ocean
  't': '#326391', // sea ripple
  'r': '#e69b5a', // sun reflection
};

const SUNSET_8 = buildGrid([
  'kkkmmkkk',
  'kkmswmkk',
  'ccmswmcc',
  'cccssccc',
  'bbtrrtbb',
  'bbtrrtbb',
  'bbbtbbbb',
  'bbbbbbbb',
], SUNSET_PALETTE);

const SUNSET_12 = buildGrid([
  'kkkkkkkkkkkk',
  'kkkkmmmmkkkk',
  'kkkmmwwmmkkk',
  'mmmmswwsmmmm',
  'ccccsssscccc',
  'ccccsssscccc',
  'ttbbrrrrbbtt',
  'bbttrrrrttbb',
  'bbbbtrrtbbbb',
  'bbtbbttbbtbb',
  'bbbbbbbbbbbb',
  'bbbbbbbbbbbb',
], SUNSET_PALETTE);

const COFFEE_PALETTE = {
  '.': '#151417', // studio dark
  's': '#b9b4aa', // rising steam
  'r': '#e8dfd3', // foam / rim
  'm': '#c8684e', // terracotta mug
  'd': '#8a3e2c', // mug shadow
  'k': '#523428', // coffee liquid
  '_': '#2a221d', // desk
};

const COFFEE_8 = buildGrid([
  '...s.s..',
  '..s...s.',
  '..rrrr..',
  '..mkkmd.',
  '..mmmmd.',
  '..mmmd..',
  '________',
  '________',
], COFFEE_PALETTE);

const COFFEE_12 = buildGrid([
  '.....s..s...',
  '....s..s....',
  '.....s..s...',
  '....rrrrr...',
  '...rkkkkkr..',
  '...mmmmmmd..',
  '...mmmmmmdm.',
  '...mmmmmmdm.',
  '...mmmmddd..',
  '____________',
  '____________',
  '____________',
], COFFEE_PALETTE);

const MOUNTAIN_PALETTE = {
  'a': '#1d2d44', // night-blue sky
  'n': '#2d4766', // lower sky
  'w': '#eef2f5', // snow peak
  'i': '#b6c9dc', // shaded snow
  'r': '#647687', // rock ridge
  'g': '#3a7a5c', // pine light
  'f': '#234f3c', // pine dark
  'e': '#3c2e25', // ground
};

const MOUNTAIN_8 = buildGrid([
  'aaawwaaa',
  'aawwiiaa',
  'nwrrriin',
  'rgrrrgrr',
  'ggfggfgf',
  'fffggfff',
  'efefefef',
  'eeeeeeee',
], MOUNTAIN_PALETTE);

const MOUNTAIN_12 = buildGrid([
  'aaaaawwaaaaa',
  'aaaawwiiaaaa',
  'aaawwwiiiaaa',
  'nnwwrrriinnn',
  'nrrrgrrrrinn',
  'rrrgggrrrgrr',
  'ggfgfgfggfgf',
  'fgfgfffgfgfg',
  'fffgggffffgg',
  'eeeeeeeeeeee',
  'eeeeeeeeeeee',
  'eeeeeeeeeeee',
], MOUNTAIN_PALETTE);

// Two-mode cat silhouette (facing left vs facing right) for Ch4 MSE blur trap
const CAT_MODE_PALETTE = {
  '.': '#121318',
  'o': '#e88d4f',
  'e': '#f5f0e1',
  'w': '#4fd1c5',
};

export const CAT_LEFT_8 = buildGrid([
  'oo..o...',
  'ooooo...',
  'eoeoo...',
  'oooo....',
  '.oooo...',
  '.ooooo..',
  '..o..o..',
  '........',
], CAT_MODE_PALETTE);

export const CAT_RIGHT_8 = buildGrid([
  '...o..oo',
  '...ooooo',
  '...ooeoe',
  '....oooo',
  '...oooo.',
  '..ooooo.',
  '..o..o..',
  '........',
], CAT_MODE_PALETTE);

export const CAT_MEAN_8 = CAT_LEFT_8.map((row, r) =>
  row.map((rgb, c) => [
    Math.round((rgb[0] + CAT_RIGHT_8[r][c][0]) / 2),
    Math.round((rgb[1] + CAT_RIGHT_8[r][c][1]) / 2),
    Math.round((rgb[2] + CAT_RIGHT_8[r][c][2]) / 2),
  ]),
);

export const SCENES = [
  {
    id: 'cat-cup',
    name: '橘猫与蓝杯',
    caption: '左边的橘猫与右边的蓝色咖啡杯',
    shortCaption: '橘猫 + 蓝杯',
    grid8: CAT_CUP_8,
    grid12: CAT_CUP_12,
    // Semantic basis for CLIP/SigLIP alignment (unit-normalized inside vlmMath)
    imgVec: [0.92, 0.25, -0.18, 0.14],
    txtVec: [0.89, 0.28, -0.12, 0.22],
    unalignedImg: [-0.62, 0.71, 0.28, -0.18],
    unalignedTxt: [0.74, 0.22, -0.58, 0.26],
  },
  {
    id: 'sunset',
    name: '海边日落',
    caption: '海面上橙红色夕阳与晚霞',
    shortCaption: '海边日落',
    grid8: SUNSET_8,
    grid12: SUNSET_12,
    imgVec: [-0.24, 0.94, 0.21, -0.12],
    txtVec: [-0.18, 0.91, 0.29, -0.19],
    unalignedImg: [0.48, -0.55, 0.62, 0.29],
    unalignedTxt: [-0.31, -0.42, -0.78, 0.34],
  },
  {
    id: 'coffee',
    name: '热咖啡杯',
    caption: '冒着白气的陶土色热咖啡杯',
    shortCaption: '热咖啡杯',
    grid8: COFFEE_8,
    grid12: COFFEE_12,
    imgVec: [0.16, -0.12, 0.94, 0.26],
    txtVec: [0.22, -0.08, 0.91, 0.31],
    unalignedImg: [0.22, 0.18, -0.82, 0.49],
    unalignedTxt: [-0.71, 0.64, 0.21, -0.19],
  },
  {
    id: 'mountain',
    name: '雪山松林',
    caption: '深蓝天空下的雪山峰与松树林',
    shortCaption: '雪山松林',
    grid8: MOUNTAIN_8,
    grid12: MOUNTAIN_12,
    imgVec: [-0.15, -0.22, 0.18, 0.95],
    txtVec: [-0.11, -0.27, 0.14, 0.94],
    unalignedImg: [-0.81, -0.25, -0.34, -0.41],
    unalignedTxt: [0.38, -0.84, 0.22, -0.31],
  },
];

export const SCENE_MAP = Object.fromEntries(SCENES.map((s) => [s.id, s]));

// Deterministic Box-Muller pseudo-random Gaussian noise generator (12x12x3)
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateGaussianGrid(size, seed) {
  const rand = mulberry32(seed);
  const gauss = () => {
    const u1 = Math.max(1e-6, rand());
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => [gauss(), gauss(), gauss()]),
  );
}

export const NOISE_12 = generateGaussianGrid(12, 20261225);

export function rgbCss(rgb, alpha = 1) {
  const [r, g, b] = rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))));
  return alpha < 1 ? `rgba(${r},${g},${b},${alpha})` : `rgb(${r},${g},${b})`;
}

// Prompt sets for Ch2 Zero-Shot classification lab
export const ZERO_SHOT_SETS = {
  short: {
    label: '简短名词',
    prompts: [
      { id: 'cat-cup', text: '猫和杯子', vec: [0.81, 0.29, 0.14, 0.11] },
      { id: 'sunset', text: '日落', vec: [-0.14, 0.78, 0.22, -0.08] },
      { id: 'coffee', text: '咖啡', vec: [0.29, -0.04, 0.77, 0.19] },
      { id: 'mountain', text: '雪山', vec: [-0.08, -0.19, 0.11, 0.80] },
    ],
  },
  rich: {
    label: '具象描述模板（a photo of ...）',
    prompts: [
      { id: 'cat-cup', text: '一只橘猫坐在蓝色咖啡杯左边的桌面照片', vec: [0.95, 0.22, -0.14, 0.13] },
      { id: 'sunset', text: '一张海平面上橙红色夕阳与波纹倒影的风景照', vec: [-0.20, 0.96, 0.17, -0.11] },
      { id: 'coffee', text: '一张深色桌上冒热气的陶土色咖啡杯特写', vec: [0.18, -0.09, 0.96, 0.20] },
      { id: 'mountain', text: '一张晴夜蓝天下覆盖白雪的山峰与松林风景照', vec: [-0.12, -0.20, 0.15, 0.96] },
    ],
  },
};
