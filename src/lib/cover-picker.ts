/**
 * 时间线封面选择器（支持从相册已有照片中选取，或本地上传新图片）：
 *  - 复用照片集分类筛选（全部 / 总目录 / 各照片集）
 *  - 同时服务于地图时间线面板、独立时间线页面的新增与更换封面流程
 */
import { resolvePhotoAlbumId, resolvePhotoAlbumName } from '@/lib/gallery-view';
import { formatValleyDate } from '@/lib/love-time';
import {
  getMediaStorageLabel,
  MAX_PHOTO_FILE_SIZE_BYTES,
  MAX_PHOTO_FILE_SIZE_MB,
} from '@/lib/supabase';
import { esc, icon } from '@/lib/ui';
import type { PhotoAlbum, PhotoItem } from '@/types/love';

export interface CoverSelection {
  mode: 'gallery' | 'upload' | 'none';
  galleryUrl?: string;
  file?: File | null;
}

export interface CoverPickerHandle {
  getSelection: () => CoverSelection;
  destroy: () => void;
}

export interface CoverPickerOptions {
  host: HTMLElement;
  photos: PhotoItem[];
  albums: PhotoAlbum[];
  initialUrl?: string;
  /** 当宿主未提前拉取相册数据时，可传入异步加载器 */
  loadGallery?: () => Promise<{ photos: PhotoItem[]; albums: PhotoAlbum[] }>;
}

