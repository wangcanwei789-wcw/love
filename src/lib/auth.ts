/**
 * 全局双人登录态与角色资料管理器：
 *  - 统一同步 Supabase Auth 登录态 + couple_members 白名单校验 + 公开双角色资料 (p1 / p2)
 *  - 支持演示模式 (?demo 或未配置 Supabase) 下本地切换角色体验双人交互
 *  - 提供星露谷木框风格的登录/账号管理弹窗与快捷入口按钮挂载器
 */
import type { User } from '@supabase/supabase-js';
import { defaultCharacterProfiles, otherSlot, parseAvatarConfig } from '@/lib/character-presets';
import { isDemoMode } from '@/lib/data';
import {
  getCoupleMemberProfile,
  getCurrentUser,
  isSupabaseConfigured,
  listCharacterProfiles,
  onAuthStateChange,
  signInWithPassword,
  signOut,
  updateMyCoupleProfile,
} from '@/lib/supabase';
import { esc, icon, openModal } from '@/lib/ui';
import type { CharacterAppearance, CharacterProfile, CharacterSlot, CoupleMember } from '@/types/love';

export type AuthStatus = 'loading' | 'guest' | 'member' | 'unauthorized';

export interface AuthState {
  status: AuthStatus;
  isDemo: boolean;
  user: User | null;
  member: CoupleMember | null;
  profiles: Record<CharacterSlot, CharacterProfile>;
  /** 当前受控角色槽位：已登录时强制绑定自身槽位；未登录时允许切换预览 */
  activeSlot: CharacterSlot;
  canEdit: boolean;
}

const DEMO_SLOT_KEY = 'love-demo-active-slot';
const DEMO_PROFILES_KEY = 'love-demo-profiles-v1';

type Listener = (state: AuthState) => void;
const listeners = new Set<Listener>();

