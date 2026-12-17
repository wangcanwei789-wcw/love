import { SITE_CONFIG } from '@/config/site';
import type { CharacterAppearance, CharacterProfile, CharacterSlot } from '@/types/love';

export interface HairPreset {
  id: number;
  label: string;
  /** hairstyles.png 列号 (0..7) */
  col: number;
  /** hairstyles.png 起始行 (0, 3, 6, 9, 12, 15, 18) */
  baseRow: number;
}

export interface ShirtPreset {
  id: number;
  label: string;
  /** shirts.png 左侧原色区编号 (0..303，每行 16 列，已逐格像素校验！) */
  shirtIndex: number;
  /** 与真实上衣一致的主色调（用于袖子联动染色、预览色块与 LPC 回退配色） */
  swatch: string;
}

export interface PantsPreset {
  id: number;
  label: string;
  /** pants.png 样式格号 (0..15，每行 10 格，每格 192×688，男左女右) */
  styleIndex: number;
}

export interface HatPreset {
  id: number;
  label: string;
  /** hats.png 编号 (-1 表示不戴帽子；0..121 每行 12 列，每顶 20×80 四方向) */
  hatIndex: number;
}

/** 14 款逐格像素校验的原版星露谷精选发型 */
export const HAIR_PRESETS: HairPreset[] = [
  { id: 0, label: '清爽短发', col: 0, baseRow: 0 },
  { id: 1, label: '飘逸长发', col: 2, baseRow: 9 },
  { id: 2, label: '微卷中分', col: 1, baseRow: 0 },
  { id: 3, label: '侧分短发', col: 2, baseRow: 0 },
  { id: 4, label: '温柔齐肩', col: 6, baseRow: 0 },
  { id: 5, label: '蓬松中发', col: 4, baseRow: 3 },
  { id: 6, label: '甜美长卷', col: 0, baseRow: 9 },
  { id: 7, label: '阳光碎发', col: 4, baseRow: 0 },
  { id: 8, label: '元气双马尾', col: 1, baseRow: 6 },
  { id: 9, label: '优雅丸子头', col: 6, baseRow: 6 },
  { id: 10, label: '俏皮双丸子', col: 5, baseRow: 6 },
  { id: 11, label: '甜美麻花辫', col: 1, baseRow: 12 },
  { id: 12, label: '温柔长直发', col: 5, baseRow: 9 },
  { id: 13, label: '软萌波波头', col: 1, baseRow: 15 },
];

/** 28 款逐格像素校验的原版星露谷精选上衣（id 0..7 兼容旧存档并修正为 100% 对版原图！） */
export const SHIRT_PRESETS: ShirtPreset[] = [
  { id: 0, label: '暖红格子', shirtIndex: 137, swatch: '#cc3b32' },
  { id: 1, label: '经典白T', shirtIndex: 209, swatch: '#f2efe9' },
  { id: 2, label: '晴空蓝衫', shirtIndex: 24, swatch: '#4c9be0' },
  { id: 3, label: '森林绿衫', shirtIndex: 23, swatch: '#359636' },
  { id: 4, label: '向日葵黄', shirtIndex: 59, swatch: '#e8a825' },
  { id: 5, label: '樱花粉衫', shirtIndex: 49, swatch: '#f2a6d4' },
  { id: 6, label: '薰衣草紫', shirtIndex: 40, swatch: '#9b62d9' },
  { id: 7, label: '焦糖卫衣', shirtIndex: 120, swatch: '#bf7c3a' },
  { id: 8, label: '薄荷绿T', shirtIndex: 2, swatch: '#6fd9a4' },
  { id: 9, label: '奶油针织', shirtIndex: 6, swatch: '#e8bfa0' },
  { id: 10, label: '红白条纹', shirtIndex: 13, swatch: '#d63630' },
  { id: 11, label: '桃心黑卫衣', shirtIndex: 28, swatch: '#3a3442' },
  { id: 12, label: '牛仔背带衫', shirtIndex: 216, swatch: '#3c64b0' },
  { id: 13, label: '燕尾小西装', shirtIndex: 123, swatch: '#d8d2cb' },
  { id: 14, label: '海蓝水手服', shirtIndex: 62, swatch: '#3d78c4' },
  { id: 15, label: '粉红小礼服', shirtIndex: 116, swatch: '#f26ba8' },
  { id: 16, label: '暖橘秋毛衣', shirtIndex: 45, swatch: '#c85328' },
  { id: 17, label: '草莓开衫', shirtIndex: 51, swatch: '#d44d73' },
  { id: 18, label: '森系绿背心', shirtIndex: 20, swatch: '#4b8740' },
  { id: 19, label: '落日渐变T', shirtIndex: 212, swatch: '#7c86e8' },
  { id: 20, label: '深蓝学院服', shirtIndex: 25, swatch: '#28589c' },
  { id: 21, label: '笑脸向阳T', shirtIndex: 190, swatch: '#e8b824' },
  { id: 22, label: '粉蓝泡泡袖', shirtIndex: 174, swatch: '#d8a6cc' },
  { id: 23, label: '复古棕马甲', shirtIndex: 18, swatch: '#7d4a26' },
  { id: 24, label: '粉嫩小猪衫', shirtIndex: 254, swatch: '#f09ec4' },
  { id: 25, label: '暗夜紫袍', shirtIndex: 46, swatch: '#7d22c9' },
  { id: 26, label: '晴海青绿T', shirtIndex: 9, swatch: '#47c7d6' },
  { id: 27, label: '酷黑骷髅T', shirtIndex: 4, swatch: '#33353d' },
];

