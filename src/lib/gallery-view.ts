/**
 * 相册与照片集共享视图控制器：
 * 同时驱动「玻璃温室地图弹窗」与「独立全屏相册页面 (/gallery)」，
 * 支持：
 *  - 新建 / 重命名 / 删除照片集（删除照片集时保留照片并自动移回总目录）
 *  - 目录视图（总目录：照片集文件夹 + 总目录照片）、进入单个照片集、全部照片视图
 *  - 上传照片时自由选择放入总目录、已有照片集或现场新建照片集
 *  - 照片自由移动：单张卡片下拉移动、灯箱内移动、批量多选移动、桌面端拖拽移动
 */
import { getAuthState } from '@/lib/auth';
import { isDemoMode } from '@/lib/data';
import { formatDate, formatValleyDate } from '@/lib/love-time';
import {
  deletePhotoFile,
  getMediaStorageLabel,
  MAX_PHOTO_FILE_SIZE_BYTES,
  MAX_PHOTO_FILE_SIZE_MB,
  uploadPhotoFile,
} from '@/lib/supabase';
import { emptyState, esc, icon, openModal } from '@/lib/ui';
import { dataProvider } from '@/services';
import type { PhotoAlbum, PhotoItem, RecordId } from '@/types/love';

export interface GalleryStateStore {
  getPhotos: () => PhotoItem[];
  setPhotos: (next: PhotoItem[]) => void;
  getAlbums: () => PhotoAlbum[];
  setAlbums: (next: PhotoAlbum[]) => void;
}

export interface GalleryControllerOptions {
  host: HTMLElement;
  mode: 'page' | 'panel';
  store: GalleryStateStore;
  headerHtml?: (ctx: {
    canEdit: boolean;
    showUpload: boolean;
    showCreateAlbum: boolean;
    batchMode: boolean;
  }) => string;
  onCelebrate?: () => void;
}

export function sortPhotosList(list: PhotoItem[]): PhotoItem[] {
  return [...list].sort((a, b) => (b.takenAt ?? b.createdAt).localeCompare(a.takenAt ?? a.createdAt));
}