function loadDemoProfiles(): Record<CharacterSlot, CharacterProfile> {
  const base = defaultCharacterProfiles();
  try {
    const raw = localStorage.getItem(DEMO_PROFILES_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Record<CharacterSlot, CharacterProfile>>;
    if (parsed.p1) {
      base.p1 = { ...base.p1, ...parsed.p1, slot: 'p1', avatar: parseAvatarConfig(parsed.p1.avatar, 'p1') };
    }
    if (parsed.p2) {
      base.p2 = { ...base.p2, ...parsed.p2, slot: 'p2', avatar: parseAvatarConfig(parsed.p2.avatar, 'p2') };
    }
  } catch {
    /* ignore */
  }
  return base;
}

function saveDemoProfiles(profiles: Record<CharacterSlot, CharacterProfile>): void {
  try {
    localStorage.setItem(DEMO_PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    /* ignore */
  }
}

function loadSavedGuestSlot(): CharacterSlot {
  try {
    return localStorage.getItem(DEMO_SLOT_KEY) === 'p2' ? 'p2' : 'p1';
  } catch {
    return 'p1';
  }
}

let state: AuthState = {
  status: 'loading',
  isDemo: isDemoMode(),
  user: null,
  member: null,
  profiles: defaultCharacterProfiles(),
  activeSlot: loadSavedGuestSlot(),
  canEdit: false,
};

let initialized = false;
let initPromise: Promise<AuthState> | null = null;

function emit() {
  for (const fn of listeners) {
    try {
      fn(state);
    } catch (err) {
      console.error('[auth] listener error', err);
    }
  }
}

function setState(patch: Partial<AuthState>) {
  state = { ...state, ...patch };
  emit();
}

export function getAuthState(): AuthState {
  return state;
}

export function subscribeAuth(listener: Listener): () => void {
  listeners.add(listener);
  listener(state);
  return () => {
    listeners.delete(listener);
  };
}

export async function refreshAuth(): Promise<AuthState> {
  const demo = isDemoMode();
  if (demo || !isSupabaseConfigured()) {
    const demoProfiles = loadDemoProfiles();
    const slot = loadSavedGuestSlot();
    setState({
      status: 'member',
      isDemo: true,
      user: null,
      member: {
        userId: `demo-${slot}`,
        slot,
        displayName: demoProfiles[slot].displayName,
        avatar: demoProfiles[slot].avatar,
        createdAt: new Date().toISOString(),
      },
      profiles: demoProfiles,
      activeSlot: slot,
      canEdit: true,
    });
    return state;
  }

  const [profiles, user] = await Promise.all([listCharacterProfiles(), getCurrentUser()]);
  if (!user) {
    setState({
      status: 'guest',
      isDemo: false,
      user: null,
      member: null,
      profiles,
      activeSlot: loadSavedGuestSlot(),
      canEdit: false,
    });
    return state;
  }

  const member = await getCoupleMemberProfile();
  if (!member) {
    setState({
      status: 'unauthorized',
      isDemo: false,
      user,
      member: null,
      profiles,
      activeSlot: loadSavedGuestSlot(),
      canEdit: false,
    });
    return state;
  }

  // 以最新 member 信息覆盖本地对应槽位资料
  profiles[member.slot] = {
    slot: member.slot,
    displayName: member.displayName,
    avatar: member.avatar,
    updatedAt: member.updatedAt,
  };

  setState({
    status: 'member',
    isDemo: false,
    user,
    member,
    profiles,
    activeSlot: member.slot,
    canEdit: true,
  });
  return state;
}

export function initAuth(): Promise<AuthState> {
  if (!initialized) {
    initialized = true;
    if (!isDemoMode() && isSupabaseConfigured()) {
      onAuthStateChange((_event, _session) => {
        void refreshAuth();
      });
    }
    initPromise = refreshAuth();
  }
  return initPromise ?? Promise.resolve(state);
}

/** 访客或演示模式切换当前操控视角（已登录真实账号时锁定为本人槽位） */
export function switchLocalSlot(slot: CharacterSlot): void {
  if (!state.isDemo && state.status === 'member' && state.member) {
    return;
  }
  try {
    localStorage.setItem(DEMO_SLOT_KEY, slot);
  } catch {
    /* ignore */
  }
  if (state.isDemo) {
    const prof = state.profiles[slot];
    setState({
      activeSlot: slot,
      member: {
        userId: `demo-${slot}`,
        slot,
        displayName: prof.displayName,
        avatar: prof.avatar,
        createdAt: new Date().toISOString(),
      },
    });
  } else {
    setState({ activeSlot: slot });
  }
}

export async function loginMember(email: string, password: string): Promise<AuthState> {
  await signInWithPassword(email.trim(), password);
  return refreshAuth();
}

export async function logoutMember(): Promise<AuthState> {
  if (state.isDemo) return state;
  await signOut();
  return refreshAuth();
}

export async function saveMyProfile(patch: {
  displayName?: string;
  avatar?: CharacterAppearance;
}): Promise<AuthState> {
  if (!state.canEdit || !state.member) {
    throw new Error('请先登录后再修改资料');
  }

  if (state.isDemo) {
    const slot = state.member.slot;
    const nextProfiles: Record<CharacterSlot, CharacterProfile> = {
      p1: { ...state.profiles.p1 },
      p2: { ...state.profiles.p2 },
    };
    nextProfiles[slot] = {
      slot,
      displayName: patch.displayName?.trim() || nextProfiles[slot].displayName,
      avatar: patch.avatar ?? nextProfiles[slot].avatar,
      updatedAt: new Date().toISOString(),
    };
    saveDemoProfiles(nextProfiles);
    setState({
      profiles: nextProfiles,
      member: {
        ...state.member,
        displayName: nextProfiles[slot].displayName,
        avatar: nextProfiles[slot].avatar,
        updatedAt: nextProfiles[slot].updatedAt,
      },
    });
    return state;
  }

  const updated = await updateMyCoupleProfile(patch);
  const nextProfiles: Record<CharacterSlot, CharacterProfile> = {
    p1: { ...state.profiles.p1 },
    p2: { ...state.profiles.p2 },
  };
  nextProfiles[updated.slot] = {
    slot: updated.slot,
    displayName: updated.displayName,
    avatar: updated.avatar,
    updatedAt: updated.updatedAt,
  };
  setState({
    member: updated,
    profiles: nextProfiles,
    activeSlot: updated.slot,
  });
  return state;
}

/* ==========================================================================
   星露谷木框风格登录 / 账号切换弹窗
   ========================================================================== */

function friendlyAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/invalid login credentials/i.test(msg)) return '邮箱或密码不正确，请检查后再试';
  if (/email not confirmed/i.test(msg)) return '该邮箱尚未完成验证，请在 Supabase 后台确认用户状态';
  if (/network|fetch/i.test(msg)) return '网络连接异常，请稍后再试';
  return msg || '登录失败，请重试';
}

