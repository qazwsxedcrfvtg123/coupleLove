import React, { useState, useRef } from 'react';
import { Wish, WishStatus } from '../../types';
import { Sparkles, Heart, CheckCircle2, Clock, Trash2, Pencil, Image as ImageIcon, X, Loader2 } from 'lucide-react';
import { uploadWishImage } from '../../services/imageService';

interface WishCardProps {
  wish: Wish;
  onToggleSecret: (id: string) => void;
  onUpdateStatus: (id: string, status: WishStatus) => void;
  onDelete?: (id: string) => void;
  onUpdate?: (id: string, partial: { title: string; imageUrl?: string }) => Promise<void>;
}

const getFulfilledRetentionText = (fulfilledAt?: string, createdAt?: string, days = 5): string => {
  const targetTimeStr = fulfilledAt || createdAt;
  if (!targetTimeStr) return `${days}天後清除`;
  const fulfilledMs = new Date(targetTimeStr).getTime();
  const expireMs = fulfilledMs + days * 24 * 60 * 60 * 1000;
  const diffMs = expireMs - Date.now();

  if (diffMs <= 0) return '即將自動清除';
  const remDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));
  const remHours = Math.floor((diffMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));

  if (remDays >= 1) {
    return `${remDays} 天後自動清除`;
  }
  return `${Math.max(1, remHours)} 小時後自動清除`;
};

