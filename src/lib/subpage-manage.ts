/**
 * 独立全屏子页面（时间线 / 日记 / 纪念日 / 愿望清单）的登录后快速新增弹窗：
 * 让双方无论在农场地图内还是在全屏页面都能直接写日记、记瞬间与许愿望。
 * （相册子页面自带完整的照片集管理与上传工具栏）
 */
import type { NavKey } from '@/config/site';
import { getAuthState, subscribeAuth } from '@/lib/auth';
import { mountTimelineCoverPicker, type CoverPickerHandle } from '@/lib/cover-picker';
import { isDemoMode, loadPhotoAlbums, loadPhotos } from '@/lib/data';
import { sortAlbumsList, sortPhotosList } from '@/lib/gallery-view';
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
  anniversaries: { btn: '+ 添加纪念日', title: '添加新纪念日' },
  wishlist: { btn: '+ 许下新愿望', title: '写下新的共同愿望' },
};

function openQuickCreateModal(kind: NavKey) {
  const meta = LABELS[kind];
  if (!meta) return;
  const st = getAuthState();
  const defaultAuthor = st.member?.displayName ?? st.profiles[st.activeSlot].displayName;
  const dialog = openModal('', { wide: kind === 'timeline' });
  const host = dialog.querySelector<HTMLElement>('.sv-modal__body')!;
  let coverPicker: CoverPickerHandle | null = null;

  dialog.addEventListener(
    'close',
    () => {
      coverPicker?.destroy();
      coverPicker = null;
    },
    { once: true }
  );

  const renderForm = (errorMsg = '') => {
    coverPicker?.destroy();
    coverPicker = null;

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
        <div class="sv-field">
          <span>封面图片（可选 · 可从相册选取或本地上传）</span>
          <div data-quick-cover-picker></div>
        </div>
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

    if (kind === 'timeline') {
      const pickerHost = host.querySelector<HTMLElement>('[data-quick-cover-picker]');
      if (pickerHost) {
        coverPicker = mountTimelineCoverPicker({
          host: pickerHost,
          photos: [],
          albums: [],
          loadGallery: async () => {
            const [pRes, aRes] = await Promise.all([loadPhotos(), loadPhotoAlbums()]);
            return {
              photos: pRes.source === 'error' ? [] : sortPhotosList(pRes.items),
              albums: aRes.source === 'error' ? [] : sortAlbumsList(aRes.items),
            };
          },
        });
      }
    }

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
          const sel = coverPicker?.getSelection();
          let coverUrl: string | undefined;
          if (sel?.mode === 'gallery' && sel.galleryUrl) {
            coverUrl = sel.galleryUrl;
          } else if (sel?.mode === 'upload' && sel.file && sel.file.size > 0) {
            coverUrl = (await uploadPhotoFile(sel.file, 'timeline')).publicUrl;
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
