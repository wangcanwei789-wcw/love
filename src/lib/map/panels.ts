/**
 * 地图内弹出的星露谷功能面板（双人可操作完整版）：
 *  - 未登录访客：纯净只读浏览 + 随时点击登录
 *  - 白名单恋人登录后：解锁 5 大模块增删改、相册上传、农舍改名与角色外观定制、伴侣互动对话框
 */
import { SITE_CONFIG, withBase } from '@/config/site';
import { getAuthState, openAuthModal, saveMyProfile, switchLocalSlot } from '@/lib/auth';
import {
  broadcastDemoTyping,
  getChatSnapshot,
  loadChatHistory,
  sendChatMessage,
  setChatOpen,
  subscribeChat,
  type ChatSnapshot,
} from '@/lib/map/chat';
import {
  getHatPreset,
  getPantsPreset,
  getShirtPreset,
  HAIR_COLORS,
  HAIR_PRESETS,
  HAT_PRESETS,
  otherSlot,
  PANTS_COLORS,
  PANTS_PRESETS,
  SHIRT_PRESETS,
} from '@/lib/character-presets';
import { tryLoadSdvAssets, type SdvAssets } from '@/lib/map/sdv/loader';
import { drawSdvFarmer } from '@/lib/map/sdv/renderer';
import type { Direction } from '@/lib/map/engine';
import {
  isDemoMode,
  loadAnniversaries,
  loadDiary,
  loadPhotoAlbums,
  loadPhotos,
  loadTimeline,
  loadWishlist,
  type DataSource,
} from '@/lib/data';
import { mountTimelineCoverPicker, type CoverPickerHandle } from '@/lib/cover-picker';
import { mountGalleryController, sortAlbumsList, sortPhotosList } from '@/lib/gallery-view';
import { iconSvg, moodIcon, SEASON_ICON, type IconName } from '@/lib/icons';
import {
  autoMilestones,
  breakdown,
  dayNumber,
  diffDays,
  formatDate,
  formatValleyDate,
  nextOccurrence,
  parseDate,
  seasonName,
  seasonOf,
  startOfToday,
  type Milestone,
} from '@/lib/love-time';
import { uploadPhotoFile } from '@/lib/supabase';
import {
  emptyState,
  esc,
  icon,
  normalizeMultilineText,
  openModal,
  paragraphs,
  parseTagsInput,
  showSourceNotice,
} from '@/lib/ui';
import { dataProvider } from '@/services';
import type {
  Anniversary,
  CharacterAppearance,
  CharacterProfile,
  ChatMessage,
  DiaryEntry,
  PhotoAlbum,
  PhotoItem,
  TimelineEvent,
  WishlistItem,
} from '@/types/love';
import type { Landmark } from '@/lib/map/world';

export interface FarmDataCache {
  source: DataSource;
  timeline: TimelineEvent[];
  diary: DiaryEntry[];
  photos: PhotoItem[];
  photoAlbums: PhotoAlbum[];
  anniversaries: Anniversary[];
  wishlist: WishlistItem[];
}

export interface PanelHooks {
  onCelebrate: () => void;
  onProfileSaved?: () => void;
  onPreviewAvatar?: (avatar: CharacterAppearance | null) => void;
  onPanelOpenChange?: (label: string | null) => void;
  isPartnerOnline?: () => boolean;
  onSendChat?: (message: ChatMessage) => void;
  onChatTyping?: (typing: boolean) => void;
}

let cachePromise: Promise<FarmDataCache> | null = null;
let cachedData: FarmDataCache | null = null;

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseTags(raw: string): string[] {
  return parseTagsInput(raw);
}

function sortTimeline(list: TimelineEvent[]): TimelineEvent[] {
  return [...list].sort((a, b) => b.date.localeCompare(a.date));
}

function sortDiary(list: DiaryEntry[]): DiaryEntry[] {
  return [...list].sort((a, b) => b.date.localeCompare(a.date));
}

export function invalidateFarmDataCache(): void {
  cachePromise = null;
  cachedData = null;
}

export async function loadAllFarmData(): Promise<FarmDataCache> {
  if (cachedData) return cachedData;
  if (!cachePromise) {
    cachePromise = Promise.all([
      loadTimeline(),
      loadDiary(),
      loadPhotos(),
      loadPhotoAlbums(),
      loadAnniversaries(),
      loadWishlist(),
    ]).then(([tl, di, ph, al, an, wi]) => {
      showSourceNotice(tl.source);
      cachedData = {
        source: tl.source,
        timeline: sortTimeline(tl.items),
        diary: sortDiary(di.items),
        photos: sortPhotosList(ph.items),
        photoAlbums: al.source === 'error' ? [] : sortAlbumsList(al.items),
        anniversaries: [...an.items],
        wishlist: wi.items.map((x) => ({ ...x })),
      };
      return cachedData;
    });
  }
  return cachePromise;
}

function panelHeader(
  title: string,
  iconName: IconName,
  opts: { route?: string; actionHtml?: string } = {}
): string {
  return `<div class="mp-head">
    <div class="mp-head__title">${icon(iconName, 2)}<h2>${esc(title)}</h2></div>
    <div class="mp-head__actions">
      ${opts.actionHtml ?? ''}
      ${opts.route && opts.route !== '/' ? `<a class="sv-btn mp-head__link" href="${withBase(opts.route)}">全屏页面 ↗</a>` : ''}
    </div>
  </div>`;
}

function bindDialogLifecycle(dialog: HTMLDialogElement, label: string, hooks: PanelHooks) {
  hooks.onPanelOpenChange?.(label);
  dialog.addEventListener(
    'close',
    () => {
      hooks.onPanelOpenChange?.(null);
    },
    { once: true }
  );
}

/* ==========================================================================
   0. 双人实时打字聊天框（靠近另一位玩家按 E 打开）
   ========================================================================== */

function formatChatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatChatDayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((today - target) / 86_400_000);
  if (diff === 0) return '今天';
  if (diff === 1) return '昨天';
  return `${d.getFullYear() === now.getFullYear() ? '' : `${d.getFullYear()}年`}${d.getMonth() + 1}月${d.getDate()}日`;
}