const CATEGORY_MAP: Record<string, { label: string; color: string }> = {
  FOOD: { label: '美食探索', color: 'bg-amber-50 text-amber-600 border-amber-200' },
  TRAVEL: { label: '浪漫景點', color: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
  MOVIE: { label: '電影約會', color: 'bg-purple-50 text-purple-600 border-purple-200' },
  DAILY: { label: '日常心願', color: 'bg-rose-50 text-rose-600 border-rose-200' },
  FAVORITE: { label: '喜歡的 💕', color: 'bg-pink-50 text-pink-600 border-pink-200' },
};

const STATUS_LABELS: Record<WishStatus, { label: string; badge: string }> = {
  DRAFT: { label: '草稿', badge: 'bg-stone-100 text-stone-500' },
  PUBLISHED: { label: '待實現', badge: 'bg-blue-50 text-blue-600' },
  IN_PROGRESS: { label: '進行中', badge: 'bg-rose-50 text-rose-600 animate-pulse' },
  FULFILLED: { label: '已完成 💖', badge: 'bg-green-50 text-green-700 font-medium' },
};

export const WishCard: React.FC<WishCardProps> = ({
  wish,
  onToggleSecret,
  onUpdateStatus,
  onDelete,
  onUpdate,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(wish.title);
  const [editImageUrl, setEditImageUrl] = useState<string | undefined>(wish.imageUrl);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showFullImage, setShowFullImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const categoryInfo = CATEGORY_MAP[wish.category] || {
    label: wish.category,
    color: 'bg-stone-50 text-stone-600 border-stone-200',
  };
  const statusInfo = STATUS_LABELS[wish.status];

  // 處理更換圖片上傳
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      const uploadedUrl = await uploadWishImage(file);
      setEditImageUrl(uploadedUrl);
    } catch (err: any) {
      alert(`圖片上傳失敗：${err.message || '請檢查網路或 Supabase Policy'}`);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editTitle.trim()) return;
    try {
      setIsSaving(true);
      if (onUpdate) {
        await onUpdate(wish.id, {
          title: editTitle.trim(),
          imageUrl: editImageUrl,
        });
      }
      setIsEditing(false);
    } catch (err: any) {
      alert(`更新失敗：${err.message || '請稍後再試'}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-white/95 shadow-card backdrop-blur-sm border transition-all duration-300 hover:shadow-soft-glow hover:-translate-y-0.5 ${
        wish.isSecretPreparing ? 'border-rose-300 ring-2 ring-rose-100' : 'border-stone-100'
      }`}
    >
      {/* 悄悄準備中頂部光暈提示條 */}
      {wish.isSecretPreparing && (
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-pink-400 via-rose-500 to-red-400 animate-pulse z-10" />
      )}

      {/* 圖片展示（如果有上傳圖片） */}
      {wish.imageUrl && !isEditing && (
        <div className="relative w-full h-44 overflow-hidden bg-stone-100 group cursor-pointer" onClick={() => setShowFullImage(true)}>
          <img
            src={wish.imageUrl}
            alt={wish.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-60" />
          <span className="absolute bottom-2 right-2 text-[10px] bg-black/60 backdrop-blur-xs text-white px-2 py-0.5 rounded-full flex items-center gap-1">
            <ImageIcon className="w-3 h-3" /> 點擊看大圖
          </span>
        </div>
      )}

      {/* 內容區塊 */}
      <div className="p-4 space-y-3">
        {/* 頂部標籤列 */}
        <div className="flex items-center justify-between gap-2">
          <span className={`px-2.5 py-0.5 text-xs rounded-full border font-medium ${categoryInfo.color}`}>
            {categoryInfo.label}
          </span>
          <div className="flex items-center gap-1.5">
            {wish.status === 'FULFILLED' && (
              <span className="inline-flex items-center gap-1 text-[11px] text-stone-500 bg-stone-100/90 px-2 py-0.5 rounded-full font-normal">
                <Clock className="w-3 h-3 text-stone-400" />
                {getFulfilledRetentionText(wish.fulfilledAt, wish.createdAt, 5)}
              </span>
            )}
            <span className={`px-2.5 py-0.5 text-xs rounded-full ${statusInfo.badge}`}>
              {statusInfo.label}
            </span>
          </div>
        </div>

        {/* 編輯模式表單 */}
        {isEditing ? (
          <div className="space-y-3 pt-1 animate-fadeIn">
            <div>
              <label className="text-[11px] text-stone-500 block mb-1 font-medium">心願標題</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full text-sm px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:ring-2 focus:ring-rose-400"
                autoFocus
              />
            </div>

            {/* 編輯圖片：僅限「喜歡的」分類才支援 */}
            {wish.category === 'FAVORITE' && (
              <div>
                <label className="text-[11px] text-stone-500 block mb-1 font-medium">專屬相片</label>
                {editImageUrl ? (
                  <div className="relative w-full h-32 rounded-xl overflow-hidden border border-stone-200 bg-stone-50">
                    <img src={editImageUrl} alt="preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setEditImageUrl(undefined)}
                      className="absolute top-1.5 right-1.5 p-1 bg-black/60 hover:bg-black/80 text-white rounded-full transition-colors"
                      title="移除圖片"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-2.5 border-2 border-dashed border-stone-200 hover:border-rose-300 rounded-xl text-stone-500 hover:text-rose-600 text-xs flex items-center justify-center gap-1.5 transition-colors bg-stone-50/50"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-rose-500" />
                        <span>上傳中...</span>
                      </>
                    ) : (
                      <>
                        <ImageIcon className="w-4 h-4" />
                        <span>點此上傳新相片至 Supabase</span>
                      </>
                    )}
                  </button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            )}

            {/* 編輯按鈕群 */}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setEditTitle(wish.title);
                  setEditImageUrl(wish.imageUrl);
                  setIsEditing(false);
                }}
                className="px-3 py-1 text-xs text-stone-500 hover:text-stone-700"
              >
                取消
              </button>
              <button
                type="button"
                disabled={isSaving || isUploading}
                onClick={handleSaveEdit}
                className="px-3.5 py-1 text-xs font-semibold rounded-lg bg-rose-500 text-white hover:bg-rose-600 disabled:opacity-50 transition-colors"
              >
                {isSaving ? '儲存中...' : '儲存修改'}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* 願望標題 */}
            <h3
              className={`text-base font-semibold text-stone-800 leading-snug ${
                wish.status === 'FULFILLED' ? 'line-through text-stone-400' : ''
              }`}
            >
              {wish.title}
            </h3>

            {/* 悄悄準備中溫馨驚喜提示 */}
            {wish.isSecretPreparing && (
              <div className="flex items-center gap-1.5 p-2 rounded-xl bg-gradient-to-r from-rose-50 to-pink-50 border border-rose-100 text-rose-700 text-xs font-medium">
                <Sparkles className="w-4 h-4 text-rose-500 shrink-0 animate-spin" style={{ animationDuration: '4s' }} />
                <span>噓！有人正為這個心願悄悄準備驚喜中... 🤫</span>
              </div>
            )}
          </>
        )}

        {/* 底部互動按鈕群 */}
        {!isEditing && (
          <div className="flex items-center justify-between pt-2 border-t border-stone-100 text-xs">
            <button
              onClick={() => onToggleSecret(wish.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-all active:scale-95 ${
                wish.isSecretPreparing
                  ? 'bg-rose-500 text-white shadow-sm shadow-rose-200'
                  : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
              }`}
              title="偷偷準備此心願給對方一個驚喜"
            >
              <Heart className={`w-3.5 h-3.5 ${wish.isSecretPreparing ? 'fill-current' : ''}`} />
              {wish.isSecretPreparing ? '已在悄悄準備中' : '悄悄準備中'}
            </button>

            <div className="flex items-center gap-1">
              {/* 編輯按鈕 (✏️) */}
              {onUpdate && (
                <button
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-50 transition-colors"
                  title="編輯心願與圖片"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">編輯</span>
                </button>
              )}

              {/* 狀態切換 */}
              {wish.status !== 'FULFILLED' ? (
                <button
                  onClick={() => onUpdateStatus(wish.id, 'FULFILLED')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-stone-500 hover:text-green-600 hover:bg-green-50 transition-colors"
                  title="標記為已實現"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                  實現
                </button>
              ) : (
                <button
                  onClick={() => onUpdateStatus(wish.id, 'PUBLISHED')}
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-stone-400 hover:text-stone-600 hover:bg-stone-50 transition-colors"
                  title="重啟心願"
                >
                  <Clock className="w-3.5 h-3.5" />
                  重啟
                </button>
              )}

              {/* 刪除按鈕 */}
              {onDelete && (
                <button
                  onClick={() => {
                    if (window.confirm('確定要刪除這個心願嗎？')) {
                      onDelete(wish.id);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-stone-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                  title="刪除"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 點擊看大圖 Modal */}
      {showFullImage && wish.imageUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setShowFullImage(false)}
        >
          <div className="relative max-w-lg w-full max-h-[85vh] flex flex-col items-center">
            <button
              onClick={() => setShowFullImage(false)}
              className="absolute -top-10 right-0 p-1.5 text-white/80 hover:text-white bg-white/10 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={wish.imageUrl}
              alt={wish.title}
              className="max-w-full max-h-[75vh] object-contain rounded-2xl shadow-2xl"
            />
            <p className="mt-3 text-white text-sm font-medium text-center">{wish.title}</p>
          </div>
        </div>
      )}
    </div>
  );
};
