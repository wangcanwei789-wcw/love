/**
 * 双人实时打字聊天状态与持久化管理：
 *  - 正式模式（已登录恋人白名单）：Supabase `chat_messages` 表持久化 + Realtime Broadcast 毫秒级同步 + 输入状态提示
 *  - 演示模式（?demo 或未配置 Supabase）：localStorage 持久化 + BroadcastChannel 同浏览器双标签页实时互通
 */
import { getAuthState } from '@/lib/auth';
import { isDemoMode } from '@/lib/data';
import { insertChatMessage, isSupabaseConfigured, listChatMessages } from '@/lib/supabase';
import type { ChatMessage } from '@/types/love';

const DEMO_CHAT_KEY = 'love-demo-chat-v1';
const DEMO_CHANNEL_NAME = 'love-valley-demo-chat';
const MAX_LOCAL_MESSAGES = 200;

export interface ChatSnapshot {
  messages: ChatMessage[];
  loading: boolean;
  loaded: boolean;
  partnerTyping: boolean;
  unreadCount: number;
  error: string | null;
}

type ChatListener = (snap: ChatSnapshot) => void;

const listeners = new Set<ChatListener>();
let messages: ChatMessage[] = [];
let loading = false;
let loaded = false;
let loadedAuthKey = '';
let partnerTyping = false;
let typingTimer: number | null = null;
let unreadCount = 0;
let chatOpen = false;
let lastError: string | null = null;
let demoChannel: BroadcastChannel | null = null;
let externalMessageCallback: ((msg: ChatMessage) => void) | null = null;

function snapshot(): ChatSnapshot {
  return {
    messages,
    loading,
    loaded,
    partnerTyping,
    unreadCount,
    error: lastError,
  };
}

function emit() {
  const snap = snapshot();
  for (const fn of listeners) {
    try {
      fn(snap);
    } catch (err) {
      console.error('[chat] listener error', err);
    }
  }
}

function sortAndDedup(list: ChatMessage[]): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const m of list) {
    byId.set(m.id, m);
  }
  return Array.from(byId.values())
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(-MAX_LOCAL_MESSAGES);
}

function readDemoMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(DEMO_CHAT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is ChatMessage =>
        Boolean(x) &&
        typeof x.id === 'string' &&
        (x.senderSlot === 'p1' || x.senderSlot === 'p2') &&
        typeof x.senderName === 'string' &&
        typeof x.content === 'string' &&
        typeof x.createdAt === 'string'
    );
  } catch {
    return [];
  }
}

function writeDemoMessages(list: ChatMessage[]): void {
  try {
    localStorage.setItem(DEMO_CHAT_KEY, JSON.stringify(list.slice(-MAX_LOCAL_MESSAGES)));
  } catch {
    /* ignore */
  }
}

function ensureDemoChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!demoChannel) {
    demoChannel = new BroadcastChannel(DEMO_CHANNEL_NAME);
    demoChannel.onmessage = (ev) => {
      const data = ev.data as { type?: string; message?: ChatMessage; typing?: boolean } | null;
      if (!data) return;
      if (data.type === 'chat' && data.message) {
        receiveIncomingChat(data.message);
        externalMessageCallback?.(data.message);
      } else if (data.type === 'typing') {
        setPartnerTyping(Boolean(data.typing));
      }
    };
  }
  return demoChannel;
}

export function onDemoChatIncoming(cb: (msg: ChatMessage) => void): () => void {
  externalMessageCallback = cb;
  if (isDemoMode() || !isSupabaseConfigured()) {
    ensureDemoChannel();
  }
  return () => {
    if (externalMessageCallback === cb) externalMessageCallback = null;
  };
}

export function getChatSnapshot(): ChatSnapshot {
  return snapshot();
}

export function subscribeChat(listener: ChatListener): () => void {
  listeners.add(listener);
  listener(snapshot());
  return () => {
    listeners.delete(listener);
  };
}

export function setChatOpen(open: boolean): void {
  chatOpen = open;
  if (open && unreadCount > 0) {
    unreadCount = 0;
  }
  emit();
}