/** 8 款原版星露谷下装款式（长裤 / 短裤 / 长裙 / 短裙 / 百褶裙 / 公主裙 / 阔腿裤 / 灯笼裤） */
export const PANTS_PRESETS: PantsPreset[] = [
  { id: 0, label: '经典长裤', styleIndex: 0 },
  { id: 1, label: '清爽短裤', styleIndex: 1 },
  { id: 2, label: '优雅长裙', styleIndex: 2 },
  { id: 3, label: '甜美短裙', styleIndex: 3 },
  { id: 4, label: '学院百褶裙', styleIndex: 4 },
  { id: 5, label: '蓬蓬公主裙', styleIndex: 11 },
  { id: 6, label: '宽松阔腿裤', styleIndex: 8 },
  { id: 7, label: '灯笼哈伦裤', styleIndex: 10 },
];

/** 18 款逐格像素校验的原版星露谷帽子与发饰 */
export const HAT_PRESETS: HatPreset[] = [
  { id: 0, label: '不戴帽子', hatIndex: -1 },
  { id: 1, label: '田园草帽', hatIndex: 4 },
  { id: 2, label: '粉蝴蝶结', hatIndex: 77 },
  { id: 3, label: '红波点结', hatIndex: 22 },
  { id: 4, label: '蓝蝴蝶结', hatIndex: 99 },
  { id: 5, label: '纯白发结', hatIndex: 119 },
  { id: 6, label: '小雏菊夹', hatIndex: 29 },
  { id: 7, label: '可爱猫耳', hatIndex: 32 },
  { id: 8, label: '软萌鼠耳', hatIndex: 31 },
  { id: 9, label: '闪亮皇冠', hatIndex: 26 },
  { id: 10, label: '红蘑菇帽', hatIndex: 42 },
  { id: 11, label: '暖红毛线帽', hatIndex: 54 },
  { id: 12, label: '海军水手帽', hatIndex: 17 },
  { id: 13, label: '西部牛仔帽', hatIndex: 0 },
  { id: 14, label: '魔法巫师帽', hatIndex: 70 },
  { id: 15, label: '圣诞小红帽', hatIndex: 25 },
  { id: 16, label: '酷黑墨镜', hatIndex: 88 },
  { id: 17, label: '祝尼魔帽', hatIndex: 113 },
];

export const HAIR_COLORS = [
  { label: '深棕黑', value: '#3a261c' },
  { label: '暖栗色', value: '#8e4526' },
  { label: '炭黑色', value: '#26242a' },
  { label: '蜜糖金', value: '#d4a146' },
  { label: '酒红棕', value: '#8b2f3f' },
  { label: '雾霾蓝', value: '#4a6b8c' },
  { label: '樱花粉', value: '#d87ca0' },
  { label: '银霜白', value: '#cfd8e3' },
  { label: '薄荷青', value: '#4f9e85' },
  { label: '香芋紫', value: '#8e6bc4' },
] as const;

