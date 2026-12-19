/**
 * 双人实时同屏同步模块（基于 Supabase Realtime Presence + Broadcast）：
 *  - 当两位白名单成员同时打开农场时，实时同步坐标、朝向、移动状态、释放小心心与外观更新
 *  - 对方离线或断线时自动回退至本地温柔陪伴漫步模式
 */
import type { RealtimeChannel } from '@supabase/supabase-js';
import { otherSlot } from '@/lib/character-presets';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import type { CharacterSlot, ChatMessage } from '@/types/love';
import type { LocalMovePayload, RemotePartnerPose } from './engine';

export interface PartnerPresenceInfo {
  online: boolean;
  displayName?: string;
  activeLandmark?: string | null;
}

export interface RealtimeSyncHooks {
  mySlot: CharacterSlot;
  myDisplayName: string;
  onPartnerPose: (pose: RemotePartnerPose | null) => void;
  onPartnerHearts: (slot: CharacterSlot) => void;
  onPartnerPresence: (info: PartnerPresenceInfo) => void;
  onPartnerProfileUpdated?: () => void;
  onPartnerChat?: (message: ChatMessage) => void;
  onPartnerTyping?: (typing: boolean) => void;
}

export interface RealtimeSyncController {
  sendMove: (pose: LocalMovePayload) => void;
  sendHearts: (slot: CharacterSlot) => void;
  sendProfileUpdated: (slot: CharacterSlot) => void;
  sendChat: (message: ChatMessage) => void;
  sendTyping: (typing: boolean) => void;
  setActiveLandmark: (label: string | null) => void;
  disconnect: () => void;
}

interface PresenceMeta {
  slot?: CharacterSlot;
  displayName?: string;
  activeLandmark?: string | null;
  onlineAt?: string;
}

export function connectFarmRealtime(hooks: RealtimeSyncHooks): RealtimeSyncController {
  if (!isSupabaseConfigured()) {
    return {
      sendMove() {},
      sendHearts() {},
      sendProfileUpdated() {},
      sendChat() {},
      sendTyping() {},
      setActiveLandmark() {},
      disconnect() {},
    };
  }

  const client = getSupabaseClient();
  const partnerSlot = otherSlot(hooks.mySlot);
  let channel: RealtimeChannel | null = null;
  let subscribed = false;
  let currentLandmark: string | null = null;
  let lastPartnerOnline = false;

  channel = client.channel('farm:love-valley', {
    config: {
      broadcast: { self: false },
      presence: { key: hooks.mySlot },
    },
  });

  channel.on('presence', { event: 'sync' }, () => {
    if (!channel) return;
    const state = channel.presenceState<PresenceMeta>();
    const entries = state[partnerSlot] ?? [];
    const online = entries.length > 0;
    const first = entries[0];
    hooks.onPartnerPresence({
      online,
      displayName: first?.displayName,
      activeLandmark: first?.activeLandmark ?? null,
    });
    if (!online && lastPartnerOnline) {
      hooks.onPartnerPose(null);
    }
    lastPartnerOnline = online;
  });

  channel.on('broadcast', { event: 'move' }, ({ payload }) => {
    if (!payload || payload.slot !== partnerSlot) return;
    hooks.onPartnerPose({
      slot: partnerSlot,
      engine: payload.engine === 'sdv' ? 'sdv' : 'lpc',
      x: Number(payload.x) || 0,
      y: Number(payload.y) || 0,
      nx: Number(payload.nx) || 0.5,
      ny: Number(payload.ny) || 0.5,
      dir: payload.dir === 'up' || payload.dir === 'down' || payload.dir === 'left' || payload.dir === 'right' ? payload.dir : 'down',
      moving: Boolean(payload.moving),
      online: true,
      receivedAt: performance.now(),
    });
  });

  channel.on('broadcast', { event: 'hearts' }, ({ payload }) => {
    if (!payload || payload.slot !== partnerSlot) return;
    hooks.onPartnerHearts(partnerSlot);
  });

  channel.on('broadcast', { event: 'profile_updated' }, ({ payload }) => {
    if (!payload || payload.slot !== partnerSlot) return;
    hooks.onPartnerProfileUpdated?.();
  });

  channel.on('broadcast', { event: 'chat' }, ({ payload }) => {
    if (!payload || payload.senderSlot !== partnerSlot) return;
    const content = typeof payload.content === 'string' ? payload.content.trim() : '';
    if (!content) return;
    hooks.onPartnerChat?.({
      id: typeof payload.id === 'string' && payload.id ? payload.id : `${Date.now()}-${Math.random()}`,
      senderSlot: partnerSlot,
      senderName: typeof payload.senderName === 'string' && payload.senderName ? payload.senderName : 'TA',
      content: content.slice(0, 500),
      createdAt: typeof payload.createdAt === 'string' && payload.createdAt ? payload.createdAt : new Date().toISOString(),
    });
  });

  channel.on('broadcast', { event: 'chat_typing' }, ({ payload }) => {
    if (!payload || payload.slot !== partnerSlot) return;
    hooks.onPartnerTyping?.(Boolean(payload.typing));
  });

  channel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED' && channel) {
      subscribed = true;
      await channel.track({
        slot: hooks.mySlot,
        displayName: hooks.myDisplayName,
        activeLandmark: currentLandmark,
        onlineAt: new Date().toISOString(),
      });
    } else if (status === 'CLOSED' || status === 'TIMED_OUT' || status === 'CHANNEL_ERROR') {
      subscribed = false;
      if (lastPartnerOnline) {
        lastPartnerOnline = false;
        hooks.onPartnerPresence({ online: false });
        hooks.onPartnerPose(null);
      }
    }
  });

  return {
    sendMove(pose) {
      if (!channel || !subscribed) return;
      void channel.send({
        type: 'broadcast',
        event: 'move',
        payload: pose,
      });
    },
    sendHearts(slot) {
      if (!channel || !subscribed) return;
      void channel.send({
        type: 'broadcast',
        event: 'hearts',
        payload: { slot },
      });
    },
    sendProfileUpdated(slot) {
      if (!channel || !subscribed) return;
      void channel.send({
        type: 'broadcast',
        event: 'profile_updated',
        payload: { slot },
      });
    },
    sendChat(message) {
      if (!channel || !subscribed) return;
      void channel.send({
        type: 'broadcast',
        event: 'chat',
        payload: message,
      });
    },
    sendTyping(typing) {
      if (!channel || !subscribed) return;
      void channel.send({
        type: 'broadcast',
        event: 'chat_typing',
        payload: { slot: hooks.mySlot, typing },
      });
    },
    setActiveLandmark(label) {
      currentLandmark = label;
      if (!channel || !subscribed) return;
      void channel.track({
        slot: hooks.mySlot,
        displayName: hooks.myDisplayName,
        activeLandmark: currentLandmark,
        onlineAt: new Date().toISOString(),
      });
    },
    disconnect() {
      subscribed = false;
      lastPartnerOnline = false;
      if (channel) {
        void channel.untrack();
        void client.removeChannel(channel);
        channel = null;
      }
      hooks.onPartnerPresence({ online: false });
      hooks.onPartnerPose(null);
    },
  };
}