export function sortAlbumsList(list: PhotoAlbum[]): PhotoAlbum[] {
  return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function normalizeDateInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new Error('请输入有效的日期（YYYY-MM-DD）');
  }
  return trimmed;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB`;
}

const UPLOAD_CONCURRENCY = 3;

interface PendingUploadItem {
  key: string;
  file: File;
  oversized: boolean;
  invalidType: boolean;
  error?: string;
}

export function resolvePhotoAlbumId(photo: PhotoItem, albums: PhotoAlbum[]): string | null {
  if (photo.albumId) {
    if (albums.some((a) => a.id === photo.albumId)) return photo.albumId;
  }
  if (!photo.albumId && photo.album) {
    const matched = albums.find((a) => a.name.trim().toLowerCase() === photo.album!.trim().toLowerCase());
    if (matched) return matched.id;
  }
  return null;
}

export function resolvePhotoAlbumName(photo: PhotoItem, albums: PhotoAlbum[]): string | undefined {
  const aid = resolvePhotoAlbumId(photo, albums);
  if (!aid) return undefined;
  return albums.find((a) => a.id === aid)?.name ?? photo.album;
}

export function mountGalleryController(opts: GalleryControllerOptions): {
  render: () => void;
  destroy: () => void;
} {
  const { host, mode, store } = opts;

  type ViewMode = 'root' | 'album' | 'all';

  let viewMode: ViewMode = 'root';
  let activeAlbumId: RecordId | null = null;
  let showUpload = false;
  let showCreateAlbum = false;
  let editingAlbumId: RecordId | null = null;
  let batchMode = false;
  let selectedIds = new Set<RecordId>();
  let draggingPhotoId: RecordId | null = null;
  let inlineLightboxIdx: number | null = null;
  let notice = '';
  let errorMsg = '';
  let pendingUploads: PendingUploadItem[] = [];
  let isUploading = false;
  let uploadRetryDraft: {
    albumId: RecordId | null;
    takenAt?: string;
    caption?: string;
    location?: string;
  } | null = null;

  const getAlbums = () => store.getAlbums();
  const getPhotos = () => store.getPhotos();

  const getPhotosInLocation = (albumId: RecordId | null): PhotoItem[] => {
    const albums = getAlbums();
    return getPhotos().filter((p) => resolvePhotoAlbumId(p, albums) === albumId);
  };

  const getVisiblePhotos = (): PhotoItem[] => {
    if (viewMode === 'all') return getPhotos();
    if (viewMode === 'album' && activeAlbumId) return getPhotosInLocation(activeAlbumId);
    return getPhotosInLocation(null);
  };

  const getAlbumCover = (album: PhotoAlbum): string | undefined => {
    if (album.coverUrl) return album.coverUrl;
    const inAlbum = getPhotosInLocation(album.id);
    return inAlbum[0]?.url;
  };

  const buildAlbumOptionsHtml = (selectedAlbumId: RecordId | null, includeNewOption = false): string => {
    const albums = getAlbums();
    return [
      `<option value="" ${!selectedAlbumId ? 'selected' : ''}>总目录（不放进照片集）</option>`,
      ...albums.map(
        (a) =>
          `<option value="${esc(a.id)}" ${selectedAlbumId === a.id ? 'selected' : ''}>📁 ${esc(a.name)}</option>`
      ),
      ...(includeNewOption ? [`<option value="__NEW__">+ 现场新建照片集…</option>`] : []),
    ].join('');
  };

  async function doCreateAlbum(name: string, description?: string): Promise<PhotoAlbum> {
    const cleanName = name.trim();
    const cleanDesc = description?.trim() || undefined;
    if (!cleanName) throw new Error('请输入照片集名称');
    if (getAlbums().some((a) => a.name.trim().toLowerCase() === cleanName.toLowerCase())) {
      throw new Error('已存在同名照片集，请换一个名称');
    }

    let created: PhotoAlbum;
    if (isDemoMode()) {
      created = {
        id: `demo-album-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        description: cleanDesc,
        createdAt: new Date().toISOString(),
      };
    } else {
      created = await dataProvider.createPhotoAlbum({ name: cleanName, description: cleanDesc });
    }
    store.setAlbums(sortAlbumsList([created, ...getAlbums()]));
    return created;
  }

  async function doRenameAlbum(id: RecordId, name: string, description?: string): Promise<void> {
    const cleanName = name.trim();
    const cleanDesc = description?.trim() || null;
    if (!cleanName) throw new Error('请输入照片集名称');
    if (
      getAlbums().some(
        (a) => a.id !== id && a.name.trim().toLowerCase() === cleanName.toLowerCase()
      )
    ) {
      throw new Error('已存在同名照片集，请换一个名称');
    }

    let updated: PhotoAlbum;
    if (isDemoMode()) {
      const existing = getAlbums().find((a) => a.id === id);
      if (!existing) return;
      updated = {
        ...existing,
        name: cleanName,
        description: cleanDesc ?? undefined,
        updatedAt: new Date().toISOString(),
      };
    } else {
      updated = await dataProvider.updatePhotoAlbum(id, { name: cleanName, description: cleanDesc });
    }
    store.setAlbums(getAlbums().map((a) => (a.id === id ? updated : a)));
    store.setPhotos(
      getPhotos().map((p) =>
        resolvePhotoAlbumId(p, getAlbums()) === id ? { ...p, albumId: id, album: updated.name } : p
      )
    );
  }

  async function doDeleteAlbum(album: PhotoAlbum): Promise<void> {
    const count = getPhotosInLocation(album.id).length;
    const msg =
      count > 0
        ? `确定删除照片集「${album.name}」吗？\n照片集内的 ${count} 张照片不会被删除，会自动移回「总目录」。`
        : `确定删除空照片集「${album.name}」吗？`;
    if (!window.confirm(msg)) return;

    if (!isDemoMode()) {
      await dataProvider.deletePhotoAlbum(album.id);
    }
    store.setAlbums(getAlbums().filter((a) => a.id !== album.id));
    store.setPhotos(
      getPhotos().map((p) =>
        p.albumId === album.id ? { ...p, albumId: null, album: undefined } : p
      )
    );
    if (activeAlbumId === album.id) {
      activeAlbumId = null;
      viewMode = 'root';
    }
    if (editingAlbumId === album.id) editingAlbumId = null;
    notice =
      count > 0
        ? `已删除照片集「${album.name}」，其中 ${count} 张照片已移回总目录`
        : `已删除照片集「${album.name}」`;
    errorMsg = '';
    render();
  }

  async function doMovePhotos(ids: RecordId[], targetAlbumId: RecordId | null): Promise<void> {
    const uniqueIds = Array.from(new Set(ids));
    if (!uniqueIds.length) return;
    const albums = getAlbums();
    const targetAlbum = targetAlbumId ? albums.find((a) => a.id === targetAlbumId) ?? null : null;
    const actualAlbumId = targetAlbum ? targetAlbum.id : null;
    const targetLabel = targetAlbum ? `照片集「${targetAlbum.name}」` : '总目录';

    // Filter out photos that are already in the target location
    const toMove = uniqueIds.filter((id) => {
      const p = getPhotos().find((x) => x.id === id);
      return p && resolvePhotoAlbumId(p, albums) !== actualAlbumId;
    });
    if (!toMove.length) {
      notice = `照片已经在${targetLabel}中啦`;
      render();
      return;
    }

    if (!isDemoMode()) {
      const updatedRows = await dataProvider.movePhotos(
        toMove,
        actualAlbumId,
        targetAlbum?.name ?? null
      );
      const updatedMap = new Map(updatedRows.map((u) => [u.id, u]));
      store.setPhotos(
        sortPhotosList(
          getPhotos().map((p) =>
            updatedMap.has(p.id)
              ? updatedMap.get(p.id)!
              : toMove.includes(p.id)
                ? { ...p, albumId: actualAlbumId, album: targetAlbum?.name }
                : p
          )
        )
      );
    } else {
      store.setPhotos(
        sortPhotosList(
          getPhotos().map((p) =>
            toMove.includes(p.id)
              ? { ...p, albumId: actualAlbumId, album: targetAlbum?.name }
              : p
          )
        )
      );
    }

    toMove.forEach((id) => selectedIds.delete(id));
    notice =
      toMove.length === 1
        ? `已将照片移动到${targetLabel}`
        : `已将 ${toMove.length} 张照片移动到${targetLabel}`;
    errorMsg = '';
    render();
  }

  async function doUpdatePhotosDate(ids: RecordId[], rawDate: string): Promise<boolean> {
    const uniqueIds = Array.from(new Set(ids));
    if (!uniqueIds.length) return false;
    const nextDate = normalizeDateInput(rawDate);

    const toUpdate = uniqueIds.filter((id) => {
      const p = getPhotos().find((x) => x.id === id);
      return p && (p.takenAt ?? null) !== nextDate;
    });
    if (!toUpdate.length) {
      notice = nextDate ? `照片拍摄日期已经是 ${formatDate(nextDate)} 啦` : '照片拍摄日期已经为空啦';
      errorMsg = '';
      render();
      return false;
    }

    if (!isDemoMode()) {
      const updatedRows = await dataProvider.updatePhotosDate(toUpdate, nextDate);
      const updatedMap = new Map(updatedRows.map((u) => [u.id, u]));
      store.setPhotos(
        sortPhotosList(
          getPhotos().map((p) =>
            updatedMap.has(p.id)
              ? updatedMap.get(p.id)!
              : toUpdate.includes(p.id)
                ? { ...p, takenAt: nextDate ?? undefined }
                : p
          )
        )
      );
    } else {
      store.setPhotos(
        sortPhotosList(
          getPhotos().map((p) =>
            toUpdate.includes(p.id) ? { ...p, takenAt: nextDate ?? undefined } : p
          )
        )
      );
    }

    toUpdate.forEach((id) => selectedIds.delete(id));
    const dateLabel = nextDate ? formatDate(nextDate) : '未设置';
    notice =
      toUpdate.length === 1
        ? `📅 已将照片拍摄日期修改为 ${dateLabel}`
        : `📅 已将 ${toUpdate.length} 张照片的拍摄日期修改为 ${dateLabel}`;
    errorMsg = '';
    render();
    return true;
  }

  async function doUpdatePhotoCaption(id: RecordId, rawCaption: string): Promise<boolean> {
    const nextCaption = rawCaption.trim() || null;
    const existing = getPhotos().find((x) => x.id === id);
    if (!existing) return false;
    if ((existing.caption ?? null) === nextCaption) {
      return false;
    }

    if (!isDemoMode()) {
      const updated = await dataProvider.updatePhoto(id, { caption: nextCaption });
      store.setPhotos(
        sortPhotosList(getPhotos().map((p) => (p.id === id ? updated : p)))
      );
    } else {
      store.setPhotos(
        sortPhotosList(
          getPhotos().map((p) =>
            p.id === id ? { ...p, caption: nextCaption ?? undefined } : p
          )
        )
      );
    }

    notice = nextCaption
      ? `✏️ 已将照片名称修改为「${nextCaption}」`
      : '✏️ 已清除照片名称';
    errorMsg = '';
    render();
    return true;
  }

  async function doDeletePhoto(photo: PhotoItem): Promise<boolean> {
    if (!window.confirm(`确定要删除照片「${photo.caption || '未命名瞬间'}」吗？`)) return false;
    if (!isDemoMode()) {
      await dataProvider.deletePhoto(photo.id);
    }
    store.setPhotos(getPhotos().filter((x) => x.id !== photo.id));
    selectedIds.delete(photo.id);
    notice = '已删除该张照片';
    errorMsg = '';
    return true;
  }

  /* ---------- Page-mode Modal Lightbox ---------- */
  let pageLightboxList: PhotoItem[] = [];
  let pageLightboxIdx = -1;

  function openPageLightbox(list: PhotoItem[], index: number) {
    if (!list.length) return;
    pageLightboxList = list;
    pageLightboxIdx = (index + list.length) % list.length;
    const p = pageLightboxList[pageLightboxIdx]!;
    const st = getAuthState();
    const albums = getAlbums();
    const currentAlbumId = resolvePhotoAlbumId(p, albums);
    const currentAlbumName = resolvePhotoAlbumName(p, albums);

    const dialog = openModal(
      `<div class="lb">
        <div class="lb__stage">
          ${pageLightboxList.length > 1 ? `<button class="sv-btn sv-btn--icon lb__nav lb__nav--prev" type="button" data-lb-prev aria-label="上一张">${icon('arrow-left', 3)}</button>` : ''}
          <figure class="lb__frame">
            <img src="${esc(p.url)}" alt="${esc(p.caption ?? '照片')}" />
          </figure>
          ${pageLightboxList.length > 1 ? `<button class="sv-btn sv-btn--icon lb__nav lb__nav--next" type="button" data-lb-next aria-label="下一张">${icon('arrow-right', 3)}</button>` : ''}
        </div>
        <div class="lb__info">
          <div class="gal-lb-meta-col">
            ${
              st.canEdit
                ? `<div class="gal-lb-caption-edit">
                    <input
                      class="gal-caption-input gal-lb-caption-input"
                      type="text"
                      maxlength="100"
                      value="${esc(p.caption ?? '')}"
                      placeholder="输入照片名称…"
                      data-lb-caption
                      aria-label="修改照片名称"
                    />
                    <button class="sv-btn sv-btn--primary sv-btn--sm" type="button" data-lb-caption-save hidden>保存名称</button>
                  </div>`
                : p.caption
                  ? `<h3 class="lb__caption">${esc(p.caption)}</h3>`
                  : ''
            }
            <div class="meta">
              ${p.takenAt ? `<span>${icon('calendar', 1)}${esc(formatDate(p.takenAt))}</span>` : ''}
              ${p.location ? `<span>${icon('pin', 1)}${esc(p.location)}</span>` : ''}
              <span class="sv-chip sv-chip--wood">${icon('folder', 1)} ${esc(currentAlbumName ?? '总目录')}</span>
            </div>
          </div>
          <div class="lb__controls">
            ${
              st.canEdit
                ? `<div class="gal-lb-date-group">
                    <label class="gal-lb-move gal-lb-date">
                      <span>日期</span>
                      <input class="gal-date-input" type="date" value="${esc(p.takenAt ?? '')}" data-lb-date aria-label="修改拍摄日期" />
                    </label>
                    <button class="sv-btn sv-btn--primary sv-btn--sm" type="button" data-lb-date-save hidden>保存日期</button>
                  </div>
                  <label class="gal-lb-move">
                    <span>位置</span>
                    <select class="gal-move-select" data-lb-move aria-label="移动这张照片到">
                      ${buildAlbumOptionsHtml(currentAlbumId)}
                    </select>
                  </label>
                  <button class="sv-btn sv-btn--danger sv-btn--sm" type="button" data-lb-del>删除</button>`
                : ''
            }
            <span class="lb__counter">${pageLightboxIdx + 1} / ${pageLightboxList.length}</span>
          </div>
        </div>
      </div>`,
      { wide: true }
    );

    dialog.querySelector('[data-lb-prev]')?.addEventListener('click', () =>
      openPageLightbox(pageLightboxList, pageLightboxIdx - 1)
    );
    dialog.querySelector('[data-lb-next]')?.addEventListener('click', () =>
      openPageLightbox(pageLightboxList, pageLightboxIdx + 1)
    );
    dialog.querySelector<HTMLSelectElement>('[data-lb-move]')?.addEventListener('change', async (ev) => {
      const sel = ev.currentTarget as HTMLSelectElement;
      const targetId = sel.value || null;
      sel.disabled = true;
      try {
        await doMovePhotos([p.id], targetId);
        const refreshed = getVisiblePhotos();
        const nextIdx = refreshed.findIndex((x) => x.id === p.id);
        if (nextIdx >= 0) {
          openPageLightbox(refreshed, nextIdx);
        } else {
          dialog.close();
        }
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : '移动照片失败';
        dialog.close();
        render();
      }
    });
    const lbCaptionInput = dialog.querySelector<HTMLInputElement>('[data-lb-caption]');
    const lbCaptionSaveBtn = dialog.querySelector<HTMLButtonElement>('[data-lb-caption-save]');
    if (lbCaptionInput && lbCaptionSaveBtn) {
      const initialCaption = (p.caption ?? '').trim();
      const syncCaptionBtn = () => {
        lbCaptionSaveBtn.hidden = lbCaptionInput.value.trim() === initialCaption;
      };
      const commitCaption = async () => {
        if (lbCaptionInput.value.trim() === initialCaption) return;
        lbCaptionInput.disabled = true;
        lbCaptionSaveBtn.disabled = true;
        lbCaptionSaveBtn.textContent = '保存中…';
        try {
          await doUpdatePhotoCaption(p.id, lbCaptionInput.value);
          const refreshed = getVisiblePhotos();
          const nextIdx = refreshed.findIndex((x) => x.id === p.id);
          if (nextIdx >= 0) {
            openPageLightbox(refreshed, nextIdx);
          } else {
            dialog.close();
          }
        } catch (err) {
          errorMsg = err instanceof Error ? err.message : '修改照片名称失败';
          dialog.close();
          render();
        }
      };
      lbCaptionInput.addEventListener('input', syncCaptionBtn);
      lbCaptionInput.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          void commitCaption();
        } else if (ev.key === 'Escape') {
          ev.stopPropagation();
          lbCaptionInput.value = p.caption ?? '';
          syncCaptionBtn();
          lbCaptionInput.blur();
        }
      });
      lbCaptionSaveBtn.addEventListener('click', () => {
        void commitCaption();
      });
    }
    const lbDateInput = dialog.querySelector<HTMLInputElement>('[data-lb-date]');
    const lbDateSaveBtn = dialog.querySelector<HTMLButtonElement>('[data-lb-date-save]');
    if (lbDateInput && lbDateSaveBtn) {
      const initialDate = p.takenAt ?? '';
      const syncDateBtn = () => {
        lbDateSaveBtn.hidden = lbDateInput.value === initialDate;
      };
      const commitDate = async () => {
        if (lbDateInput.value === initialDate) return;
        lbDateInput.disabled = true;
        lbDateSaveBtn.disabled = true;
        lbDateSaveBtn.textContent = '保存中…';
        try {
          await doUpdatePhotosDate([p.id], lbDateInput.value);
          const refreshed = getVisiblePhotos();
          const nextIdx = refreshed.findIndex((x) => x.id === p.id);
          if (nextIdx >= 0) {
            openPageLightbox(refreshed, nextIdx);
          } else {
            dialog.close();
          }
        } catch (err) {
          errorMsg = err instanceof Error ? err.message : '修改拍摄日期失败';
          dialog.close();
          render();
        }
      };
      lbDateInput.addEventListener('input', syncDateBtn);
      lbDateInput.addEventListener('change', syncDateBtn);
      lbDateInput.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          void commitDate();
        }
      });
      lbDateSaveBtn.addEventListener('click', () => {
        void commitDate();
      });
    }
    dialog.querySelector<HTMLButtonElement>('[data-lb-del]')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      btn.disabled = true;
      try {
        const deleted = await doDeletePhoto(p);
        if (!deleted) {
          btn.disabled = false;
          return;
        }
        dialog.close();
        render();
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : '删除失败';
        dialog.close();
        render();
      }
    });
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const targetTag = (e.target as HTMLElement | null)?.tagName;
    if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;
    if (mode === 'panel') {
      if (inlineLightboxIdx === null) return;
      const openDlg = host.closest('dialog[open]');
      if (!openDlg) return;
      const vis = getVisiblePhotos();
      if (!vis.length) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        inlineLightboxIdx = (inlineLightboxIdx - 1 + vis.length) % vis.length;
        render();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        inlineLightboxIdx = (inlineLightboxIdx + 1) % vis.length;
        render();
      }
    } else {
      const openDlg = document.querySelector<HTMLDialogElement>('dialog.sv-modal[open]');
      if (!openDlg || pageLightboxIdx < 0 || !pageLightboxList.length) return;
      if (!openDlg.querySelector('.lb')) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        openPageLightbox(pageLightboxList, pageLightboxIdx - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        openPageLightbox(pageLightboxList, pageLightboxIdx + 1);
      }
    }
  };
  window.addEventListener('keydown', onKeyDown);

  function bindDropTarget(el: HTMLElement, targetAlbumId: RecordId | null) {
    el.addEventListener('dragover', (e) => {
      if (!draggingPhotoId) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      el.classList.add('is-drop-over');
    });
    el.addEventListener('dragleave', () => {
      el.classList.remove('is-drop-over');
    });
    el.addEventListener('drop', async (e) => {
      e.preventDefault();
      el.classList.remove('is-drop-over');
      const photoId = draggingPhotoId || e.dataTransfer?.getData('text/plain');
      draggingPhotoId = null;
      host.classList.remove('is-dragging-photo');
      if (!photoId) return;
      try {
        await doMovePhotos([photoId], targetAlbumId);
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : '移动照片失败';
        render();
      }
    });
  }

  function render() {
    const st = getAuthState();
    const canEdit = st.canEdit;
    const albums = getAlbums();
    const allPhotos = getPhotos();

    if (!canEdit) {
      showUpload = false;
      showCreateAlbum = false;
      editingAlbumId = null;
      batchMode = false;
      selectedIds.clear();
      pendingUploads = [];
      uploadRetryDraft = null;
    }

    // Ensure activeAlbumId still exists
    if (viewMode === 'album' && (!activeAlbumId || !albums.some((a) => a.id === activeAlbumId))) {
      viewMode = 'root';
      activeAlbumId = null;
    }

    const vis = getVisiblePhotos();

    // Panel inline lightbox view
    if (mode === 'panel' && inlineLightboxIdx !== null && vis[inlineLightboxIdx]) {
      const p = vis[inlineLightboxIdx]!;
      const curAlbumId = resolvePhotoAlbumId(p, albums);
      const curAlbumName = resolvePhotoAlbumName(p, albums);
      host.innerHTML = `<div class="mp-head">
          <button class="sv-btn" type="button" data-gal-back>‹ 返回相册</button>
          <div class="mp-head__actions">
            <span class="mp-counter">${inlineLightboxIdx + 1} / ${vis.length}</span>
            ${canEdit ? `<button class="sv-btn sv-btn--danger mp-head__link" type="button" data-gal-del>删除照片</button>` : ''}
          </div>
        </div>
        ${notice ? `<div class="mp-toast">${esc(notice)}</div>` : ''}
        ${errorMsg ? `<div class="sv-auth-err">${esc(errorMsg)}</div>` : ''}
        <div class="mp-lb">
          <div class="mp-lb__stage">
            ${vis.length > 1 ? `<button class="sv-btn sv-btn--icon" type="button" data-prev aria-label="上一张">${icon('arrow-left', 2)}</button>` : ''}
            <figure class="mp-lb__frame"><img src="${esc(p.url)}" alt="${esc(p.caption ?? '照片')}" /></figure>
            ${vis.length > 1 ? `<button class="sv-btn sv-btn--icon" type="button" data-next aria-label="下一张">${icon('arrow-right', 2)}</button>` : ''}
          </div>
          <div class="mp-lb__info gal-lb-info-row">
            <div class="gal-lb-meta-col">
              ${
                canEdit
                  ? `<div class="gal-lb-caption-edit">
                      <input
                        class="gal-caption-input gal-lb-caption-input"
                        type="text"
                        maxlength="100"
                        value="${esc(p.caption ?? '')}"
                        placeholder="输入照片名称…"
                        data-lb-caption
                        aria-label="修改照片名称"
                      />
                      <button class="sv-btn sv-btn--primary sv-btn--sm" type="button" data-lb-caption-save hidden>保存名称</button>
                    </div>`
                  : p.caption
                    ? `<h3>${esc(p.caption)}</h3>`
                    : ''
              }
              <div class="meta">
                ${p.takenAt ? `<span>${icon('calendar', 1)}${esc(formatDate(p.takenAt))}</span>` : ''}
                ${p.location ? `<span>${icon('pin', 1)}${esc(p.location)}</span>` : ''}
                <span class="sv-chip sv-chip--wood">${icon('folder', 1)} ${esc(curAlbumName ?? '总目录')}</span>
              </div>
            </div>
            ${
              canEdit
                ? `<div class="gal-lb-actions">
                    <div class="gal-lb-date-group">
                      <label class="gal-lb-move gal-lb-date">
                        <span>日期</span>
                        <input class="gal-date-input" type="date" value="${esc(p.takenAt ?? '')}" data-lb-date aria-label="修改拍摄日期" />
                      </label>
                      <button class="sv-btn sv-btn--primary sv-btn--sm" type="button" data-lb-date-save hidden>保存日期</button>
                    </div>
                    <label class="gal-lb-move">
                      <span>移动到</span>
                      <select class="gal-move-select" data-lb-move aria-label="移动这张照片到">
                        ${buildAlbumOptionsHtml(curAlbumId)}
                      </select>
                    </label>
                  </div>`
                : ''
            }
          </div>
        </div>`;

      host.querySelector('[data-gal-back]')?.addEventListener('click', () => {
        inlineLightboxIdx = null;
        errorMsg = '';
        render();
      });
      host.querySelector('[data-prev]')?.addEventListener('click', () => {
        inlineLightboxIdx = (inlineLightboxIdx! - 1 + vis.length) % vis.length;
        render();
      });
      host.querySelector('[data-next]')?.addEventListener('click', () => {
        inlineLightboxIdx = (inlineLightboxIdx! + 1) % vis.length;
        render();
      });
      host.querySelector<HTMLSelectElement>('[data-lb-move]')?.addEventListener('change', async (ev) => {
        const sel = ev.currentTarget as HTMLSelectElement;
        const targetId = sel.value || null;
        sel.disabled = true;
        try {
          await doMovePhotos([p.id], targetId);
          const nextVis = getVisiblePhotos();
          const newIdx = nextVis.findIndex((x) => x.id === p.id);
          inlineLightboxIdx = newIdx >= 0 ? newIdx : null;
          render();
        } catch (err) {
          errorMsg = err instanceof Error ? err.message : '移动失败';
          render();
        }
      });
      const panelCaptionInput = host.querySelector<HTMLInputElement>('[data-lb-caption]');
      const panelCaptionSaveBtn = host.querySelector<HTMLButtonElement>('[data-lb-caption-save]');
      if (panelCaptionInput && panelCaptionSaveBtn) {
        const initialCaption = (p.caption ?? '').trim();
        const syncCaptionBtn = () => {
          panelCaptionSaveBtn.hidden = panelCaptionInput.value.trim() === initialCaption;
        };
        const commitCaption = async () => {
          if (panelCaptionInput.value.trim() === initialCaption) return;
          panelCaptionInput.disabled = true;
          panelCaptionSaveBtn.disabled = true;
          panelCaptionSaveBtn.textContent = '保存中…';
          try {
            await doUpdatePhotoCaption(p.id, panelCaptionInput.value);
            const nextVis = getVisiblePhotos();
            const newIdx = nextVis.findIndex((x) => x.id === p.id);
            inlineLightboxIdx = newIdx >= 0 ? newIdx : null;
            render();
          } catch (err) {
            errorMsg = err instanceof Error ? err.message : '修改照片名称失败';
            render();
          }
        };
        panelCaptionInput.addEventListener('input', syncCaptionBtn);
        panelCaptionInput.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            void commitCaption();
          } else if (ev.key === 'Escape') {
            ev.stopPropagation();
            panelCaptionInput.value = p.caption ?? '';
            syncCaptionBtn();
            panelCaptionInput.blur();
          }
        });
        panelCaptionSaveBtn.addEventListener('click', () => {
          void commitCaption();
        });
      }
      const panelDateInput = host.querySelector<HTMLInputElement>('[data-lb-date]');
      const panelDateSaveBtn = host.querySelector<HTMLButtonElement>('[data-lb-date-save]');
      if (panelDateInput && panelDateSaveBtn) {
        const initialDate = p.takenAt ?? '';
        const syncDateBtn = () => {
          panelDateSaveBtn.hidden = panelDateInput.value === initialDate;
        };
        const commitDate = async () => {
          if (panelDateInput.value === initialDate) return;
          panelDateInput.disabled = true;
          panelDateSaveBtn.disabled = true;
          panelDateSaveBtn.textContent = '保存中…';
          try {
            await doUpdatePhotosDate([p.id], panelDateInput.value);
            const nextVis = getVisiblePhotos();
            const newIdx = nextVis.findIndex((x) => x.id === p.id);
            inlineLightboxIdx = newIdx >= 0 ? newIdx : null;
            render();
          } catch (err) {
            errorMsg = err instanceof Error ? err.message : '修改拍摄日期失败';
            render();
          }
        };
        panelDateInput.addEventListener('input', syncDateBtn);
        panelDateInput.addEventListener('change', syncDateBtn);
        panelDateInput.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            void commitDate();
          }
        });
        panelDateSaveBtn.addEventListener('click', () => {
          void commitDate();
        });
      }
      host.querySelector<HTMLButtonElement>('[data-gal-del]')?.addEventListener('click', async (ev) => {
        const btn = ev.currentTarget as HTMLButtonElement;
        btn.disabled = true;
        try {
          const deleted = await doDeletePhoto(p);
          if (!deleted) {
            btn.disabled = false;
            return;
          }
          inlineLightboxIdx = null;
          render();
        } catch (err) {
          errorMsg = err instanceof Error ? err.message : '删除失败';
          render();
        }
      });
      return;
    }

    const activeAlbum =
      viewMode === 'album' && activeAlbumId ? albums.find((a) => a.id === activeAlbumId) ?? null : null;
    const rootCount = getPhotosInLocation(null).length;

    const defaultUploadAlbumId = uploadRetryDraft
      ? uploadRetryDraft.albumId
      : viewMode === 'album'
        ? activeAlbumId
        : null;
    const defaultUploadTakenAt = uploadRetryDraft?.takenAt ?? todayIso();
    const defaultUploadCaption = uploadRetryDraft?.caption ?? '';
    const defaultUploadLocation = uploadRetryDraft?.location ?? '';

    // Forms
    const createAlbumFormHtml =
      canEdit && showCreateAlbum
        ? `<form class="mp-inline-form sv-form" data-album-create-form>
            <div class="gal-form-title">${icon('folder', 2)} 新建照片集</div>
            <div class="sv-field-row">
              <label class="sv-field">
                <span>照片集名称 *</span>
                <input type="text" name="name" maxlength="40" required placeholder="例如：海边旅行 / 美食打卡 / 日常碎片" />
              </label>
              <label class="sv-field">
                <span>简介（可选）</span>
                <input type="text" name="description" maxlength="200" placeholder="写一句关于这个照片集的小说明…" />
              </label>
            </div>
            <div class="sv-auth-actions">
              <button class="sv-btn" type="button" data-album-create-cancel>取消</button>
              <button class="sv-btn sv-btn--primary" type="submit" data-album-create-submit>创建照片集</button>
            </div>
          </form>`
        : '';

    const editingAlbum = editingAlbumId ? albums.find((a) => a.id === editingAlbumId) ?? null : null;
    const editAlbumFormHtml =
      canEdit && editingAlbum
        ? `<form class="mp-inline-form sv-form" data-album-edit-form>
            <div class="gal-form-title">${icon('folder', 2)} 编辑照片集「${esc(editingAlbum.name)}」</div>
            <div class="sv-field-row">
              <label class="sv-field">
                <span>照片集名称 *</span>
                <input type="text" name="name" maxlength="40" required value="${esc(editingAlbum.name)}" />
              </label>
              <label class="sv-field">
                <span>简介（可选）</span>
                <input type="text" name="description" maxlength="200" value="${esc(editingAlbum.description ?? '')}" placeholder="写一句小说明…" />
              </label>
            </div>
            <div class="sv-auth-actions">
              <button class="sv-btn" type="button" data-album-edit-cancel>取消</button>
              <button class="sv-btn sv-btn--primary" type="submit" data-album-edit-submit>保存修改</button>
            </div>
          </form>`
        : '';

    const uploadFormHtml =
      canEdit && showUpload
        ? `<form class="mp-inline-form sv-form" data-gal-upload-form>
            <div class="gal-form-title">${icon('frame', 2)} 上传照片到相册</div>
            <div class="sv-auth-err" data-gal-upload-err hidden></div>
            <div class="sv-field">
              <span>选择本地照片（可多选，不限数量 · 单张 ≤${MAX_PHOTO_FILE_SIZE_MB}MB）*</span>
              <div class="gal-upload-dropzone" data-gal-upload-dropzone>
                <input
                  class="gal-upload-dropzone__input"
                  type="file"
                  name="photoFiles"
                  accept="image/*"
                  multiple
                  data-gal-upload-input
                />
                <div class="gal-upload-dropzone__prompt">
                  <strong>点击选择多张照片，或直接拖拽到这里</strong>
                  <span>支持一次多选或分批继续添加 · 数量无上限 · 单文件最大 ${MAX_PHOTO_FILE_SIZE_MB}MB · 存储：${esc(getMediaStorageLabel())}</span>
                </div>
              </div>
              <div class="gal-upload-queue" data-gal-upload-queue hidden></div>
              <div class="gal-upload-progress" data-gal-upload-progress hidden>
                <div class="gal-upload-progress__head">
                  <span data-gal-upload-progress-text>准备上传…</span>
                  <strong data-gal-upload-progress-pct>0%</strong>
                </div>
                <div class="gal-upload-progress__bar">
                  <div class="gal-upload-progress__fill" data-gal-upload-progress-fill style="width:0%"></div>
                </div>
              </div>
            </div>
            <div class="sv-field-row">
              <label class="sv-field">
                <span>存放位置</span>
                <select name="albumId" data-upload-album-select>
                  ${buildAlbumOptionsHtml(defaultUploadAlbumId, true)}
                </select>
              </label>
              <label class="sv-field">
                <span>拍摄日期</span>
                <input type="date" name="takenAt" value="${esc(defaultUploadTakenAt)}" />
              </label>
            </div>
            <label class="sv-field" data-upload-new-album-wrap hidden>
              <span>新照片集名称 *</span>
              <input type="text" name="newAlbumName" maxlength="40" placeholder="输入新建照片集名称…" />
            </label>
            <div class="sv-field-row">
              <label class="sv-field">
                <span>照片配文</span>
                <input type="text" name="caption" value="${esc(defaultUploadCaption)}" placeholder="例如：一起吃的第一顿火锅（多张上传时统一应用，可留空）" />
              </label>
              <label class="sv-field">
                <span>地点</span>
                <input type="text" name="location" value="${esc(defaultUploadLocation)}" placeholder="例如：海边步道" />
              </label>
            </div>
            <div class="sv-auth-actions">
              <button class="sv-btn" type="button" data-gal-upload-cancel>取消</button>
              <button class="sv-btn sv-btn--primary" type="submit" data-gal-upload-submit>上传照片</button>
            </div>
          </form>`
        : '';

    // Toolbar (for page mode, or sub-bar for panel mode)
    const headerHtml = opts.headerHtml
      ? opts.headerHtml({ canEdit, showUpload, showCreateAlbum, batchMode })
      : '';

    const navBarHtml = `<div class="gal-nav">
      <div class="gal-nav__tabs">
        <button class="sv-btn" type="button" data-view-root aria-pressed="${viewMode === 'root'}" data-drop-target="">
          ${icon('folder', 1)} 总目录 (${albums.length}集 · ${rootCount}张)
        </button>
        <button class="sv-btn" type="button" data-view-all aria-pressed="${viewMode === 'all'}">
          ${icon('frame', 1)} 全部照片 (${allPhotos.length})
        </button>
      </div>
      ${
        canEdit && mode === 'page'
          ? `<div class="gal-nav__actions">
              <button class="sv-btn sv-btn--primary" type="button" data-gal-toggle-upload>${showUpload ? '收起上传' : '+ 上传照片'}</button>
              <button class="sv-btn" type="button" data-gal-toggle-album>${showCreateAlbum ? '收起表单' : '+ 新建照片集'}</button>
              ${allPhotos.length > 0 ? `<button class="sv-btn" type="button" data-gal-toggle-batch aria-pressed="${batchMode}">${batchMode ? '退出批量管理' : '⇄ 批量管理'}</button>` : ''}
            </div>`
          : ''
      }
    </div>`;

    // Breadcrumb when inside an album
    const albumCrumbHtml =
      viewMode === 'album' && activeAlbum
        ? `<div class="gal-crumb sv-panel--light">
            <div class="gal-crumb__left">
              <button class="sv-btn sv-btn--sm" type="button" data-back-root data-drop-target="">
                ‹ 返回总目录
              </button>
              <div class="gal-crumb__title">
                ${icon('folder', 2)}
                <div>
                  <strong>${esc(activeAlbum.name)}</strong>
                  <span>${vis.length} 张照片${activeAlbum.description ? ` · ${esc(activeAlbum.description)}` : ''}</span>
                </div>
              </div>
            </div>
            ${
              canEdit
                ? `<div class="gal-crumb__actions">
                    <button class="sv-btn sv-btn--sm" type="button" data-edit-album="${esc(activeAlbum.id)}">重命名</button>
                    <button class="sv-btn sv-btn--danger sv-btn--sm" type="button" data-del-album="${esc(activeAlbum.id)}">删除照片集</button>
                  </div>`
                : ''
            }
          </div>`
        : '';

    // Quick album jump / drop pills (shown in 'album' and 'all' view so users can jump OR drag photos directly between collections)
    const quickPillsHtml =
      (viewMode === 'album' || viewMode === 'all') && albums.length > 0
        ? `<div class="gal-quick-bar">
            <span class="gal-quick-bar__label">${canEdit ? '快捷切换 / 拖入移动：' : '快捷切换：'}</span>
            <button class="sv-btn sv-btn--sm" type="button" data-jump-root data-drop-target="" aria-pressed="false">
              总目录 (${rootCount})
            </button>
            ${albums
              .map((a) => {
                const cnt = getPhotosInLocation(a.id).length;
                const isCur = viewMode === 'album' && activeAlbumId === a.id;
                return `<button class="sv-btn sv-btn--sm" type="button" data-jump-album="${esc(a.id)}" data-drop-target="${esc(a.id)}" aria-pressed="${isCur}">
                  📁 ${esc(a.name)} (${cnt})
                </button>`;
              })
              .join('')}
          </div>`
        : '';

    // Batch bar (move & date update)
    const visSelectedCount = vis.filter((p) => selectedIds.has(p.id)).length;
    const batchBarHtml =
      canEdit && batchMode
        ? `<div class="gal-batch-bar">
            <div class="gal-batch-bar__info">
              <span>已选择 <b>${selectedIds.size}</b> 张照片</span>
              <button class="sv-btn sv-btn--sm" type="button" data-batch-select-all>
                ${visSelectedCount === vis.length && vis.length > 0 ? '取消全选当前' : '全选当前页'}
              </button>
            </div>
            <div class="gal-batch-bar__ops">
              <div class="gal-batch-bar__move">
                <select class="gal-move-select" data-batch-target aria-label="批量移动目标位置">
                  ${buildAlbumOptionsHtml(null)}
                </select>
                <button class="sv-btn sv-btn--primary sv-btn--sm" type="button" data-batch-apply ${selectedIds.size === 0 ? 'disabled' : ''}>
                  移动到目标位置
                </button>
              </div>
              <div class="gal-batch-bar__date">
                <input class="gal-date-input" type="date" value="${esc(todayIso())}" data-batch-date aria-label="批量修改拍摄日期" />
                <button class="sv-btn sv-btn--primary sv-btn--sm" type="button" data-batch-date-apply ${selectedIds.size === 0 ? 'disabled' : ''}>
                  批量改日期
                </button>
              </div>
              <button class="sv-btn sv-btn--sm" type="button" data-batch-exit>完成</button>
            </div>
          </div>`
        : '';

    // Folder Grid (in root view)
    const foldersHtml =
      viewMode === 'root' && (albums.length > 0 || canEdit)
        ? `<section class="gal-section">
            <div class="gal-section__head">
              <h3>${icon('folder', 2)} 照片集 <small>(${albums.length})</small></h3>
              ${canEdit && albums.length > 0 ? `<span class="gal-drag-tip">提示：可点击卡片下拉菜单移动照片，或直接拖拽照片到照片集上</span>` : ''}
            </div>
            <div class="gal-album-grid">
              ${albums
                .map((album) => {
                  const cover = getAlbumCover(album);
                  const count = getPhotosInLocation(album.id).length;
                  return `<div class="gal-album-card" data-open-album="${esc(album.id)}" data-drop-target="${esc(album.id)}" tabindex="0" role="button" aria-label="打开照片集 ${esc(album.name)}">
                    <div class="gal-album-card__tab"></div>
                    <div class="gal-album-card__thumb">
                      ${
                        cover
                          ? `<img src="${esc(cover)}" alt="${esc(album.name)}" loading="lazy" />`
                          : `<div class="gal-album-card__placeholder">${icon('folder', 4)}<span>空照片集</span></div>`
                      }
                      <span class="gal-album-card__count">${count} 张</span>
                    </div>
                    <div class="gal-album-card__body">
                      <strong>${esc(album.name)}</strong>
                      ${album.description ? `<p>${esc(album.description)}</p>` : ''}
                    </div>
                    ${
                      canEdit
                        ? `<div class="gal-album-card__ops">
                            <button class="sv-btn sv-btn--sm" type="button" data-edit-album="${esc(album.id)}">重命名</button>
                            <button class="sv-btn sv-btn--danger sv-btn--sm" type="button" data-del-album="${esc(album.id)}">删除</button>
                          </div>`
                        : ''
                    }
                  </div>`;
                })
                .join('')}
              ${
                canEdit
                  ? `<button class="gal-album-card gal-album-card--new" type="button" data-gal-new-album-card>
                      <div class="gal-album-card__new-inner">
                        ${icon('folder', 3)}
                        <strong>+ 新建照片集</strong>
                        <span>按旅行、日常或主题分类整理</span>
                      </div>
                    </button>`
                  : ''
              }
            </div>
          </section>`
        : '';

    // Photo Grid
    const photoSectionHead =
      viewMode === 'root'
        ? `<div class="gal-section__head">
            <h3>${icon('frame', 2)} 总目录照片 <small>(${vis.length})</small></h3>
            ${canEdit && albums.length > 0 && vis.length > 0 ? `<span class="gal-drag-tip">未放入照片集的照片会展示在这里</span>` : ''}
          </div>`
        : '';

    const gridClass = mode === 'panel' ? 'mp-photo-grid' : 'gallery-grid';
    const cardClass = mode === 'panel' ? 'mp-photo gal-photo-card' : 'photo-card sv-panel sv-panel--light gal-photo-card';
    const imgWrapClass = mode === 'panel' ? 'mp-photo__img' : 'photo-card__img';
    const tagClass = mode === 'panel' ? 'mp-photo__tag' : 'photo-card__tag';

    const photosBodyHtml = vis.length
      ? `<div class="${gridClass}">
          ${vis
            .map((p, idx) => {
              const curAlbumId = resolvePhotoAlbumId(p, albums);
              const curAlbumName = resolvePhotoAlbumName(p, albums);
              const isSelected = selectedIds.has(p.id);
              const showTag = viewMode === 'all';
              const tagText = curAlbumName ?? '总目录';
              return `<article
                class="${cardClass}${isSelected ? ' is-selected' : ''}${canEdit && !batchMode ? ' is-draggable' : ''}"
                data-photo-idx="${idx}"
                data-photo-id="${esc(p.id)}"
                ${canEdit && !batchMode ? 'draggable="true"' : ''}
                tabindex="0"
                role="button"
                aria-label="${batchMode ? '选择照片：' : '查看大图：'}${esc(p.caption ?? '照片')}"
              >
                <div class="${imgWrapClass}">
                  <img src="${esc(p.url)}" alt="${esc(p.caption ?? '照片')}" loading="lazy" draggable="false" />
                  ${showTag ? `<span class="${tagClass}">${esc(tagText)}</span>` : ''}
                  ${
                    batchMode
                      ? `<span class="gal-check-badge${isSelected ? ' is-checked' : ''}" aria-hidden="true">${isSelected ? icon('check', 1) : ''}</span>`
                      : ''
                  }
                </div>
                <div class="gal-photo-card__info">
                  <strong>${esc(p.caption ?? '未命名瞬间')}</strong>
                  <div class="meta">
                    ${p.takenAt ? `<span>${esc(formatValleyDate(p.takenAt))}</span>` : ''}
                    ${p.location ? `<span>${icon('pin', 1)}${esc(p.location)}</span>` : ''}
                  </div>
                </div>
                ${
                  canEdit && !batchMode
                    ? `<div class="gal-photo-card__move" data-no-open>
                        <div class="gal-photo-card__name">
                          <input
                            class="gal-caption-input"
                            type="text"
                            maxlength="100"
                            value="${esc(p.caption ?? '')}"
                            placeholder="输入照片名称…"
                            data-photo-caption="${esc(p.id)}"
                            data-initial-caption="${esc(p.caption ?? '')}"
                            aria-label="修改照片名称"
                            title="修改照片名称"
                          />
                          <button
                            class="sv-btn sv-btn--primary sv-btn--sm gal-date-save"
                            type="button"
                            data-save-photo-caption="${esc(p.id)}"
                            hidden
                          >保存</button>
                        </div>
                        <select class="gal-move-select" data-move-photo="${esc(p.id)}" aria-label="移动照片位置" title="移动到其他照片集或总目录">
                          ${buildAlbumOptionsHtml(curAlbumId)}
                        </select>
                        <div class="gal-photo-card__date">
                          <input
                            class="gal-date-input"
                            type="date"
                            value="${esc(p.takenAt ?? '')}"
                            data-photo-date="${esc(p.id)}"
                            data-initial-date="${esc(p.takenAt ?? '')}"
                            aria-label="修改拍摄日期"
                            title="修改拍摄日期"
                          />
                          <button
                            class="sv-btn sv-btn--primary sv-btn--sm gal-date-save"
                            type="button"
                            data-save-photo-date="${esc(p.id)}"
                            hidden
                          >保存</button>
                        </div>
                      </div>`
                    : ''
                }
              </article>`;
            })
            .join('')}
        </div>`
      : viewMode === 'album'
        ? `<div class="${mode === 'page' ? 'sv-panel' : ''}">${emptyState('这个照片集里还没有照片，点击上方「上传照片」或从其他位置移入吧', 'frame')}</div>`
        : viewMode === 'root' && albums.length > 0
          ? `<div class="gal-root-empty" data-drop-target="">
              <span>总目录下暂时没有散放的照片，照片都整齐地收在上方照片集里啦～</span>
            </div>`
          : `<div class="${mode === 'page' ? 'sv-panel' : ''}">${emptyState('相册里还没有照片，去拍下第一张合影吧', 'frame')}</div>`;

    host.innerHTML = `${headerHtml}
      ${notice ? `<div class="mp-toast">${esc(notice)}</div>` : ''}
      ${errorMsg ? `<div class="sv-auth-err">${esc(errorMsg)}</div>` : ''}
      ${createAlbumFormHtml}
      ${editAlbumFormHtml}
      ${uploadFormHtml}
      ${navBarHtml}
      ${albumCrumbHtml}
      ${quickPillsHtml}
      ${batchBarHtml}
      ${foldersHtml}
      <section class="gal-section">
        ${photoSectionHead}
        ${photosBodyHtml}
      </section>`;

    /* ---------- Event Bindings ---------- */

    // Top toggles (works for both panel header buttons & page nav buttons)
    host.querySelectorAll('[data-gal-toggle-upload]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (isUploading) return;
        showUpload = !showUpload;
        if (showUpload) {
          showCreateAlbum = false;
          editingAlbumId = null;
        } else {
          pendingUploads = [];
          uploadRetryDraft = null;
        }
        notice = '';
        errorMsg = '';
        render();
      });
    });

    host.querySelectorAll('[data-gal-toggle-album], [data-gal-new-album-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        showCreateAlbum = !showCreateAlbum;
        if (showCreateAlbum) {
          showUpload = false;
          editingAlbumId = null;
        }
        notice = '';
        errorMsg = '';
        render();
      });
    });

    host.querySelectorAll('[data-gal-toggle-batch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        batchMode = !batchMode;
        if (!batchMode) selectedIds.clear();
        notice = '';
        errorMsg = '';
        render();
      });
    });

    // View switches
    host.querySelector('[data-view-root]')?.addEventListener('click', () => {
      viewMode = 'root';
      activeAlbumId = null;
      notice = '';
      errorMsg = '';
      render();
    });
    host.querySelector('[data-view-all]')?.addEventListener('click', () => {
      viewMode = 'all';
      activeAlbumId = null;
      notice = '';
      errorMsg = '';
      render();
    });
    host.querySelector('[data-back-root]')?.addEventListener('click', () => {
      viewMode = 'root';
      activeAlbumId = null;
      render();
    });
    host.querySelector('[data-jump-root]')?.addEventListener('click', () => {
      viewMode = 'root';
      activeAlbumId = null;
      render();
    });
    host.querySelectorAll<HTMLElement>('[data-jump-album]').forEach((btn) => {
      btn.addEventListener('click', () => {
        viewMode = 'album';
        activeAlbumId = btn.dataset.jumpAlbum || null;
        render();
      });
    });

    // Open album card
    host.querySelectorAll<HTMLElement>('[data-open-album]').forEach((card) => {
      const open = () => {
        viewMode = 'album';
        activeAlbumId = card.dataset.openAlbum || null;
        notice = '';
        errorMsg = '';
        render();
      };
      card.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        open();
      });
      card.addEventListener('keydown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });

    // Edit / delete album buttons
    host.querySelectorAll<HTMLButtonElement>('[data-edit-album]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        editingAlbumId = btn.dataset.editAlbum || null;
        showCreateAlbum = false;
        showUpload = false;
        notice = '';
        errorMsg = '';
        render();
      });
    });
    host.querySelectorAll<HTMLButtonElement>('[data-del-album]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const album = albums.find((a) => a.id === btn.dataset.delAlbum);
        if (!album) return;
        btn.disabled = true;
        try {
          await doDeleteAlbum(album);
        } catch (err) {
          errorMsg = err instanceof Error ? err.message : '删除照片集失败';
          render();
        }
      });
    });

    // Create album form
    host.querySelector('[data-album-create-cancel]')?.addEventListener('click', () => {
      showCreateAlbum = false;
      render();
    });
    const createAlbumForm = host.querySelector<HTMLFormElement>('[data-album-create-form]');
    createAlbumForm?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(createAlbumForm);
      const name = String(fd.get('name') ?? '');
      const description = String(fd.get('description') ?? '');
      const submitBtn = createAlbumForm.querySelector<HTMLButtonElement>('[data-album-create-submit]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '创建中…';
      }
      try {
        const created = await doCreateAlbum(name, description);
        showCreateAlbum = false;
        notice = `📁 已新建照片集「${created.name}」`;
        errorMsg = '';
        opts.onCelebrate?.();
        render();
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : '新建照片集失败';
        render();
      }
    });

    // Edit album form
    host.querySelector('[data-album-edit-cancel]')?.addEventListener('click', () => {
      editingAlbumId = null;
      render();
    });
    const editAlbumForm = host.querySelector<HTMLFormElement>('[data-album-edit-form]');
    editAlbumForm?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!editingAlbumId) return;
      const fd = new FormData(editAlbumForm);
      const name = String(fd.get('name') ?? '');
      const description = String(fd.get('description') ?? '');
      const submitBtn = editAlbumForm.querySelector<HTMLButtonElement>('[data-album-edit-submit]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '保存中…';
      }
      try {
        await doRenameAlbum(editingAlbumId, name, description);
        editingAlbumId = null;
        notice = `✨ 已更新照片集「${name.trim()}」`;
        errorMsg = '';
        render();
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : '修改照片集失败';
        render();
      }
    });

    // Upload form (multi-select, unlimited count, max 50MB per file)
    host.querySelector('[data-gal-upload-cancel]')?.addEventListener('click', () => {
      if (isUploading) return;
      showUpload = false;
      pendingUploads = [];
      uploadRetryDraft = null;
      errorMsg = '';
      render();
    });
    const uploadAlbumSelect = host.querySelector<HTMLSelectElement>('[data-upload-album-select]');
    const newAlbumWrap = host.querySelector<HTMLElement>('[data-upload-new-album-wrap]');
    const newAlbumInput = newAlbumWrap?.querySelector<HTMLInputElement>('input[name="newAlbumName"]');
    uploadAlbumSelect?.addEventListener('change', () => {
      const isNew = uploadAlbumSelect.value === '__NEW__';
      if (newAlbumWrap) newAlbumWrap.hidden = !isNew;
      if (newAlbumInput) {
        newAlbumInput.required = isNew;
        if (isNew) newAlbumInput.focus();
      }
    });

    const uploadForm = host.querySelector<HTMLFormElement>('[data-gal-upload-form]');
    if (uploadForm) {
      const fileInput = uploadForm.querySelector<HTMLInputElement>('[data-gal-upload-input]');
      const dropzone = uploadForm.querySelector<HTMLElement>('[data-gal-upload-dropzone]');
      const queueHost = uploadForm.querySelector<HTMLElement>('[data-gal-upload-queue]');
      const inlineErrEl = uploadForm.querySelector<HTMLElement>('[data-gal-upload-err]');
      const progressWrap = uploadForm.querySelector<HTMLElement>('[data-gal-upload-progress]');
      const progressText = uploadForm.querySelector<HTMLElement>('[data-gal-upload-progress-text]');
      const progressPct = uploadForm.querySelector<HTMLElement>('[data-gal-upload-progress-pct]');
      const progressFill = uploadForm.querySelector<HTMLElement>('[data-gal-upload-progress-fill]');
      const submitBtn = uploadForm.querySelector<HTMLButtonElement>('[data-gal-upload-submit]');
      const cancelBtn = uploadForm.querySelector<HTMLButtonElement>('[data-gal-upload-cancel]');

      const setInlineError = (msg: string) => {
        if (!inlineErrEl) return;
        inlineErrEl.textContent = msg;
        inlineErrEl.hidden = !msg;
      };

      const addFilesToQueue = (files: FileList | File[]) => {
        const existingKeys = new Set(pendingUploads.map((item) => item.key));
        for (const file of Array.from(files)) {
          if (file.size === 0) continue;
          const key = `${file.name}::${file.size}::${file.lastModified}`;
          if (existingKeys.has(key)) continue;
          existingKeys.add(key);
          pendingUploads.push({
            key,
            file,
            oversized: file.size > MAX_PHOTO_FILE_SIZE_BYTES,
            invalidType: Boolean(file.type && !file.type.startsWith('image/')),
          });
        }
        setInlineError('');
        syncUploadQueueUi();
      };

      const syncUploadQueueUi = () => {
        if (submitBtn && !isUploading) {
          submitBtn.textContent =
            pendingUploads.length === 0
              ? '上传照片'
              : pendingUploads.length === 1
                ? '上传照片 (1 张)'
                : `批量上传 (${pendingUploads.length} 张)`;
        }
        if (!queueHost) return;
        if (!pendingUploads.length) {
          queueHost.hidden = true;
          queueHost.innerHTML = '';
          return;
        }

        const totalBytes = pendingUploads.reduce((sum, item) => sum + item.file.size, 0);
        const invalidCount = pendingUploads.filter((item) => item.oversized || item.invalidType).length;

        queueHost.hidden = false;
        queueHost.innerHTML = `<div class="gal-upload-queue__head">
            <div class="gal-upload-queue__summary">
              已选 <b>${pendingUploads.length}</b> 张照片 · 共 ${formatFileSize(totalBytes)}
              ${invalidCount > 0 ? `<span class="gal-upload-queue__warn">（含 ${invalidCount} 张超限或非图片）</span>` : ''}
            </div>
            <div class="gal-upload-queue__ops">
              ${invalidCount > 0 ? `<button class="sv-btn sv-btn--sm" type="button" data-gal-remove-invalid ${isUploading ? 'disabled' : ''}>移除不可上传项</button>` : ''}
              <button class="sv-btn sv-btn--sm" type="button" data-gal-clear-files ${isUploading ? 'disabled' : ''}>清空已选</button>
            </div>
          </div>
          <ul class="gal-upload-list">
            ${pendingUploads
              .map((item, i) => {
                const badge = item.oversized
                  ? `<span class="gal-upload-badge gal-upload-badge--err">超过 ${MAX_PHOTO_FILE_SIZE_MB}MB</span>`
                  : item.invalidType
                    ? `<span class="gal-upload-badge gal-upload-badge--err">非图片</span>`
                    : item.error
                      ? `<span class="gal-upload-badge gal-upload-badge--err" title="${esc(item.error)}">失败</span>`
                      : '';
                return `<li class="gal-upload-list__item${item.oversized || item.invalidType || item.error ? ' is-invalid' : ''}">
                  <span class="gal-upload-list__idx">${i + 1}.</span>
                  <span class="gal-upload-list__name" title="${esc(item.file.name)}">${esc(item.file.name)}</span>
                  <span class="gal-upload-list__size">${formatFileSize(item.file.size)}</span>
                  ${badge}
                  <button class="gal-upload-list__rm" type="button" data-gal-remove-file="${esc(item.key)}" aria-label="移除 ${esc(item.file.name)}" ${isUploading ? 'disabled' : ''}>×</button>
                </li>`;
              })
              .join('')}
          </ul>`;

        queueHost.querySelector('[data-gal-remove-invalid]')?.addEventListener('click', () => {
          if (isUploading) return;
          pendingUploads = pendingUploads.filter((item) => !item.oversized && !item.invalidType);
          setInlineError('');
          syncUploadQueueUi();
        });

        queueHost.querySelector('[data-gal-clear-files]')?.addEventListener('click', () => {
          if (isUploading) return;
          pendingUploads = [];
          setInlineError('');
          syncUploadQueueUi();
        });

        queueHost.querySelectorAll<HTMLButtonElement>('[data-gal-remove-file]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (isUploading) return;
            const key = btn.dataset.galRemoveFile;
            pendingUploads = pendingUploads.filter((item) => item.key !== key);
            setInlineError('');
            syncUploadQueueUi();
          });
        });
      };

      fileInput?.addEventListener('change', () => {
        if (fileInput.files && fileInput.files.length > 0) {
          addFilesToQueue(fileInput.files);
          fileInput.value = '';
        }
      });

      if (dropzone) {
        dropzone.addEventListener('dragover', (e) => {
          if (isUploading || draggingPhotoId) return;
          if (!e.dataTransfer?.types.includes('Files')) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          dropzone.classList.add('is-drag-over');
        });
        dropzone.addEventListener('dragleave', () => {
          dropzone.classList.remove('is-drag-over');
        });
        dropzone.addEventListener('drop', (e) => {
          dropzone.classList.remove('is-drag-over');
          if (isUploading || draggingPhotoId) return;
          if (!e.dataTransfer?.files?.length) return;
          e.preventDefault();
          addFilesToQueue(e.dataTransfer.files);
        });
      }

      syncUploadQueueUi();

      uploadForm.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (isUploading) return;

        if (!pendingUploads.length) {
          setInlineError('请先选择至少一张照片');
          return;
        }

        const oversized = pendingUploads.filter((item) => item.oversized);
        if (oversized.length > 0) {
          setInlineError(
            `有 ${oversized.length} 张照片超过 ${MAX_PHOTO_FILE_SIZE_MB}MB 限制（如「${oversized[0]!.file.name}」），请点击「移除不可上传项」后再上传`
          );
          return;
        }

        const invalidTypes = pendingUploads.filter((item) => item.invalidType);
        if (invalidTypes.length > 0) {
          setInlineError(
            `有 ${invalidTypes.length} 个文件不是图片格式（如「${invalidTypes[0]!.file.name}」），请先移除后再上传`
          );
          return;
        }

        const fd = new FormData(uploadForm);
        const rawAlbumVal = String(fd.get('albumId') ?? '');
        const newAlbumName = String(fd.get('newAlbumName') ?? '').trim();
        const caption = String(fd.get('caption') ?? '').trim() || undefined;
        const takenAt = String(fd.get('takenAt') ?? '').trim() || undefined;
        const location = String(fd.get('location') ?? '').trim() || undefined;

        const setFormLocked = (locked: boolean) => {
          isUploading = locked;
          if (fileInput) fileInput.disabled = locked;
          if (submitBtn) submitBtn.disabled = locked;
          if (cancelBtn) cancelBtn.disabled = locked;
          uploadForm.querySelectorAll<HTMLButtonElement>('[data-gal-remove-file], [data-gal-clear-files], [data-gal-remove-invalid]').forEach((b) => {
            b.disabled = locked;
          });
        };

        setInlineError('');
        errorMsg = '';
        notice = '';
        setFormLocked(true);
        if (submitBtn) submitBtn.textContent = '准备上传…';

        let targetAlbumId: RecordId | null = null;
        let targetAlbumName: string | undefined;
        try {
          if (rawAlbumVal === '__NEW__') {
            const createdAlbum = await doCreateAlbum(newAlbumName);
            targetAlbumId = createdAlbum.id;
            targetAlbumName = createdAlbum.name;
          } else if (rawAlbumVal) {
            const found = getAlbums().find((a) => a.id === rawAlbumVal);
            if (found) {
              targetAlbumId = found.id;
              targetAlbumName = found.name;
            }
          }
        } catch (err) {
          setFormLocked(false);
          syncUploadQueueUi();
          setInlineError(err instanceof Error ? err.message : '创建照片集失败');
          return;
        }

        const queue = pendingUploads.map((item) => ({ ...item, error: undefined }));
        const total = queue.length;
        let finished = 0;
        let nextIndex = 0;
        const succeededPhotos: PhotoItem[] = [];
        const failedItems: PendingUploadItem[] = [];

        const updateProgress = (currentName?: string) => {
          const pct = total > 0 ? Math.round((finished / total) * 100) : 0;
          if (progressWrap) progressWrap.hidden = false;
          if (progressText) {
            progressText.textContent =
              finished >= total
                ? `已完成 ${total} / ${total} 张`
                : `正在上传 ${finished} / ${total} 张${currentName ? `（${currentName}）` : ''}…`;
          }
          if (progressPct) progressPct.textContent = `${pct}%`;
          if (progressFill) progressFill.style.width = `${pct}%`;
          if (submitBtn) submitBtn.textContent = `上传中 (${finished}/${total})…`;
        };

        updateProgress(queue[0]?.file.name);

        const uploadOne = async (item: PendingUploadItem, idx: number): Promise<void> => {
          if (isDemoMode()) {
            succeededPhotos.push({
              id: `demo-photo-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
              url: URL.createObjectURL(item.file),
              caption,
              takenAt,
              location,
              albumId: targetAlbumId,
              album: targetAlbumName,
              createdAt: new Date().toISOString(),
            });
            return;
          }

          const uploaded = await uploadPhotoFile(item.file, 'gallery');
          try {
            const createdPhoto = await dataProvider.createPhoto({
              url: uploaded.publicUrl,
              storagePath: uploaded.storagePath,
              caption,
              takenAt,
              location,
              albumId: targetAlbumId,
              album: targetAlbumName,
            });
            succeededPhotos.push(createdPhoto);
          } catch (dbErr) {
            await deletePhotoFile(uploaded.storagePath).catch(() => {});
            throw dbErr;
          }
        };

        const workerCount = Math.min(UPLOAD_CONCURRENCY, total);
        await Promise.all(
          Array.from({ length: workerCount }, async () => {
            while (true) {
              const curIdx = nextIndex;
              nextIndex += 1;
              if (curIdx >= total) break;
              const item = queue[curIdx]!;
              updateProgress(item.file.name);
              try {
                await uploadOne(item, curIdx);
              } catch (err) {
                failedItems.push({
                  ...item,
                  error: err instanceof Error ? err.message : '上传失败',
                });
              } finally {
                finished += 1;
                updateProgress();
              }
            }
          })
        );

        isUploading = false;

        if (succeededPhotos.length > 0) {
          store.setPhotos(sortPhotosList([...succeededPhotos, ...getPhotos()]));
        }

        if (failedItems.length === 0) {
          pendingUploads = [];
          uploadRetryDraft = null;
          showUpload = false;
          errorMsg = '';
          const destText = targetAlbumName ? `照片集「${targetAlbumName}」` : '总目录';
          notice =
            succeededPhotos.length === 1
              ? `📸 照片已上传至${destText}`
              : `📸 已成功上传 ${succeededPhotos.length} 张照片至${destText}`;
          opts.onCelebrate?.();
          render();
        } else {
          pendingUploads = failedItems;
          uploadRetryDraft = {
            albumId: targetAlbumId,
            takenAt,
            caption,
            location,
          };
          showUpload = true;
          notice =
            succeededPhotos.length > 0
              ? `📸 已成功上传 ${succeededPhotos.length} 张照片，以下 ${failedItems.length} 张失败（已保留在列表，可直接重试）`
              : '';
          const summary = failedItems
            .slice(0, 3)
            .map((item) => `${item.file.name}（${item.error ?? '上传失败'}）`)
            .join('；');
          errorMsg = `${failedItems.length} 张照片上传失败：${summary}${failedItems.length > 3 ? ` 等 ${failedItems.length} 项` : ''}`;
          render();
        }
      });
    }

    // Batch actions
    host.querySelector('[data-batch-exit]')?.addEventListener('click', () => {
      batchMode = false;
      selectedIds.clear();
      render();
    });
    host.querySelector('[data-batch-select-all]')?.addEventListener('click', () => {
      const allSelected = vis.length > 0 && vis.every((p) => selectedIds.has(p.id));
      if (allSelected) {
        vis.forEach((p) => selectedIds.delete(p.id));
      } else {
        vis.forEach((p) => selectedIds.add(p.id));
      }
      render();
    });
    host.querySelector<HTMLButtonElement>('[data-batch-apply]')?.addEventListener('click', async (ev) => {
      const targetSel = host.querySelector<HTMLSelectElement>('[data-batch-target]');
      const targetId = targetSel?.value || null;
      const btn = ev.currentTarget as HTMLButtonElement;
      btn.disabled = true;
      btn.textContent = '移动中…';
      try {
        await doMovePhotos(Array.from(selectedIds), targetId);
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : '批量移动失败';
        render();
      }
    });
    host.querySelector<HTMLButtonElement>('[data-batch-date-apply]')?.addEventListener('click', async (ev) => {
      const dateInput = host.querySelector<HTMLInputElement>('[data-batch-date]');
      const nextDate = dateInput?.value ?? '';
      const btn = ev.currentTarget as HTMLButtonElement;
      btn.disabled = true;
      btn.textContent = '保存中…';
      try {
        await doUpdatePhotosDate(Array.from(selectedIds), nextDate);
      } catch (err) {
        errorMsg = err instanceof Error ? err.message : '批量修改日期失败';
        render();
      }
    });

    // Photo card interactions: click (lightbox or select), move select, drag start
    host.querySelectorAll<HTMLElement>('[data-photo-idx]').forEach((card) => {
      const idx = Number(card.dataset.photoIdx);
      const photoId = card.dataset.photoId!;

      const activate = () => {
        if (batchMode) {
          if (selectedIds.has(photoId)) selectedIds.delete(photoId);
          else selectedIds.add(photoId);
          render();
          return;
        }
        if (mode === 'panel') {
          inlineLightboxIdx = idx;
          errorMsg = '';
          render();
        } else {
          openPageLightbox(vis, idx);
        }
      };

      card.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('[data-no-open]')) return;
        activate();
      });
      card.addEventListener('keydown', (e) => {
        if ((e.target as HTMLElement).closest('[data-no-open]')) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });

      if (canEdit && !batchMode) {
        card.addEventListener('dragstart', (e) => {
          if ((e.target as HTMLElement).closest('[data-no-open]')) {
            e.preventDefault();
            return;
          }
          draggingPhotoId = photoId;
          host.classList.add('is-dragging-photo');
          card.classList.add('is-dragging');
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', photoId);
          }
        });
        card.addEventListener('dragend', () => {
          draggingPhotoId = null;
          host.classList.remove('is-dragging-photo');
          card.classList.remove('is-dragging');
          host.querySelectorAll('.is-drop-over').forEach((el) => el.classList.remove('is-drop-over'));
        });
      }
    });

    // Quick per-card move dropdown
    host.querySelectorAll<HTMLSelectElement>('[data-move-photo]').forEach((sel) => {
      sel.addEventListener('click', (e) => e.stopPropagation());
      sel.addEventListener('change', async () => {
        const photoId = sel.dataset.movePhoto!;
        const targetId = sel.value || null;
        sel.disabled = true;
        try {
          await doMovePhotos([photoId], targetId);
        } catch (err) {
          errorMsg = err instanceof Error ? err.message : '移动照片失败';
          render();
        }
      });
    });

    // Quick per-card caption editor
    host.querySelectorAll<HTMLInputElement>('[data-photo-caption]').forEach((input) => {
      const photoId = input.dataset.photoCaption!;
      const initialCaption = (input.dataset.initialCaption ?? '').trim();
      const saveBtn = host.querySelector<HTMLButtonElement>(`[data-save-photo-caption="${CSS.escape(photoId)}"]`);

      const syncBtn = () => {
        if (saveBtn) saveBtn.hidden = input.value.trim() === initialCaption;
      };

      const commitCaption = async () => {
        if (input.value.trim() === initialCaption) return;
        input.disabled = true;
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.textContent = '…';
        }
        try {
          await doUpdatePhotoCaption(photoId, input.value);
        } catch (err) {
          errorMsg = err instanceof Error ? err.message : '修改照片名称失败';
          render();
        }
      };

      input.addEventListener('click', (e) => e.stopPropagation());
      input.addEventListener('input', syncBtn);
      input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          void commitCaption();
        } else if (e.key === 'Escape') {
          input.value = input.dataset.initialCaption ?? '';
          syncBtn();
          input.blur();
        }
      });
      saveBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        void commitCaption();
      });
    });

    // Quick per-card date editor
    host.querySelectorAll<HTMLInputElement>('[data-photo-date]').forEach((input) => {
      const photoId = input.dataset.photoDate!;
      const initialDate = input.dataset.initialDate ?? '';
      const saveBtn = host.querySelector<HTMLButtonElement>(`[data-save-photo-date="${CSS.escape(photoId)}"]`);

      const syncBtn = () => {
        if (saveBtn) saveBtn.hidden = input.value === initialDate;
      };

      const commitDate = async () => {
        if (input.value === initialDate) return;
        input.disabled = true;
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.textContent = '…';
        }
        try {
          await doUpdatePhotosDate([photoId], input.value);
        } catch (err) {
          errorMsg = err instanceof Error ? err.message : '修改拍摄日期失败';
          render();
        }
      };

      input.addEventListener('click', (e) => e.stopPropagation());
      input.addEventListener('input', syncBtn);
      input.addEventListener('change', syncBtn);
      input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          void commitDate();
        }
      });
      saveBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        void commitDate();
      });
    });

    // Bind drop targets (album cards, root tabs, quick pills, root empty drop zone)
    if (canEdit) {
      host.querySelectorAll<HTMLElement>('[data-drop-target]').forEach((target) => {
        const targetAlbumId = target.dataset.dropTarget || null;
        bindDropTarget(target, targetAlbumId);
      });
    }
  }

  return {
    render,
    destroy: () => {
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