export async function openPartnerChat(partner: CharacterProfile, hooks: PanelHooks) {
  const st = getAuthState();
  const dialog = openModal('', { wide: false });
  bindDialogLifecycle(dialog, `和 ${partner.displayName} 聊天`, hooks);

  const host = dialog.querySelector<HTMLElement>('.sv-modal__body')!;

  if (!st.canEdit || !st.member) {
    const partnerOnline = hooks.isPartnerOnline?.() ?? false;
    host.innerHTML = `<div class="mp-head">
        <div class="mp-head__title">
          ${icon('heart', 2)}
          <h2>与 ${esc(partner.displayName)} 聊天</h2>
          ${partnerOnline ? `<span class="sv-online-badge"><span class="sv-online-dot"></span>实时在线中</span>` : `<span class="sv-chip sv-chip--wood">农场陪伴中</span>`}
        </div>
      </div>
      <div class="sv-chat-guest">
        <p class="sv-auth-hint">登录后即可和 <b>${esc(partner.displayName)}</b> 实时打字聊天，双方发出的消息会自动同步并保存。</p>
        <div class="sv-auth-actions">
          <button class="sv-btn sv-btn--primary" type="button" data-chat-login>${icon('heart', 1)} 登录我的账号</button>
        </div>
      </div>`;
    host.querySelector('[data-chat-login]')?.addEventListener('click', () => {
      dialog.close();
      openAuthModal();
    });
    return;
  }

  let mySlot = st.member.slot;
  let sending = false;
  let localError = '';
  let lastTypingSentAt = 0;
  let stopTypingTimer: number | null = null;
  let lastRenderedMsgCount = -1;

  setChatOpen(true);

  const getNames = () => {
    const cur = getAuthState();
    const myProf = cur.profiles[mySlot];
    const otherProf = cur.profiles[otherSlot(mySlot)];
    return {
      myName: cur.member?.displayName || myProf.displayName,
      partnerName: otherProf.displayName,
    };
  };

  const renderShell = () => {
    const cur = getAuthState();
    const { myName, partnerName } = getNames();
    const partnerOnline = hooks.isPartnerOnline?.() ?? false;

    host.innerHTML = `<div class="mp-head sv-chat__head">
        <div class="mp-head__title">
          ${icon('heart', 2)}
          <h2>与 ${esc(partnerName)} 聊天</h2>
          <span data-chat-status>
            ${
              partnerOnline
                ? `<span class="sv-online-badge"><span class="sv-online-dot"></span>实时在线中</span>`
                : `<span class="sv-chip sv-chip--wood">${cur.isDemo ? '本地演示模式' : '离线可留言'}</span>`
            }
          </span>
        </div>
        <div class="mp-head__actions">
          <button class="sv-btn sv-btn--sm" type="button" data-chat-heart title="向对方释放小心心">${icon('heart', 1)} 放小心心</button>
        </div>
      </div>
      <div class="sv-chat">
        <div class="sv-chat__list" data-chat-list role="log" aria-live="polite"></div>
        <div class="sv-chat__typing" data-chat-typing hidden></div>
        <div class="sv-auth-err" data-chat-error hidden></div>
        <form class="sv-chat__form" data-chat-form>
          <textarea
            class="sv-chat__input"
            name="content"
            rows="2"
            maxlength="500"
            placeholder="以「${esc(myName)}」的身份输入想说的话…（Enter 发送，Shift+Enter 换行）"
            data-chat-input
          ></textarea>
          <button class="sv-btn sv-btn--primary sv-chat__send" type="submit" data-chat-send>发送</button>
        </form>
        <div class="sv-chat__foot">
          <span>Enter 发送 · Shift+Enter 换行 · Esc 关闭</span>
          ${
            cur.isDemo
              ? `<button class="sv-btn sv-btn--sm" type="button" data-demo-switch-speaker>切换为「${esc(partnerName)}」回复</button>`
              : ''
          }
        </div>
      </div>`;
  };

  renderShell();

  const listEl = host.querySelector<HTMLElement>('[data-chat-list]')!;
  const typingEl = host.querySelector<HTMLElement>('[data-chat-typing]')!;
  const errorEl = host.querySelector<HTMLElement>('[data-chat-error]')!;
  const formEl = host.querySelector<HTMLFormElement>('[data-chat-form]')!;
  const inputEl = host.querySelector<HTMLTextAreaElement>('[data-chat-input]')!;
  const sendBtn = host.querySelector<HTMLButtonElement>('[data-chat-send]')!;

  const notifyTyping = (typing: boolean) => {
    hooks.onChatTyping?.(typing);
    broadcastDemoTyping(typing);
  };

  const renderMessages = (snap: ChatSnapshot) => {
    const cur = getAuthState();
    const { partnerName } = getNames();

    const wasNearBottom =
      lastRenderedMsgCount < 0 || listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight < 64;

    if (snap.loading && !snap.messages.length) {
      listEl.innerHTML = `<div class="sv-chat__empty">正在加载聊天记录…</div>`;
    } else if (!snap.messages.length) {
      listEl.innerHTML = `<div class="sv-chat__empty">你们走近彼此啦，在下方打字开始聊天吧～</div>`;
    } else {
      let lastDay = '';
      const chunks: string[] = [];
      for (const msg of snap.messages) {
        const dayLabel = formatChatDayLabel(msg.createdAt);
        if (dayLabel && dayLabel !== lastDay) {
          lastDay = dayLabel;
          chunks.push(`<div class="sv-chat__day"><span>${esc(dayLabel)}</span></div>`);
        }
        const isMe = msg.senderSlot === mySlot;
        const displayName = cur.profiles[msg.senderSlot]?.displayName || msg.senderName;
        chunks.push(`<div class="sv-chat__row ${isMe ? 'is-me' : 'is-partner'}">
          <div class="sv-chat__meta">
            <span class="sv-chat__name">${esc(displayName)}</span>
            <time class="sv-chat__time">${esc(formatChatTime(msg.createdAt))}</time>
          </div>
          <div class="sv-chat__bubble">${esc(msg.content)}</div>
        </div>`);
      }
      listEl.innerHTML = chunks.join('');
    }

    if (wasNearBottom || snap.messages.length > lastRenderedMsgCount) {
      listEl.scrollTop = listEl.scrollHeight;
    }
    lastRenderedMsgCount = snap.messages.length;

    if (snap.partnerTyping) {
      typingEl.textContent = `${partnerName} 正在输入…`;
      typingEl.hidden = false;
    } else {
      typingEl.hidden = true;
    }

    const errText = localError || snap.error || '';
    if (errText) {
      errorEl.textContent = errText;
      errorEl.hidden = false;
    } else {
      errorEl.hidden = true;
    }
  };

  const unsub = subscribeChat(renderMessages);

  const doSubmit = async () => {
    if (sending) return;
    const text = inputEl.value.trim();
    if (!text) return;

    sending = true;
    localError = '';
    sendBtn.disabled = true;
    if (stopTypingTimer !== null) {
      window.clearTimeout(stopTypingTimer);
      stopTypingTimer = null;
    }
    notifyTyping(false);

    const prevDraft = inputEl.value;
    inputEl.value = '';
    try {
      await sendChatMessage(text, {
        onSent: (msg) => {
          hooks.onSendChat?.(msg);
        },
      });
    } catch (err) {
      inputEl.value = prevDraft;
      localError = err instanceof Error ? err.message : '发送失败，请重试';
      renderMessages(getChatSnapshot());
    } finally {
      sending = false;
      sendBtn.disabled = false;
      inputEl.focus();
    }
  };

  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    void doSubmit();
  });

  let composing = false;
  inputEl.addEventListener('compositionstart', () => {
    composing = true;
  });
  inputEl.addEventListener('compositionend', () => {
    composing = false;
  });

  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !composing) {
      e.preventDefault();
      void doSubmit();
    }
  });

  inputEl.addEventListener('input', () => {
    const hasText = inputEl.value.trim().length > 0;
    const now = performance.now();
    if (hasText && now - lastTypingSentAt >= 1800) {
      lastTypingSentAt = now;
      notifyTyping(true);
    }
    if (stopTypingTimer !== null) window.clearTimeout(stopTypingTimer);
    if (hasText) {
      stopTypingTimer = window.setTimeout(() => {
        stopTypingTimer = null;
        notifyTyping(false);
      }, 2200);
    } else {
      notifyTyping(false);
    }
  });

  host.querySelector('[data-chat-heart]')?.addEventListener('click', () => {
    hooks.onCelebrate();
  });

  host.querySelector('[data-demo-switch-speaker]')?.addEventListener('click', () => {
    const nextSlot = otherSlot(mySlot);
    switchLocalSlot(nextSlot);
    mySlot = nextSlot;
    const nextPartner = getAuthState().profiles[otherSlot(nextSlot)];
    dialog.close();
    void openPartnerChat(nextPartner, hooks);
  });

  dialog.addEventListener(
    'close',
    () => {
      if (stopTypingTimer !== null) {
        window.clearTimeout(stopTypingTimer);
        stopTypingTimer = null;
      }
      notifyTyping(false);
      setChatOpen(false);
      unsub();
    },
    { once: true }
  );

  void loadChatHistory();
  window.requestAnimationFrame(() => inputEl.focus());
}

export const openPartnerDialogue = openPartnerChat;

/* ==========================================================================
   1. 温馨农舍 · 恋爱天数 & 好感度 & 我的角色装扮
   ========================================================================== */

