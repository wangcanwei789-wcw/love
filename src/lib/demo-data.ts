/**
 * 示例数据：在未配置数据源（或 URL 带 ?demo）时展示，方便预览页面效果。
 */
import type {
  Anniversary,
  DiaryEntry,
  PhotoAlbum,
  PhotoItem,
  TimelineEvent,
  WishlistItem,
} from '@/types/love';

const now = '2026-01-01T00:00:00Z';

/** 生成像素风占位风景图（SVG data URI），不依赖网络 */
function scene(sky: string, hill: string, hill2: string, sunColor: string, seed = 0): string {
  const clouds = [0, 1, 2]
    .map((i) => {
      const x = (seed * 37 + i * 53) % 150;
      const y = 12 + ((seed * 13 + i * 17) % 30);
      return `<rect x="${x}" y="${y}" width="22" height="6" fill="#fff" opacity=".85"/><rect x="${x + 5}" y="${y - 4}" width="12" height="4" fill="#fff" opacity=".85"/>`;
    })
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" shape-rendering="crispEdges">
<rect width="160" height="120" fill="${sky}"/>
<rect x="${100 + (seed % 3) * 10}" y="18" width="16" height="16" fill="${sunColor}"/>
${clouds}
<path d="M0 78h20v-6h20v-8h24v6h20v-10h26v8h22v-4h28v84H0z" fill="${hill2}"/>
<path d="M0 92h30v-6h26v4h30v-8h24v6h22v-4h28v56H0z" fill="${hill}"/>
<rect x="${30 + (seed % 4) * 20}" y="70" width="6" height="18" fill="#6b3a17"/>
<rect x="${24 + (seed % 4) * 20}" y="56" width="18" height="16" fill="${hill2}"/>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const SCENES = {
  spring: (s: number) => scene('#9fd8ff', '#6cbf45', '#4a9a3a', '#ffe066', s),
  summer: (s: number) => scene('#6ec3ff', '#3fae49', '#2f7a32', '#ffcf33', s),
  fall: (s: number) => scene('#ffc98a', '#d9822b', '#a4501c', '#fff1a8', s),
  winter: (s: number) => scene('#b8d6f0', '#f4f8ff', '#cfe0f0', '#ffffff', s),
  night: (s: number) => scene('#2b3a6b', '#2f5a3a', '#1f3d2a', '#fff6c2', s),
};

export const demoTimeline: TimelineEvent[] = [
  {
    id: 't6',
    title: '第一次一起跨年',
    date: '2025-12-31',
    location: '江边',
    summary: '倒数的时候你偷偷牵住了我的手，烟花很美，但我一直在看你。',
    tags: ['跨年', '烟花'],
    coverUrl: SCENES.night(3),
    createdAt: now,
  },
  {
    id: 't5',
    title: '一起养了一盆多肉',
    date: '2025-09-12',
    summary: '给它取名叫「小土豆」，约好每周轮流浇水。',
    tags: ['日常'],
    createdAt: now,
  },
  {
    id: 't4',
    title: '第一次旅行：海边小镇',
    date: '2025-07-18',
    location: '厦门',
    summary: '在海边捡贝壳，晚上吃了好多好多海鲜，晒成了两只小龙虾。',
    tags: ['旅行', '海边'],
    coverUrl: SCENES.summer(1),
    createdAt: now,
  },
  {
    id: 't3',
    title: '恋爱一周年',
    date: '2025-05-20',
    location: '我们第一次约会的餐厅',
    summary: '同一张桌子，同一份甜点，又一起许了一年的愿望。',
    tags: ['纪念日'],
    createdAt: now,
  },
  {
    id: 't2',
    title: '第一次一起看雪',
    date: '2024-12-21',
    location: '公园',
    summary: '堆了一个歪歪扭扭的雪人，你说它长得像我。',
    tags: ['冬天'],
    coverUrl: SCENES.winter(2),
    createdAt: now,
  },
  {
    id: 't1',
    title: '我们在一起啦',
    date: '2024-05-20',
    location: '学校后面的小路',
    summary: '那天的晚风刚刚好，你说「好」的时候，我的心跳像是收获季节的鼓点。',
    tags: ['开始'],
    coverUrl: SCENES.spring(0),
    createdAt: now,
  },
];

export const demoDiary: DiaryEntry[] = [
  {
    id: 'd4',
    title: '下雪的周末',
    content:
      '早上醒来发现窗外全白了。\n我们裹着被子看了一整天的电影，中午煮了一锅番茄火锅。\n你说冬天最好的事情就是有人一起取暖，我觉得是有你一起。',
    date: '2026-12-12',
    author: '阿伟',
    mood: '开心',
    tags: ['冬天', '宅家'],
    createdAt: now,
  },
  {
    id: 'd3',
    title: '有点想你',
    content: '出差的第三天。\n酒店的床很大，但是很空。\n明天就能见到你了，给你带了当地的小点心。',
    date: '2026-10-08',
    author: 'TA',
    mood: '想你',
    tags: ['异地'],
    createdAt: now,
  },
  {
    id: 'd2',
    title: '第一次一起做饭',
    content: '你负责切菜，我负责把厨房弄得一团糟。\n最后的番茄炒蛋有点咸，但还是被我们吃光光了。',
    date: '2025-03-02',
    author: '阿伟',
    mood: '甜',
    tags: ['做饭'],
    createdAt: now,
  },
  {
    id: 'd1',
    title: '告白之后',
    content: '今天鼓起勇气告诉你了。\n你笑着说「早就知道啦」。\n回家路上我一直在傻笑，路人一定觉得我很奇怪。',
    date: '2024-05-20',
    author: 'TA',
    mood: '心动',
    tags: ['开始'],
    createdAt: now,
  },
];

export const demoPhotoAlbums: PhotoAlbum[] = [
  { id: 'alb-travel', name: '海边旅行', description: '厦门与夏天的微风', createdAt: now },
  { id: 'alb-winter', name: '冬日雪景', description: '雪人、烟花和暖气', createdAt: now },
  { id: 'alb-spring', name: '春日踏青', description: '樱花与草坪野餐', createdAt: now },
];

export const demoPhotos: PhotoItem[] = [
  { id: 'p1', url: SCENES.winter(5), caption: '第一场雪', takenAt: '2025-12-20', location: '公园', albumId: 'alb-winter', album: '冬日雪景', createdAt: now },
  { id: 'p2', url: SCENES.night(1), caption: '跨年烟花', takenAt: '2025-12-31', location: '江边', albumId: 'alb-winter', album: '冬日雪景', createdAt: now },
  { id: 'p3', url: SCENES.fall(2), caption: '银杏大道', takenAt: '2025-11-02', location: '大学城', albumId: null, createdAt: now },
  { id: 'p4', url: SCENES.summer(3), caption: '海边的日落', takenAt: '2025-07-19', location: '厦门', albumId: 'alb-travel', album: '海边旅行', createdAt: now },
  { id: 'p5', url: SCENES.summer(7), caption: '鼓浪屿的小巷', takenAt: '2025-07-20', location: '厦门', albumId: 'alb-travel', album: '海边旅行', createdAt: now },
  { id: 'p6', url: SCENES.spring(4), caption: '樱花开了', takenAt: '2025-03-28', location: '植物园', albumId: 'alb-spring', album: '春日踏青', createdAt: now },
  { id: 'p7', url: SCENES.spring(9), caption: '野餐', takenAt: '2025-04-12', location: '草坪', albumId: 'alb-spring', album: '春日踏青', createdAt: now },
  { id: 'p8', url: SCENES.fall(6), caption: '秋天的第一杯奶茶', takenAt: '2024-09-22', albumId: null, createdAt: now },
];

export const demoAnniversaries: Anniversary[] = [
  { id: 'a1', title: '恋爱纪念日', date: '2024-05-20', recurring: true, note: '一切开始的那天' },
  { id: 'a2', title: '阿伟的生日', date: '1999-08-16', recurring: true, note: '要准备蛋糕！' },
  { id: 'a3', title: 'TA 的生日', date: '2000-01-09', recurring: true, note: '想要一只毛绒小鸡' },
  { id: 'a4', title: '第一次约会', date: '2024-04-27', recurring: true, note: '看了一场很无聊的电影' },
  { id: 'a5', title: '冬日旅行出发', date: '2027-01-24', recurring: false, note: '去北方看雪' },
];

export const demoWishlist: WishlistItem[] = [
  { id: 'w1', title: '一起去看极光', completed: false, note: '冰岛或者漠河都可以，要穿得暖暖的。', createdAt: now },
  { id: 'w2', title: '养一只猫', completed: false, note: '橘猫，名字叫「南瓜」。', createdAt: now },
  { id: 'w3', title: '一起学会做蛋糕', completed: false, note: '在对方生日那天亲手做。', createdAt: now },
  { id: 'w4', title: '去海边看日出', completed: true, completedAt: '2025-07-19T05:40:00Z', note: '五点起床，困但是值得。', createdAt: now },
  { id: 'w5', title: '一起通关星露谷', completed: true, completedAt: '2025-02-14T20:00:00Z', note: '社区中心修好啦！', createdAt: now },
  { id: 'w6', title: '拍一套情侣写真', completed: false, createdAt: now },
];