export const PANTS_COLORS = [
  { label: '经典牛仔', value: '#3e6bb0' },
  { label: '深蓝丹宁', value: '#35568c' },
  { label: '炭灰黑', value: '#3b3f4a' },
  { label: '卡其工装', value: '#a6865b' },
  { label: '酒红复古', value: '#7c3244' },
  { label: '森林墨绿', value: '#38634a' },
  { label: '奶油米白', value: '#e8dfcf' },
  { label: '樱花粉裙', value: '#e48bb0' },
  { label: '薰衣草紫', value: '#7c65b8' },
  { label: '晴空浅蓝', value: '#6ea8d9' },
] as const;

export function defaultAppearance(slot: CharacterSlot): CharacterAppearance {
  if (slot === 'p1') {
    return {
      body: 'male',
      hairStyle: 0,
      hairColor: '#3a261c',
      shirtId: 2,
      pantsStyle: 0,
      pantsColor: '#35568c',
      hatId: 0,
    };
  }
  return {
    body: 'female',
    hairStyle: 1,
    hairColor: '#8e4526',
    shirtId: 0,
    pantsStyle: 0,
    pantsColor: '#3e6bb0',
    hatId: 0,
  };
}

export function defaultCharacterProfiles(): Record<CharacterSlot, CharacterProfile> {
  return {
    p1: {
      slot: 'p1',
      displayName: SITE_CONFIG.couple.me,
      avatar: defaultAppearance('p1'),
    },
    p2: {
      slot: 'p2',
      displayName: SITE_CONFIG.couple.you,
      avatar: defaultAppearance('p2'),
    },
  };
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function parseAvatarConfig(raw: unknown, slot: CharacterSlot): CharacterAppearance {
  const base = defaultAppearance(slot);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const body = obj.body === 'male' || obj.body === 'female' ? obj.body : base.body;
  const hairStyle =
    typeof obj.hairStyle === 'number' && Number.isInteger(obj.hairStyle) && obj.hairStyle >= 0 && obj.hairStyle < HAIR_PRESETS.length
      ? obj.hairStyle
      : base.hairStyle;
  const hairColor =
    typeof obj.hairColor === 'string' && HEX_COLOR_RE.test(obj.hairColor) ? obj.hairColor : base.hairColor;
  const shirtId =
    typeof obj.shirtId === 'number' && Number.isInteger(obj.shirtId) && obj.shirtId >= 0 && obj.shirtId < SHIRT_PRESETS.length
      ? obj.shirtId
      : base.shirtId;
  const pantsStyle =
    typeof obj.pantsStyle === 'number' && Number.isInteger(obj.pantsStyle) && obj.pantsStyle >= 0 && obj.pantsStyle < PANTS_PRESETS.length
      ? obj.pantsStyle
      : (base.pantsStyle ?? 0);
  const pantsColor =
    typeof obj.pantsColor === 'string' && HEX_COLOR_RE.test(obj.pantsColor) ? obj.pantsColor : base.pantsColor;
  const hatId =
    typeof obj.hatId === 'number' && Number.isInteger(obj.hatId) && obj.hatId >= 0 && obj.hatId < HAT_PRESETS.length
      ? obj.hatId
      : (base.hatId ?? 0);

  return { body, hairStyle, hairColor, shirtId, pantsStyle, pantsColor, hatId };
}

export function getHairPreset(id: number): HairPreset {
  return HAIR_PRESETS[id] ?? HAIR_PRESETS[0]!;
}

export function getShirtPreset(id: number): ShirtPreset {
  return SHIRT_PRESETS[id] ?? SHIRT_PRESETS[0]!;
}

export function getPantsPreset(id: number): PantsPreset {
  return PANTS_PRESETS[id] ?? PANTS_PRESETS[0]!;
}

export function getHatPreset(id: number): HatPreset {
  return HAT_PRESETS[id] ?? HAT_PRESETS[0]!;
}

export function otherSlot(slot: CharacterSlot): CharacterSlot {
  return slot === 'p1' ? 'p2' : 'p1';
}