export function openAuthModal(opts: { onEditProfile?: () => void } = {}): void {
  const dialog = openModal('', { wide: false });

  const render = (errorMsg = '', infoMsg = '') => {
    const host = dialog.querySelector<HTMLElement>('.sv-modal__body')!;
    const st = getAuthState();
    const p1Name = st.profiles.p1.displayName;
    const p2Name = st.profiles.p2.displayName;

    if (st.isDemo) {
      host.innerHTML = `<div class="mp-head">
          <div class="mp-head__title">${icon('heart', 2)}<h2>演示模式 · 双人角色体验</h2></div>
        </div>
        <div class="sv-auth-box">
          <p class="sv-auth-hint">当前处于示例数据模式，你可以随时切换操控两位角色体验双人农场与互动：</p>
          <div class="sv-auth-slots">
            <button class="sv-btn" type="button" data-demo-slot="p1" aria-pressed="${st.activeSlot === 'p1'}">
              ${icon('star', 1)} 角色 1 · ${esc(p1Name)}
            </button>
            <button class="sv-btn" type="button" data-demo-slot="p2" aria-pressed="${st.activeSlot === 'p2'}">
              ${icon('heart', 1)} 角色 2 · ${esc(p2Name)}
            </button>
          </div>
          ${
            opts.onEditProfile
              ? `<div class="sv-auth-actions"><button class="sv-btn sv-btn--primary" type="button" data-go-profile>去农舍装扮角色</button></div>`
              : ''
          }
        </div>`;

      host.querySelectorAll<HTMLButtonElement>('[data-demo-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          switchLocalSlot(btn.dataset.demoSlot === 'p2' ? 'p2' : 'p1');
          render('', '已切换当前操控角色！');
        });
      });
      host.querySelector('[data-go-profile]')?.addEventListener('click', () => {
        dialog.close();
        opts.onEditProfile?.();
      });
      return;
    }

    if (st.status === 'member' && st.member) {
      const partner = st.profiles[otherSlot(st.member.slot)];
      host.innerHTML = `<div class="mp-head">
          <div class="mp-head__title">${icon('heart', 2)}<h2>恋人通行证 · 已登录</h2></div>
        </div>
        <div class="sv-auth-box">
          <div class="sv-auth-card">
            <div class="sv-auth-card__row">
              <span>当前身份</span>
              <strong>${esc(st.member.displayName)}（${st.member.slot === 'p1' ? '角色 1' : '角色 2'}）</strong>
            </div>
            <div class="sv-auth-card__row">
              <span>登录邮箱</span>
              <span>${esc(st.user?.email ?? '')}</span>
            </div>
            <div class="sv-auth-card__row">
              <span>另一半</span>
              <span>${esc(partner.displayName)}（${partner.slot === 'p1' ? '角色 1' : '角色 2'}）</span>
            </div>
          </div>
          <p class="sv-auth-hint">你已解锁全部操作权限：写日记、上传照片、记录时间线、管理纪念日与愿望清单，并自动操控你的专属像素角色。</p>
          ${infoMsg ? `<div class="mp-toast">${esc(infoMsg)}</div>` : ''}
          ${errorMsg ? `<div class="sv-auth-err">${esc(errorMsg)}</div>` : ''}
          <div class="sv-auth-actions">
            ${
              opts.onEditProfile
                ? `<button class="sv-btn sv-btn--primary" type="button" data-go-profile>修改昵称与外观</button>`
                : ''
            }
            <button class="sv-btn" type="button" data-logout>退出登录</button>
          </div>
        </div>`;

      host.querySelector('[data-go-profile]')?.addEventListener('click', () => {
        dialog.close();
        opts.onEditProfile?.();
      });
      host.querySelector<HTMLButtonElement>('[data-logout]')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget as HTMLButtonElement;
        btn.disabled = true;
        try {
          await logoutMember();
          render('', '已安全退出登录');
        } catch (err) {
          btn.disabled = false;
          render(friendlyAuthError(err));
        }
      });
      return;
    }

    if (st.status === 'unauthorized' && st.user) {
      host.innerHTML = `<div class="mp-head">
          <div class="mp-head__title">${icon('exclaim', 2)}<h2>账号未在恋人白名单中</h2></div>
        </div>
        <div class="sv-auth-box">
          <p class="sv-auth-hint">已登录邮箱 <b>${esc(st.user.email)}</b>，但该账号尚未绑定到 <code>couple_members</code> 白名单，暂时仅可浏览。</p>
          <div class="sv-auth-actions">
            <button class="sv-btn" type="button" data-logout>切换其他账号</button>
          </div>
        </div>`;
      host.querySelector('[data-logout]')?.addEventListener('click', async () => {
        await logoutMember();
        render();
      });
      return;
    }

    // 访客未登录状态
    host.innerHTML = `<div class="mp-head">
        <div class="mp-head__title">${icon('heart', 2)}<h2>恋人登录 · 解锁双人操作</h2></div>
      </div>
      <form class="sv-auth-form" data-login-form>
        <p class="sv-auth-hint">使用你们各自的邮箱与密码登录：登录后自动操控对应角色（${esc(p1Name)} 或 ${esc(p2Name)}），并解锁写日记、传照片、记时间线与愿望清单操作。</p>
        ${infoMsg ? `<div class="mp-toast">${esc(infoMsg)}</div>` : ''}
        ${errorMsg ? `<div class="sv-auth-err">${esc(errorMsg)}</div>` : ''}
        <label class="sv-field">
          <span>登录邮箱</span>
          <input type="email" name="email" required autocomplete="email" placeholder="请输入你的邮箱" />
        </label>
        <label class="sv-field">
          <span>登录密码</span>
          <input type="password" name="password" required autocomplete="current-password" placeholder="请输入密码" />
        </label>
        <div class="sv-auth-actions">
          <button class="sv-btn sv-btn--primary" type="submit" data-submit>进入心动谷</button>
        </div>
        <div class="sv-auth-guest-switch">
          <span>仅预览体验：</span>
          <button class="sv-btn hud-mini-btn" type="button" data-guest-slot="p1" aria-pressed="${st.activeSlot === 'p1'}">看 ${esc(p1Name)}</button>
          <button class="sv-btn hud-mini-btn" type="button" data-guest-slot="p2" aria-pressed="${st.activeSlot === 'p2'}">看 ${esc(p2Name)}</button>
        </div>
      </form>`;

    host.querySelectorAll<HTMLButtonElement>('[data-guest-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchLocalSlot(btn.dataset.guestSlot === 'p2' ? 'p2' : 'p1');
        render('', '已切换预览视角（登录对应账号即可永久保存操作）');
      });
    });

    const form = host.querySelector<HTMLFormElement>('[data-login-form]');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const email = String(fd.get('email') ?? '');
      const password = String(fd.get('password') ?? '');
      const submitBtn = form.querySelector<HTMLButtonElement>('[data-submit]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '登录中…';
      }
      try {
        const next = await loginMember(email, password);
        if (next.status === 'member') {
          dialog.close();
        } else {
          render();
        }
      } catch (err) {
        render(friendlyAuthError(err));
      }
    });
  };

  render();
}

