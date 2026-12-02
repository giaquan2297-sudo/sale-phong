import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  X,
  Copy,
  FolderOpen,
  Check,
  UserPlus,
  Send,
  Share2,
  Image as ImageIcon,
  ShieldCheck,
  Search,
  Download,
  ExternalLink,
  Loader2,
  ArrowRight,
  RotateCcw,
  FileText,
} from 'lucide-react';
import { api } from '../api/client';
import { formatPrice } from '../utils/format';
import {
  blobToPngBlob,
  buildZaloMessage,
  copySingleImageToClipboard,
  copyZaloTextToClipboard,
  downloadImagesIndividually,
  fetchImageBlob,
  imageToPngBlob,
  shareMessageAndImagesNative,
} from '../utils/zaloMessage';
import { useToast } from './Toast';
import { useEscapeKey } from '../hooks/useEscapeKey';

export default function ZaloSendModal({ rooms, onClose }) {
  const toast = useToast();
  const queryClient = useQueryClient();

  useEscapeKey(onClose);

  const { data: settings = {} } = useQuery({
    queryKey: ['settings'],
    queryFn: api.getSettings,
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: api.getCustomers,
  });

  const [resolvedRooms, setResolvedRooms] = useState(rooms || []);
  const [isHydratingPhotos, setIsHydratingPhotos] = useState(false);

  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [showNewCustomer, setShowNewCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', zalo_phone: '', need_note: '' });

  const [options, setOptions] = useState({
    includeGreeting: true,
    includeSignature: true,
    includeUtilities: true,
    includeAmenities: true,
    includeDescription: true,
    includePhotoLink: true,
  });

  const [selectedImageIds, setSelectedImageIds] = useState([]);
  const [createdCartUrl, setCreatedCartUrl] = useState('');
  const cartUrlRef = useRef('');

  const generatedMessage = useMemo(
    () =>
      buildZaloMessage(resolvedRooms, settings, {
        ...options,
        albumUrl: createdCartUrl,
      }),
    [resolvedRooms, settings, options, createdCartUrl]
  );

  const [messageText, setMessageText] = useState('');
  const [messageEdited, setMessageEdited] = useState(false);
  const [completedKeys, setCompletedKeys] = useState([]); // ['text', 'img-123', ...]
  const [busyStepKey, setBusyStepKey] = useState(null);
  const [lastCopyFeedback, setLastCopyFeedback] = useState('');
  const [downloadProgress, setDownloadProgress] = useState(null); // null | { done, total }
  const [includeTextCardOnShare, setIncludeTextCardOnShare] = useState(true);
  const [isSharingNative, setIsSharingNative] = useState(false);
  const [copiedCartUrl, setCopiedCartUrl] = useState(false);
  const [savedSend, setSavedSend] = useState(false);

  // Shared background caches: raw image blobs (for fast 1-tap Share) + PNG blobs (for instant Clipboard paste)
  const rawBlobCacheRef = useRef(new Map());
  const pngCacheRef = useRef(new Map());

  useEffect(() => {
    setResolvedRooms(rooms || []);
    setCreatedCartUrl('');
    cartUrlRef.current = '';
    setCompletedKeys([]);
    setLastCopyFeedback('');
    rawBlobCacheRef.current = new Map();
    pngCacheRef.current = new Map();
  }, [rooms]);

  // Auto-resolve Drive photos when opening modal for rooms without cached images
  useEffect(() => {
    let cancelled = false;
    const needHydration = (rooms || []).filter(
      (r) => (!r.images || r.images.length === 0) && (r.drive_url || r.id)
    );
    const targets = needHydration
      .filter((r) => r.drive_url)
      .concat(needHydration.filter((r) => !r.drive_url))
      .slice(0, 5);

    if (targets.length === 0) return undefined;

    setIsHydratingPhotos(true);
    Promise.allSettled(
      targets.map(async (r) => {
        if (Number(r.id) > 0) {
          try {
            const full = await api.getRoom(r.id);
            if (full?.id && (full.images?.length || !r.drive_url)) {
              return full;
            }
          } catch {
            // Fall through to zero-DB Drive photo lookup
          }
        }
        if (r.drive_url) {
          const driveRes = await api.getDrivePhotos(r.drive_url);
          if (Array.isArray(driveRes?.images) && driveRes.images.length > 0) {
            return { ...r, images: driveRes.images };
          }
        }
        return r;
      })
    )
      .then((results) => {
        if (cancelled) return;
        const updatedMap = new Map();
        results.forEach((res) => {
          if (res.status === 'fulfilled' && res.value?.id) {
            updatedMap.set(res.value.id, res.value);
          }
        });
        if (updatedMap.size > 0) {
          setResolvedRooms((prev) => prev.map((r) => updatedMap.get(r.id) || r));
        }
      })
      .finally(() => {
        if (!cancelled) setIsHydratingPhotos(false);
      });

    return () => {
      cancelled = true;
    };
  }, [rooms]);

  // Flatten all images with roomCode metadata for clean file naming
  const allImages = useMemo(() => {
    const list = [];
    resolvedRooms.forEach((r) => {
      (r.images || []).forEach((img) => {
        list.push({ ...img, roomCode: r.code || '' });
      });
    });
    return list;
  }, [resolvedRooms]);

  // Auto-select up to 12 photos across rooms by default
  useEffect(() => {
    const defaults = [];
    for (const img of allImages.slice(0, 12)) {
      defaults.push(img.id);
    }
    setSelectedImageIds(defaults);
  }, [allImages]);

  const selectedImages = useMemo(
    () => allImages.filter((img) => selectedImageIds.includes(img.id)),
    [allImages, selectedImageIds]
  );

  // Pre-cache up to 9 selected images (raw blob -> PNG) in batches of 2 so 1-tap Share & Clipboard are instant
  useEffect(() => {
    let cancelled = false;
    const toWarm = selectedImages.slice(0, 9);
    if (toWarm.length === 0) return undefined;

    (async () => {
      for (let i = 0; i < toWarm.length; i += 2) {
        if (cancelled) return;
        const batch = toWarm.slice(i, i + 2);
        await Promise.allSettled(
          batch.map((img) => {
            if (!rawBlobCacheRef.current.has(img.id)) {
              const rawP = fetchImageBlob(img).catch((err) => {
                rawBlobCacheRef.current.delete(img.id);
                throw err;
              });
              rawBlobCacheRef.current.set(img.id, rawP);
            }
            if (!pngCacheRef.current.has(img.id)) {
              const pngP = rawBlobCacheRef.current
                .get(img.id)
                .then((blob) => blobToPngBlob(blob))
                .catch((err) => {
                  pngCacheRef.current.delete(img.id);
                  throw err;
                });
              pngCacheRef.current.set(img.id, pngP);
            }
            return pngCacheRef.current.get(img.id);
          })
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedImages]);

  useEffect(() => {
    if (!messageEdited) {
      setMessageText(generatedMessage);
    }
  }, [generatedMessage, messageEdited]);

  useEffect(() => {
    setSavedSend(false);
  }, [selectedCustomerId, messageText, resolvedRooms]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.zalo_phone || '').toLowerCase().includes(q) ||
        (c.districts || '').toLowerCase().includes(q) ||
        (c.need_note || '').toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => String(c.id) === String(selectedCustomerId)) || null,
    [customers, selectedCustomerId]
  );

  const totalImages = allImages.length;

  // Ordered Fast-Paste Queue: Step 1 = Text, Steps 2..N = Each selected full-res image
  const queueSteps = useMemo(() => {
    const steps = [
      {
        key: 'text',
        type: 'text',
        stepNum: 1,
        pillLabel: 'Chữ',
      },
    ];
    selectedImages.forEach((img, idx) => {
      steps.push({
        key: `img-${img.id}`,
        type: 'image',
        stepNum: idx + 2,
        imgIndex: idx,
        pillLabel: `Ảnh ${idx + 1}`,
        image: img,
      });
    });
    return steps;
  }, [selectedImages]);

  const completedSet = useMemo(() => new Set(completedKeys), [completedKeys]);
  const nextStep = useMemo(
    () => queueSteps.find((s) => !completedSet.has(s.key)) || null,
    [queueSteps, completedSet]
  );

  const markCompleted = (key) => {
    setCompletedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
  };

  const ensurePublicAlbumUrl = async () => {
    if (!options.includePhotoLink) return '';
    if (cartUrlRef.current) return cartUrlRef.current;

    const title = selectedCustomer
      ? `Phòng gợi ý cho ${selectedCustomer.name}`
      : resolvedRooms.length === 1
        ? `${resolvedRooms[0].code ? `[${resolvedRooms[0].code}] ` : ''}${resolvedRooms[0].street || resolvedRooms[0].district || 'Chi tiết phòng'}`
        : `Giỏ ${resolvedRooms.length} phòng gợi ý`;

    const cart = await api.createCart({
      title,
      customer_id: selectedCustomerId ? parseInt(selectedCustomerId, 10) : null,
      room_ids: resolvedRooms.map((r) => r.id),
    });
    const url = `${window.location.origin}/share/${cart.slug}`;
    cartUrlRef.current = url;
    setCreatedCartUrl(url);
    return url;
  };

  const composeFinalMessage = (albumUrl) => {
    if (!messageEdited) {
      return buildZaloMessage(resolvedRooms, settings, {
        ...options,
        albumUrl: options.includePhotoLink ? albumUrl : '',
      });
    }
    let txt = messageText;
    if (options.includePhotoLink && albumUrl && !txt.includes(albumUrl)) {
      txt = `${txt.trim()}\n\n📸 Xem trọn bộ ảnh thực tế: ${albumUrl}`;
      setMessageText(txt);
    }
    return txt;
  };

  const executeCopyStep = async (step) => {
    if (!step || busyStepKey) return;
    setBusyStepKey(step.key);

    try {
      if (step.type === 'text') {
        let albumUrl = cartUrlRef.current || '';
        if (options.includePhotoLink && !albumUrl) {
          try {
            albumUrl = await ensurePublicAlbumUrl();
          } catch {
            albumUrl = '';
          }
        }
        const finalText = composeFinalMessage(albumUrl);
        await copyZaloTextToClipboard(finalText, selectedImages, window.location.origin);
        markCompleted('text');
        const msg =
          selectedImages.length > 0
            ? 'Đã copy Chữ (Text) — Dán (Ctrl+V / Cmd+V) vào Zalo, rồi bấm tiếp để copy Ảnh 1!'
            : 'Đã copy Chữ (Text) — Dán (Ctrl+V / Cmd+V) vào Zalo!';
        setLastCopyFeedback(msg);
        toast(msg);
      } else if (step.type === 'image' && step.image) {
        let cachedPromise = pngCacheRef.current.get(step.image.id);
        if (!cachedPromise) {
          cachedPromise = imageToPngBlob(step.image).catch((err) => {
            pngCacheRef.current.delete(step.image.id);
            throw err;
          });
          pngCacheRef.current.set(step.image.id, cachedPromise);
        }
        await copySingleImageToClipboard(step.image, cachedPromise);
        markCompleted(step.key);
        const total = selectedImages.length;
        const idxLabel = `${step.imgIndex + 1}/${total}`;
        const msg =
          step.imgIndex + 1 < total
            ? `Đã copy Ảnh ${idxLabel} (ảnh gốc rõ nét) — Dán vào Zalo rồi bấm tiếp cho Ảnh ${step.imgIndex + 2}!`
            : `Đã copy Ảnh ${idxLabel} — Đã đủ trọn bộ Chữ + ${total} ảnh riêng để gửi khách!`;
        setLastCopyFeedback(msg);
        toast(msg);
      }
    } catch (err) {
      toast(err.message || 'Không copy được vào clipboard', 'error');
    } finally {
      setBusyStepKey(null);
    }
  };

  const handlePrimaryQueueClick = async () => {
    if (nextStep) {
      await executeCopyStep(nextStep);
    } else {
      // Restart from Step 1
      setCompletedKeys([]);
      await executeCopyStep(queueSteps[0]);
    }
  };

  const handleDownloadAllImages = async () => {
    if (selectedImages.length === 0 || downloadProgress) return;
    setDownloadProgress({ done: 0, total: selectedImages.length });
    try {
      const roomCode = resolvedRooms.length === 1 ? resolvedRooms[0]?.code || '' : '';
      const res = await downloadImagesIndividually(
        selectedImages,
        roomCode,
        (done, total) => setDownloadProgress({ done, total })
      );
      if (res.downloaded > 0) {
        toast(
          `Đã tải ${res.downloaded} ảnh gốc riêng lẻ — kéo thả cả cụm từ thư mục Tải về vào Zalo PC!`
        );
      } else {
        toast('Không tải được ảnh nào, vui lòng thử lại', 'error');
      }
    } finally {
      setDownloadProgress(null);
    }
  };

  const handleNativeShare = async () => {
    if (isSharingNative) return;
    setIsSharingNative(true);
    try {
      let albumUrl = cartUrlRef.current || '';
      if (options.includePhotoLink && !albumUrl) {
        try {
          albumUrl = await ensurePublicAlbumUrl();
        } catch {
          albumUrl = '';
        }
      }
      const finalText = composeFinalMessage(albumUrl);
      const res = await shareMessageAndImagesNative({
        messageText: finalText,
        rooms: resolvedRooms,
        images: selectedImages,
        preloadedBlobs: rawBlobCacheRef.current,
        includeTextCardImage: includeTextCardOnShare,
        title: `Gửi thông tin ${resolvedRooms.length} phòng trọ`,
      });
      if (res.sharedFiles > 0) {
        toast(
          res.includedTextCard
            ? `Đã mở gửi 1 chạm: Thẻ thông tin chữ + ${res.photoCount} ảnh gốc (đã copy sẵn chữ!)`
            : `Đã mở chia sẻ kèm ${res.sharedFiles} ảnh gốc (đã copy sẵn chữ!)`
        );
      } else {
        toast('Đã mở chia sẻ nội dung phòng');
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        toast(err.message || 'Thiết bị không hỗ trợ chia sẻ trực tiếp', 'error');
      }
    } finally {
      setIsSharingNative(false);
    }
  };

  const handleCopyCartUrl = async () => {
    if (!createdCartUrl) return;
    try {
      await navigator.clipboard.writeText(createdCartUrl);
      setCopiedCartUrl(true);
      toast('Đã copy link album ảnh phòng vào clipboard');
      setTimeout(() => setCopiedCartUrl(false), 2000);
    } catch {
      toast('Không copy được link, hãy chọn và copy thủ công', 'error');
    }
  };

  const handleOpenFolder = async (roomId) => {
    try {
      const res = await api.openRoomFolder(roomId);
      if (res.downloaded > 0) {
        queryClient.invalidateQueries({ queryKey: ['rooms'] });
        toast(`Đã tải ${res.downloaded} ảnh từ Sheet và mở thư mục ảnh`);
      } else {
        toast('Đã mở thư mục ảnh trên máy để kéo thả vào Zalo PC');
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const toggleImageSelected = (imgId) => {
    setSelectedImageIds((prev) =>
      prev.includes(imgId) ? prev.filter((id) => id !== imgId) : [...prev, imgId]
    );
  };

  const createCustomerMutation = useMutation({
    mutationFn: api.createCustomer,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      setSelectedCustomerId(String(created.id));
      setCustomerSearch('');
      setShowNewCustomer(false);
      setNewCustomer({ name: '', zalo_phone: '', need_note: '' });
      toast(`Đã thêm khách "${created.name}"`);
    },
    onError: (err) => toast(err.message, 'error'),
  });

  const recordSendMutation = useMutation({
    mutationFn: api.recordSend,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['sends'] });
      setSavedSend(true);
      toast('Đã lưu lịch sử gửi phòng cho khách');
    },
    onError: (err) => toast(err.message, 'error'),
  });

  const createCartMutation = useMutation({
    mutationFn: api.createCart,
    onSuccess: async (cart) => {
      const url = `${window.location.origin}/share/${cart.slug}`;
      cartUrlRef.current = url;
      setCreatedCartUrl(url);
      try {
        await navigator.clipboard.writeText(url);
        setCopiedCartUrl(true);
        setTimeout(() => setCopiedCartUrl(false), 2000);
        toast('Đã tạo link album ảnh phòng & copy vào clipboard');
      } catch {
        toast('Đã tạo link album ảnh phòng');
      }
    },
    onError: (err) => toast(err.message, 'error'),
  });

  const handleSaveSend = () => {
    if (!selectedCustomerId) {
      toast('Chọn hoặc tạo khách hàng trước khi lưu lịch sử gửi', 'error');
      return;
    }
    recordSendMutation.mutate({
      customer_id: parseInt(selectedCustomerId, 10),
      room_ids: resolvedRooms.map((r) => r.id),
      message: messageText,
    });
  };

  const handleCreateCart = () => {
    const title = selectedCustomer
      ? `Phòng gợi ý cho ${selectedCustomer.name}`
      : `Giỏ ${resolvedRooms.length} phòng gợi ý`;
    createCartMutation.mutate({
      title,
      customer_id: selectedCustomerId ? parseInt(selectedCustomerId, 10) : null,
      room_ids: resolvedRooms.map((r) => r.id),
    });
  };

  const handleQuickAddCustomer = () => {
    if (!newCustomer.name.trim() || createCustomerMutation.isPending) return;
    createCustomerMutation.mutate(newCustomer);
  };

  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const totalSteps = queueSteps.length;
  const primaryButtonLabel = (() => {
    if (busyStepKey) return 'Đang chuẩn bị dữ liệu...';
    if (!nextStep) {
      return selectedImages.length > 0
        ? `Đã copy đủ Chữ + ${selectedImages.length} ảnh (Bấm để làm lại từ Bước 1)`
        : 'Đã copy Chữ (Bấm để copy lại)';
    }
    if (nextStep.type === 'text') {
      return `Bước 1 / ${totalSteps}: Copy Chữ (Text)`;
    }
    return `Bước ${nextStep.stepNum} / ${totalSteps}: Copy Ảnh ${nextStep.imgIndex + 1} / ${selectedImages.length} (ảnh gốc rõ nét)`;
  })();

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Gửi ${resolvedRooms.length} phòng qua Zalo`}
        className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 tabular-nums">
              Gửi {resolvedRooms.length} phòng qua Zalo
            </h2>
            <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0D6E6E] shrink-0" />
              <span>
                Tách 2 thành phần riêng (Chữ trên + Từng ảnh gốc rõ nét bên dưới) • Ẩn số nhà & SĐT chủ nhà
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ gửi Zalo"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-y-auto flex-1">
          {/* Left: Thành phần 1 — Chữ (Text) & Fast-Paste Queue */}
          <div className="p-4 sm:p-5 space-y-3.5 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#0D6E6E]">
                <FileText className="w-3.5 h-3.5" />
                <span>Thành phần 1: Nội dung chữ (Text)</span>
              </span>
              <button
                type="button"
                onClick={() => setShowNewCustomer((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0D6E6E] hover:underline"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{showNewCustomer ? 'Chọn khách có sẵn' : 'Thêm khách nhanh'}</span>
              </button>
            </div>

            <div className="space-y-2">
              {showNewCustomer ? (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Tên khách *"
                      value={newCustomer.name}
                      onChange={(e) => setNewCustomer((p) => ({ ...p, name: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleQuickAddCustomer();
                        }
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:outline-none focus:border-[#0D6E6E]"
                    />
                    <input
                      type="text"
                      placeholder="SĐT / Zalo"
                      value={newCustomer.zalo_phone}
                      onChange={(e) =>
                        setNewCustomer((p) => ({ ...p, zalo_phone: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleQuickAddCustomer();
                        }
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:outline-none focus:border-[#0D6E6E]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Ghi chú nhu cầu (quận, tầm giá...)"
                      value={newCustomer.need_note}
                      onChange={(e) =>
                        setNewCustomer((p) => ({ ...p, need_note: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleQuickAddCustomer();
                        }
                      }}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:outline-none focus:border-[#0D6E6E]"
                    />
                    <button
                      type="button"
                      onClick={handleQuickAddCustomer}
                      disabled={!newCustomer.name.trim() || createCustomerMutation.isPending}
                      className="px-3 py-1.5 rounded-lg bg-[#0D6E6E] hover:bg-[#0A5858] text-white text-xs font-medium disabled:opacity-50 shrink-0"
                    >
                      {createCustomerMutation.isPending ? 'Đang lưu...' : 'Lưu khách'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {customers.length > 4 && (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        placeholder="Lọc nhanh tên, SĐT hoặc nhu cầu khách..."
                        aria-label="Lọc khách hàng"
                        className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:outline-none focus:border-[#0D6E6E]"
                      />
                      {customerSearch && (
                        <button
                          type="button"
                          onClick={() => setCustomerSearch('')}
                          aria-label="Xoá tìm kiếm khách"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  <select
                    id="zalo-customer-select"
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    aria-label="Khách hàng nhận tin"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#0D6E6E]"
                  >
                    <option value="">
                      {customerSearch
                        ? `-- Chọn trong ${filteredCustomers.length} khách khớp --`
                        : '-- Chọn khách hàng để lưu lịch sử (tuỳ chọn) --'}
                    </option>
                    {filteredCustomers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.zalo_phone ? ` (${c.zalo_phone})` : ''}
                        {c.districts ? ` — ${c.districts}` : ''}
                      </option>
                    ))}
                  </select>

                  {selectedCustomer && (
                    <div className="px-3 py-2 rounded-lg bg-[#0D6E6E]/5 border border-[#0D6E6E]/20 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-medium text-slate-900">
                          {selectedCustomer.name}
                          {selectedCustomer.zalo_phone && (
                            <span className="font-mono text-slate-600 ml-1.5">
                              ({selectedCustomer.zalo_phone})
                            </span>
                          )}
                        </div>
                        {(selectedCustomer.districts ||
                          selectedCustomer.budget_min ||
                          selectedCustomer.budget_max ||
                          selectedCustomer.need_note) && (
                          <div className="text-[11px] text-slate-600 truncate">
                            {[
                              selectedCustomer.districts,
                              selectedCustomer.budget_min || selectedCustomer.budget_max
                                ? `${selectedCustomer.budget_min ? formatPrice(selectedCustomer.budget_min) : '0'}–${selectedCustomer.budget_max ? formatPrice(selectedCustomer.budget_max) : '...'}`
                                : '',
                              selectedCustomer.need_note,
                            ]
                              .filter(Boolean)
                              .join(' • ')}
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-[#0D6E6E] tabular-nums shrink-0">
                        Đã gửi {selectedCustomer.send_count || 0} lần
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-3 text-xs text-slate-700">
              {[
                ['includeGreeting', 'Lời chào'],
                ['includeUtilities', 'Điện nước'],
                ['includeAmenities', 'Nội thất'],
                ['includeDescription', 'Mô tả'],
                ['includePhotoLink', 'Kèm link album ảnh'],
                ['includeSignature', 'Lời kết'],
              ].map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options[key]}
                    onChange={(e) => {
                      setMessageEdited(false);
                      setOptions((prev) => ({ ...prev, [key]: e.target.checked }));
                    }}
                    className="rounded border-slate-300 accent-[#0D6E6E]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div className="flex-1 flex flex-col min-h-[165px]">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="zalo-message-textarea"
                  className="text-xs font-semibold text-slate-700"
                >
                  Nội dung tin nhắn gửi khách
                </label>
                {messageEdited && (
                  <button
                    type="button"
                    onClick={() => setMessageEdited(false)}
                    className="text-xs text-[#0D6E6E] hover:underline"
                  >
                    Tạo lại theo mẫu
                  </button>
                )}
              </div>
              <textarea
                id="zalo-message-textarea"
                value={messageText}
                onChange={(e) => {
                  setMessageEdited(true);
                  setMessageText(e.target.value);
                }}
                className="flex-1 w-full rounded-lg border border-slate-300 p-3 text-sm leading-relaxed focus:outline-none focus:border-[#0D6E6E] min-h-[155px]"
              />
            </div>

            {/* Prominent 1-Tap Native Share (Text Card + Text + Full-res Individual Photos) */}
            {canNativeShare && (
              <div className="rounded-xl border-2 border-[#0D6E6E]/40 bg-teal-50/80 p-3 space-y-2">
                <button
                  type="button"
                  onClick={handleNativeShare}
                  disabled={isSharingNative}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D6E6E] hover:bg-[#0A5858] text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-70"
                >
                  {isSharingNative ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Share2 className="w-4 h-4" />
                  )}
                  <span>
                    {isSharingNative
                      ? 'Đang chuẩn bị Chữ & Ảnh...'
                      : selectedImages.length > 0
                        ? `Gửi 1 chạm (Chữ + ${selectedImages.length} ảnh gốc)`
                        : 'Gửi 1 chạm qua Zalo'}
                  </span>
                </button>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={includeTextCardOnShare}
                      onChange={(e) => setIncludeTextCardOnShare(e.target.checked)}
                      className="rounded border-slate-300 accent-[#0D6E6E]"
                    />
                    <span>Kèm thẻ ảnh chữ đầu tiên (gửi 1 phát đủ cả chữ + ảnh)</span>
                  </label>
                  <span className="text-[10px] text-[#0D6E6E]">
                    + Tự copy sẵn Chữ (bấm Dán nếu muốn thêm text)
                  </span>
                </div>
              </div>
            )}

            {/* Fast-Paste Queue: 1 Button Cycles Text -> Image 1 -> Image 2... */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
              {/* Step Progress Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {queueSteps.map((step) => {
                  const isDone = completedSet.has(step.key);
                  const isNext = nextStep?.key === step.key;
                  const isBusy = busyStepKey === step.key;
                  return (
                    <button
                      key={step.key}
                      type="button"
                      onClick={() => executeCopyStep(step)}
                      disabled={Boolean(busyStepKey)}
                      title={`Bấm để copy ${step.pillLabel}`}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-colors ${
                        isDone
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : isNext
                            ? 'bg-[#0D6E6E] text-white border-[#0D6E6E] ring-2 ring-[#0D6E6E]/25'
                            : 'bg-white text-slate-600 border-slate-300 hover:border-[#0D6E6E]'
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : isDone ? (
                        <Check className="w-3 h-3" />
                      ) : isNext ? (
                        <ArrowRight className="w-3 h-3" />
                      ) : null}
                      <span>
                        {step.stepNum}. {step.pillLabel}
                      </span>
                    </button>
                  );
                })}
                {completedKeys.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCompletedKeys([]);
                      setLastCopyFeedback('');
                    }}
                    title="Đặt lại tiến độ copy"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] text-slate-500 hover:text-slate-800 hover:bg-white"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Làm lại</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handlePrimaryQueueClick}
                disabled={Boolean(busyStepKey)}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-70 ${
                  !nextStep
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-[#0D6E6E] hover:bg-[#0A5858]'
                }`}
              >
                {busyStepKey ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : !nextStep ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{primaryButtonLabel}</span>
              </button>

              <p className="text-[11px] text-slate-600 leading-snug">
                {lastCopyFeedback ? (
                  <span className="font-medium text-emerald-700">{lastCopyFeedback}</span>
                ) : (
                  <span>
                    Bấm nút trên để copy <strong>Chữ</strong> dán (Ctrl+V / Cmd+V) vào Zalo trước, rồi bấm tiếp ngay tại nút đó để dán từng <strong>ảnh gốc rõ nét</strong> ở dưới.
                  </span>
                )}
              </p>
            </div>

            {createdCartUrl && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs flex items-center justify-between gap-2">
                <span className="text-emerald-800 truncate">
                  Link album ảnh:{' '}
                  <a
                    href={createdCartUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline font-medium"
                  >
                    {createdCartUrl}
                  </a>
                </span>
                <button
                  type="button"
                  onClick={handleCopyCartUrl}
                  className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded border font-medium transition-colors ${
                    copiedCartUrl
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-white border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  {copiedCartUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Đã copy</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy link</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Secondary Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => executeCopyStep(queueSteps[0])}
                disabled={Boolean(busyStepKey)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Chữ</span>
              </button>

              {selectedImages.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadAllImages}
                  disabled={Boolean(downloadProgress)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-60"
                >
                  {downloadProgress ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-[#0D6E6E]" />
                  )}
                  <span>
                    {downloadProgress
                      ? `Đang tải ${downloadProgress.done}/${downloadProgress.total}...`
                      : `Tải ${selectedImages.length} ảnh riêng`}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSaveSend}
                disabled={!selectedCustomerId || recordSendMutation.isPending || savedSend}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors disabled:opacity-60 ${
                  savedSend
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                    : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                {savedSend ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                <span>
                  {recordSendMutation.isPending
                    ? 'Đang lưu...'
                    : savedSend
                      ? 'Đã lưu lịch sử'
                      : 'Lưu lịch sử'}
                </span>
              </button>

              {!createdCartUrl && (
                <button
                  type="button"
                  onClick={handleCreateCart}
                  disabled={createCartMutation.isPending}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-50"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{createCartMutation.isPending ? 'Đang tạo...' : 'Tạo link giỏ phòng'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Right: Thành phần 2 — Từng ảnh gốc riêng lẻ */}
          <div className="p-4 sm:p-5 space-y-3 bg-slate-50/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-[#0D6E6E] uppercase tracking-wide flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>
                    Thành phần 2: Ảnh gốc riêng lẻ ({selectedImages.length}/{totalImages} đã chọn)
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isHydratingPhotos
                    ? 'Đang tự động nạp ảnh phòng từ Drive...'
                    : 'Chạm thẳng vào ảnh để copy ảnh gốc (hoặc bỏ tick để loại khỏi danh sách)'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {totalImages > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedImageIds.length > 0) {
                        setSelectedImageIds([]);
                      } else {
                        setSelectedImageIds(allImages.slice(0, 12).map((i) => i.id));
                      }
                    }}
                    className="text-[11px] font-medium px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-700"
                  >
                    {selectedImageIds.length > 0 ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-4">
              {resolvedRooms.map((room) => {
                const photoCount = room.images?.length || 0;
                return (
                  <div
                    key={room.id}
                    className="bg-white rounded-lg border border-slate-200 p-3.5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-slate-900">
                            {room.code ? `[${room.code}] ` : ''}
                            {room.street ? `${room.street}, ` : ''}
                            {room.district}
                          </span>
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-full font-medium tabular-nums ${
                              photoCount > 0
                                ? 'bg-[#0D6E6E]/10 text-[#0D6E6E]'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {photoCount} ảnh
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                          {room.room_type} •{' '}
                          <span className="font-semibold text-[#0D6E6E]">
                            {formatPrice(room.price)}
                          </span>
                          {room.area_m2 ? ` • ${room.area_m2} m²` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {room.drive_url && (
                          <a
                            href={room.drive_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-xs font-medium text-sky-800"
                          >
                            <FolderOpen className="w-3.5 h-3.5 text-sky-600" />
                            <span>Drive ảnh</span>
                            <ExternalLink className="w-3 h-3 opacity-70" />
                          </a>
                        )}
                        {isLocalHost && (
                          <button
                            type="button"
                            onClick={() => handleOpenFolder(room.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                          >
                            <FolderOpen className="w-3.5 h-3.5 text-[#0D6E6E]" />
                            <span>Thư mục</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {photoCount > 0 ? (
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {room.images.map((img, idx) => {
                          const stepKey = `img-${img.id}`;
                          const isCopied = completedSet.has(stepKey);
                          const isCopyingThis = busyStepKey === stepKey;
                          const isSelected = selectedImageIds.includes(img.id);
                          const selIdx = selectedImages.findIndex((s) => s.id === img.id);

                          return (
                            <div
                              key={img.id}
                              onClick={() =>
                                executeCopyStep({
                                  key: stepKey,
                                  type: 'image',
                                  imgIndex: selIdx >= 0 ? selIdx : idx,
                                  image: { ...img, roomCode: room.code || '' },
                                })
                              }
                              className={`relative group rounded-md overflow-hidden border aspect-square bg-slate-100 cursor-pointer ${
                                isCopied
                                  ? 'border-emerald-500 ring-2 ring-emerald-500/30'
                                  : isSelected
                                    ? 'border-[#0D6E6E] ring-1 ring-[#0D6E6E]/30'
                                    : 'border-slate-200 opacity-60'
                              }`}
                            >
                              <img
                                src={img.url}
                                alt={`Ảnh ${idx + 1} phòng ${room.code || room.id}`}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleImageSelected(img.id);
                                }}
                                aria-label={isSelected ? 'Bỏ chọn ảnh này' : 'Chọn ảnh này'}
                                className={`absolute top-1.5 left-1.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shadow-xs transition-colors ${
                                  isSelected
                                    ? 'bg-[#0D6E6E] text-white'
                                    : 'bg-white/90 text-slate-400 border border-slate-300'
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3" />}
                              </button>

                              {isCopied ? (
                                <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-semibold inline-flex items-center gap-0.5 shadow-xs">
                                  <Check className="w-2.5 h-2.5" />
                                  <span>Đã copy</span>
                                </span>
                              ) : (
                                <span className="absolute inset-0 bg-slate-900/45 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[11px] font-semibold gap-1 pointer-events-none">
                                  {isCopyingThis ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Copy className="w-4 h-4" />
                                  )}
                                  <span>Copy ảnh {idx + 1}</span>
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-4 rounded-md border border-dashed border-slate-200 text-center text-xs text-slate-400 flex items-center justify-center gap-1.5">
                        <ImageIcon className="w-4 h-4" />
                        <span>
                          {isHydratingPhotos ? 'Đang tải ảnh phòng...' : 'Phòng này chưa có ảnh'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