function openHomePanel(data: FarmDataCache, hooks: PanelHooks, opts: { openCustomizer?: boolean } = {}) {
  const { startDate, farmName } = SITE_CONFIG;
  let showCustomizer = Boolean(opts.openCustomizer);
  let draftName = getAuthState().member?.displayName ?? '';
  let draftAvatar: CharacterAppearance | null = getAuthState().member
    ? { ...getAuthState().member!.avatar }
    : null;
  let previewDirIdx = 0;
  const PREVIEW_DIRS: Direction[] = ['down', 'right', 'up', 'left'];
  const PREVIEW_DIR_LABELS = ['正面', '右侧', '背面', '左侧'];
  let sdvAssetsCache: SdvAssets | null = null;
  let notice = '';
  let errorMsg = '';

  const dialog = openModal('', { wide: true });
  bindDialogLifecycle(dialog, '温馨农舍', hooks);

  let timer: number | undefined;
  dialog.addEventListener(
    'close',
    () => {
      if (timer) window.clearInterval(timer);
      hooks.onPreviewAvatar?.(null);
    },
    { once: true }
  );

  void tryLoadSdvAssets().then((assets) => {
    sdvAssetsCache = assets;
    if (dialog.open && showCustomizer) {
      paintPreviewAndSprites();
    }
  });

  function paintPreviewAndSprites() {
    const host = dialog.querySelector<HTMLElement>('.sv-modal__body');
    if (!host || !draftAvatar) return;

    // 1. 实时绘制 4× 放大像素人物预览
    const previewCanvas = host.querySelector<HTMLCanvasElement>('[data-avatar-preview]');
    if (previewCanvas) {
      const pctx = previewCanvas.getContext('2d')!;
      pctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      pctx.imageSmoothingEnabled = false;
      if (sdvAssetsCache) {
        pctx.save();
        pctx.scale(3.5, 3.5);
        drawSdvFarmer(
          pctx,
          sdvAssetsCache,
          previewCanvas.width / 7,
          previewCanvas.height / 3.5 - 4,
          PREVIEW_DIRS[previewDirIdx]!,
          0,
          false,
          draftAvatar
        );
        pctx.restore();
      } else {
        // LPC 回退简易色卡预览
        const shirt = getShirtPreset(draftAvatar.shirtId);
        pctx.fillStyle = draftAvatar.hairColor;
        pctx.fillRect(30, 20, 28, 16);
        pctx.fillStyle = '#f4c7a4';
        pctx.fillRect(32, 34, 24, 20);
        pctx.fillStyle = shirt.swatch;
        pctx.fillRect(28, 54, 32, 28);
        pctx.fillStyle = draftAvatar.pantsColor;
        pctx.fillRect(30, 82, 28, 28);
      }
    }

    // 更新当前穿搭文字摘要
    const summaryEl = host.querySelector<HTMLElement>('[data-avatar-summary]');
    if (summaryEl) {
      const shirtLbl = getShirtPreset(draftAvatar.shirtId).label;
      const pantsLbl = getPantsPreset(draftAvatar.pantsStyle ?? 0).label;
      const hatLbl = getHatPreset(draftAvatar.hatId ?? 0).label;
      summaryEl.textContent = `${shirtLbl} · ${pantsLbl}${hatLbl !== '不戴帽子' ? ` · ${hatLbl}` : ''}`;
    }

    // 2. 在上衣与头饰按钮上绘制真实像素小图标（所见即所得！）
    if (sdvAssetsCache) {
      const shirtsImg = sdvAssetsCache.images.shirts;
      host.querySelectorAll<HTMLCanvasElement>('canvas[data-shirt-sprite]').forEach((cv) => {
        const idx = Number(cv.dataset.shirtSprite);
        if (!Number.isFinite(idx)) return;
        const g = cv.getContext('2d')!;
        g.clearRect(0, 0, cv.width, cv.height);
        g.imageSmoothingEnabled = false;
        const sx = (idx % 16) * 8;
        const sy = Math.floor(idx / 16) * 32;
        g.drawImage(shirtsImg, sx, sy, 8, 8, 2, 2, cv.width - 4, cv.height - 4);
      });

      const hatsImg = sdvAssetsCache.images.hats;
      if (hatsImg) {
        host.querySelectorAll<HTMLCanvasElement>('canvas[data-hat-sprite]').forEach((cv) => {
          const idx = Number(cv.dataset.hatSprite);
          if (!Number.isFinite(idx) || idx < 0) return;
          const g = cv.getContext('2d')!;
          g.clearRect(0, 0, cv.width, cv.height);
          g.imageSmoothingEnabled = false;
          const sx = (idx % 12) * 20;
          const sy = Math.floor(idx / 12) * 80;
          g.drawImage(hatsImg, sx, sy, 20, 20, 0, 0, cv.width, cv.height);
        });
      }
    }
  }

  const render = () => {
    const host = dialog.querySelector<HTMLElement>('.sv-modal__body')!;
    const st = getAuthState();
    const p1 = st.profiles.p1;
    const p2 = st.profiles.p2;
    const partnerOnline = hooks.isPartnerOnline?.() ?? false;

    const now = new Date();
    const n = Math.max(0, dayNumber(startDate, now));
    const b = breakdown(startDate, now);
    const parts = [b.years && `${b.years} 年`, b.months && `${b.months} 个月`, `${b.days} 天`].filter(Boolean);

    const today = startOfToday(now);
    const years = Math.max(0, diffDays(parseDate(startDate), today)) / 365.25;
    let heartsHtml = '';
    for (let i = 0; i < 10; i += 1) {
      const fill = Math.max(0, Math.min(1, years - i));
      heartsHtml += `<span class="heart-slot" title="第 ${i + 1} 年">${iconSvg('heart-empty', { scale: 3 })}<span class="heart-fill" style="width:${(
        fill * 100
      ).toFixed(1)}%">${iconSvg('heart', { scale: 3 })}</span></span>`;
    }
    const fullHearts = Math.min(10, Math.floor(years));
    const nextAnniv = nextOccurrence(startDate, true, today);
    const nextLeft = nextAnniv ? diffDays(today, nextAnniv) : 0;
    const doneWish = data.wishlist.filter((w) => w.completed).length;

    if (st.member && !draftAvatar) {
      draftName = st.member.displayName;
      draftAvatar = { ...st.member.avatar };
    }

    const myCardHtml = st.canEdit && st.member && draftAvatar
      ? `<div class="mp-box">
          <div class="mp-box__head">
            <span>${icon('star', 1)} 我的角色：<b>${esc(st.member.displayName)}</b>（${st.member.slot === 'p1' ? '角色 1' : '角色 2'}）</span>
            <button class="sv-btn sv-btn--sm" type="button" data-toggle-customizer>
              ${showCustomizer ? '收起装扮' : '装扮 / 改名'}
            </button>
          </div>
          ${
            partnerOnline
              ? `<p class="mp-home__hint"><span class="sv-online-badge"><span class="sv-online-dot"></span>${esc(st.profiles[otherSlot(st.member.slot)].displayName)} 正在农场里同时在线</span></p>`
              : `<p class="mp-home__hint">对方登录后也会自动操控专属角色，两人可随时写日记、传照片、实时同屏逛农场。</p>`
          }
          ${notice ? `<div class="mp-toast" style="margin-top:8px">${esc(notice)}</div>` : ''}
          ${errorMsg ? `<div class="sv-auth-err" style="margin-top:8px">${esc(errorMsg)}</div>` : ''}
          ${
            showCustomizer
              ? `<form class="sv-form" style="margin-top:12px" data-profile-form>
                  <div class="sv-wardrobe-top">
                    <div class="sv-wardrobe-preview">
                      <canvas class="sv-wardrobe-preview__canvas" width="88" height="128" data-avatar-preview></canvas>
                      <div class="sv-wardrobe-preview__meta">
                        <strong data-avatar-summary>实时穿搭预览</strong>
                        <button class="sv-btn sv-btn--sm" type="button" data-rotate-preview>↺ 换角度（${PREVIEW_DIR_LABELS[previewDirIdx]}）</button>
                      </div>
                    </div>
                    <div class="sv-wardrobe-basics">
                      <label class="sv-field">
                        <span>我的昵称</span>
                        <input type="text" name="displayName" maxlength="20" required value="${esc(draftName)}" />
                      </label>
                      <div class="sv-field">
                        <span>人物体型</span>
                        <div class="sv-swatch-row">
                          <button class="sv-swatch" type="button" data-body="male" aria-pressed="${draftAvatar.body === 'male'}">男款农夫</button>
                          <button class="sv-swatch" type="button" data-body="female" aria-pressed="${draftAvatar.body === 'female'}">女款农夫</button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="sv-field">
                    <span>上衣款式（共 ${SHIRT_PRESETS.length} 款 · 点击即时换装）</span>
                    <div class="sv-swatch-row sv-swatch-row--scroll">
                      ${SHIRT_PRESETS.map(
                        (s) => `<button class="sv-swatch" type="button" data-shirt-id="${s.id}" aria-pressed="${draftAvatar!.shirtId === s.id}"><canvas class="sv-swatch__sprite" width="20" height="20" data-shirt-sprite="${s.shirtIndex}" style="background:${s.swatch}22"></canvas>${esc(s.label)}</button>`
                      ).join('')}
                    </div>
                  </div>

                  <div class="sv-field">
                    <span>下装款式（长裤 / 短裤 / 长裙 / 百褶裙）</span>
                    <div class="sv-swatch-row">
                      ${PANTS_PRESETS.map(
                        (p) => `<button class="sv-swatch" type="button" data-pants-style="${p.id}" aria-pressed="${(draftAvatar!.pantsStyle ?? 0) === p.id}">${esc(p.label)}</button>`
                      ).join('')}
                    </div>
                  </div>

                  <div class="sv-field">
                    <span>下装配色</span>
                    <div class="sv-swatch-row">
                      ${PANTS_COLORS.map(
                        (p) => `<button class="sv-swatch" type="button" data-pants-color="${p.value}" aria-pressed="${draftAvatar!.pantsColor === p.value}"><span class="sv-swatch__dot" style="background:${p.value}"></span>${esc(p.label)}</button>`
                      ).join('')}
                    </div>
                  </div>

                  <div class="sv-field">
                    <span>帽子 / 头饰（共 ${HAT_PRESETS.length} 款）</span>
                    <div class="sv-swatch-row sv-swatch-row--scroll">
                      ${HAT_PRESETS.map(
                        (h) => `<button class="sv-swatch" type="button" data-hat-id="${h.id}" aria-pressed="${(draftAvatar!.hatId ?? 0) === h.id}">${h.hatIndex >= 0 ? `<canvas class="sv-swatch__sprite" width="20" height="20" data-hat-sprite="${h.hatIndex}"></canvas>` : ''}${esc(h.label)}</button>`
                      ).join('')}
                    </div>
                  </div>

                  <div class="sv-field">
                    <span>发型样式（共 ${HAIR_PRESETS.length} 款）</span>
                    <div class="sv-swatch-row">
                      ${HAIR_PRESETS.map(
                        (h) => `<button class="sv-swatch" type="button" data-hair-style="${h.id}" aria-pressed="${draftAvatar!.hairStyle === h.id}">${esc(h.label)}</button>`
                      ).join('')}
                    </div>
                  </div>

                  <div class="sv-field">
                    <span>发色</span>
                    <div class="sv-swatch-row">
                      ${HAIR_COLORS.map(
                        (c) => `<button class="sv-swatch" type="button" data-hair-color="${c.value}" aria-pressed="${draftAvatar!.hairColor === c.value}"><span class="sv-swatch__dot" style="background:${c.value}"></span>${esc(c.label)}</button>`
                      ).join('')}
                    </div>
                  </div>

                  <div class="sv-auth-actions">
                    <button class="sv-btn sv-btn--primary" type="submit" data-save-profile>保存昵称与装扮</button>
                  </div>
                </form>`
              : ''
          }
        </div>`
      : `<div class="mp-box">
          <div class="mp-box__head">
            <span>${icon('heart', 1)} 恋人通行证</span>
            <button class="sv-btn sv-btn--primary sv-btn--sm" type="button" data-home-login>登录我的账号</button>
          </div>
          <p class="mp-home__hint">登录后自动切换操控你或 TA 的角色，并解锁写日记、上传照片、记录时间线与角色换装。</p>
        </div>`;

    host.innerHTML = `${panelHeader(`${farmName} · 温馨农舍`, 'house')}
      <div class="mp-home">
        <div class="mp-home__couple">
          <span>${esc(p1.displayName)}</span> ${icon('heart', 2)} <span>${esc(p2.displayName)}</span>
        </div>
        <p class="mp-home__lead">我们已经在一起</p>
        <div class="home-counter__digits">${String(n)
          .split('')
          .map((d) => `<b>${d}</b>`)
          .join('')}</div>
        <p class="mp-home__break">也就是 ${esc(parts.join(' '))}</p>
        <p class="mp-home__since">
          ${icon('calendar', 1)} 从 ${esc(formatDate(startDate))} 开始 · 已经过了 <span data-mp-clock>--</span>
        </p>

        <div class="mp-box">
          <div class="mp-box__head">
            <span>${icon('heart', 1)} 伴侣好感度</span>
            <small>${fullHearts >= 10 ? '满心啦！' : `${fullHearts} / 10 颗心`}</small>
          </div>
          <div class="hearts">${heartsHtml}</div>
          <p class="mp-home__hint">
            ${nextLeft === 0 ? '今天就是纪念日！又点亮了一颗心～' : `每一年点亮一颗心 · 距离下一颗心还有 <b>${nextLeft}</b> 天`}
          </p>
        </div>

        ${myCardHtml}

        <div class="mp-stats">
          <span>${icon('sign', 1)} ${data.timeline.length} 个瞬间</span>
          <span>${icon('letter', 1)} ${data.diary.length} 封信</span>
          <span>${icon('frame', 1)} ${data.photos.length} 张照片</span>
          <span>${icon('calendar', 1)} ${data.anniversaries.length} 个纪念日</span>
          <span>${icon('scroll', 1)} 愿望 ${doneWish}/${data.wishlist.length}</span>
        </div>
      </div>`;

    const clockEl = dialog.querySelector<HTMLElement>('[data-mp-clock]');
    const updateClock = () => {
      if (!clockEl) return;
      const ms = Date.now() - parseDate(startDate).getTime();
      const totalH = Math.floor(ms / 3_600_000);
      const m = Math.floor((ms / 60_000) % 60);
      const s = Math.floor((ms / 1000) % 60);
      clockEl.textContent = `${totalH.toLocaleString()} 小时 ${String(m).padStart(2, '0')} 分 ${String(s).padStart(2, '0')} 秒`;
    };
    updateClock();
    if (timer) window.clearInterval(timer);
    timer = window.setInterval(updateClock, 1000);

    host.querySelector('[data-home-login]')?.addEventListener('click', () => {
      dialog.close();
      openAuthModal({ onEditProfile: () => openHomePanel(data, hooks, { openCustomizer: true }) });
    });

    host.querySelector('[data-toggle-customizer]')?.addEventListener('click', () => {
      showCustomizer = !showCustomizer;
      notice = '';
      errorMsg = '';
      render();
    });

    const applyLiveAvatarUpdate = (groupSelector: string, activeBtn: HTMLButtonElement) => {
      host.querySelectorAll<HTMLButtonElement>(groupSelector).forEach((b) => {
        b.setAttribute('aria-pressed', String(b === activeBtn));
      });
      paintPreviewAndSprites();
      if (draftAvatar) hooks.onPreviewAvatar?.({ ...draftAvatar });
    };

    host.querySelector<HTMLButtonElement>('[data-rotate-preview]')?.addEventListener('click', (e) => {
      previewDirIdx = (previewDirIdx + 1) % PREVIEW_DIRS.length;
      (e.currentTarget as HTMLButtonElement).textContent = `↺ 换角度（${PREVIEW_DIR_LABELS[previewDirIdx]}）`;
      paintPreviewAndSprites();
    });

    host.querySelectorAll<HTMLButtonElement>('[data-body]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!draftAvatar) return;
        draftAvatar.body = btn.dataset.body === 'male' ? 'male' : 'female';
        applyLiveAvatarUpdate('[data-body]', btn);
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-hair-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!draftAvatar) return;
        draftAvatar.hairStyle = Number(btn.dataset.hairStyle) || 0;
        applyLiveAvatarUpdate('[data-hair-style]', btn);
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-hair-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!draftAvatar) return;
        draftAvatar.hairColor = btn.dataset.hairColor || '#3a261c';
        applyLiveAvatarUpdate('[data-hair-color]', btn);
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-shirt-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!draftAvatar) return;
        draftAvatar.shirtId = Number(btn.dataset.shirtId) || 0;
        applyLiveAvatarUpdate('[data-shirt-id]', btn);
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-pants-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!draftAvatar) return;
        draftAvatar.pantsStyle = Number(btn.dataset.pantsStyle) || 0;
        applyLiveAvatarUpdate('[data-pants-style]', btn);
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-pants-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!draftAvatar) return;
        draftAvatar.pantsColor = btn.dataset.pantsColor || '#3e6bb0';
        applyLiveAvatarUpdate('[data-pants-color]', btn);
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-hat-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!draftAvatar) return;
        draftAvatar.hatId = Number(btn.dataset.hatId) || 0;
        applyLiveAvatarUpdate('[data-hat-id]', btn);
      });
    });

    if (showCustomizer) {
      paintPreviewAndSprites();
    }

    const nameInput = host.querySelector<HTMLInputElement>('input[name="displayName"]');
    nameInput?.addEventListener('input', () => {
      draftName = nameInput.value;
    });

    const form = host.querySelector<HTMLFormElement>('[data-profile-form]');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!draftAvatar) return;
      const saveBtn = form.querySelector<HTMLButtonElement>('[data-save-profile]');
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = '保存中…';
      }
      errorMsg = '';
      try {
        await saveMyProfile({ displayName: draftName.trim() || st.member!.displayName, avatar: { ...draftAvatar } });
        notice = '✨ 角色昵称与装扮已保存，地图人物已同步更新！';
        hooks.onProfileSaved?.();
        hooks.onCelebrate();
        render();
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : '保存失败，请重试';
        render();
      }
    });
  };

  render();
}

