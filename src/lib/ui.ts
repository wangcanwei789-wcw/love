/**
 * 浏览器端通用 UI 小工具：转义、状态提示、弹窗。
 */
import { iconSvg, type IconName } from '@/lib/icons';
import type { DataSource } from '@/lib/data';

export function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 规范化多行文本：统一换行符为 `\n`，完整保留换行、空行、行首缩进与连续空格；
 * 仅当整段内容全为空白字符时返回 null。
 */
export function normalizeMultilineText(value: unknown): string | null {
  const text = String(value ?? '').replace(/\r\n?/g, '\n');
  return text.trim().length > 0 ? text : null;
}

/** 解析空格或中英文逗号分隔的标签输入 */
export function parseTagsInput(raw: string): string[] {
  return raw
    .split(/[,，\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** 纯文本转段落（保留换行） */
export function paragraphs(text: string): string {
  return text
    .split(/\n{2,}|\n/)
    .filter((p) => p.trim())
    .map((p) => `<p>${esc(p)}</p>`)
    .join('');
}

export function icon(name: IconName, scale = 2, className = ''): string {
  return iconSvg(name, { scale, className });
}

export function $(selector: string, root: ParentNode = document): HTMLElement {
  const el = root.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`元素不存在：${selector}`);
  return el;
}

export function emptyState(text: string, iconName: IconName = 'star'): string {
  return `<div class="sv-empty">${icon(iconName, 4)}<p>${esc(text)}</p></div>`;
}

export function errorState(message?: string): string {
  return `<div class="sv-empty sv-empty--error">${icon('exclaim', 4)}<p>糟糕，数据没能从远方运过来……</p>${
    message ? `<small>${esc(message)}</small>` : ''
  }</div>`;
}

/** 在示例模式下显示一张小纸条 */
export function showSourceNotice(source: DataSource): void {
  if (source !== 'demo') return;
  const host = document.querySelector('[data-source-notice]');
  if (!host || host.childElementCount) return;
  host.innerHTML = `<div class="sv-note">${icon('exclaim', 1)}<span>当前展示的是示例数据。配置 Supabase 后会显示你们真实的记录。</span></div>`;
}

let modalEl: HTMLDialogElement | null = null;

/** 打开星露谷风格的弹窗 */
export function openModal(html: string, opts: { wide?: boolean; variant?: 'letter' | 'panel' } = {}): HTMLDialogElement {
  if (!modalEl) {
    modalEl = document.createElement('dialog');
    modalEl.className = 'sv-modal';
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) modalEl?.close();
    });
    document.body.appendChild(modalEl);
  }
  modalEl.classList.toggle('sv-modal--wide', Boolean(opts.wide));
  modalEl.dataset.variant = opts.variant ?? 'panel';
  modalEl.innerHTML = `<div class="sv-modal__body">${html}</div><button class="sv-modal__close" type="button" aria-label="关闭">${icon(
    'close',
    3
  )}</button>`;
  modalEl.querySelector('.sv-modal__close')?.addEventListener('click', () => modalEl?.close());
  if (!modalEl.open) modalEl.showModal();
  return modalEl;
}
