/**
 * 独立全屏子页面（时间线 / 日记 / 相册 / 纪念日 / 愿望清单）的登录后快速新增弹窗：
 * 让双方无论在农场地图内还是在全屏页面都能直接写日记、传照片、记瞬间与许愿望。
 */
import type { NavKey } from '@/config/site';
import { getAuthState, subscribeAuth } from '@/lib/auth';
import { isDemoMode } from '@/lib/data';
import { uploadPhotoFile } from '@/lib/supabase';
import { esc, icon, openModal } from '@/lib/ui';
import { dataProvider } from '@/services';

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseTags(raw: string): string[] {
  return raw
    .split(/[,，\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const LABELS: Partial<Record<NavKey, { btn: string; title: string }>> = {
  timeline: { btn: '+ 记录新瞬间', title: '记录时间线新瞬间' },
  diary: { btn: '+ 写一封新信', title: '写一封寄给 TA 的信' },
  gallery: { btn: '+ 上传新照片', title: '上传照片到相册' },
  anniversaries: { btn: '+ 添加纪念日', title: '添加新纪念日' },
  wishlist: { btn: '+ 许下新愿望', title: '写下新的共同愿望' },
};

function openQuickCreateModal(kind: NavKey) {
  const meta = LABELS[kind];
  if (!meta) return;
  const st = getAuthState();
  const defaultAuthor = st.member?.displayName ?? st.profiles[st.activeSlot].displayName;
  const dialog = openModal('', { wide: false });
  const host = dialog.querySelector<HTMLElement>('.sv-modal__body')!;

  const renderForm = (errorMsg = '') => {
    let fields = '';
    if (kind === 'timeline') {
      fields = `
        <div class="sv-field-row">
          <label class="sv-field"><span>瞬间标题 *</span><input type="text" name="title" required /></label>
          <label class="sv-field"><span>日期 *</span><input type="date" name="date" required value="${todayIso()}" /></label>
        </div>
        <div class="sv-field-row">
          <label class="sv-field"><span>地点</span><input type="text" name="location" /></label>
          <label class="sv-field"><span>标签</span><input type="text" name="tags" placeholder="空格分隔" /></label>
        </div>
        <label class="sv-field"><span>封面图片（可选）</span><input type="file" name="coverFile" accept="image/*" /></label>
        <label class="sv-field"><span>记录内容</span><textarea name="summary"></textarea></label>`;
    } else if (kind === 'diary') {
      fields = `
        <div class="sv-field-row">
          <label class="sv-field"><span>信件标题 *</span><input type="text" name="title" required /></label>
          <label class="sv-field"><span>日期 *</span><input type="date" name="date" required value="${todayIso()}" /></label>
        </div>
        <div class="sv-field-row">
          <label class="sv-field"><span>署名人</span><input type="text" name="author" value="${esc(defaultAuthor)}" /></label>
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
        <label class="sv-field"><span>标签</span><input type="text" name="tags" placeholder="空格分隔" /></label>
        <label class="sv-field"><span>正文 *</span><textarea name="content" required></textarea></label>`;
    } else if (kind === 'gallery') {
      fields = `
        <label class="sv-field"><span>选择本地照片（≤10MB）*</span><input type="file" name="photoFile" accept="image/*" required /></label>
        <div class="sv-field-row">
          <label class="sv-field"><span>配文</span><input type="text" name="caption" /></label>
          <label class="sv-field"><span>拍摄日期</span><input type="date" name="takenAt" value="${todayIso()}" /></label>
        </div>
        <div class="sv-field-row">
          <label class="sv-field"><span>地点</span><input type="text" name="location" /></label>
          <label class="sv-field"><span>相册分组</span><input type="text" name="album" /></label>
        </div>`;
    } else if (kind === 'anniversaries') {
      fields = `
        <div class="sv-field-row">
          <label class="sv-field"><span>纪念日名称 *</span><input type="text" name="title" required /></label>
          <label class="sv-field"><span>日期 *</span><input type="date" name="date" required value="${todayIso()}" /></label>
        </div>
        <label class="sv-field"><span>备注</span><input type="text" name="note" /></label>
        <label class="sv-check-row"><input type="checkbox" name="recurring" checked /><span>每年循环纪念</span></label>`;
    } else if (kind === 'wishlist') {
      fields = `
        <label class="sv-field"><span>新愿望 *</span><input type="text" name="title" required /></label>
        <label class="sv-field"><span>备注</span><input type="text" name="note" /></label>`;
    }

    host.innerHTML = `<div class="mp-head">
        <div class="mp-head__title">${icon('heart', 2)}<h2>${esc(meta.title)}</h2></div>
      </div>
      <form class="sv-form" data-quick-form>
        ${errorMsg ? `<div class="sv-auth-err">${esc(errorMsg)}</div>` : ''}
        ${isDemoMode() ? `<p class="sv-auth-hint">当前处于示例预览模式，提交不会写入真实数据库。</p>` : ''}
        ${fields}
        <div class="sv-auth-actions">
          <button class="sv-btn sv-btn--primary" type="submit" data-quick-submit>保存</button>
        </div>
      </form>`;

    const form = host.querySelector<HTMLFormElement>('[data-quick-form]');
    form?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (isDemoMode()) {
        dialog.close();
        return;
      }
      const fd = new FormData(form);
      const submitBtn = form.querySelector<HTMLButtonElement>('[data-quick-submit]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '保存中…';
      }
      try {
        if (kind === 'timeline') {
          const file = fd.get('coverFile') as File | null;
          let coverUrl: string | undefined;
          if (file && file.size > 0) {
            coverUrl = (await uploadPhotoFile(file, 'timeline')).publicUrl;
          }
          await dataProvider.createTimelineEvent({
            title: String(fd.get('title') ?? '').trim(),
            date: String(fd.get('date') ?? '').trim(),
            location: String(fd.get('location') ?? '').trim() || undefined,
            summary: String(fd.get('summary') ?? '').trim() || undefined,
            tags: parseTags(String(fd.get('tags') ?? '')),
            coverUrl,
          });
        } else if (kind === 'diary') {
          await dataProvider.createDiaryEntry({
            title: String(fd.get('title') ?? '').trim(),
            date: String(fd.get('date') ?? '').trim(),
            author: String(fd.get('author') ?? '').trim() || defaultAuthor,
            mood: String(fd.get('mood') ?? '').trim() || undefined,
            content: String(fd.get('content') ?? '').trim(),
            tags: parseTags(String(fd.get('tags') ?? '')),
          });
        } else if (kind === 'gallery') {
          const file = fd.get('photoFile') as File | null;
          if (!file || file.size === 0) throw new Error('请选择要上传的照片');
          const uploaded = await uploadPhotoFile(file, 'gallery');
          await dataProvider.createPhoto({
            url: uploaded.publicUrl,
            storagePath: uploaded.storagePath,
            caption: String(fd.get('caption') ?? '').trim() || undefined,
            takenAt: String(fd.get('takenAt') ?? '').trim() || undefined,
            location: String(fd.get('location') ?? '').trim() || undefined,
            album: String(fd.get('album') ?? '').trim() || undefined,
          });
        } else if (kind === 'anniversaries') {
          await dataProvider.createAnniversary({
            title: String(fd.get('title') ?? '').trim(),
            date: String(fd.get('date') ?? '').trim(),
            recurring: fd.get('recurring') === 'on',
            note: String(fd.get('note') ?? '').trim() || undefined,
          });
        } else if (kind === 'wishlist') {
          await dataProvider.createWishlistItem({
            title: String(fd.get('title') ?? '').trim(),
            completed: false,
            note: String(fd.get('note') ?? '').trim() || undefined,
          });
        }
        dialog.close();
        window.location.reload();
      } catch (err) {
        renderForm(err instanceof Error ? err.message : '保存失败，请重试');
      }
    });
  };

  renderForm();
}

export function mountSubpageManageBar(host: HTMLElement | null): void {
  if (!host) return;
  const kind = host.dataset.subpageManage as NavKey | undefined;
  if (!kind || !LABELS[kind]) return;
  const meta = LABELS[kind]!;

  subscribeAuth((st) => {
    if (!st.canEdit) {
      host.hidden = true;
      host.innerHTML = '';
      return;
    }
    host.hidden = false;
    host.innerHTML = `<button class="sv-btn sv-btn--primary" type="button" data-subpage-add>${esc(meta.btn)}</button>`;
    host.querySelector('[data-subpage-add]')?.addEventListener('click', () => {
      openQuickCreateModal(kind);
    });
  });
}