/* ==========================================================================
   2. 爷爷的神龛 · 时间线（支持登录后新增/编辑/删除 + 从相册选取封面）
   ========================================================================== */

function openTimelinePanel(data: FarmDataCache, hooks: PanelHooks) {
  let showForm = false;
  let editingEventId: string | null = null;
  let editingCoverEventId: string | null = null;
  let notice = '';
  let errorMsg = '';
  let activeCoverPicker: CoverPickerHandle | null = null;

  const dialog = openModal('', { wide: true });
  bindDialogLifecycle(dialog, '爷爷的神龛 · 时间线', hooks);
  dialog.addEventListener(
    'close',
    () => {
      activeCoverPicker?.destroy();
      activeCoverPicker = null;
    },
    { once: true }
  );

  const render = () => {
    activeCoverPicker?.destroy();
    activeCoverPicker = null;

    const host = dialog.querySelector<HTMLElement>('.sv-modal__body')!;
    const st = getAuthState();

    // 正在编辑已有时间线瞬间（完整字段 + 封面）
    if (st.canEdit && editingEventId) {
      const targetEv = data.timeline.find((x) => x.id === editingEventId);
      if (!targetEv) {
        editingEventId = null;
      } else {
        host.innerHTML = `<div class="mp-head">
            <button class="sv-btn" type="button" data-tl-edit-back>‹ 返回时间线</button>
            <div class="mp-head__title">${icon('sign', 2)}<h2>编辑「${esc(targetEv.title)}」</h2></div>
          </div>
          <form class="sv-form" data-tl-edit-form>
            <div class="sv-auth-err" data-tl-edit-err hidden></div>
            ${isDemoMode() ? `<p class="sv-auth-hint">当前处于示例预览模式，修改仅在本次预览生效，不会写入真实数据库。</p>` : ''}
            <div class="sv-field-row">
              <label class="sv-field">
                <span>瞬间标题 *</span>
                <input type="text" name="title" required value="${esc(targetEv.title)}" placeholder="例如：一起去看海边日落" />
              </label>
              <label class="sv-field">
                <span>日期 *</span>
                <input type="date" name="date" required value="${esc(targetEv.date)}" />
              </label>
            </div>
            <div class="sv-field-row">
              <label class="sv-field">
                <span>地点</span>
                <input type="text" name="location" value="${esc(targetEv.location ?? '')}" placeholder="例如：鹈鹕镇海滩" />
              </label>
              <label class="sv-field">
                <span>标签（空格或逗号分隔）</span>
                <input type="text" name="tags" value="${esc((targetEv.tags ?? []).join(' '))}" placeholder="约会 旅行 纪念" />
              </label>
            </div>
            <div class="sv-field">
              <span>封面图片（可选 · 支持从相册选取已上传照片、本地上传或清除）</span>
              <div data-tl-edit-cover-picker></div>
            </div>
            <label class="sv-field">
              <span>记录内容（保留换行与空格）</span>
              <textarea name="summary" rows="5" placeholder="写下那天发生的小故事…"></textarea>
            </label>
            <div class="sv-auth-actions">
              <button class="sv-btn" type="button" data-tl-edit-back>取消</button>
              <button class="sv-btn sv-btn--primary" type="submit" data-tl-edit-save>保存修改</button>
            </div>
          </form>`;

        const editForm = host.querySelector<HTMLFormElement>('[data-tl-edit-form]')!;
        const editErrEl = host.querySelector<HTMLElement>('[data-tl-edit-err]')!;
        const summaryEl = editForm.querySelector<HTMLTextAreaElement>('textarea[name="summary"]');
        if (summaryEl) summaryEl.value = targetEv.summary ?? '';

        const pickerHost = host.querySelector<HTMLElement>('[data-tl-edit-cover-picker]')!;
        activeCoverPicker = mountTimelineCoverPicker({
          host: pickerHost,
          photos: data.photos,
          albums: data.photoAlbums,
          initialUrl: targetEv.coverUrl,
        });

        host.querySelectorAll('[data-tl-edit-back]').forEach((btn) => {
          btn.addEventListener('click', () => {
            editingEventId = null;
            errorMsg = '';
            render();
          });
        });

        editForm.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const fd = new FormData(editForm);
          const title = String(fd.get('title') ?? '').trim();
          const date = String(fd.get('date') ?? '').trim();
          const location = String(fd.get('location') ?? '').trim() || null;
          const summary = normalizeMultilineText(fd.get('summary'));
          const tags = parseTags(String(fd.get('tags') ?? ''));

          if (!title || !date) {
            editErrEl.textContent = '请填写瞬间标题和日期';
            editErrEl.hidden = false;
            return;
          }

          const submitBtn = editForm.querySelector<HTMLButtonElement>('[data-tl-edit-save]');
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = '保存中…';
          }
          editErrEl.hidden = true;

          try {
            const sel = activeCoverPicker?.getSelection();
            let nextCoverUrl: string | null = null;
            if (sel?.mode === 'gallery' && sel.galleryUrl) {
              nextCoverUrl = sel.galleryUrl;
            } else if (sel?.mode === 'upload' && sel.file && sel.file.size > 0) {
              nextCoverUrl = isDemoMode()
                ? URL.createObjectURL(sel.file)
                : (await uploadPhotoFile(sel.file, 'timeline')).publicUrl;
            }

            let updated: TimelineEvent;
            if (isDemoMode()) {
              updated = {
                ...targetEv,
                title,
                date,
                location: location ?? undefined,
                summary: summary ?? undefined,
                tags: tags.length ? tags : undefined,
                coverUrl: nextCoverUrl ?? undefined,
                updatedAt: new Date().toISOString(),
              };
            } else {
              updated = await dataProvider.updateTimelineEvent(targetEv.id, {
                title,
                date,
                location,
                summary,
                tags,
                coverUrl: nextCoverUrl,
              });
            }
            data.timeline = sortTimeline(data.timeline.map((x) => (x.id === targetEv.id ? updated : x)));
            editingEventId = null;
            notice = `✏️ 已更新瞬间「${updated.title}」`;
            hooks.onCelebrate();
            render();
          } catch (err) {
            editErrEl.textContent = err instanceof Error ? err.message : '保存修改失败';
            editErrEl.hidden = false;
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = '保存修改';
            }
          }
        });
        return;
      }
    }

    // 正在为已有时间线瞬间选择/更换封面
    if (st.canEdit && editingCoverEventId) {
      const targetEv = data.timeline.find((x) => x.id === editingCoverEventId);
      if (!targetEv) {
        editingCoverEventId = null;
      } else {
        host.innerHTML = `<div class="mp-head">
            <button class="sv-btn" type="button" data-tl-cover-back>‹ 返回时间线</button>
            <div class="mp-head__title">${icon('frame', 2)}<h2>为「${esc(targetEv.title)}」选封面</h2></div>
          </div>
          ${errorMsg ? `<div class="sv-auth-err">${esc(errorMsg)}</div>` : ''}
          <div data-tl-edit-cover-picker></div>
          <div class="sv-auth-actions" style="margin-top:14px">
            <button class="sv-btn" type="button" data-tl-cover-back>取消</button>
            <button class="sv-btn sv-btn--primary" type="button" data-tl-cover-save>保存封面</button>
          </div>`;

        const pickerHost = host.querySelector<HTMLElement>('[data-tl-edit-cover-picker]')!;
        activeCoverPicker = mountTimelineCoverPicker({
          host: pickerHost,
          photos: data.photos,
          albums: data.photoAlbums,
          initialUrl: targetEv.coverUrl,
        });

        host.querySelectorAll('[data-tl-cover-back]').forEach((btn) => {
          btn.addEventListener('click', () => {
            editingCoverEventId = null;
            errorMsg = '';
            render();
          });
        });

        host.querySelector<HTMLButtonElement>('[data-tl-cover-save]')?.addEventListener('click', async (ev) => {
          const btn = ev.currentTarget as HTMLButtonElement;
          btn.disabled = true;
          btn.textContent = '保存中…';
          errorMsg = '';
          try {
            const sel = activeCoverPicker?.getSelection();
            let nextCoverUrl: string | null = null;
            if (sel?.mode === 'gallery' && sel.galleryUrl) {
              nextCoverUrl = sel.galleryUrl;
            } else if (sel?.mode === 'upload' && sel.file && sel.file.size > 0) {
              nextCoverUrl = isDemoMode()
                ? URL.createObjectURL(sel.file)
                : (await uploadPhotoFile(sel.file, 'timeline')).publicUrl;
            }

            if (isDemoMode()) {
              data.timeline = data.timeline.map((x) =>
                x.id === targetEv.id ? { ...x, coverUrl: nextCoverUrl ?? undefined } : x
              );
            } else {
              const updated = await dataProvider.updateTimelineEvent(targetEv.id, {
                coverUrl: nextCoverUrl,
              });
              data.timeline = data.timeline.map((x) => (x.id === targetEv.id ? updated : x));
            }
            editingCoverEventId = null;
            notice = nextCoverUrl
              ? `🖼️ 已更新「${targetEv.title}」的封面图片`
              : `已清除「${targetEv.title}」的封面图片`;
            hooks.onCelebrate();
            render();
          } catch (err) {
            errorMsg = err instanceof Error ? err.message : '更新封面失败';
            render();
          }
        });
        return;
      }
    }

    const startYear = SITE_CONFIG.startDate ? parseDate(SITE_CONFIG.startDate).getFullYear() : null;
    const groups = new Map<number, TimelineEvent[]>();
    for (const e of data.timeline) {
      const y = parseDate(e.date).getFullYear();
      groups.set(y, [...(groups.get(y) ?? []), e]);
    }

    const formHtml =
      st.canEdit && showForm
        ? `<form class="mp-inline-form sv-form" data-tl-form>
            <div class="sv-field-row">
              <label class="sv-field">
                <span>瞬间标题 *</span>
                <input type="text" name="title" required placeholder="例如：一起去看海边日落" />
              </label>
              <label class="sv-field">
                <span>日期 *</span>
                <input type="date" name="date" required value="${todayIso()}" />
              </label>
            </div>
            <div class="sv-field-row">
              <label class="sv-field">
                <span>地点</span>
                <input type="text" name="location" placeholder="例如：鹈鹕镇海滩" />
              </label>
              <label class="sv-field">
                <span>标签（空格或逗号分隔）</span>
                <input type="text" name="tags" placeholder="约会 旅行 纪念" />
              </label>
            </div>
            <div class="sv-field">
              <span>封面图片（可选 · 支持从相册选取已上传照片或本地上传）</span>
              <div data-tl-create-cover-picker></div>
            </div>
            <label class="sv-field">
              <span>记录内容（保留换行与空格）</span>
              <textarea name="summary" rows="5" placeholder="写下那天发生的小故事…"></textarea>
            </label>
            <div class="sv-auth-actions">
              <button class="sv-btn" type="button" data-tl-cancel>取消</button>
              <button class="sv-btn sv-btn--primary" type="submit" data-tl-submit>保存瞬间</button>
            </div>
          </form>`
        : '';

    let body = '';
    if (!data.timeline.length) {
      body = emptyState('小路上还没有脚印，去记录你们的第一个瞬间吧', 'sign');
    } else {
      for (const [year, events] of groups) {
        const nth = startYear ? year - startYear + 1 : null;
        body += `<div class="mp-year-bar"><span>${nth && nth > 0 ? `第 ${nth} 年` : year}</span><small>${year}</small></div>`;
        body += `<div class="mp-tl-list">${events
          .map((e) => {
            const d = parseDate(e.date);
            return `<article class="mp-tl-card">
              <div class="mp-tl-card__icon">${icon(SEASON_ICON[seasonOf(d)], 2)}</div>
              <div class="mp-tl-card__body">
                <div class="mp-tl-card__date">
                  <span>${esc(formatValleyDate(e.date))} · ${d.getFullYear()}</span>
                  ${
                    st.canEdit
                      ? `<span class="mp-tl-card__ops">
                          <button class="sv-btn sv-btn--sm" type="button" data-tl-edit="${esc(e.id)}">编辑</button>
                          <button class="sv-btn sv-btn--sm" type="button" data-tl-edit-cover="${esc(e.id)}">${e.coverUrl ? '换封面' : '选封面'}</button>
                          <button class="sv-btn sv-btn--danger sv-delete-btn" type="button" data-tl-del="${esc(e.id)}">删除</button>
                        </span>`
                      : ''
                  }
                </div>
                <h3>${esc(e.title)}</h3>
                ${e.coverUrl ? `<img class="mp-tl-card__cover" src="${esc(e.coverUrl)}" alt="${esc(e.title)}" loading="lazy" />` : ''}
                ${e.summary ? `<p>${esc(e.summary)}</p>` : ''}
                <div class="meta">
                  ${e.location ? `<span>${icon('pin', 1)}${esc(e.location)}</span>` : ''}
                  ${(e.tags ?? []).map((t) => `<span class="sv-chip">${esc(t)}</span>`).join('')}
                </div>
              </div>
            </article>`;
          })
          .join('')}</div>`;
      }
    }

    const actionHtml = st.canEdit
      ? `<button class="sv-btn sv-btn--primary mp-head__link" type="button" data-tl-toggle>${showForm ? '收起表单' : '+ 记录瞬间'}</button>`
      : '';

    host.innerHTML = `${panelHeader('爷爷的神龛 · 我们的时间线', 'sign', { route: '/timeline', actionHtml })}
      ${notice ? `<div class="mp-toast">${esc(notice)}</div>` : ''}
      ${errorMsg ? `<div class="sv-auth-err">${esc(errorMsg)}</div>` : ''}
      ${formHtml}
      ${body}`;

    if (st.canEdit && showForm) {
      const pickerHost = host.querySelector<HTMLElement>('[data-tl-create-cover-picker]');
      if (pickerHost) {
        activeCoverPicker = mountTimelineCoverPicker({
          host: pickerHost,
          photos: data.photos,
          albums: data.photoAlbums,
        });
      }
    }

    host.querySelector('[data-tl-toggle]')?.addEventListener('click', () => {
      showForm = !showForm;
      notice = '';
      errorMsg = '';
      render();
    });
    host.querySelector('[data-tl-cancel]')?.addEventListener('click', () => {
      showForm = false;
      render();
    });

    const form = host.querySelector<HTMLFormElement>('[data-tl-form]');
    form?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const title = String(fd.get('title') ?? '').trim();
      const date = String(fd.get('date') ?? '').trim();
      const location = String(fd.get('location') ?? '').trim() || undefined;
      const summary = normalizeMultilineText(fd.get('summary')) ?? undefined;
      const tags = parseTags(String(fd.get('tags') ?? ''));
      if (!title || !date) return;

      const submitBtn = form.querySelector<HTMLButtonElement>('[data-tl-submit]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '保存中…';
      }
      errorMsg = '';

      try {
        const sel = activeCoverPicker?.getSelection();
        let coverUrl: string | undefined;
        if (sel?.mode === 'gallery' && sel.galleryUrl) {
          coverUrl = sel.galleryUrl;
        } else if (sel?.mode === 'upload' && sel.file && sel.file.size > 0) {
          if (isDemoMode()) {
            coverUrl = URL.createObjectURL(sel.file);
          } else {
            const uploaded = await uploadPhotoFile(sel.file, 'timeline');
            coverUrl = uploaded.publicUrl;
          }
        }

        if (isDemoMode()) {
          const created: TimelineEvent = {
            id: `demo-tl-${Date.now()}`,
            title,
            date,
            location,
            summary,
            tags: tags.length ? tags : undefined,
            coverUrl,
            createdAt: new Date().toISOString(),
          };
          data.timeline = sortTimeline([created, ...data.timeline]);
        } else {
          const created = await dataProvider.createTimelineEvent({
            title,
            date,
            location,
            summary,
            tags: tags.length ? tags : undefined,
            coverUrl,
          });
          data.timeline = sortTimeline([created, ...data.timeline]);
        }
        showForm = false;
        notice = `✨ 已记录新瞬间「${title}」`;
        hooks.onCelebrate();
        render();
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : '保存瞬间失败';
        render();
      }
    });

    host.querySelectorAll<HTMLButtonElement>('[data-tl-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        showForm = false;
        editingCoverEventId = null;
        editingEventId = btn.dataset.tlEdit ?? null;
        notice = '';
        errorMsg = '';
        host.scrollTop = 0;
        render();
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-tl-edit-cover]').forEach((btn) => {
      btn.addEventListener('click', () => {
        showForm = false;
        editingEventId = null;
        editingCoverEventId = btn.dataset.tlEditCover ?? null;
        notice = '';
        errorMsg = '';
        host.scrollTop = 0;
        render();
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-tl-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.tlDel!;
        if (!window.confirm('确定要删除这条时间线记录吗？')) return;
        btn.disabled = true;
        try {
          if (!isDemoMode()) await dataProvider.deleteTimelineEvent(id);
          data.timeline = data.timeline.filter((x) => x.id !== id);
          notice = '已删除该条时间线记录';
          render();
        } catch (err) {
          errorMsg = err instanceof Error ? err.message : '删除失败';
          render();
        }
      });
    });
  };

  render();
}

