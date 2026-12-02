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
  Sparkles,
  Eye,
} from 'lucide-react';
import { api } from '../api/client';
import { formatPrice } from '../utils/format';
import {
  buildZaloMessage,
  buildZaloRichHtml,
  copyImageToClipboard,
  copyMessageAndImagesToClipboard,
  downloadBlobAsFile,
  renderZaloCompositeCard,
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
  const [copiedMode, setCopiedMode] = useState(null); // null | 'all' | 'text'
  const [isCopyingAll, setIsCopyingAll] = useState(false);
  const [copiedImageId, setCopiedImageId] = useState(null);
  const [copiedCartUrl, setCopiedCartUrl] = useState(false);
  const [savedSend, setSavedSend] = useState(false);

  const [compositeBlob, setCompositeBlob] = useState(null);
  const [compositePreviewUrl, setCompositePreviewUrl] = useState('');
  const [showCompositePreview, setShowCompositePreview] = useState(false);

  useEffect(() => {
    setResolvedRooms(rooms || []);
    setCreatedCartUrl('');
    cartUrlRef.current = '';
    setCompositeBlob(null);
    setShowCompositePreview(false);
  }, [rooms]);

  // Clean up preview ObjectURL
  useEffect(() => {
    return () => {
      if (compositePreviewUrl) URL.revokeObjectURL(compositePreviewUrl);
    };
  }, [compositePreviewUrl]);

  // Auto-resolve Drive photos when opening modal for rooms with drive_url but empty images
  useEffect(() => {
    let cancelled = false;
    const needHydration = (rooms || []).filter(
      (r) => (!r.images || r.images.length === 0) && (r.drive_url || r.id)
    );
    // Prioritize rooms that explicitly have drive_url, or check up to 5 rooms missing images
    const targets = needHydration
      .filter((r) => r.drive_url)
      .concat(needHydration.filter((r) => !r.drive_url))
      .slice(0, 5);

    if (targets.length === 0) return undefined;

    setIsHydratingPhotos(true);
    Promise.allSettled(targets.map((r) => api.getRoom(r.id)))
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

  // Collect all images across resolvedRooms & default-select up to 9 (max 6 per room)
  const allImages = useMemo(() => {
    const list = [];
    resolvedRooms.forEach((r) => {
      (r.images || []).forEach((img) => {
        list.push(img);
      });
    });
    return list;
  }, [resolvedRooms]);

  useEffect(() => {
    const defaults = [];
    for (const r of resolvedRooms) {
      const imgs = r.images || [];
      for (const img of imgs.slice(0, 6)) {
        if (defaults.length < 9) {
          defaults.push(img.id);
        }
      }
    }
    setSelectedImageIds(defaults);
  }, [resolvedRooms]);

  const selectedImages = useMemo(
    () => allImages.filter((img) => selectedImageIds.includes(img.id)),
    [allImages, selectedImageIds]
  );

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

  const updateCompositePreview = (blob) => {
    if (!blob) return;
    setCompositeBlob(blob);
    setCompositePreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(blob);
    });
  };

  const handleCopyAllOneClick = async () => {
    if (isCopyingAll) return;
    setIsCopyingAll(true);

    try {
      const result = await copyMessageAndImagesToClipboard({
        getBundle: async () => {
          let albumUrl = '';
          if (options.includePhotoLink && (totalImages > 0 || resolvedRooms.length > 0)) {
            try {
              albumUrl = await ensurePublicAlbumUrl();
            } catch {
              albumUrl = cartUrlRef.current || '';
            }
          }
          const finalText = composeFinalMessage(albumUrl);
          const pngBlob = await renderZaloCompositeCard({
            messageText: finalText,
            rooms: resolvedRooms,
            images: selectedImages,
          });
          const html = buildZaloRichHtml(finalText, selectedImages, window.location.origin);
          return {
            pngBlob,
            text: finalText,
            html,
            albumUrl,
            imageCount: selectedImages.length,
          };
        },
      });

      updateCompositePreview(result.pngBlob);
      setCopiedMode('all');
      setTimeout(() => setCopiedMode((curr) => (curr === 'all' ? null : curr)), 3200);

      if (result.mode === 'all' || result.mode === 'image_and_text') {
        toast(
          selectedImages.length > 0
            ? `Đã copy trọn bộ (${selectedImages.length} ảnh + thông tin) — bấm Ctrl+V / Cmd+V vào Zalo để gửi ngay!`
            : 'Đã copy thẻ thông tin phòng — bấm Ctrl+V / Cmd+V vào Zalo để gửi!'
        );
      } else if (result.mode === 'image_only') {
        toast(
          'Đã copy ảnh gộp kèm đầy đủ thông tin + ảnh phòng — dán (Ctrl+V / Cmd+V) thẳng vào Zalo!'
        );
      } else {
        toast('Đã copy nội dung chữ + link album ảnh vào clipboard!');
      }
    } catch (err) {
      toast(err.message || 'Không copy được vào clipboard', 'error');
    } finally {
      setIsCopyingAll(false);
    }
  };

  const handleCopyMessageOnly = async () => {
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
      await navigator.clipboard.writeText(finalText);
      setCopiedMode('text');
      toast('Đã copy nội dung chữ + link album ảnh (không chứa số nhà & SĐT chủ nhà)');
      setTimeout(() => setCopiedMode((curr) => (curr === 'text' ? null : curr)), 2200);
    } catch {
      toast('Không copy được tin nhắn, hãy bôi đen và Ctrl+C / Cmd+C', 'error');
    }
  };

  const handlePreviewOrDownloadComposite = async (download = false) => {
    setIsCopyingAll(true);
    try {
      let blob = compositeBlob;
      if (!blob) {
        let albumUrl = cartUrlRef.current || '';
        if (options.includePhotoLink && !albumUrl) {
          try {
            albumUrl = await ensurePublicAlbumUrl();
          } catch {
            albumUrl = '';
          }
        }
        const finalText = composeFinalMessage(albumUrl);
        blob = await renderZaloCompositeCard({
          messageText: finalText,
          rooms: resolvedRooms,
          images: selectedImages,
        });
        updateCompositePreview(blob);
      }
      if (download) {
        const code = resolvedRooms[0]?.code ? `${resolvedRooms[0].code}-` : '';
        downloadBlobAsFile(blob, `gui-zalo-${code}${Date.now()}.png`);
        toast('Đã tải xuống ảnh gộp (Ảnh + Thông tin phòng)');
      } else {
        setShowCompositePreview((v) => !v);
      }
    } catch (err) {
      toast(err.message || 'Không tạo được ảnh gộp', 'error');
    } finally {
      setIsCopyingAll(false);
    }
  };

  const handleNativeShare = async () => {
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
        images: selectedImages,
        title: `Gửi thông tin ${resolvedRooms.length} phòng trọ`,
      });
      toast(
        res.sharedFiles > 0
          ? `Đã mở chia sẻ kèm ${res.sharedFiles} ảnh & tin nhắn`
          : 'Đã mở chia sẻ nội dung phòng'
      );
    } catch (err) {
      if (err?.name !== 'AbortError') {
        toast(err.message || 'Thiết bị không hỗ trợ chia sẻ trực tiếp', 'error');
      }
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

  const handleCopyImage = async (img) => {
    try {
      await copyImageToClipboard(img);
      setCopiedImageId(img.id);
      toast('Đã copy ảnh lẻ vào clipboard — bấm Ctrl+V / Cmd+V trong Zalo PC để dán!');
      setTimeout(() => {
        setCopiedImageId((curr) => (curr === img.id ? null : curr));
      }, 2200);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const toggleImageSelected = (imgId) => {
    setSelectedImageIds((prev) =>
      prev.includes(imgId) ? prev.filter((id) => id !== imgId) : [...prev, imgId]
    );
    setCompositeBlob(null);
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
              <span>Tự động ẩn số nhà, ghi chú riêng và SĐT chủ nhà • 1 nút copy kèm ảnh + chữ</span>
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
          {/* Left: Message composer & One-click Copy */}
          <div className="p-4 sm:p-5 space-y-4 flex flex-col">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="zalo-customer-select"
                  className="text-xs font-semibold text-slate-700"
                >
                  Khách hàng nhận tin (để lưu lịch sử gửi)
                </label>
                <button
                  type="button"
                  onClick={() => setShowNewCustomer((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0D6E6E] hover:underline"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{showNewCustomer ? 'Chọn khách có sẵn' : 'Thêm khách nhanh'}</span>
                </button>
              </div>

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
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#0D6E6E]"
                  >
                    <option value="">
                      {customerSearch
                        ? `-- Chọn trong ${filteredCustomers.length} khách khớp --`
                        : '-- Chọn khách hàng (tuỳ chọn) --'}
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
                      setCompositeBlob(null);
                      setOptions((prev) => ({ ...prev, [key]: e.target.checked }));
                    }}
                    className="rounded border-slate-300 accent-[#0D6E6E]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            <div className="flex-1 flex flex-col min-h-[190px]">
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="zalo-message-textarea"
                  className="text-xs font-semibold text-slate-700"
                >
                  Nội dung tin nhắn Zalo
                </label>
                {messageEdited && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessageEdited(false);
                      setCompositeBlob(null);
                    }}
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
                  setCompositeBlob(null);
                  setMessageText(e.target.value);
                }}
                className="flex-1 w-full rounded-lg border border-slate-300 p-3 text-sm leading-relaxed focus:outline-none focus:border-[#0D6E6E] min-h-[180px]"
              />
            </div>

            {copiedMode && (
              <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {copiedMode === 'all'
                      ? `Đã copy trọn bộ (${selectedImages.length} ảnh + thông tin) — bấm Ctrl+V / Cmd+V trong Zalo để gửi ngay!`
                      : 'Đã copy chữ + link ảnh — bấm Ctrl+V / Cmd+V vào ô chat Zalo PC!'}
                  </span>
                </div>
                {compositePreviewUrl && (
                  <button
                    type="button"
                    onClick={() => setShowCompositePreview((v) => !v)}
                    className="text-[11px] font-semibold text-emerald-700 underline shrink-0"
                  >
                    {showCompositePreview ? 'Ẩn ảnh gộp' : 'Xem ảnh gộp'}
                  </button>
                )}
              </div>
            )}

            {showCompositePreview && compositePreviewUrl && (
              <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <span>Xem trước ảnh gộp (Ảnh + Thông tin gửi khách):</span>
                  <button
                    type="button"
                    onClick={() => handlePreviewOrDownloadComposite(true)}
                    className="inline-flex items-center gap-1 text-[#0D6E6E] hover:underline font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Tải về (.png)</span>
                  </button>
                </div>
                <img
                  src={compositePreviewUrl}
                  alt="Ảnh gộp gửi khách Zalo"
                  className="w-full max-h-64 object-contain rounded-md border border-slate-200 bg-white"
                />
              </div>
            )}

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

            {/* One-Click Actions */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleCopyAllOneClick}
                disabled={isCopyingAll}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-70 ${
                  copiedMode === 'all'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-[#0D6E6E] hover:bg-[#0A5858]'
                }`}
              >
                {isCopyingAll ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : copiedMode === 'all' ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>
                  {isCopyingAll
                    ? 'Đang gộp ảnh & thông tin...'
                    : copiedMode === 'all'
                      ? 'Đã copy tất cả — Dán (Ctrl+V / Cmd+V) vào Zalo!'
                      : selectedImages.length > 0
                        ? `Copy tất cả (Tin nhắn + ${selectedImages.length} ảnh)`
                        : 'Copy tất cả (Thẻ thông tin phòng)'}
                </span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyMessageOnly}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    copiedMode === 'text'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                      : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  {copiedMode === 'text' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedMode === 'text' ? 'Đã copy chữ!' : 'Copy chữ + link ảnh'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handlePreviewOrDownloadComposite(false)}
                  disabled={isCopyingAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{showCompositePreview ? 'Ẩn ảnh gộp' : 'Xem ảnh gộp'}</span>
                </button>

                {canNativeShare && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-300 bg-teal-50 hover:bg-teal-100 text-xs font-semibold text-[#0D6E6E]"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Chia sẻ nhanh</span>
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
          </div>

          {/* Right: Photos & Pre-selection for One-Click Copy */}
          <div className="p-4 sm:p-5 space-y-3 bg-slate-50/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                  Ảnh gửi kèm ({selectedImages.length}/{totalImages} ảnh đã chọn)
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isHydratingPhotos
                    ? 'Đang tự động nạp ảnh phòng từ Drive...'
                    : 'Bấm vào ảnh để bật/tắt khỏi gói gửi 1-chạm (hoặc tải ảnh gộp)'}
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
                        setSelectedImageIds(allImages.slice(0, 9).map((i) => i.id));
                      }
                      setCompositeBlob(null);
                    }}
                    className="text-[11px] font-medium px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-700"
                  >
                    {selectedImageIds.length > 0 ? 'Bỏ chọn ảnh' : 'Chọn lại ảnh'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handlePreviewOrDownloadComposite(true)}
                  disabled={isCopyingAll}
                  className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-[#0D6E6E]"
                >
                  <Download className="w-3 h-3" />
                  <span>Tải ảnh gộp</span>
                </button>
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
                          const isCopied = copiedImageId === img.id;
                          const isSelected = selectedImageIds.includes(img.id);
                          return (
                            <div
                              key={img.id}
                              onClick={() => toggleImageSelected(img.id)}
                              className={`relative group rounded-md overflow-hidden border aspect-square bg-slate-100 cursor-pointer ${
                                isCopied
                                  ? 'border-emerald-500 ring-2 ring-emerald-500/30'
                                  : isSelected
                                    ? 'border-[#0D6E6E] ring-2 ring-[#0D6E6E]/25'
                                    : 'border-slate-200 opacity-65'
                              }`}
                            >
                              <img
                                src={img.url}
                                alt={`Ảnh ${idx + 1} phòng ${room.code || room.id}`}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover"
                              />
                              <span
                                className={`absolute top-1.5 left-1.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shadow-xs transition-colors ${
                                  isSelected
                                    ? 'bg-[#0D6E6E] text-white'
                                    : 'bg-white/85 text-slate-400 border border-slate-300'
                                }`}
                              >
                                {isSelected && <Check className="w-3 h-3" />}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyImage(img);
                                }}
                                aria-label={`Copy ảnh lẻ ${idx + 1} phòng ${room.code || room.id}`}
                                className={`absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 transition-opacity ${
                                  isCopied
                                    ? 'bg-emerald-600 text-white opacity-100'
                                    : 'bg-slate-900/75 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                                }`}
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>Đã copy</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Copy lẻ</span>
                                  </>
                                )}
                              </button>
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