export function setPartnerTyping(typing: boolean): void {
  if (typingTimer !== null) {
    window.clearTimeout(typingTimer);
    typingTimer = null;
  }
  partnerTyping = typing;
  if (typing) {
    typingTimer = window.setTimeout(() => {
      typingTimer = null;
      partnerTyping = false;
      emit();
    }, 3500);
  }
  emit();
}

export function receiveIncomingChat(msg: ChatMessage): void {
  const exists = messages.some((m) => m.id === msg.id);
  messages = sortAndDedup([...messages, msg]);
  if (partnerTyping) {
    partnerTyping = false;
    if (typingTimer !== null) {
      window.clearTimeout(typingTimer);
      typingTimer = null;
    }
  }
  if (!exists && !chatOpen) {
    unreadCount += 1;
  }
  if (isDemoMode() || !isSupabaseConfigured()) {
    writeDemoMessages(messages);
  }
  emit();
}

export function resetChatSession(): void {
  messages = [];
  loading = false;
  loaded = false;
  loadedAuthKey = '';
  partnerTyping = false;
  unreadCount = 0;
  lastError = null;
  if (typingTimer !== null) {
    window.clearTimeout(typingTimer);
    typingTimer = null;
  }
  emit();
}

export async function loadChatHistory(force = false): Promise<ChatMessage[]> {
  const st = getAuthState();
  const authKey = st.isDemo
    ? 'demo'
    : st.status === 'member' && st.member
      ? `member:${st.member.userId}`
      : 'guest';

  if (authKey !== loadedAuthKey) {
    messages = [];
    loaded = false;
    loadedAuthKey = authKey;
  }

  if (loaded && !force) return messages;

  if (st.isDemo || !isSupabaseConfigured()) {
    ensureDemoChannel();
    messages = sortAndDedup([...readDemoMessages(), ...messages]);
    loaded = true;
    loading = false;
    lastError = null;
    emit();
    return messages;
  }

  if (!st.canEdit || !st.member) {
    messages = [];
    loaded = true;
    loading = false;
    lastError = null;
    emit();
    return messages;
  }

  loading = true;
  lastError = null;
  emit();

  try {
    const rows = await listChatMessages(100);
    messages = sortAndDedup([...rows, ...messages]);
    loaded = true;
    loading = false;
    emit();
    return messages;
  } catch (err) {
    loading = false;
    lastError = err instanceof Error ? err.message : '聊天记录加载失败';
    emit();
    return messages;
  }
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function sendChatMessage(
  rawContent: string,
  opts: {
    broadcast?: (msg: ChatMessage) => void;
    onSent?: (msg: ChatMessage) => void;
  } = {}
): Promise<ChatMessage> {
  const content = rawContent.trim().slice(0, 500);
  if (!content) {
    throw new Error('请输入想说的话');
  }

  const st = getAuthState();
  if (!st.canEdit || !st.member) {
    throw new Error('请先登录恋人账号后再发送消息');
  }

  const optimistic: ChatMessage = {
    id: makeUuid(),
    senderSlot: st.member.slot,
    senderName: st.member.displayName,
    content,
    createdAt: new Date().toISOString(),
  };

  messages = sortAndDedup([...messages, optimistic]);
  lastError = null;
  emit();

  opts.onSent?.(optimistic);

  if (st.isDemo || !isSupabaseConfigured()) {
    writeDemoMessages(messages);
    ensureDemoChannel()?.postMessage({ type: 'chat', message: optimistic });
    return optimistic;
  }

  // 先实时广播，让对方毫秒级看到
  opts.broadcast?.(optimistic);

  try {
    const saved = await insertChatMessage({
      id: optimistic.id,
      senderSlot: optimistic.senderSlot,
      senderName: optimistic.senderName,
      content: optimistic.content,
    });
    messages = sortAndDedup([...messages.filter((m) => m.id !== optimistic.id), saved]);
    emit();
    return saved;
  } catch (err) {
    messages = messages.filter((m) => m.id !== optimistic.id);
    lastError = err instanceof Error ? err.message : '发送失败，请重试';
    emit();
    throw err;
  }
}

export function broadcastDemoTyping(typing: boolean): void {
  if (isDemoMode() || !isSupabaseConfigured()) {
    ensureDemoChannel()?.postMessage({ type: 'typing', typing });
  }
}