/* ==========================================================================
   3. 书香花园 · 日记信箱（支持登录后写信与删除）
   ========================================================================== */

function openDiaryPanel(data: FarmDataCache, hooks: PanelHooks, opts: { startCompose?: boolean } = {}) {
  let activeAuthor = 'ALL';
  let activeLetter: DiaryEntry | null = null;
  let showCompose = Boolean(opts.startCompose);
  let notice = '';
  let errorMsg = '';

  const dialog = openModal('', { wide: true });
  bindDialogLifecycle(dialog, '书香花园 · 日记信箱', hooks);

  const render = () => {
    const host = dialog.querySelector<HTMLElement>('.sv-modal__body')!;
    const st = getAuthState();

    if (activeLetter) {
      const entry = activeLetter;
      const mood = moodIcon(entry.mood);
      dialog.dataset.variant = 'letter';
      host.innerHTML = `<div class="mp-head">
          <button class="sv-btn" type="button" data-diary-back>‹ 返回信箱</button>
          <div class="mp-head__actions">
            ${st.canEdit ? `<button class="sv-btn sv-btn--danger mp-head__link" type="button" data-diary-del>删除这封信</button>` : ''}
            <a class="sv-btn mp-head__link" href="${withBase('/diary')}#${esc(entry.id)}">全屏阅读 ↗</a>
          </div>
        </div>
        ${errorMsg ? `<div class="sv-auth-err">${esc(errorMsg)}</div>` : ''}
        <article class="letter-full">
          <header class="letter-full__head">
            <div class="letter-full__meta">
              <span>${icon('calendar', 1)} ${esc(formatDate(entry.date))}（${esc(formatValleyDate(entry.date))}）</span>
              ${entry.mood ? `<span class="sv-chip sv-chip--red">${mood ? icon(mood, 1) : ''} ${esc(entry.mood)}</span>` : ''}
            </div>
            <h2 class="letter-full__title">${esc(entry.title)}</h2>
          </header>
          <div class="letter-full__body">${paragraphs(entry.content)}</div>
          <footer class="letter-full__foot">
            ${entry.tags?.length ? `<div class="chips">${entry.tags.map((t) => `<span class="sv-chip">${esc(t)}</span>`).join('')}</div>` : '<span></span>'}
            <div class="letter-full__sign">${icon('heart', 1)}<span>${entry.author ? `来自 ${esc(entry.author)}` : '寄给最爱的你'}</span></div>
          </footer>
        </article>`;
      host.querySelector('[data-diary-back]')?.addEventListener('click', () => {
        activeLetter = null;
        errorMsg = '';
        render();
      });
      host.querySelector<HTMLButtonElement>('[data-diary-del]')?.addEventListener('click', async (ev) => {
        if (!window.confirm(`确定要删除信件《${entry.title}》吗？`)) return;
        const btn = ev.currentTarget as HTMLButtonElement;
        btn.disabled = true;
        try {
          if (!isDemoMode()) await dataProvider.deleteDiaryEntry(entry.id);
          data.diary = data.diary.filter((x) => x.id !== entry.id);
          activeLetter = null;
          notice = '已删除该封信件';
          render();
        } catch (err) {
          errorMsg = err instanceof Error ? err.message : '删除失败';
          render();
        }
      });
      return;
    }

    dialog.dataset.variant = 'panel';
    const defaultAuthor = st.member?.displayName ?? st.profiles[st.activeSlot].displayName;
    const composeHtml =
      st.canEdit && showCompose
        ? `<form class="mp-inline-form sv-form" data-diary-form>
            <div class="sv-field-row">
              <label class="sv-field">
                <span>信件标题 *</span>
                <input type="text" name="title" required placeholder="例如：今天想对你说的话" />
              </label>
              <label class="sv-field">
                <span>日期 *</span>
                <input type="date" name="date" required value="${todayIso()}" />
              </label>
            </div>
            <div class="sv-field-row">
              <label class="sv-field">
                <span>署名人</span>
                <input type="text" name="author" value="${esc(defaultAuthor)}" />
              </label>
              <label class="sv-field">
                <span>今日心情</span>
                <select name="mood">
                  <option value="开心">开心</option>
                  <option value="心动">心动</option>
                  <option value="想念">想念</option>
                  <option value="温柔">温柔</option>
                  <option value="晴朗">晴朗</option>
                  <option value="小雨">小雨</option>
                </select>
              </label>
            </div>
            <label class="sv-field">
              <span>标签（空格或逗号分隔）</span>
              <input type="text" name="tags" placeholder="日常 碎碎念 情书" />
            </label>
            <label class="sv-field">
              <span>正文 *</span>
              <textarea name="content" required placeholder="写一封寄给 TA 的信…"></textarea>
            </label>
            <div class="sv-auth-actions">
              <button class="sv-btn" type="button" data-diary-cancel>取消</button>
              <button class="sv-btn sv-btn--primary" type="submit" data-diary-submit>投递进信箱</button>
            </div>
          </form>`
        : '';

    const authors = Array.from(new Set(data.diary.map((e) => e.author).filter(Boolean))) as string[];
    const list =
      activeAuthor === 'ALL' ? data.diary : data.diary.filter((e) => e.author === activeAuthor);

    const filterHtml =
      authors.length > 1
        ? `<div class="mp-filters">${[
            { key: 'ALL', label: `全部 (${data.diary.length})` },
            ...authors.map((a) => ({ key: a, label: `${a} (${data.diary.filter((e) => e.author === a).length})` })),
          ]
            .map(
              (b) =>
                `<button class="sv-btn" type="button" data-author="${esc(b.key)}" aria-pressed="${
                  activeAuthor === b.key
                }">${esc(b.label)}</button>`
            )
            .join('')}</div>`
        : '';

    const gridHtml = list.length
      ? `<div class="mp-diary-grid">${list
          .map((d) => {
            const mood = moodIcon(d.mood);
            const excerpt = d.content.replace(/\s+/g, ' ').slice(0, 68);
            return `<button class="mp-envelope" type="button" data-open-letter="${esc(d.id)}">
              <div class="mp-envelope__top">
                <span class="mp-date-tag">${esc(formatValleyDate(d.date))}</span>
                <span>${icon(mood ?? 'letter', 2)}</span>
              </div>
              <h3>${esc(d.title)}</h3>
              <p>${esc(excerpt)}${d.content.length > 68 ? '…' : ''}</p>
              <div class="mp-envelope__foot">
                <span>${d.mood ? `<span class="sv-chip sv-chip--red">${esc(d.mood)}</span>` : ''}</span>
                <span class="mp-author">${d.author ? `—— ${esc(d.author)}` : '拆开阅读 ›'}</span>
              </div>
            </button>`;
          })
          .join('')}</div>`
      : emptyState('信箱里暂时还没有信', 'letter');

    const actionHtml = st.canEdit
      ? `<button class="sv-btn sv-btn--primary mp-head__link" type="button" data-diary-toggle>${showCompose ? '收起信纸' : '+ 写一封信'}</button>`
      : '';

    host.innerHTML = `${panelHeader('书香花园 · 日记信箱', 'letter', { route: '/diary', actionHtml })}
      ${notice ? `<div class="mp-toast">${esc(notice)}</div>` : ''}
      ${errorMsg ? `<div class="sv-auth-err">${esc(errorMsg)}</div>` : ''}
      ${composeHtml}
      ${filterHtml}
      ${gridHtml}`;

    host.querySelector('[data-diary-toggle]')?.addEventListener('click', () => {
      showCompose = !showCompose;
      notice = '';
      errorMsg = '';
      render();
    });
    host.querySelector('[data-diary-cancel]')?.addEventListener('click', () => {
      showCompose = false;
      render();
    });

    const form = host.querySelector<HTMLFormElement>('[data-diary-form]');
    form?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const title = String(fd.get('title') ?? '').trim();
      const date = String(fd.get('date') ?? '').trim();
      const author = String(fd.get('author') ?? '').trim() || defaultAuthor;
      const mood = String(fd.get('mood') ?? '').trim() || undefined;
      const content = String(fd.get('content') ?? '').trim();
      const tags = parseTags(String(fd.get('tags') ?? ''));
      if (!title || !date || !content) return;

      const submitBtn = form.querySelector<HTMLButtonElement>('[data-diary-submit]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '投递中…';
      }
      errorMsg = '';

      try {
        if (isDemoMode()) {
          const created: DiaryEntry = {
            id: `demo-diary-${Date.now()}`,
            title,
            date,
            author,
            mood,
            content,
            tags: tags.length ? tags : undefined,
            createdAt: new Date().toISOString(),
          };
          data.diary = sortDiary([created, ...data.diary]);
        } else {
          const created = await dataProvider.createDiaryEntry({
            title,
            date,
            author,
            mood,
            content,
            tags: tags.length ? tags : undefined,
          });
          data.diary = sortDiary([created, ...data.diary]);
        }
        showCompose = false;
        notice = `💌 信件《${title}》已投递进信箱！`;
        hooks.onCelebrate();
        render();
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : '投递失败';
        render();
      }
    });

    host.querySelectorAll<HTMLButtonElement>('[data-author]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeAuthor = btn.dataset.author ?? 'ALL';
        render();
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-open-letter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeLetter = data.diary.find((e) => e.id === btn.dataset.openLetter) ?? null;
        render();
      });
    });
  };

  render();
}

/* ==========================================================================
   4. 玻璃温室 · 相册照片集 & 灯箱（支持照片集管理、照片自由移动、上传与删除）
   ========================================================================== */

function openGalleryPanel(data: FarmDataCache, hooks: PanelHooks) {
  const dialog = openModal('', { wide: true });
  bindDialogLifecycle(dialog, '玻璃温室 · 农场照片墙', hooks);

  const host = dialog.querySelector<HTMLElement>('.sv-modal__body')!;
  const controller = mountGalleryController({
    host,
    mode: 'panel',
    store: {
      getPhotos: () => data.photos,
      setPhotos: (next) => {
        data.photos = next;
      },
      getAlbums: () => data.photoAlbums,
      setAlbums: (next) => {
        data.photoAlbums = next;
      },
    },
    headerHtml: ({ canEdit, showUpload, showCreateAlbum, batchMode }) => {
      const actionHtml = canEdit
        ? `<button class="sv-btn sv-btn--primary mp-head__link" type="button" data-gal-toggle-upload>${showUpload ? '收起上传' : '+ 上传照片'}</button>
           <button class="sv-btn mp-head__link" type="button" data-gal-toggle-album>${showCreateAlbum ? '收起表单' : '+ 新建照片集'}</button>
           ${data.photos.length > 0 ? `<button class="sv-btn mp-head__link" type="button" data-gal-toggle-batch aria-pressed="${batchMode}">${batchMode ? '退出移动' : '⇄ 批量移动'}</button>` : ''}`
        : '';
      return panelHeader('玻璃温室 · 农场照片墙', 'frame', { route: '/gallery', actionHtml });
    },
    onCelebrate: hooks.onCelebrate,
  });

  dialog.addEventListener('close', () => controller.destroy(), { once: true });
  controller.render();
}

/* ==========================================================================
   5. 红顶大木屋 · 纪念日日历（支持登录后新增/删除）
   ========================================================================== */

function openAnniversariesPanel(data: FarmDataCache, hooks: PanelHooks) {
  const today = startOfToday();
  let viewYear = today.getFullYear();
  let viewMonth = today.getMonth();
  let selectedDay: number | null = today.getDate();
  let showForm = false;
  let notice = '';
  let errorMsg = '';

  const iconFor = (title: string, kind: 'custom' | 'auto'): IconName => {
    if (title.includes('生日')) return 'gift';
    if (title.includes('结婚') || title.includes('求婚')) return 'ring';
    return kind === 'auto' ? 'star' : 'heart';
  };

  const buildMilestones = (): Milestone[] => {
    const list: Milestone[] = [...autoMilestones(SITE_CONFIG.startDate, today)];
    for (const a of data.anniversaries) {
      const next = nextOccurrence(a.date, a.recurring, today);
      if (!next) continue;
      list.push({
        id: a.id,
        title: a.title,
        date: next,
        daysLeft: diffDays(today, next),
        kind: 'custom',
        note: a.note,
      });
    }
    list.sort((a, b) => a.daysLeft - b.daysLeft);
    const seen = new Set<string>();
    return list.filter((m) => {
      const k = `${m.title}-${m.date.toDateString()}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };

  const dialog = openModal('', { wide: true });
  bindDialogLifecycle(dialog, '红顶大木屋 · 纪念日日历', hooks);

  const render = () => {
    const host = dialog.querySelector<HTMLElement>('.sv-modal__body')!;
    const st = getAuthState();
    const milestones = buildMilestones();

    const eventsOn = (y: number, m: number, d: number) => {
      const out: { title: string; icon: IconName; note?: string }[] = [];
      for (const a of data.anniversaries) {
        const ad = parseDate(a.date);
        const hit = a.recurring
          ? ad.getMonth() === m && ad.getDate() === d
          : ad.getFullYear() === y && ad.getMonth() === m && ad.getDate() === d;
        if (hit) out.push({ title: a.title, icon: iconFor(a.title, 'custom'), note: a.note });
      }
      for (const mi of milestones) {
        if (mi.kind === 'auto' && mi.date.getFullYear() === y && mi.date.getMonth() === m && mi.date.getDate() === d) {
          out.push({ title: mi.title, icon: 'star' });
        }
      }
      return out;
    };

    const first = milestones[0];
    const firstDay = new Date(viewYear, viewMonth, 1);
    const season = seasonOf(firstDay);
    const startWk = firstDay.getDay();
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: string[] = [];
    for (let i = 0; i < startWk; i += 1) cells.push('<div class="mp-cal-cell is-empty"></div>');
    for (let d = 1; d <= totalDays; d += 1) {
      const isToday = viewYear === today.getFullYear() && viewMonth === today.getMonth() && d === today.getDate();
      const evs = eventsOn(viewYear, viewMonth, d);
      cells.push(`<button class="mp-cal-cell${isToday ? ' is-today' : ''}${evs.length ? ' has-event' : ''}${
        selectedDay === d ? ' is-selected' : ''
      }" type="button" data-day="${d}">
        <span>${d}</span>
        ${evs.length ? `<span class="mp-cal-icons">${evs.slice(0, 2).map((e) => icon(e.icon, 1)).join('')}</span>` : ''}
      </button>`);
    }

    const selEvents = selectedDay ? eventsOn(viewYear, viewMonth, selectedDay) : [];

    const formHtml =
      st.canEdit && showForm
        ? `<form class="mp-inline-form sv-form" data-anniv-form>
            <div class="sv-field-row">
              <label class="sv-field">
                <span>纪念日名称 *</span>
                <input type="text" name="title" required placeholder="例如：TA 的生日 / 第一次旅行" />
              </label>
              <label class="sv-field">
                <span>日期 *</span>
                <input type="date" name="date" required value="${todayIso()}" />
              </label>
            </div>
            <label class="sv-field">
              <span>备注</span>
              <input type="text" name="note" placeholder="写一句提醒或小计划" />
            </label>
            <label class="sv-check-row">
              <input type="checkbox" name="recurring" checked />
              <span>每年循环纪念</span>
            </label>
            <div class="sv-auth-actions">
              <button class="sv-btn" type="button" data-anniv-cancel>取消</button>
              <button class="sv-btn sv-btn--primary" type="submit" data-anniv-submit>保存纪念日</button>
            </div>
          </form>`
        : '';

    const actionHtml = st.canEdit
      ? `<button class="sv-btn sv-btn--primary mp-head__link" type="button" data-anniv-toggle>${showForm ? '收起表单' : '+ 添加纪念日'}</button>`
      : '';

    host.innerHTML = `${panelHeader('红顶大木屋 · 纪念日日历', 'calendar', { route: '/anniversaries', actionHtml })}
      ${notice ? `<div class="mp-toast">${esc(notice)}</div>` : ''}
      ${errorMsg ? `<div class="sv-auth-err">${esc(errorMsg)}</div>` : ''}
      ${formHtml}
      ${
        first
          ? `<div class="mp-next">
              ${icon(iconFor(first.title, first.kind), 3)}
              <div class="mp-next__info">
                <small>下一个重要日子</small>
                <strong>${esc(first.title)}</strong>
                <span>${esc(formatDate(first.date))} · ${esc(formatValleyDate(first.date))}</span>
              </div>
              <div class="mp-next__days">${first.daysLeft === 0 ? '就是今天！' : `还有 <b>${first.daysLeft}</b> 天`}</div>
            </div>`
          : ''
      }
      <div class="mp-cal-layout">
        <div class="mp-cal">
          <div class="mp-cal__head">
            <button class="sv-btn sv-btn--icon" type="button" data-m-prev>${icon('arrow-left', 2)}</button>
            <strong>${icon(SEASON_ICON[season], 2)} ${viewYear}年${viewMonth + 1}月（${seasonName(season)}）</strong>
            <button class="sv-btn sv-btn--icon" type="button" data-m-next>${icon('arrow-right', 2)}</button>
          </div>
          <div class="mp-cal__wk"><span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span></div>
          <div class="mp-cal__grid">${cells.join('')}</div>
          ${
            selectedDay
              ? `<div class="mp-cal__detail">
                  <strong>${viewMonth + 1}月${selectedDay}日：</strong>
                  ${
                    selEvents.length
                      ? selEvents.map((e) => `<span class="sv-chip sv-chip--red">${esc(e.title)}</span>`).join(' ')
                      : '<span>平淡但温暖的一天</span>'
                  }
                </div>`
              : ''
          }
        </div>
        <div class="mp-upcoming">
          <h3>即将到来</h3>
          <ul>${milestones
            .slice(0, 8)
            .map(
              (m) => `<li>
                ${icon(iconFor(m.title, m.kind), 1)}
                <div class="mp-upcoming__info"><strong>${esc(m.title)}</strong><span>${esc(formatValleyDate(m.date))}</span></div>
                <div class="mp-upcoming__right">
                  <em>${m.daysLeft === 0 ? '今天！' : `${m.daysLeft}天`}</em>
                  ${st.canEdit && m.kind === 'custom' && m.id ? `<button class="sv-btn sv-btn--danger sv-delete-btn" type="button" data-anniv-del="${esc(m.id)}">删</button>` : ''}
                </div>
              </li>`
            )
            .join('')}</ul>
        </div>
      </div>`;

    host.querySelector('[data-anniv-toggle]')?.addEventListener('click', () => {
      showForm = !showForm;
      notice = '';
      errorMsg = '';
      render();
    });
    host.querySelector('[data-anniv-cancel]')?.addEventListener('click', () => {
      showForm = false;
      render();
    });

    const form = host.querySelector<HTMLFormElement>('[data-anniv-form]');
    form?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const title = String(fd.get('title') ?? '').trim();
      const date = String(fd.get('date') ?? '').trim();
      const note = String(fd.get('note') ?? '').trim() || undefined;
      const recurring = fd.get('recurring') === 'on';
      if (!title || !date) return;

      const submitBtn = form.querySelector<HTMLButtonElement>('[data-anniv-submit]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '保存中…';
      }
      errorMsg = '';

      try {
        if (isDemoMode()) {
          data.anniversaries = [
            ...data.anniversaries,
            { id: `demo-anniv-${Date.now()}`, title, date, recurring, note },
          ];
        } else {
          const created = await dataProvider.createAnniversary({ title, date, recurring, note });
          data.anniversaries = [...data.anniversaries, created];
        }
        showForm = false;
        notice = `📅 已添加纪念日「${title}」`;
        hooks.onCelebrate();
        render();
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : '添加纪念日失败';
        render();
      }
    });

    host.querySelectorAll<HTMLButtonElement>('[data-anniv-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.annivDel!;
        if (!window.confirm('确定要删除这个纪念日吗？')) return;
        btn.disabled = true;
        try {
          if (!isDemoMode()) await dataProvider.deleteAnniversary(id);
          data.anniversaries = data.anniversaries.filter((x) => x.id !== id);
          notice = '已删除该纪念日';
          render();
        } catch (err) {
          errorMsg = err instanceof Error ? err.message : '删除失败';
          render();
        }
      });
    });

    host.querySelector('[data-m-prev]')?.addEventListener('click', () => {
      viewMonth -= 1;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear -= 1;
      }
      selectedDay = null;
      render();
    });
    host.querySelector('[data-m-next]')?.addEventListener('click', () => {
      viewMonth += 1;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear += 1;
      }
      selectedDay = null;
      render();
    });
    host.querySelectorAll<HTMLButtonElement>('[data-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedDay = Number(btn.dataset.day);
        render();
      });
    });
  };

  render();
}

