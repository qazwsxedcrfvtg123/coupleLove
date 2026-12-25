import React, { useState, useEffect, useRef } from 'react';
import { Wish, Anniversary, Surprise, WishCategory, WishStatus } from './types';
import { wishService } from './services/WishService';
import { anniversaryService } from './services/AnniversaryService';
import { surpriseService } from './services/SurpriseService';
import { uploadWishImage, deleteWishImage } from './services/imageService';
import { WishCard } from './components/wish/WishCard';
import { AnniversaryCard } from './components/anniversary/AnniversaryCard';
import { SurpriseUnlockModal } from './components/surprise/SurpriseUnlockModal';
import { PasscodeLock } from './components/auth/PasscodeLock';
import { Heart, Calendar, Gift, Sparkles, Plus, Lock, Image as ImageIcon, X, Loader2, AlertCircle } from 'lucide-react';

export const App: React.FC = () => {
  // 6 位專屬愛情密碼驗證狀態 (使用 sessionStorage：只要關掉網頁/分頁，重新進入就必須重新輸入密碼)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    // 清除舊有的永久 localStorage 紀錄
    localStorage.removeItem('couple_app_unlocked');
    return sessionStorage.getItem('couple_app_unlocked') === 'true';
  });

  const [activeTab, setActiveTab] = useState<'wishes' | 'anniversaries' | 'surprise'>('wishes');

  // 狀態管理
  const [allWishes, setAllWishes] = useState<Wish[]>([]);
  const [anniversaries, setAnniversaries] = useState<Anniversary[]>([]);
  const [surprise, setSurprise] = useState<Surprise | null>(null);

  // 許願池篩選
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedStatus] = useState<string>('ALL');
  const [newWishTitle, setNewWishTitle] = useState('');
  const [newWishCategory, setNewWishCategory] = useState<WishCategory>('DAILY');
  const [isAddingWish, setIsAddingWish] = useState(false);
  const [wishImageFile, setWishImageFile] = useState<File | null>(null);
  const [wishImagePreview, setWishImagePreview] = useState<string | null>(null);
  const [isSubmittingWish, setIsSubmittingWish] = useState<boolean>(false);
  const wishFileInputRef = useRef<HTMLInputElement>(null);

  // 「喜歡的」未實現的心願數量與 6 筆上限檢查（必須用未篩選的完整清單計算）
  const unfulfilledFavoriteCount = allWishes.filter(
    (w) => w.category === 'FAVORITE' && w.status !== 'FULFILLED'
  ).length;
  const isFavoriteLimitReached = unfulfilledFavoriteCount >= 6;

  // 依分類與狀態篩選顯示清單
  const wishes = allWishes.filter((w) => {
    if (selectedCategory !== 'ALL' && w.category !== selectedCategory) return false;
    if (selectedStatus !== 'ALL' && w.status !== selectedStatus) return false;
    return true;
  });

  // 載入資料
  const loadData = async () => {
    const w = await wishService.getWishes();
    setAllWishes(w);

    const a = await anniversaryService.getAll();
    setAnniversaries(a);

    const s = await surpriseService.getActiveSurprise();
    setSurprise(s);
  };

  useEffect(() => {
    loadData();
    // 定時排程：每 5 分鐘自動刷新與執行過期心願清理
    const timer = setInterval(() => {
      loadData();
    }, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  // 願望互動處理
  const handleToggleSecret = async (id: string) => {
    await wishService.toggleSecretPreparing(id);
    loadData();
  };

  const handleUpdateStatus = async (id: string, status: WishStatus) => {
    const target = allWishes.find((w) => w.id === id);
    if (
      target?.category === 'FAVORITE' &&
      target.status === 'FULFILLED' &&
      status !== 'FULFILLED' &&
      isFavoriteLimitReached
    ) {
      alert('「喜歡的」未實現心願已達 6 筆上限，請先將現有心願標記為「實現」才能重啟唷！💖');
      return;
    }
    await wishService.updateStatus(id, status);
    loadData();
  };

  const handleDeleteWish = async (id: string) => {
    const target = allWishes.find((w) => w.id === id);
    if (target?.imageUrl) {
      await deleteWishImage(target.imageUrl);
    }
    await wishService.deleteWish(id);
    loadData();
  };

  const handleUpdateWish = async (
    id: string,
    partial: { title: string; imageUrl?: string }
  ) => {
    await wishService.updateWish(id, partial);
    loadData();
  };

  const handleCreateWish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWishTitle.trim()) return;

    if (newWishCategory === 'FAVORITE' && isFavoriteLimitReached) {
      alert('「喜歡的」未實現心願已達 6 筆上限，請先將現有心願標記為「實現」才能再新增唷！💖');
      return;
    }

    try {
      setIsSubmittingWish(true);
      let uploadedImageUrl: string | undefined = undefined;

      // 僅「喜歡的」分類才上傳圖片至 Supabase Storage coupleLove bucket
      if (newWishCategory === 'FAVORITE' && wishImageFile) {
        uploadedImageUrl = await uploadWishImage(wishImageFile);
      }

      await wishService.addWish(newWishTitle.trim(), newWishCategory, uploadedImageUrl);
      setNewWishTitle('');
      setWishImageFile(null);
      setWishImagePreview(null);
      setIsAddingWish(false);
      loadData();
    } catch (err: any) {
      alert(`新增失敗：${err.message || '請確認網路連線'}`);
    } finally {
      setIsSubmittingWish(false);
    }
  };

  // 紀念日新增狀態
  const [isAddingAnniversary, setIsAddingAnniversary] = useState(false);
  const [newAnnivTitle, setNewAnnivTitle] = useState('');
  const [newAnnivDate, setNewAnnivDate] = useState('');
  const [newAnnivRecurring, setNewAnnivRecurring] = useState(true);
  const [newAnnivMonth, setNewAnnivMonth] = useState(new Date().getMonth() + 1);
  const [newAnnivDay, setNewAnnivDay] = useState(new Date().getDate());
  const [newAnnivNotes, setNewAnnivNotes] = useState('');

  // 紀念日互動處理
  const handleUpdateAnniversary = async (id: string, partial: Partial<Anniversary>) => {
    await anniversaryService.updateAnniversary(id, partial);
    loadData();
  };

  const handleDeleteAnniversary = async (id: string) => {
    await anniversaryService.deleteAnniversary(id);
    loadData();
  };

  const handleCreateAnniversary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAnnivTitle.trim()) return;

    let targetDate = newAnnivDate;
    if (newAnnivRecurring) {
      targetDate = `${String(newAnnivMonth).padStart(2, '0')}-${String(newAnnivDay).padStart(2, '0')}`;
    } else if (!newAnnivDate) {
      return;
    }

    await anniversaryService.addAnniversary({
      title: newAnnivTitle.trim(),
      targetDate,
      isRecurring: newAnnivRecurring,
      notes: newAnnivNotes.trim(),
    });
    setNewAnnivTitle('');
    setNewAnnivDate('');
    setNewAnnivRecurring(true);
    setNewAnnivNotes('');
    setIsAddingAnniversary(false);
    loadData();
  };

  // 若尚未輸入專屬密碼解鎖，顯示 6 位數字鎖定畫面
  if (!isAuthenticated) {
    return (
      <PasscodeLock
        correctPasscode="130723"
        onUnlock={() => {
          setIsAuthenticated(true);
          loadData();
        }}
      />
    );
  }

  return (
    <div className="max-w-md mx-auto min-h-screen bg-rose-50/40 pb-28 pt-4 px-4 flex flex-col">
      {/* 頂部品牌 Header */}
      <header className="flex items-center justify-between py-3 mb-4">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-rose-500 to-pink-400 flex items-center justify-center shadow-sm shadow-rose-200">
            <Heart className="w-5 h-5 text-white fill-white" />
          </div>
          <div>
            <h1 className="text-lg font-black tracking-tight text-stone-800">U&S Story</h1>
            <p className="text-[10px] text-stone-400">專屬於我們的浪漫點滴</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 border border-rose-100 text-rose-600 text-xs font-semibold shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-rose-500" />
            <span>相戀中</span>
          </div>

          {/* 鎖定按鈕：隨時可一鍵鎖定保護隱私 */}
          <button
            onClick={() => {
              sessionStorage.removeItem('couple_app_unlocked');
              localStorage.removeItem('couple_app_unlocked');
              setIsAuthenticated(false);
            }}
            className="p-1.5 rounded-full bg-white/80 border border-stone-200 text-stone-400 hover:text-rose-500 hover:border-rose-200 transition-all shadow-xs active:scale-95"
            title="手動鎖定專屬空間"
          >
            <Lock className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* 核心內容視圖 */}
      <main className="flex-1 space-y-4">
        {/* TAB 1: 願望清單 */}
        {activeTab === 'wishes' && (
          <div className="space-y-4 animate-fadeIn">
            {/* 篩選與新增控制列 */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1 text-xs">
                {['ALL', 'FAVORITE', 'FOOD', 'TRAVEL', 'MOVIE', 'DAILY'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 transition-colors ${
                      selectedCategory === cat
                        ? 'bg-rose-500 text-white shadow-xs'
                        : 'bg-white/80 text-stone-600 hover:bg-white'
                    }`}
                  >
                    {cat === 'ALL'
                      ? '全部'
                      : cat === 'FAVORITE'
                      ? `喜歡的 (${unfulfilledFavoriteCount}/6)`
                      : cat === 'FOOD'
                      ? '美食'
                      : cat === 'TRAVEL'
                      ? '景點'
                      : cat === 'MOVIE'
                      ? '電影'
                      : '日常'}
                  </button>
                ))}
              </div>

              <button
                onClick={() => {
                  if (!isAddingWish) {
                    if (selectedCategory === 'FAVORITE') {
                      setNewWishCategory('FAVORITE');
                    } else if (selectedCategory !== 'ALL') {
                      setNewWishCategory(selectedCategory as WishCategory);
                    }
                  }
                  setIsAddingWish(!isAddingWish);
                }}
                className="shrink-0 p-2 rounded-full bg-stone-900 text-white shadow-sm hover:bg-stone-800 active:scale-95 transition-all"
                title="新增願望"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* 新增願望表單 */}
            {isAddingWish && (
              <form onSubmit={handleCreateWish} className="p-4 bg-white rounded-2xl border border-rose-100 shadow-card space-y-3 animate-fadeIn">
                <input
                  type="text"
                  placeholder={newWishCategory === 'FAVORITE' ? "輸入想收藏、喜歡的東西或事情..." : "輸入想一起做的事情..."}
                  value={newWishTitle}
                  onChange={(e) => setNewWishTitle(e.target.value)}
                  className="w-full text-sm px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:ring-2 focus:ring-rose-400"
                  autoFocus
                />

                {/* 限制提示：若為「喜歡的」且達到 6 筆上限 */}
                {newWishCategory === 'FAVORITE' && isFavoriteLimitReached && (
                  <div className="flex items-center gap-1.5 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium animate-fadeIn">
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>「喜歡的」未實現項目已達 6 筆上限，請先將項目標記為「實現」才能再新增！</span>
                  </div>
                )}

                {/* 圖片上傳區塊：僅「喜歡的」分類才顯示 */}
                {newWishCategory === 'FAVORITE' && (
                  <div className="space-y-1.5 animate-fadeIn">
                    <div className="flex items-center justify-between text-xs text-stone-600 font-medium">
                      <span className="flex items-center gap-1">
                        <ImageIcon className="w-3.5 h-3.5 text-rose-500" />
                        <span>專屬圖片 (上傳至 Supabase coupleLove)</span>
                      </span>
                      {wishImageFile && (
                        <span className="text-[10px] text-stone-400 truncate max-w-[150px]">{wishImageFile.name}</span>
                      )}
                    </div>

                    {wishImagePreview ? (
                      <div className="relative w-full h-36 rounded-xl overflow-hidden border border-stone-200 bg-stone-50">
                        <img src={wishImagePreview} alt="預覽" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => {
                            setWishImageFile(null);
                            setWishImagePreview(null);
                          }}
                          className="absolute top-2 right-2 p-1 bg-black/60 hover:bg-black/80 text-white rounded-full transition-colors"
                          title="移除圖片"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => wishFileInputRef.current?.click()}
                        className="w-full py-3 border-2 border-dashed border-rose-200 hover:border-rose-400 bg-rose-50/40 hover:bg-rose-50/70 rounded-xl text-rose-600 text-xs flex items-center justify-center gap-1.5 transition-all"
                      >
                        <ImageIcon className="w-4 h-4" />
                        <span>點此上傳圖片至 Supabase</span>
                      </button>
                    )}
                    <input
                      ref={wishFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setWishImageFile(file);
                          const reader = new FileReader();
                          reader.onload = () => setWishImagePreview(reader.result as string);
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <select
                    value={newWishCategory}
                    onChange={(e) => {
                      const cat = e.target.value as WishCategory;
                      setNewWishCategory(cat);
                      if (cat !== 'FAVORITE') {
                        setWishImageFile(null);
                        setWishImagePreview(null);
                      }
                    }}
                    className="text-xs px-2.5 py-1.5 rounded-lg bg-stone-50 border border-stone-200 text-stone-700 focus:outline-none focus:ring-1 focus:ring-rose-400"
                  >
                    <option value="FAVORITE">喜歡的 💕</option>
                    <option value="DAILY">日常心願</option>
                    <option value="FOOD">美食探索</option>
                    <option value="TRAVEL">浪漫景點</option>
                    <option value="MOVIE">電影約會</option>
                  </select>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setWishImageFile(null);
                        setWishImagePreview(null);
                        setIsAddingWish(false);
                      }}
                      className="px-3 py-1.5 text-xs text-stone-500 hover:text-stone-700"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingWish || (newWishCategory === 'FAVORITE' && isFavoriteLimitReached)}
                      className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-rose-500 text-white hover:bg-rose-600 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm flex items-center gap-1 transition-all"
                    >
                      {isSubmittingWish ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>上傳中...</span>
                        </>
                      ) : (
                        <span>許下心願</span>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* 願望卡片列表 */}
            <div className="space-y-3">
              {wishes.length === 0 ? (
                <div className="text-center py-12 text-stone-400 text-sm">
                  目前尚無願望，快點擊上方「+」一起寫下浪漫清單吧！
                </div>
              ) : (
                wishes.map((wish) => (
                  <WishCard
                    key={wish.id}
                    wish={wish}
                    onToggleSecret={handleToggleSecret}
                    onUpdateStatus={handleUpdateStatus}
                    onDelete={handleDeleteWish}
                    onUpdate={handleUpdateWish}
                  />
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 2: 紀念日與倒數日 */}
        {activeTab === 'anniversaries' && (
          <div className="space-y-3.5 animate-fadeIn">
            {/* 標題列與新增按鈕 */}
            <div className="flex items-center justify-between px-1">
              <div>
                <h2 className="text-sm font-bold text-stone-700">重要日子</h2>
                <p className="text-[11px] text-stone-400">點擊筆形圖示隨時更改日期或備註</p>
              </div>
              <button
                onClick={() => setIsAddingAnniversary(!isAddingAnniversary)}
                className="shrink-0 p-2 rounded-full bg-stone-900 text-white shadow-sm hover:bg-stone-800 active:scale-95 transition-all"
                title="新增紀念日"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* 新增紀念日表單 */}
            {isAddingAnniversary && (
              <form
                onSubmit={handleCreateAnniversary}
                className="p-4 bg-white rounded-2xl border border-rose-200 shadow-card space-y-3 animate-fadeIn"
              >
                <h3 className="text-xs font-bold text-rose-500">新增紀念日 / 重要日期</h3>
                <div>
                  <label className="text-[11px] font-semibold text-stone-500 block mb-1">標題</label>
                  <input
                    type="text"
                    placeholder="例如：第一次約會、交往紀念日..."
                    value={newAnnivTitle}
                    onChange={(e) => setNewAnnivTitle(e.target.value)}
                    className="w-full text-sm px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:ring-2 focus:ring-rose-400"
                    required
                    autoFocus
                  />
                </div>
                {newAnnivRecurring ? (
                  <div>
                    <label className="text-[11px] font-semibold text-stone-500 block mb-1">生日 / 紀念日月日</label>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex items-center gap-1.5 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2">
                        <select
                          value={newAnnivMonth}
                          onChange={(e) => setNewAnnivMonth(Number(e.target.value))}
                          className="w-full text-sm bg-transparent focus:outline-none text-stone-800"
                        >
                          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                            <option key={m} value={m}>{m} 月</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-1.5 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2">
                        <select
                          value={newAnnivDay}
                          onChange={(e) => setNewAnnivDay(Number(e.target.value))}
                          className="w-full text-sm bg-transparent focus:outline-none text-stone-800"
                        >
                          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                            <option key={d} value={d}>{d} 日</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="text-[11px] font-semibold text-stone-500 block mb-1">目標日期 (含年份)</label>
                    <input
                      type="date"
                      value={newAnnivDate}
                      onChange={(e) => setNewAnnivDate(e.target.value)}
                      className="w-full text-sm px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:ring-2 focus:ring-rose-400"
                      required
                    />
                  </div>
                )}
                <div>
                  <label className="text-[11px] font-semibold text-stone-500 block mb-1">備註訊息 (選填)</label>
                  <input
                    type="text"
                    placeholder="例如：訂景觀餐廳、買花..."
                    value={newAnnivNotes}
                    onChange={(e) => setNewAnnivNotes(e.target.value)}
                    className="w-full text-sm px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 focus:outline-none focus:ring-2 focus:ring-rose-400"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-stone-600 font-medium">
                    <input
                      type="checkbox"
                      checked={newAnnivRecurring}
                      onChange={(e) => setNewAnnivRecurring(e.target.checked)}
                      className="rounded text-rose-500 focus:ring-rose-400 w-4 h-4 accent-rose-500"
                    />
                    <span>每年重複 (生日/週年)</span>
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingAnniversary(false)}
                      className="px-3 py-1.5 text-xs text-stone-500 hover:text-stone-700"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-rose-500 text-white hover:bg-rose-600 shadow-sm"
                    >
                      新增
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* 列表 */}
            {anniversaries.map((anniversary) => (
              <AnniversaryCard
                key={anniversary.id}
                anniversary={anniversary}
                onUpdate={handleUpdateAnniversary}
                onDelete={handleDeleteAnniversary}
              />
            ))}
          </div>
        )}

        {/* TAB 3: 生日與神秘驚喜 */}
        {activeTab === 'surprise' && surprise && (
          <div className="space-y-4 animate-fadeIn">
            <SurpriseUnlockModal
              surprise={surprise}
              onSurpriseUpdated={(updated) => setSurprise(updated)}
            />
          </div>
        )}
      </main>

      {/* 底部導覽列 (Mobile-First Fixed Bottom Navigation Bar) */}
      <nav className="fixed bottom-3 left-4 right-4 max-w-md mx-auto bg-white/90 backdrop-blur-xl border border-stone-100 rounded-3xl p-1.5 shadow-2xl flex items-center justify-around z-40">
        <button
          onClick={() => setActiveTab('wishes')}
          className={`flex flex-col items-center gap-1 py-1 px-4 rounded-2xl transition-all ${activeTab === 'wishes'
              ? 'text-rose-500 bg-rose-50 font-bold'
              : 'text-stone-400 hover:text-stone-600'
            }`}
        >
          <Heart className={`w-5 h-5 ${activeTab === 'wishes' ? 'fill-current' : ''}`} />
          <span className="text-[10px]">願望池</span>
        </button>

        <button
          onClick={() => setActiveTab('anniversaries')}
          className={`flex flex-col items-center gap-1 py-1 px-4 rounded-2xl transition-all ${activeTab === 'anniversaries'
              ? 'text-rose-500 bg-rose-50 font-bold'
              : 'text-stone-400 hover:text-stone-600'
            }`}
        >
          <Calendar className="w-5 h-5" />
          <span className="text-[10px]">紀念日</span>
        </button>

        <button
          onClick={() => setActiveTab('surprise')}
          className={`flex flex-col items-center gap-1 py-1 px-4 rounded-2xl transition-all ${activeTab === 'surprise'
              ? 'text-rose-500 bg-rose-50 font-bold'
              : 'text-stone-400 hover:text-stone-600'
            }`}
        >
          <Gift className={`w-5 h-5 ${activeTab === 'surprise' ? 'fill-rose-500' : ''}`} />
          <span className="text-[10px]">專屬驚喜</span>
        </button>
      </nav>
    </div>
  );
};