/** 绑定页面上的登录/身份按钮，自动同步显示文案与点击弹窗 */
export function mountAuthButton(
  btn: HTMLButtonElement | null,
  opts: { onEditProfile?: () => void } = {}
): () => void {
  if (!btn) return () => {};
  const onClick = () => openAuthModal(opts);
  btn.addEventListener('click', onClick);

  const unsub = subscribeAuth((st) => {
    if (st.status === 'loading') {
      btn.innerHTML = `${icon('heart', 1)}<span>连接中…</span>`;
      return;
    }
    if (st.status === 'member' && st.member) {
      const badge = st.isDemo ? `${st.member.displayName} (演示)` : `${st.member.displayName} ✓`;
      btn.innerHTML = `${icon('heart', 1)}<span>${esc(badge)}</span>`;
      btn.classList.add('is-authed');
      btn.title = st.isDemo ? '演示模式：点击切换双人角色' : `已作为 ${st.member.displayName} 登录，点击管理账号`;
    } else if (st.status === 'unauthorized') {
      btn.innerHTML = `${icon('exclaim', 1)}<span>未授权账号</span>`;
      btn.classList.remove('is-authed');
    } else {
      btn.innerHTML = `${icon('heart-empty', 1)}<span>恋人登录</span>`;
      btn.classList.remove('is-authed');
      btn.title = '登录你或 TA 的账号以操控专属角色并记录内容';
    }
  });

  void initAuth();

  return () => {
    btn.removeEventListener('click', onClick);
    unsub();
  };
}