/* ==========================================================================
   6. 祝尼魔小屋 · 愿望清单（支持登录后新增 / 勾选 / 删除）
   ========================================================================== */

function openWishlistPanel(data: FarmDataCache, hooks: PanelHooks) {
  let filter: 'all' | 'todo' | 'done' = 'all';
  let showForm = false;
  let notice = '';
  let errorMsg = '';

  const dialog = openModal('', { wide: true });
  bindDialogLifecycle(dialog, '祝尼魔小屋 · 愿望清单', hooks);

  const render = () => {
    const host = dialog.querySelector<HTMLElement>('.sv-modal__body')!;
    const st = getAuthState();
    const total = data.wishlist.length;
    const done = data.wishlist.filter((w) => w.completed).length;
    const pct = total ? Math.round((done / total) * 100) : 0;

    const visible = data.wishlist
      .filter((w) => (filter === 'todo' ? !w.completed : filter === 'done' ? w.completed : true))
      .sort((a, b) => Number(a.completed) - Number(b.completed));

    const formHtml =
      st.canEdit && showForm
        ? `<form class="mp-inline-form sv-form" data-wish-form>
            <label class="sv-field">
              <span>新愿望 *</span>
              <input type="text" name="title" required placeholder="例如：一起去看一次雪山日出" />
            </label>
            <label class="sv-field">
              <span>小备注</span>
              <input type="text" name="note" placeholder="想和 TA 怎么实现它…" />
            </label>
            <div class="sv-auth-actions">
              <button class="sv-btn" type="button" data-wish-cancel>取消</button>
              <button class="sv-btn sv-btn--primary" type="submit" data-wish-submit>写进收集包</button>
            </div>
          </form>`
        : '';

    const actionHtml = st.canEdit
      ? `<button class="sv-btn sv-btn--primary mp-head__link" type="button" data-wish-toggle>${showForm ? '收起表单' : '+ 许下愿望'}</button>`
      : `<button class="sv-btn mp-head__link" type="button" data-wish-login>登录后操作</button>`;

    host.innerHTML = `${panelHeader('祝尼魔小屋 · 愿望收集包', 'scroll', { route: '/wishlist', actionHtml })}
      <div class="mp-bundle">
        <div class="mp-bundle__row">
          <span>${icon(done === total && total > 0 ? 'star' : 'scroll', 2)} 已点亮 <b>${done} / ${total}</b> 个愿望</span>
          <strong>${pct}%</strong>
        </div>
        <div class="mp-bundle__bar"><div style="width:${pct}%"></div></div>
      </div>
      ${formHtml}
      <div class="mp-filters">
        <button class="sv-btn" type="button" data-wf="all" aria-pressed="${filter === 'all'}">全部</button>
        <button class="sv-btn" type="button" data-wf="todo" aria-pressed="${filter === 'todo'}">进行中</button>
        <button class="sv-btn" type="button" data-wf="done" aria-pressed="${filter === 'done'}">已实现</button>
      </div>
      ${notice ? `<div class="mp-toast">${esc(notice)}</div>` : ''}
      ${errorMsg ? `<div class="sv-auth-err">${esc(errorMsg)}</div>` : ''}
      <div class="mp-wish-list">${
        visible.length
          ? visible
              .map(
                (w) => `<div class="mp-wish${w.completed ? ' is-done' : ''}">
                  <button class="mp-wish__check" type="button" data-wtoggle="${esc(w.id)}" aria-pressed="${w.completed}">
                    ${w.completed ? icon('check', 2) : ''}
                  </button>
                  <div class="mp-wish__body">
                    <strong>${esc(w.title)}</strong>
                    ${w.note ? `<p>${esc(w.note)}</p>` : ''}
                  </div>
                  <div class="mp-wish__actions">
                    <span class="sv-chip ${w.completed ? '' : 'sv-chip--wood'}">${w.completed ? '已达成' : '进行中'}</span>
                    ${st.canEdit ? `<button class="sv-btn sv-btn--danger sv-delete-btn" type="button" data-wdel="${esc(w.id)}">删</button>` : ''}
                  </div>
                </div>`
              )
              .join('')
          : emptyState('这里暂时空空的', 'scroll')
      }</div>`;

    host.querySelector('[data-wish-login]')?.addEventListener('click', () => {
      dialog.close();
      openAuthModal();
    });
    host.querySelector('[data-wish-toggle]')?.addEventListener('click', () => {
      showForm = !showForm;
      notice = '';
      errorMsg = '';
      render();
    });
    host.querySelector('[data-wish-cancel]')?.addEventListener('click', () => {
      showForm = false;
      render();
    });

    const form = host.querySelector<HTMLFormElement>('[data-wish-form]');
    form?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const title = String(fd.get('title') ?? '').trim();
      const note = String(fd.get('note') ?? '').trim() || undefined;
      if (!title) return;

      const submitBtn = form.querySelector<HTMLButtonElement>('[data-wish-submit]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '添加中…';
      }
      errorMsg = '';
      try {
        if (isDemoMode()) {
          data.wishlist = [
            { id: `demo-wish-${Date.now()}`, title, completed: false, note, createdAt: new Date().toISOString() },
            ...data.wishlist,
          ];
        } else {
          const created = await dataProvider.createWishlistItem({ title, completed: false, note });
          data.wishlist = [created, ...data.wishlist];
        }
        showForm = false;
        notice = `🌟 新愿望「${title}」已放进愿望收集包！`;
        hooks.onCelebrate();
        render();
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : '添加愿望失败';
        render();
      }
    });

    host.querySelectorAll<HTMLButtonElement>('[data-wf]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filter = (btn.dataset.wf as 'all' | 'todo' | 'done') ?? 'all';
        render();
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-wtoggle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.wtoggle!;
        const item = data.wishlist.find((w) => w.id === id);
        if (!item) return;
        const nextVal = !item.completed;

        if (isDemoMode()) {
          item.completed = nextVal;
          item.completedAt = nextVal ? new Date().toISOString() : undefined;
          notice = nextVal ? `✨ 示例预览：祝尼魔帮你点亮了「${item.title}」！` : `已恢复「${item.title}」为进行中`;
          if (nextVal) hooks.onCelebrate();
          render();
          return;
        }

        if (!st.canEdit) {
          dialog.close();
          openAuthModal();
          return;
        }

        btn.disabled = true;
        try {
          const updated = await dataProvider.toggleWishlistItem(id, nextVal);
          const idx = data.wishlist.findIndex((w) => w.id === id);
          if (idx >= 0) data.wishlist[idx] = updated;
          notice = nextVal ? `✨ 愿望「${updated.title}」已达成！` : `已更新状态`;
          if (nextVal) hooks.onCelebrate();
          render();
        } catch {
          btn.disabled = false;
          errorMsg = '需要登录恋人账号后才能修改愿望状态哦～';
          render();
        }
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-wdel]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.wdel!;
        if (!window.confirm('确定要删除这条愿望吗？')) return;
        btn.disabled = true;
        try {
          if (!isDemoMode()) await dataProvider.deleteWishlistItem(id);
          data.wishlist = data.wishlist.filter((w) => w.id !== id);
          notice = '已删除该条愿望';
          render();
        } catch (err) {
          errorMsg = err instanceof Error ? err.message : '删除失败';
          render();
        }
      });
    });
  };

  render();
}

/* ==========================================================================
   统一入口（6 大农场功能建筑 + 农舍快捷装扮入口）
   ========================================================================== */

export async function openHomeCustomizerModal(hooks: PanelHooks) {
  const data = await loadAllFarmData();
  openHomePanel(data, hooks, { openCustomizer: true });
}

export async function openLandmarkModal(landmark: Landmark, hooks: PanelHooks) {
  const data = await loadAllFarmData();
  switch (landmark.id) {
    case 'home':
      openHomePanel(data, hooks);
      break;
    case 'timeline':
      openTimelinePanel(data, hooks);
      break;
    case 'diary':
      openDiaryPanel(data, hooks);
      break;
    case 'gallery':
      openGalleryPanel(data, hooks);
      break;
    case 'anniversaries':
      openAnniversariesPanel(data, hooks);
      break;
    case 'wishlist':
      openWishlistPanel(data, hooks);
      break;
  }
}