export function mountTimelineCoverPicker(opts: CoverPickerOptions): CoverPickerHandle {
  const { host } = opts;
  let photos = opts.photos;
  let albums = opts.albums;
  let loading = false;
  let loadErr = '';
  let uploadErr = '';

  let tab: 'gallery' | 'upload' = 'gallery';
  let filterKey = 'ALL'; // 'ALL' | 'ROOT' | albumId
  let selectedGalleryUrl: string | undefined = opts.initialUrl || undefined;
  let selectedFile: File | null = null;
  let previewObjectUrl: string | null = null;

  const revokePreview = () => {
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }
  };

  const getFilteredPhotos = (): PhotoItem[] => {
    if (filterKey === 'ALL') return photos;
    if (filterKey === 'ROOT') return photos.filter((p) => resolvePhotoAlbumId(p, albums) === null);
    return photos.filter((p) => resolvePhotoAlbumId(p, albums) === filterKey);
  };

  const render = () => {
    const activePreviewUrl =
      tab === 'upload' && previewObjectUrl
        ? previewObjectUrl
        : selectedGalleryUrl;
    const activePreviewPhoto = selectedGalleryUrl
      ? photos.find((p) => p.url === selectedGalleryUrl)
      : undefined;

    const previewHtml = activePreviewUrl
      ? `<div class="cp-preview">
          <img src="${esc(activePreviewUrl)}" alt="封面预览" />
          <div class="cp-preview__info">
            <strong>${
              tab === 'upload' && selectedFile
                ? `本地图片：${esc(selectedFile.name)}`
                : activePreviewPhoto
                  ? `相册照片：${esc(activePreviewPhoto.caption || '未命名瞬间')}`
                  : '当前封面'
            }</strong>
            <span>${
              tab === 'upload' && selectedFile
                ? `${(selectedFile.size / 1024).toFixed(0)} KB · 保存时自动上传`
                : activePreviewPhoto
                  ? `${resolvePhotoAlbumName(activePreviewPhoto, albums) ?? '总目录'}${activePreviewPhoto.takenAt ? ` · ${formatValleyDate(activePreviewPhoto.takenAt)}` : ''}`
                  : '已选定封面图片'
            }</span>
          </div>
          <button class="sv-btn sv-btn--sm" type="button" data-cp-clear>清除封面</button>
        </div>`
      : '';

    const rootCount = photos.filter((p) => resolvePhotoAlbumId(p, albums) === null).length;
    const filtered = getFilteredPhotos();

    let bodyHtml = '';
    if (tab === 'gallery') {
      if (loading) {
        bodyHtml = `<div class="cp-empty">正在搬出相册照片…</div>`;
      } else if (loadErr) {
        bodyHtml = `<div class="sv-auth-err">${esc(loadErr)}</div>`;
      } else if (!photos.length) {
        bodyHtml = `<div class="cp-empty">相册里还没有已上传的照片，可先去相册上传，或切换到「本地上传」直接传图。</div>`;
      } else {
        const filterPills = [
          { key: 'ALL', label: `全部 (${photos.length})` },
          ...(rootCount > 0 ? [{ key: 'ROOT', label: `总目录 (${rootCount})` }] : []),
          ...albums
            .map((a) => ({
              key: a.id,
              label: `${a.name} (${photos.filter((p) => resolvePhotoAlbumId(p, albums) === a.id).length})`,
            }))
            .filter((x) => !x.label.endsWith('(0)')),
        ];

        bodyHtml = `${
          filterPills.length > 1
            ? `<div class="cp-filters">${filterPills
                .map(
                  (f) =>
                    `<button class="sv-btn sv-btn--sm" type="button" data-cp-filter="${esc(f.key)}" aria-pressed="${
                      filterKey === f.key
                    }">${esc(f.label)}</button>`
                )
                .join('')}</div>`
            : ''
        }
        ${
          filtered.length
            ? `<div class="cp-grid">${filtered
                .map((p) => {
                  const isSel = selectedGalleryUrl === p.url;
                  const albName = resolvePhotoAlbumName(p, albums);
                  return `<button
                    class="cp-item${isSel ? ' is-selected' : ''}"
                    type="button"
                    data-cp-pick="${esc(p.url)}"
                    aria-pressed="${isSel}"
                    title="${esc(p.caption || '选择这张照片作为封面')}"
                  >
                    <div class="cp-item__img">
                      <img src="${esc(p.url)}" alt="${esc(p.caption ?? '相册照片')}" loading="lazy" />
                      ${isSel ? `<span class="cp-item__check">${icon('check', 1)}</span>` : ''}
                    </div>
                    <span class="cp-item__cap">${esc(p.caption || albName || '未命名')}</span>
                  </button>`;
                })
                .join('')}</div>`
            : `<div class="cp-empty">当前分类下暂无照片</div>`
        }`;
      }
    } else {
      bodyHtml = `<div class="cp-upload">
        ${uploadErr ? `<div class="sv-auth-err">${esc(uploadErr)}</div>` : ''}
        <input type="file" accept="image/*" data-cp-file />
        <p class="cp-upload__hint">支持 JPG / PNG / WebP / GIF / AVIF，单张 ≤${MAX_PHOTO_FILE_SIZE_MB}MB（${esc(getMediaStorageLabel())}）。</p>
      </div>`;
    }

    host.innerHTML = `<div class="cp-box">
      <div class="cp-tabs">
        <button class="sv-btn sv-btn--sm" type="button" data-cp-tab="gallery" aria-pressed="${tab === 'gallery'}">
          ${icon('frame', 1)} 从相册选取 (${photos.length})
        </button>
        <button class="sv-btn sv-btn--sm" type="button" data-cp-tab="upload" aria-pressed="${tab === 'upload'}">
          本地上传图片
        </button>
      </div>
      ${previewHtml}
      ${bodyHtml}
    </div>`;

    host.querySelectorAll<HTMLButtonElement>('[data-cp-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tab = btn.dataset.cpTab === 'upload' ? 'upload' : 'gallery';
        render();
      });
    });

    host.querySelector('[data-cp-clear]')?.addEventListener('click', () => {
      selectedGalleryUrl = undefined;
      selectedFile = null;
      uploadErr = '';
      revokePreview();
      render();
    });

    host.querySelectorAll<HTMLButtonElement>('[data-cp-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterKey = btn.dataset.cpFilter ?? 'ALL';
        render();
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-cp-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const url = btn.dataset.cpPick!;
        if (selectedGalleryUrl === url) {
          selectedGalleryUrl = undefined;
        } else {
          selectedGalleryUrl = url;
          selectedFile = null;
          revokePreview();
        }
        render();
      });
    });

    const fileInput = host.querySelector<HTMLInputElement>('[data-cp-file]');
    fileInput?.addEventListener('change', () => {
      const f = fileInput.files?.[0] ?? null;
      revokePreview();
      if (f && f.size > MAX_PHOTO_FILE_SIZE_BYTES) {
        selectedFile = null;
        uploadErr = `单张图片请小于 ${MAX_PHOTO_FILE_SIZE_MB}MB`;
      } else if (f && f.size > 0) {
        uploadErr = '';
        selectedFile = f;
        selectedGalleryUrl = undefined;
        previewObjectUrl = URL.createObjectURL(f);
      } else {
        uploadErr = '';
        selectedFile = null;
      }
      render();
    });
  };

  if (opts.loadGallery && !photos.length) {
    loading = true;
    render();
    opts
      .loadGallery()
      .then((res) => {
        photos = res.photos;
        albums = res.albums;
        loading = false;
        render();
      })
      .catch((err) => {
        loading = false;
        loadErr = err instanceof Error ? err.message : '加载相册照片失败';
        render();
      });
  } else {
    render();
  }

  return {
    getSelection: (): CoverSelection => {
      if (tab === 'upload' && selectedFile && selectedFile.size > 0) {
        return { mode: 'upload', file: selectedFile };
      }
      if (selectedGalleryUrl) {
        return { mode: 'gallery', galleryUrl: selectedGalleryUrl };
      }
      if (selectedFile && selectedFile.size > 0) {
        return { mode: 'upload', file: selectedFile };
      }
      return { mode: 'none' };
    },
    destroy: () => {
      revokePreview();
    },
  };
}
