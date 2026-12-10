'use client';

import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import Image from 'next/image';
import {
  UploadCloud,
  Image as ImageIcon,
  X,
  RefreshCw,
  ExternalLink,
  Link as LinkIcon,
  Plus,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { fetchApi } from '@/lib/api';
import { isValidImageSrc, normalizeImageSrc } from '@/lib/imageBlender';
import { DEFAULT_PRODUCT_IMAGE } from '@/lib/utils';
import SafeImage from '@/components/ui/SafeImage';

interface SingleImageUploadProps {
  label: string;
  required?: boolean;
  value: string;
  onChange: (url: string) => void;
  helperText?: string;
  onUploadingChange?: (isUploading: boolean) => void;
}

export function SingleImageUpload({
  label,
  required = false,
  value,
  onChange,
  helperText = 'PNG, JPG, JPEG, WEBP hoặc GIF (Tối đa 10MB)',
  onUploadingChange,
}: SingleImageUploadProps) {
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const urlInputId = useId();
  const fileInputId = useId();

  const normalizedValue = normalizeImageSrc(value);
  const isValidFormat = isValidImageSrc(normalizedValue);
  const imageLoadError = Boolean(normalizedValue && failedImageSrc === normalizedValue);

  useEffect(() => {
    onUploadingChange?.(isUploading);
  }, [isUploading, onUploadingChange]);

  const handleUploadFile = useCallback(
    async (file: File) => {
      setErrorMsg(null);

      // Validate size (10MB max)
      if (file.size > 10 * 1024 * 1024) {
        setErrorMsg('Dung lượng tệp vượt quá 10MB. Vui lòng chọn tệp nhỏ hơn.');
        return;
      }

      // Validate extension
      const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
      if (!allowed.includes(file.type.toLowerCase())) {
        setErrorMsg('Định dạng tệp không hợp lệ. Chỉ chấp nhận PNG, JPG, JPEG, WEBP, GIF.');
        return;
      }

      setIsUploading(true);
      try {
        const formData = new FormData();
        formData.append('image', file);

        const res = await fetchApi('/upload', {
          method: 'POST',
          body: formData,
        });

        if (res.success && res.data?.url) {
          setFailedImageSrc(null);
          onChange(res.data.url);
        } else {
          setErrorMsg(res.message || 'Tải ảnh lên máy chủ thất bại');
        }
      } catch {
        setErrorMsg('Đã có lỗi xảy ra trong quá trình tải ảnh.');
      } finally {
        setIsUploading(false);
      }
    },
    [onChange]
  );

  // Allow pasting image binary (Ctrl+V) anywhere while modal/uploader is mounted,
  // without hijacking text pastes inside external <input>/<textarea> fields.
  useEffect(() => {
    const handleWindowPaste = (e: ClipboardEvent) => {
      if (isUploading || e.defaultPrevented) return;
      const items = e.clipboardData?.items;
      if (!items) return;

      const activeEl = document.activeElement as HTMLElement | null;
      const isInsideUploader = Boolean(activeEl && containerRef.current?.contains(activeEl));
      const isExternalTextField = Boolean(
        activeEl &&
          !isInsideUploader &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.isContentEditable)
      );
      const plainText = (e.clipboardData?.getData('text/plain') || '').trim();

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          if (isExternalTextField && plainText.length > 0) {
            return;
          }
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleUploadFile(file);
            return;
          }
        }
      }

      // If focused inside the uploader dropzone (not in an input) and user pastes a valid image URL/path
      if (isInsideUploader && activeEl?.tagName !== 'INPUT' && plainText) {
        const normalized = normalizeImageSrc(plainText);
        if (isValidImageSrc(normalized)) {
          e.preventDefault();
          setErrorMsg(null);
          setFailedImageSrc(null);
          onChange(normalized);
        }
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [isUploading, handleUploadFile, onChange]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleUploadFile(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleUploadFile(file);
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    if (isUploading) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          handleUploadFile(file);
          return;
        }
      }
    }
  };

  return (
    <div ref={containerRef} className="space-y-2.5" onPaste={handlePaste}>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <label
          htmlFor={mode === 'url' ? urlInputId : fileInputId}
          className="block font-semibold text-slate-800 dark:text-zinc-200 text-sm font-sans"
        >
          {label} {required && <span className="text-rose-600 dark:text-rose-400">*</span>}
        </label>
        <div className="flex items-center gap-1 bg-surface-subtle/60 dark:bg-surface-elevated p-1 rounded-lg text-xs font-sans">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`min-h-[40px] px-3 py-1.5 rounded-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
              mode === 'upload'
                ? 'bg-surface-card text-slate-950 dark:text-white hairline-border font-semibold shadow-sm'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white font-medium'
            }`}
          >
            Từ máy tính
          </button>
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`min-h-[40px] px-3 py-1.5 rounded-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
              mode === 'url'
                ? 'bg-surface-card text-slate-950 dark:text-white hairline-border font-semibold shadow-sm'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white font-medium'
            }`}
          >
            Nhập URL
          </button>
        </div>
      </div>

      <input
        id={fileInputId}
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
        className="hidden"
        onChange={handleFileChange}
      />

      {mode === 'url' ? (
        <div className="space-y-2">
          <div className="relative">
            <input
              id={urlInputId}
              type="text"
              aria-label={label}
              placeholder="https://images.unsplash.com/photo-... hoặc /uploads/..."
              value={value}
              onChange={(e) => {
                setErrorMsg(null);
                setFailedImageSrc(null);
                onChange(e.target.value);
              }}
              onBlur={() => {
                if (value) {
                  const normalized = normalizeImageSrc(value);
                  if (normalized !== value) {
                    setFailedImageSrc(null);
                    onChange(normalized);
                  }
                }
              }}
              className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-lg bg-surface-elevated/60 dark:bg-surface-elevated hairline-border text-sm font-sans text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 focus-visible:border-sky-600 dark:focus-visible:border-sky-400"
            />
            <LinkIcon className="w-4 h-4 text-slate-500 dark:text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          </div>
          {value.trim() && (
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-surface-subtle/40 dark:bg-surface-elevated/70 hairline-border surface-bevel">
              <div className="relative w-12 h-12 rounded-lg overflow-hidden hairline-border flex-shrink-0 bg-surface-subtle/50 flex items-center justify-center">
                {!isValidFormat || imageLoadError ? (
                  <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                ) : (
                  <Image
                    src={normalizedValue}
                    alt="Xem trước ảnh"
                    fill
                    className="object-cover"
                    unoptimized
                    onError={() => setFailedImageSrc(normalizedValue)}
                    onLoad={() => setFailedImageSrc(null)}
                  />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-mono text-slate-600 dark:text-zinc-400 truncate">{normalizedValue}</p>
                {!isValidFormat ? (
                  <p className="text-xs font-sans text-amber-700 dark:text-amber-400 mt-0.5">
                    Đường dẫn cần bắt đầu bằng https://, http:// hoặc /uploads/...
                  </p>
                ) : imageLoadError ? (
                  <div className="flex items-center flex-wrap gap-2 mt-1">
                    <p className="text-xs font-sans text-rose-700 dark:text-rose-400">
                      Không tải được ảnh từ đường dẫn này (404 hoặc bị chặn).
                    </p>
                    <button
                      type="button"
                      onClick={() => setFailedImageSrc(null)}
                      className="min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-sans font-semibold text-sky-700 dark:text-sky-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                    >
                      Thử lại
                    </button>
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => {
                  setFailedImageSrc(null);
                  onChange('');
                }}
                aria-label="Xóa ảnh"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                title="Xóa ảnh"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div>
          {value.trim() ? (
            /* Preview existing uploaded image */
            <div className="relative group rounded-xl hairline-border surface-bevel bg-surface-subtle/40 dark:bg-surface-elevated/70 p-3 flex items-center gap-3.5 transition-all">
              <div className="relative w-16 h-16 rounded-lg overflow-hidden hairline-border flex-shrink-0 bg-surface-subtle/50 shadow-sm flex items-center justify-center">
                {!isValidFormat || imageLoadError ? (
                  <AlertCircle className="w-6 h-6 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                ) : (
                  <Image
                    src={normalizedValue}
                    alt="Ảnh xem trước"
                    fill
                    className="object-cover"
                    unoptimized
                    onError={() => setFailedImageSrc(normalizedValue)}
                    onLoad={() => setFailedImageSrc(null)}
                  />
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                {!isValidFormat || imageLoadError ? (
                  <div className="flex items-center flex-wrap gap-1.5 text-rose-700 dark:text-rose-400 font-semibold text-xs font-sans">
                    <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                    <span>Không thể hiển thị ảnh (kiểm tra lại đường dẫn)</span>
                    {imageLoadError && (
                      <button
                        type="button"
                        onClick={() => setFailedImageSrc(null)}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-sans font-semibold text-sky-700 dark:text-sky-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                      >
                        Thử lại
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold text-xs font-sans">
                    <ImageIcon className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                    <span>Ảnh đã sẵn sàng (Hỗ trợ Ctrl+V để dán ảnh mới)</span>
                  </div>
                )}
                <p className="text-xs font-mono text-slate-600 dark:text-zinc-400 truncate w-full">{normalizedValue}</p>

                <div className="flex items-center flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-sans font-semibold bg-surface-elevated hover:bg-surface-subtle text-slate-900 dark:text-white hairline-border transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                  >
                    {isUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>Đổi ảnh</span>
                  </button>

                  {isValidFormat && (
                    <a
                      href={normalizedValue}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Xem ảnh gốc"
                      className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white hover:bg-surface-elevated transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
                      title="Xem ảnh gốc"
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setFailedImageSrc(null);
                      onChange('');
                    }}
                    aria-label="Xóa ảnh"
                    className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    title="Xóa ảnh"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Upload Dropzone */
            <div
              role="button"
              tabIndex={0}
              aria-label={`${label} — Bấm để chọn tệp, kéo thả hoặc dán ảnh`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !isUploading && fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`border border-dashed rounded-xl p-4 text-center cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400 ${
                isDragging
                  ? 'border-sky-600 bg-sky-500/10 dark:border-sky-400 dark:bg-sky-400/10 scale-[0.99]'
                  : 'border-slate-300 dark:border-white/15 hover:border-sky-600/60 dark:hover:border-sky-400/60 bg-surface-subtle/20 dark:bg-surface-elevated/40'
              }`}
            >
              {isUploading ? (
                <div className="flex flex-col items-center justify-center py-3 space-y-2">
                  <Loader2 className="w-6 h-6 text-sky-700 dark:text-sky-400 animate-spin" aria-hidden="true" />
                  <p className="text-sm font-semibold text-slate-900 dark:text-white font-sans">
                    Đang tải ảnh lên máy chủ...
                  </p>
                  <p className="text-xs text-slate-600 dark:text-zinc-400 font-sans">Vui lòng đợi trong giây lát</p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-2 space-y-1.5">
                  <div className="w-9 h-9 rounded-lg bg-surface-elevated hairline-border text-slate-900 dark:text-white flex items-center justify-center">
                    <UploadCloud className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-zinc-200 font-sans">
                    Bấm để chọn tệp, kéo thả hoặc dán ảnh (Ctrl+V) vào đây
                  </p>
                  <p className="text-xs font-sans text-slate-600 dark:text-zinc-400">{helperText}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 text-xs font-sans text-rose-700 dark:text-rose-400 bg-rose-500/10 p-2.5 rounded-lg border border-rose-500/25 font-medium"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}

interface GalleryUploadProps {
  label?: string;
  images: string[];
  onChange: (images: string[]) => void;
  maxImages?: number;
  onUploadingChange?: (isUploading: boolean) => void;
}

export function GalleryUpload({
  label = 'Bộ sưu tập ảnh phụ',
  images,
  onChange,
  maxImages = 8,
  onUploadingChange,
}: GalleryUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryInputId = useId();

  useEffect(() => {
    onUploadingChange?.(isUploading);
  }, [isUploading, onUploadingChange]);

  const handleUploadFiles = async (files: FileList) => {
    setErrorMsg(null);
    if (!files || files.length === 0) return;

    if (images.length + files.length > maxImages) {
      setErrorMsg(`Chỉ được tải tối đa ${maxImages} ảnh cho bộ sưu tập.`);
      return;
    }

    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.size > 10 * 1024 * 1024) {
        setErrorMsg(`Tệp "${file.name}" vượt quá 10MB.`);
        return;
      }
      formData.append('images', file);
    }

    setIsUploading(true);
    try {
      const res = await fetchApi('/upload', {
        method: 'POST',
        body: formData,
      });

      if (res.success && res.data) {
        const newUrls: string[] = [];
        if (res.data.files && Array.isArray(res.data.files)) {
          res.data.files.forEach((f: { url?: string }) => {
            if (f.url) newUrls.push(f.url);
          });
        } else if (res.data.url) {
          newUrls.push(res.data.url);
        }

        onChange([...images, ...newUrls]);
      } else {
        setErrorMsg(res.message || 'Tải ảnh lên thất bại.');
      }
    } catch {
      setErrorMsg('Đã có lỗi xảy ra khi tải ảnh lên.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemove = (index: number) => {
    const updated = images.filter((_, i) => i !== index);
    onChange(updated);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <label
          htmlFor={galleryInputId}
          className="block font-semibold text-slate-800 dark:text-zinc-200 text-sm font-sans"
        >
          {label}{' '}
          <span className="font-mono tabular-nums text-slate-600 dark:text-zinc-400">
            ({images.length}/{maxImages})
          </span>
        </label>
        <span className="text-xs text-slate-600 dark:text-zinc-400 font-sans">Tối đa {maxImages} ảnh chi tiết</span>
      </div>

      <input
        id={galleryInputId}
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleUploadFiles(e.target.files);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }}
      />

      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
        {images.map((img, idx) => {
          const normalizedImg = normalizeImageSrc(img);
          const isValidImg = isValidImageSrc(normalizedImg);
          return (
            <div
              key={idx}
              className="relative aspect-square rounded-lg overflow-hidden hairline-border bg-surface-subtle/50 group shadow-sm"
            >
              {isValidImg ? (
                <SafeImage
                  src={normalizedImg}
                  fallbackSrc={DEFAULT_PRODUCT_IMAGE}
                  alt={`Ảnh phụ ${idx + 1}`}
                  fill
                  sizes="120px"
                  className="object-cover"
                  unoptimized
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-surface-subtle/60 dark:bg-surface-elevated">
                  <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                </div>
              )}
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                aria-label={`Xóa ảnh phụ ${idx + 1}`}
                className="absolute top-1 right-1 w-10 h-10 rounded-lg bg-slate-950/80 text-white hover:bg-rose-600 flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 focus-visible:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                title="Xóa ảnh"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}

        {images.length < maxImages && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            aria-label={`Thêm ảnh vào ${label}`}
            className="min-h-[40px] aspect-square rounded-lg border border-dashed border-slate-300 dark:border-white/15 hover:border-sky-600 dark:hover:border-sky-400 flex flex-col items-center justify-center text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white transition-all bg-surface-subtle/20 dark:bg-surface-elevated/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 dark:focus-visible:ring-sky-400"
          >
            {isUploading ? (
              <Loader2 className="w-4 h-4 animate-spin text-sky-700 dark:text-sky-400" aria-hidden="true" />
            ) : (
              <>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span className="text-xs font-sans font-semibold mt-0.5">Thêm</span>
              </>
            )}
          </button>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 text-xs font-sans text-rose-700 dark:text-rose-400 bg-rose-500/10 p-2.5 rounded-lg border border-rose-500/25 font-medium"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
