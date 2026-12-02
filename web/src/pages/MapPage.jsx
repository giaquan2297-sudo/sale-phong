import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  Search,
  Navigation,
  Crosshair,
  LocateFixed,
  RotateCcw,
  Layers,
  List,
  Map as MapIcon,
  PanelRightClose,
  PanelRightOpen,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  Send,
  Eye,
  CheckSquare,
  Square,
  X,
  GraduationCap,
  CheckCircle2,
  Compass,
  Store,
  Building2,
  Route as RouteIcon,
  Loader2,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { HANOI_DISTRICTS, STATUS_MAP } from '../utils/constants';
import { formatPrice } from '../utils/format';
import {
  DISTRICT_CENTROIDS,
  HANOI_CENTER,
  HANOI_LANDMARKS,
  buildGoogleMapsUrl,
  formatDistanceLabel,
  formatShortPrice,
  groupRoomsIntoBuildings,
  haversineKm,
  normalizeVi,
  parseCoordinateOrGoogleMapsInput,
  searchLocalHanoiPlaces,
} from '../utils/hanoiGeo';
import RoomDetailDrawer from '../components/RoomDetailDrawer';
import RoomFormModal from '../components/RoomFormModal';
import ZaloSendModal from '../components/ZaloSendModal';
import LeadCaptureModal from '../components/LeadCaptureModal';

const PRICE_PRESETS = [
  { label: 'Tất cả giá', min: '', max: '' },
  { label: 'Dưới 3 tr', min: '', max: '3000000' },
  { label: '3 – 4 tr', min: '3000000', max: '4000000' },
  { label: '4 – 5,5 tr', min: '4000000', max: '5500000' },
  { label: '5,5 – 8 tr', min: '5500000', max: '8000000' },
  { label: 'Trên 8 tr', min: '8000000', max: '' },
];

const RADIUS_OPTIONS = [
  { value: '0.5', label: '500m' },
  { value: '1', label: '1 km' },
  { value: '2', label: '2 km' },
  { value: '3', label: '3 km' },
  { value: '5', label: '5 km' },
  { value: 'all', label: 'Cả HN' },
];

const QUICK_POPULAR_LANDMARKS = [
  'dh-bach-khoa',
  'dh-quoc-gia',
  'dh-thuong-mai',
  'hv-buu-chinh',
  'dh-cong-nghiep',
  'keangnam-my-dinh',
  'royal-city',
  'times-city',
];

const TILE_LAYERS = {
  osm: {
    id: 'osm',
    label: 'Bản đồ',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19,
  },
  esri_street: {
    id: 'esri_street',
    label: 'Đường phố',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri',
    maxZoom: 19,
  },
  satellite: {
    id: 'satellite',
    label: 'Vệ tinh',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri',
    maxZoom: 18,
  },
};

const STATUS_PIN_COLORS = {
  trong: { bg: '#059669', border: '#047857', text: '#ffffff' },
  sap_trong: { bg: '#d97706', border: '#b45309', text: '#ffffff' },
  da_coc: { bg: '#2563eb', border: '#1d4ed8', text: '#ffffff' },
  da_thue: { bg: '#64748b', border: '#475569', text: '#ffffff' },
};

const STATUS_PRIORITY = {
  trong: 0,
  sap_trong: 1,
  da_coc: 2,
  da_thue: 3,
};

const PRECISION_BADGES = {
  exact: { label: 'Vị trí đã ghim chuẩn', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  street: { label: 'Theo tuyến phố', cls: 'bg-teal-50 text-[#0D6E6E] border-teal-200' },
  district: { label: 'Ước lượng theo quận', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderCategoryIcon(category) {
  switch (category) {
    case 'university':
      return <GraduationCap className="w-4 h-4 text-[#0D6E6E] shrink-0" />;
    case 'shop':
      return <Store className="w-4 h-4 text-amber-600 shrink-0" />;
    case 'building':
      return <Building2 className="w-4 h-4 text-sky-600 shrink-0" />;
    case 'street':
      return <RouteIcon className="w-4 h-4 text-indigo-600 shrink-0" />;
    default:
      return <MapPin className="w-4 h-4 text-rose-600 shrink-0" />;
  }
}

export default function MapPage() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();

  const initialRoomId = Number(searchParams.get('roomId')) || null;
  const initialLandmarkId = searchParams.get('landmark') || '';
  const initialSearch = searchParams.get('search') || '';
  const initialStatus = searchParams.get('status') || 'trong,sap_trong';

  const [filters, setFilters] = useState({
    district: searchParams.get('district') || '',
    status: initialStatus,
    min_price: '',
    max_price: '',
  });
  const [roomKeywordFilter, setRoomKeywordFilter] = useState(initialSearch);

  // Place search (Google Maps style)
  const [placeInput, setPlaceInput] = useState('');
  const [debouncedPlaceQuery, setDebouncedPlaceQuery] = useState('');
  const [isPlaceDropdownOpen, setIsPlaceDropdownOpen] = useState(false);
  const [activeAnchor, setActiveAnchor] = useState(() => {
    if (initialLandmarkId) {
      const lm = HANOI_LANDMARKS.find((l) => l.id === initialLandmarkId);
      if (lm) return { lat: lm.lat, lng: lm.lng, label: lm.shortName, fullLabel: lm.name };
    }
    return null;
  });

  const [radiusKm, setRadiusKm] = useState('2');
  const [tileMode, setTileMode] = useState('osm');
  const [showSidebar, setShowSidebar] = useState(true);
  const [mobileTab, setMobileTab] = useState('map');
  const [visibleListLimit, setVisibleListLimit] = useState(40);
  const [isPickAnchorMode, setIsPickAnchorMode] = useState(false);
  const [isPinningBuilding, setIsPinningBuilding] = useState(false);

  const [selectedBuildingKey, setSelectedBuildingKey] = useState(null);
  const [selectedRoomIds, setSelectedRoomIds] = useState([]);
  const [detailRoomId, setDetailRoomId] = useState(null);
  const [editingRoom, setEditingRoom] = useState(null);
  const [zaloRooms, setZaloRooms] = useState(null);
  const [leadCaptureRoom, setLeadCaptureRoom] = useState(null);
  const [deepLinkHandled, setDeepLinkHandled] = useState(false);

  const searchBoxRef = useRef(null);
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const canvasRendererRef = useRef(null);
  const tileLayerRef = useRef(null);
  const dotsLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const anchorLayerRef = useRef(null);
  const anchorCircleRef = useRef(null);
  const lastDistrictRef = useRef('');

  const [mapViewport, setMapViewport] = useState({
    zoom: 12,
    bounds: null,
  });

  const modeRef = useRef({
    isPickAnchorMode: false,
    isPinningBuilding: false,
    selectedBuilding: null,
  });

  // Close place search dropdown when clicking outside
  useEffect(() => {
    const onDocClick = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setIsPlaceDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Debounce geocoding query by 280ms
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedPlaceQuery(placeInput.trim());
    }, 280);
    return () => clearTimeout(t);
  }, [placeInput]);

  // Only fetch rented rooms from server when user explicitly toggles "Tất cả trạng thái" or "Đã thuê"
  const includeRented = filters.status === '' || filters.status.includes('da_thue');

  // 1-time dataset load per mode + automatic CDN snapshot fallback when D1 quota/network fails
  const { data: mapDataset, isLoading, isFetching } = useQuery({
    queryKey: ['rooms', 'map-dataset', includeRented],
    queryFn: async () => {
      try {
        const res = await api.getMapRooms({
          status: includeRented ? '' : 'trong,sap_trong,da_coc',
          limit: 8000,
        });
        if (Array.isArray(res?.items) && res.items.length > 0) {
          return { ...res, isFallbackSnapshot: false };
        }
      } catch {
        // Fallback smoothly to static snapshot below
      }
      const snapResp = await fetch('/map-snapshot.json');
      if (!snapResp.ok) {
        throw new Error('Không tải được dữ liệu bản đồ');
      }
      const snap = await snapResp.json();
      const photosDict = snap?.photos || {};
      const expandedItems = (snap?.items || []).map((item) => {
        if (!item.dk) return item;
        const driveUrl =
          item.dt === 'f'
            ? `https://drive.google.com/file/d/${item.dk}/view`
            : `https://drive.google.com/drive/folders/${item.dk}`;
        const fids = Array.isArray(photosDict[item.dk]) ? photosDict[item.dk] : [];
        const imgs = fids.map((fid, idx) => ({
          id: `${item.id}-d-${idx}`,
          room_id: item.id,
          drive_file_id: fid,
          url: `https://lh3.googleusercontent.com/d/${fid}=w1000`,
          is_cover: idx === 0 ? 1 : 0,
          sort_order: idx,
        }));
        return {
          ...item,
          drive_url: driveUrl,
          images: imgs,
          cover_url: imgs[0]?.url || '',
        };
      });
      return { ...snap, items: expandedItems, isFallbackSnapshot: true };
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    retry: 0,
  });

  const { data: statsData } = useQuery({
    queryKey: ['rooms', 'stats'],
    queryFn: api.getRoomStats,
    staleTime: 60_000,
    retry: 0,
  });

  // Live geocode search via zero-DB Photon+Nominatim worker proxy
  const { data: remoteGeoData, isFetching: isSearchingPlaces } = useQuery({
    queryKey: ['geocode', debouncedPlaceQuery],
    queryFn: () => api.geocodePlaces(debouncedPlaceQuery),
    enabled: debouncedPlaceQuery.length >= 2 && !parseCoordinateOrGoogleMapsInput(debouncedPlaceQuery),
    staleTime: 10 * 60 * 1000,
    retry: 0,
  });

  const parsedDirectCoord = useMemo(() => parseCoordinateOrGoogleMapsInput(placeInput), [placeInput]);
  const localPlaceHits = useMemo(() => searchLocalHanoiPlaces(placeInput, 6), [placeInput]);

  const combinedPlaceSuggestions = useMemo(() => {
    const remoteItems = remoteGeoData?.items || [];
    const merged = [...localPlaceHits];
    for (const r of remoteItems) {
      const isNearLocal = merged.some(
        (m) => Math.abs(m.lat - r.lat) < 0.0011 && Math.abs(m.lng - r.lng) < 0.0011
      );
      if (!isNearLocal) merged.push(r);
    }
    return merged.slice(0, 10);
  }, [localPlaceHits, remoteGeoData]);

  const rawRooms = mapDataset?.items || [];
  const isFallbackSnapshot = Boolean(mapDataset?.isFallbackSnapshot);

  const allRoomMap = useMemo(() => {
    const m = new Map();
    for (const r of rawRooms) m.set(r.id, r);
    return m;
  }, [rawRooms]);

  // District counts fallback directly from rawRooms if D1 /stats is unavailable
  const districtCountMap = useMemo(() => {
    const m = {};
    if (statsData?.by_district?.length) {
      for (const item of statsData.by_district) {
        if (item.district) m[item.district] = item;
      }
      return m;
    }
    for (const r of rawRooms) {
      const d = r.district || 'Chưa xác định';
      if (!m[d]) m[d] = { district: d, total: 0, available: 0 };
      m[d].total += 1;
      if (r.status === 'trong' || r.status === 'sap_trong') m[d].available += 1;
    }
    return m;
  }, [statsData, rawRooms]);

  // Pre-group all rooms into buildings ONCE when dataset changes (~1,350 buildings)
  const allBuildings = useMemo(() => groupRoomsIntoBuildings(rawRooms), [rawRooms]);

  // Instant <2ms in-memory filtering by status, district, price, room keyword, and anchor radius
  const filteredBuildings = useMemo(() => {
    const allowedStatuses = filters.status
      ? new Set(filters.status.split(',').map((s) => s.trim()).filter(Boolean))
      : null;
    const minP = Number(filters.min_price) || 0;
    const maxP = Number(filters.max_price) || 0;
    const normQ = normalizeVi(roomKeywordFilter);
    const radiusNum = radiusKm === 'all' ? null : Number(radiusKm);

    const out = [];
    for (const b of allBuildings) {
      if (filters.district && b.district !== filters.district) continue;

      const distKm = activeAnchor
        ? haversineKm(activeAnchor.lat, activeAnchor.lng, b.lat, b.lng)
        : null;
      if (activeAnchor && radiusNum && (distKm === null || distKm > radiusNum)) continue;

      // Fast check if any room inside building matches status + price + room keyword
      let matchingRooms = b.rooms;
      if (allowedStatuses || minP > 0 || maxP > 0 || normQ) {
        if (normQ && !b.searchText.includes(normQ)) continue;
        matchingRooms = b.rooms.filter((r) => {
          if (allowedStatuses && !allowedStatuses.has(r.status)) return false;
          const p = Number(r.price) || 0;
          if (minP > 0 && p < minP) return false;
          if (maxP > 0 && p > maxP) return false;
          if (normQ) {
            const roomStr = normalizeVi(`${r.code || ''} ${r.street || ''} ${r.address || ''} ${r.landlord_name || ''}`);
            if (!roomStr.includes(normQ)) return false;
          }
          return true;
        });
        if (matchingRooms.length === 0) continue;
      }

      let minPrice = 0;
      let maxPrice = 0;
      let availableCount = 0;
      let bestStatus = matchingRooms[0]?.status || 'trong';
      let bestPrio = STATUS_PRIORITY[bestStatus] ?? 9;

      for (const r of matchingRooms) {
        const p = Number(r.price) || 0;
        if (p > 0) {
          minPrice = minPrice > 0 ? Math.min(minPrice, p) : p;
          maxPrice = Math.max(maxPrice, p);
        }
        if (r.status === 'trong' || r.status === 'sap_trong') availableCount += 1;
        const pIdx = STATUS_PRIORITY[r.status] ?? 9;
        if (pIdx < bestPrio) {
          bestPrio = pIdx;
          bestStatus = r.status;
        }
      }

      out.push({
        ...b,
        rooms: matchingRooms,
        roomCount: matchingRooms.length,
        availableCount,
        minPrice,
        maxPrice,
        bestStatus,
        distanceKm: distKm,
      });
    }

    if (activeAnchor) {
      out.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    } else {
      out.sort((a, b) => b.availableCount - a.availableCount || (a.minPrice || 9e9) - (b.minPrice || 9e9));
    }
    return out;
  }, [allBuildings, filters, roomKeywordFilter, activeAnchor, radiusKm]);

  // Reset sidebar pagination whenever filtered set changes
  useEffect(() => {
    setVisibleListLimit(40);
  }, [filters, roomKeywordFilter, activeAnchor, radiusKm]);

  const filteredRoomCount = useMemo(
    () => filteredBuildings.reduce((acc, b) => acc + b.roomCount, 0),
    [filteredBuildings]
  );

  const selectedBuilding = useMemo(
    () => filteredBuildings.find((b) => b.key === selectedBuildingKey) || null,
    [filteredBuildings, selectedBuildingKey]
  );

  // Hydrate full photos/utilities only when ID > 0 (D1 active)
  const selectedBuildingRoomIds = useMemo(
    () =>
      selectedBuilding
        ? selectedBuilding.rooms
            .slice(0, 40)
            .map((r) => r.id)
            .filter((id) => id > 0)
        : [],
    [selectedBuilding]
  );

  const { data: hydratedBuildingRooms = [], isFetching: isLoadingBuildingDetails } = useQuery({
    queryKey: ['rooms', 'byIds', selectedBuildingRoomIds],
    queryFn: () => api.getRoomsByIds(selectedBuildingRoomIds),
    enabled: selectedBuildingRoomIds.length > 0 && !isFallbackSnapshot,
    retry: 0,
  });

  const hydratedMap = useMemo(() => {
    const m = new Map();
    for (const r of Array.isArray(hydratedBuildingRooms) ? hydratedBuildingRooms : []) {
      m.set(r.id, r);
    }
    return m;
  }, [hydratedBuildingRooms]);

  const { data: fetchedDetailRoom } = useQuery({
    queryKey: ['room', detailRoomId],
    queryFn: () => api.getRoom(detailRoomId),
    enabled: Boolean(detailRoomId) && Number(detailRoomId) > 0 && !isFallbackSnapshot,
    retry: 0,
  });

  const detailRoom = useMemo(
    () => fetchedDetailRoom || (detailRoomId ? allRoomMap.get(detailRoomId) || null : null),
    [fetchedDetailRoom, detailRoomId, allRoomMap]
  );

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => api.updateRoomStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      toast('Đã cập nhật trạng thái phòng');
    },
    onError: (err) => toast(err.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.deleteRoom(id),
    onSuccess: (_, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      setDetailRoomId(null);
      setSelectedRoomIds((prev) => prev.filter((id) => id !== deletedId));
      toast('Đã xoá phòng');
    },
    onError: (err) => toast(err.message, 'error'),
  });

  const locationMutation = useMutation({
    mutationFn: ({ id, lat, lng }) =>
      api.updateRoomLocation(id, { lat, lng, apply_to_building: true }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      setIsPinningBuilding(false);
      toast(
        res?.updated_count > 1
          ? `Đã lưu vị trí chuẩn cho ${res.updated_count} phòng trong tòa nhà`
          : 'Đã lưu vị trí ghim chuẩn vào bản đồ',
        'success'
      );
    },
    onError: (err) => {
      setIsPinningBuilding(false);
      toast(err.message, 'error');
    },
  });

  modeRef.current = {
    isPickAnchorMode,
    isPinningBuilding,
    selectedBuilding,
    saveLocation: (roomId, lat, lng) => locationMutation.mutate({ id: roomId, lat, lng }),
  };

  // Initialize Leaflet map ONCE with preferCanvas + debounced moveend for smooth 60 FPS
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: HANOI_CENTER,
      zoom: 12,
      minZoom: 10,
      maxZoom: 19,
      zoomControl: false,
      preferCanvas: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    canvasRendererRef.current = L.canvas({ padding: 0.5 });

    const tileCfg = TILE_LAYERS.osm;
    tileLayerRef.current = L.tileLayer(tileCfg.url, {
      attribution: tileCfg.attribution,
      maxZoom: tileCfg.maxZoom,
      updateWhenIdle: true,
      keepBuffer: 2,
    }).addTo(map);

    anchorLayerRef.current = L.layerGroup().addTo(map);
    dotsLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);

    let moveTimer = null;
    const syncViewportNow = () => {
      setMapViewport({
        zoom: map.getZoom(),
        bounds: map.getBounds(),
      });
    };
    const syncViewportDebounced = () => {
      if (moveTimer) clearTimeout(moveTimer);
      moveTimer = setTimeout(syncViewportNow, 65);
    };

    map.on('zoomend', syncViewportNow);
    map.on('moveend', syncViewportDebounced);

    map.on('click', (e) => {
      const { lat, lng } = e.latlng;
      const cur = modeRef.current;
      if (cur.isPinningBuilding && cur.selectedBuilding) {
        const repRoom = cur.selectedBuilding.rooms[0];
        if (repRoom?.id > 0) {
          cur.saveLocation(repRoom.id, Number(lat.toFixed(6)), Number(lng.toFixed(6)));
        } else {
          setIsPinningBuilding(false);
          toast('Chế độ dự phòng chưa hỗ trợ lưu ghim mới vào máy chủ', 'warning');
        }
        return;
      }
      if (cur.isPickAnchorMode) {
        setActiveAnchor({
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          label: 'Điểm đã chấm',
          fullLabel: `Điểm tùy chọn (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        });
        setIsPickAnchorMode(false);
        toast('Đã đặt điểm tìm kiếm quanh vị trí bạn chọn');
      }
    });

    mapInstanceRef.current = map;
    syncViewportNow();

    return () => {
      if (moveTimer) clearTimeout(moveTimer);
      map.remove();
      mapInstanceRef.current = null;
      canvasRendererRef.current = null;
      tileLayerRef.current = null;
      dotsLayerRef.current = null;
      markersLayerRef.current = null;
      anchorLayerRef.current = null;
      anchorCircleRef.current = null;
    };
  }, [toast]);

  // Swap tile layer cleanly
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (tileLayerRef.current) map.removeLayer(tileLayerRef.current);
    const cfg = TILE_LAYERS[tileMode] || TILE_LAYERS.osm;
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
      updateWhenIdle: true,
      keepBuffer: 2,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [tileMode]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const t = setTimeout(() => map.invalidateSize(), 160);
    return () => clearTimeout(t);
  }, [showSidebar, mobileTab]);

  // Move map smoothly when District changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || activeAnchor) return;
    if (filters.district && DISTRICT_CENTROIDS[filters.district]) {
      map.setView(DISTRICT_CENTROIDS[filters.district], 14, { animate: true, duration: 0.3 });
      lastDistrictRef.current = filters.district;
    } else if (lastDistrictRef.current && !filters.district) {
      map.setView(HANOI_CENTER, 12, { animate: true, duration: 0.3 });
      lastDistrictRef.current = '';
    }
  }, [filters.district, activeAnchor]);

  // Draw anchor marker + radius circle and fit map bounds to circle
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = anchorLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    anchorCircleRef.current = null;
    if (!activeAnchor) return;

    const rKm = radiusKm === 'all' ? 0 : Number(radiusKm);
    if (rKm > 0) {
      const circle = L.circle([activeAnchor.lat, activeAnchor.lng], {
        radius: rKm * 1000,
        color: '#0D6E6E',
        weight: 2,
        dashArray: '6 6',
        fillColor: '#0D6E6E',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(layer);
      anchorCircleRef.current = circle;
      map.fitBounds(circle.getBounds(), { padding: [36, 36], maxZoom: 16, animate: true, duration: 0.3 });
    } else {
      map.setView([activeAnchor.lat, activeAnchor.lng], 13, { animate: true, duration: 0.3 });
    }

    const icon = L.divIcon({
      className: 'sale-tro-anchor-icon',
      iconSize: [200, 34],
      iconAnchor: [100, 17],
      html: `<div style="display:inline-flex;align-items:center;gap:5px;background:#be123c;color:#fff;padding:4px 10px;border-radius:9999px;font-size:11px;font-weight:700;border:2px solid #ffffff;box-shadow:0 4px 12px rgba(190,18,60,0.4);white-space:nowrap;">
        <span style="width:8px;height:8px;border-radius:9999px;background:#fef08a;display:inline-block;"></span>
        <span>${escapeHtml(activeAnchor.label)}</span>
      </div>`,
    });

    L.marker([activeAnchor.lat, activeAnchor.lng], { icon, zIndexOffset: 900 }).addTo(layer);
  }, [activeAnchor, radiusKm]);

  // Handle deep-link ?roomId=123
  useEffect(() => {
    if (!initialRoomId || deepLinkHandled || allBuildings.length === 0) return;
    const found = allBuildings.find((b) => b.rooms.some((r) => r.id === initialRoomId));
    if (found) {
      setSelectedBuildingKey(found.key);
      setDetailRoomId(initialRoomId);
      setShowSidebar(true);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.setView([found.lat, found.lng], 16, { animate: false });
      }
      setDeepLinkHandled(true);
    }
  }, [initialRoomId, deepLinkHandled, allBuildings]);

  // Render hybrid lightweight map layers (Canvas Dots + <=55 DOM Price Pins) for lag-free 60 FPS
  useEffect(() => {
    const map = mapInstanceRef.current;
    const dotsLayer = dotsLayerRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !dotsLayer || !markersLayer) return;

    dotsLayer.clearLayers();
    markersLayer.clearLayers();
    if (filteredBuildings.length === 0) return;

    const zoom = mapViewport.zoom || map.getZoom();
    const bounds = mapViewport.bounds ? mapViewport.bounds.pad(0.15) : null;

    // Tier 1: District aggregates at low zoom when browsing all of Hanoi
    if (zoom <= 11 && !filters.district && !activeAnchor && !roomKeywordFilter) {
      const byDistrict = new Map();
      for (const b of filteredBuildings) {
        const d = b.district || 'Chưa xác định';
        const cur = byDistrict.get(d) || { district: d, rooms: 0, minPrice: 0 };
        cur.rooms += b.roomCount;
        if (b.minPrice > 0) {
          cur.minPrice = cur.minPrice > 0 ? Math.min(cur.minPrice, b.minPrice) : b.minPrice;
        }
        byDistrict.set(d, cur);
      }

      for (const item of byDistrict.values()) {
        const center = DISTRICT_CENTROIDS[item.district];
        if (!center) continue;
        const icon = L.divIcon({
          className: 'sale-tro-district-icon',
          iconSize: [148, 44],
          iconAnchor: [74, 22],
          html: `<div class="sale-tro-pin-badge" style="background:#0D6E6E;color:#fff;border:2px solid #fff;border-radius:9999px;padding:4px 10px;box-shadow:0 4px 10px rgba(13,110,110,0.3);text-align:center;cursor:pointer;white-space:nowrap;">
            <div style="font-size:11px;font-weight:700;line-height:1.2;">${escapeHtml(item.district)}</div>
            <div style="font-size:10px;opacity:0.92;line-height:1.2;">${item.rooms.toLocaleString('vi-VN')} phòng${item.minPrice > 0 ? ` · từ ${escapeHtml(formatShortPrice(item.minPrice))}` : ''}</div>
          </div>`,
        });
        const marker = L.marker(center, { icon });
        marker.on('click', () => {
          setFilters((prev) => ({ ...prev, district: item.district }));
        });
        marker.addTo(markersLayer);
      }
      return;
    }

    const visibleBuildings = bounds
      ? filteredBuildings.filter((b) => bounds.contains([b.lat, b.lng]))
      : filteredBuildings;

    // Tier 2: Screen-space grid clusters (zoom 12-13 when >55 buildings visible)
    if (zoom <= 13 && visibleBuildings.length > 55) {
      const cellSize = 72;
      const cells = new Map();
      for (const b of visibleBuildings) {
        const pt = map.latLngToLayerPoint([b.lat, b.lng]);
        const cx = Math.floor(pt.x / cellSize);
        const cy = Math.floor(pt.y / cellSize);
        const key = `${cx}:${cy}`;
        const cur = cells.get(key) || {
          buildings: [],
          roomSum: 0,
          latSum: 0,
          lngSum: 0,
        };
        cur.buildings.push(b);
        cur.roomSum += b.roomCount;
        cur.latSum += b.lat;
        cur.lngSum += b.lng;
        cells.set(key, cur);
      }

      for (const cell of cells.values()) {
        const count = cell.buildings.length;
        const avgLat = cell.latSum / count;
        const avgLng = cell.lngSum / count;

        if (count === 1) {
          const b = cell.buildings[0];
          const isSelected = b.key === selectedBuildingKey;
          const colors = STATUS_PIN_COLORS[b.bestStatus] || STATUS_PIN_COLORS.trong;
          const priceLabel = b.minPrice > 0 ? formatShortPrice(b.minPrice) : 'Xem';
          const text = b.roomCount > 1 ? `${b.roomCount}p · ${priceLabel}` : priceLabel;
          const icon = L.divIcon({
            className: 'sale-tro-pin-icon',
            iconSize: [86, 28],
            iconAnchor: [43, 14],
            html: `<div class="sale-tro-pin-badge" style="display:inline-flex;align-items:center;justify-content:center;background:${isSelected ? '#0f172a' : colors.bg};color:${colors.text};border:2px solid ${isSelected ? '#2dd4bf' : '#fff'};border-radius:9999px;padding:3px 9px;font-size:11px;font-weight:700;box-shadow:0 2px 6px rgba(15,23,42,0.25);white-space:nowrap;cursor:pointer;">${escapeHtml(text)}</div>`,
          });
          const marker = L.marker([b.lat, b.lng], { icon, zIndexOffset: isSelected ? 600 : 100 });
          marker.on('click', () => {
            setSelectedBuildingKey(b.key);
            setShowSidebar(true);
            setMobileTab('list');
          });
          marker.addTo(markersLayer);
        } else {
          const size = cell.roomSum >= 100 ? 42 : cell.roomSum >= 30 ? 36 : 32;
          const icon = L.divIcon({
            className: 'sale-tro-cluster-icon',
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
            html: `<div class="sale-tro-pin-badge" style="width:${size}px;height:${size}px;border-radius:9999px;background:#0D6E6E;color:#fff;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;box-shadow:0 3px 10px rgba(13,110,110,0.32);cursor:pointer;">${cell.roomSum}</div>`,
          });
          const marker = L.marker([avgLat, avgLng], { icon });
          marker.on('click', () => {
            map.setView([avgLat, avgLng], Math.min(16, zoom + 2), { animate: true, duration: 0.3 });
          });
          marker.addTo(markersLayer);
        }
      }
      return;
    }

    // Tier 3: Hybrid rendering -> selected + top 55 price pins as DOM, rest as ultra-fast Canvas dots
    const DOM_PIN_CAP = 55;
    const domPins = [];
    const canvasDots = [];

    // Ensure selected building always gets a prominent DOM pin
    if (selectedBuildingKey) {
      const sel = visibleBuildings.find((b) => b.key === selectedBuildingKey);
      if (sel) domPins.push(sel);
    }

    for (const b of visibleBuildings) {
      if (b.key === selectedBuildingKey) continue;
      if (domPins.length < DOM_PIN_CAP) {
        domPins.push(b);
      } else {
        canvasDots.push(b);
      }
    }

    const renderer = canvasRendererRef.current;
    for (const b of canvasDots) {
      const colors = STATUS_PIN_COLORS[b.bestStatus] || STATUS_PIN_COLORS.trong;
      const dot = L.circleMarker([b.lat, b.lng], {
        renderer,
        radius: b.roomCount > 3 ? 7 : 5.5,
        color: '#ffffff',
        weight: 1.5,
        fillColor: colors.bg,
        fillOpacity: 0.92,
      });
      dot.on('click', () => {
        setSelectedBuildingKey(b.key);
        setShowSidebar(true);
      });
      dot.addTo(dotsLayer);
    }

    for (const b of domPins) {
      const isSelected = b.key === selectedBuildingKey;
      const colors = STATUS_PIN_COLORS[b.bestStatus] || STATUS_PIN_COLORS.trong;
      const priceLabel = b.minPrice > 0 ? formatShortPrice(b.minPrice) : 'Xem';
      const label = b.roomCount > 1 ? `${b.roomCount}p · ${priceLabel}` : priceLabel;

      const icon = L.divIcon({
        className: 'sale-tro-pin-icon',
        iconSize: [96, 28],
        iconAnchor: [48, 14],
        html: `<div class="sale-tro-pin-badge" style="display:inline-flex;align-items:center;justify-content:center;gap:3px;background:${isSelected ? '#0f172a' : colors.bg};color:${colors.text};border:2px solid ${isSelected ? '#2dd4bf' : '#ffffff'};border-radius:9999px;padding:3px 9px;font-size:11px;font-weight:700;box-shadow:${isSelected ? '0 6px 14px rgba(15,23,42,0.45)' : '0 2px 6px rgba(15,23,42,0.25)'};white-space:nowrap;cursor:pointer;">${escapeHtml(label)}</div>`,
      });

      const marker = L.marker([b.lat, b.lng], {
        icon,
        zIndexOffset: isSelected ? 700 : 120,
      });
      marker.on('click', () => {
        setSelectedBuildingKey(b.key);
        setShowSidebar(true);
      });
      marker.addTo(markersLayer);
    }
  }, [filteredBuildings, mapViewport, filters.district, activeAnchor, roomKeywordFilter, selectedBuildingKey]);

  const handleSelectAnchorPlace = (place) => {
    setActiveAnchor({
      lat: place.lat,
      lng: place.lng,
      label: place.name,
      fullLabel: place.subtitle ? `${place.name} — ${place.subtitle}` : place.name,
    });
    setFilters((prev) => ({ ...prev, district: '' }));
    setPlaceInput(place.name);
    setIsPlaceDropdownOpen(false);
    setSelectedBuildingKey(null);
    if (radiusKm === 'all') setRadiusKm('2');
  };

  const handleSelectBuilding = useCallback((building) => {
    setSelectedBuildingKey(building.key);
    setShowSidebar(true);
    setIsPinningBuilding(false);
    if (mapInstanceRef.current) {
      const curZoom = mapInstanceRef.current.getZoom();
      mapInstanceRef.current.setView([building.lat, building.lng], Math.max(curZoom, 15), {
        animate: true,
        duration: 0.3,
      });
    }
  }, []);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      toast('Trình duyệt không hỗ trợ định vị GPS', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (latitude < 20.5 || latitude > 21.5 || longitude < 105.2 || longitude > 106.2) {
          toast('Vị trí GPS hiện tại nằm ngoài khu vực Hà Nội', 'warning');
          return;
        }
        setFilters((prev) => ({ ...prev, district: '' }));
        setActiveAnchor({
          lat: Number(latitude.toFixed(6)),
          lng: Number(longitude.toFixed(6)),
          label: 'Vị trí của bạn',
          fullLabel: 'Vị trí GPS hiện tại',
        });
        setPlaceInput('Vị trí của bạn');
        if (radiusKm === 'all') setRadiusKm('2');
        toast('Đã tìm phòng quanh vị trí hiện tại của bạn');
      },
      () => {
        toast('Không thể lấy vị trí GPS. Hãy cho phép quyền vị trí trên trình duyệt.', 'error');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleResetFilters = () => {
    setFilters({
      district: '',
      status: 'trong,sap_trong',
      min_price: '',
      max_price: '',
    });
    setRoomKeywordFilter('');
    setPlaceInput('');
    setActiveAnchor(null);
    setRadiusKm('2');
    setSelectedBuildingKey(null);
    setIsPickAnchorMode(false);
    setIsPinningBuilding(false);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView(HANOI_CENTER, 12, { animate: true, duration: 0.3 });
    }
  };

  const toggleSelectRoom = (roomId) => {
    setSelectedRoomIds((prev) =>
      prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId]
    );
  };

  const handleOpenZaloForRoomIds = async (ids) => {
    if (!ids || ids.length === 0) return;
    const positiveIds = ids.filter((id) => id > 0);
    if (positiveIds.length > 0 && !isFallbackSnapshot) {
      try {
        const fullRooms = await api.getRoomsByIds(positiveIds);
        if (Array.isArray(fullRooms) && fullRooms.length > 0) {
          setZaloRooms(fullRooms);
          return;
        }
      } catch {
        // Fallback smoothly to in-memory room list
      }
    }
    const fallback = ids.map((id) => allRoomMap.get(id)).filter(Boolean);
    if (fallback.length > 0) setZaloRooms(fallback);
    else toast('Không tìm thấy thông tin phòng để gửi', 'error');
  };

  const matchedPresetVal = useMemo(() => {
    const found = PRICE_PRESETS.find(
      (p) => p.min === filters.min_price && p.max === filters.max_price
    );
    return found ? `${found.min}|${found.max}` : 'custom';
  }, [filters.min_price, filters.max_price]);

  const quickLandmarks = useMemo(
    () =>
      QUICK_POPULAR_LANDMARKS.map((id) => HANOI_LANDMARKS.find((l) => l.id === id)).filter(Boolean),
    []
  );

  const visibleSidebarBuildings = useMemo(
    () => filteredBuildings.slice(0, visibleListLimit),
    [filteredBuildings, visibleListLimit]
  );

  return (
    <div className="flex flex-col h-[calc(100vh-3.75rem)] md:h-screen overflow-hidden bg-[#F6F7F9]">
      {/* Top Google-Maps-Style Search & Filter Header */}
      <div className="bg-white border-b border-slate-200 px-3 sm:px-4 py-2.5 space-y-2 shrink-0 z-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#0D6E6E]/10 text-[#0D6E6E] flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                  Bản đồ phòng trọ Hà Nội
                </h2>
                {isFallbackSnapshot && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    Bản đồng bộ Sheet ({rawRooms.length.toLocaleString('vi-VN')} phòng)
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {isLoading ? (
                  'Đang tải dữ liệu bản đồ...'
                ) : (
                  <>
                    Hiển thị{' '}
                    <strong className="text-[#0D6E6E]">
                      {filteredRoomCount.toLocaleString('vi-VN')}
                    </strong>{' '}
                    phòng tại{' '}
                    <strong className="text-slate-700">
                      {filteredBuildings.length.toLocaleString('vi-VN')}
                    </strong>{' '}
                    tòa nhà / cụm
                    {isFetching ? ' · Đang làm mới...' : ''}
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Mobile Map/List switcher + Desktop Sidebar Toggle */}
          <div className="flex items-center gap-1.5">
            <div className="flex md:hidden items-center bg-slate-100 rounded-lg p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMobileTab('map')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md ${
                  mobileTab === 'map' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Bản đồ</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('list')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md ${
                  mobileTab === 'list' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>DS ({filteredBuildings.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowSidebar((v) => !v)}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
            >
              {showSidebar ? (
                <>
                  <PanelRightClose className="w-3.5 h-3.5" />
                  <span>Ẩn danh sách</span>
                </>
              ) : (
                <>
                  <PanelRightOpen className="w-3.5 h-3.5" />
                  <span>Hiện danh sách ({filteredBuildings.length})</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Google Maps Style Place Search + Quick Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-2 items-center">
          {/* Place Search Input with Dropdown */}
          <div ref={searchBoxRef} className="col-span-2 sm:col-span-4 lg:col-span-5 relative">
            <Search className="w-4 h-4 text-[#0D6E6E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={placeInput}
              onFocus={() => setIsPlaceDropdownOpen(true)}
              onChange={(e) => {
                setPlaceInput(e.target.value);
                setIsPlaceDropdownOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (parsedDirectCoord) {
                    handleSelectAnchorPlace(parsedDirectCoord);
                  } else if (combinedPlaceSuggestions.length > 0) {
                    handleSelectAnchorPlace(combinedPlaceSuggestions[0]);
                  } else if (placeInput.trim()) {
                    setRoomKeywordFilter(placeInput.trim());
                    setIsPlaceDropdownOpen(false);
                  }
                } else if (e.key === 'Escape') {
                  setIsPlaceDropdownOpen(false);
                }
              }}
              placeholder="Tìm trường, đường, ngõ, quán cafe, cửa hàng, tòa nhà..."
              aria-label="Tìm kiếm địa điểm quanh Hà Nội"
              className="w-full pl-9 pr-14 py-1.5 rounded-xl border border-teal-300 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0D6E6E]/25 focus:border-[#0D6E6E]"
            />
            {isSearchingPlaces && (
              <Loader2 className="w-3.5 h-3.5 text-[#0D6E6E] animate-spin absolute right-8 top-1/2 -translate-y-1/2" />
            )}
            {(placeInput || roomKeywordFilter) && (
              <button
                type="button"
                aria-label="Xoá từ khoá tìm địa điểm"
                onClick={() => {
                  setPlaceInput('');
                  setRoomKeywordFilter('');
                  setActiveAnchor(null);
                  setIsPlaceDropdownOpen(false);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Dropdown Suggestions */}
            {isPlaceDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-30 max-h-[340px] overflow-y-auto divide-y divide-slate-100">
                {placeInput.trim().length < 2 ? (
                  <div className="p-3 space-y-2">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                      Gợi ý nhanh địa điểm phổ biến Hà Nội
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {quickLandmarks.map((lm) => (
                        <button
                          key={lm.id}
                          type="button"
                          onClick={() =>
                            handleSelectAnchorPlace({
                              id: lm.id,
                              name: lm.shortName,
                              subtitle: `${lm.name} • ${lm.district}`,
                              lat: lm.lat,
                              lng: lm.lng,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 hover:bg-teal-100 text-[#0D6E6E] border border-teal-200 text-xs font-medium transition-colors"
                        >
                          {renderCategoryIcon(lm.category)}
                          <span>{lm.shortName}</span>
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Mẹo: Gõ tên bất kỳ (VD: <em>"Highlands Coffee Cầu Giấy"</em>,{' '}
                      <em>"ngõ 165 Xuân Thủy"</em>, <em>"tòa nhà Keangnam"</em>,{' '}
                      <em>"Bệnh viện Bạch Mai"</em>) hoặc dán tọa độ / link Google Maps.
                    </p>
                  </div>
                ) : (
                  <>
                    {parsedDirectCoord && (
                      <button
                        type="button"
                        onClick={() => handleSelectAnchorPlace(parsedDirectCoord)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-teal-50/70 flex items-start gap-2.5 transition-colors"
                      >
                        <MapPin className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900">
                            {parsedDirectCoord.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Tìm phòng xung quanh tọa độ này
                          </div>
                        </div>
                      </button>
                    )}

                    {combinedPlaceSuggestions.map((place) => (
                      <button
                        key={place.id}
                        type="button"
                        onClick={() => handleSelectAnchorPlace(place)}
                        className="w-full text-left px-3.5 py-2 hover:bg-teal-50/60 flex items-start gap-2.5 transition-colors"
                      >
                        <div className="mt-0.5">{renderCategoryIcon(place.category)}</div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {place.name}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {place.subtitle}
                          </div>
                        </div>
                        <span className="text-[10px] font-medium text-[#0D6E6E] bg-teal-50 px-1.5 py-0.5 rounded shrink-0">
                          Tìm quanh đây
                        </span>
                      </button>
                    ))}

                    {combinedPlaceSuggestions.length === 0 && isSearchingPlaces && (
                      <div className="px-3.5 py-3 text-xs text-slate-500 flex items-center gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0D6E6E]" />
                        <span>Đang tìm "{placeInput}" tại Hà Nội...</span>
                      </div>
                    )}

                    {placeInput.trim().length >= 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          setRoomKeywordFilter(placeInput.trim());
                          setIsPlaceDropdownOpen(false);
                        }}
                        className="w-full text-left px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center gap-2 text-xs font-medium text-slate-700"
                      >
                        <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>
                          Chỉ lọc phòng trong bảng hàng khớp từ khóa{' '}
                          <strong className="text-slate-900">"{placeInput.trim()}"</strong>
                        </span>
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* District */}
          <select
            value={filters.district}
            onChange={(e) => setFilters((p) => ({ ...p, district: e.target.value }))}
            aria-label="Lọc theo quận"
            className="lg:col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#0D6E6E]"
          >
            <option value="">Tất cả quận ({HANOI_DISTRICTS.length})</option>
            {HANOI_DISTRICTS.map((d) => {
              const info = districtCountMap[d];
              return (
                <option key={d} value={d}>
                  {info ? `${d} (${info.available} trống)` : d}
                </option>
              );
            })}
          </select>

          {/* Status */}
          <select
            value={filters.status}
            onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
            aria-label="Lọc theo trạng thái"
            className="lg:col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#0D6E6E]"
          >
            <option value="trong,sap_trong">Còn & Sắp trống</option>
            <option value="trong">Chỉ còn trống</option>
            <option value="sap_trong">Sắp trống</option>
            <option value="da_coc">Đã cọc</option>
            <option value="">Tất cả trạng thái</option>
          </select>

          {/* Price Preset */}
          <select
            value={matchedPresetVal}
            onChange={(e) => {
              if (e.target.value === 'custom') return;
              const [min, max] = e.target.value.split('|');
              setFilters((p) => ({ ...p, min_price: min, max_price: max }));
            }}
            aria-label="Mức giá"
            className="lg:col-span-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs focus:outline-none focus:border-[#0D6E6E]"
          >
            {PRICE_PRESETS.map((p) => (
              <option key={p.label} value={`${p.min}|${p.max}`}>
                {p.label}
              </option>
            ))}
          </select>

          {/* Quick Anchor Tools */}
          <div className="col-span-2 lg:col-span-2 flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setIsPinningBuilding(false);
                setIsPickAnchorMode((v) => !v);
              }}
              title="Chấm một điểm bất kỳ trên bản đồ để tìm phòng xung quanh"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                isPickAnchorMode
                  ? 'border-[#0D6E6E] bg-[#0D6E6E] text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>Chấm điểm</span>
            </button>

            <button
              type="button"
              onClick={handleUseMyLocation}
              title="Tìm phòng quanh vị trí hiện tại"
              className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            >
              <LocateFixed className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleResetFilters}
              title="Đặt lại bản đồ"
              className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Active Anchor & Radius Pills Bar */}
        {(activeAnchor || roomKeywordFilter) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs">
            {activeAnchor ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                  <MapPin className="w-3 h-3" />
                  <span className="max-w-[200px] truncate">{activeAnchor.label}</span>
                </span>
                <span className="text-slate-500">Bán kính:</span>
                {RADIUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRadiusKm(opt.value)}
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-colors ${
                      radiusKm === opt.value
                        ? 'bg-[#0D6E6E] text-white border-[#0D6E6E]'
                        : 'bg-white text-slate-600 border-slate-300 hover:border-[#0D6E6E]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setActiveAnchor(null);
                    setPlaceInput('');
                  }}
                  className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                >
                  <X className="w-3 h-3" />
                  <span>Xóa điểm</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-slate-600">
                  Đang lọc phòng chứa: <strong>"{roomKeywordFilter}"</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRoomKeywordFilter('');
                    setPlaceInput('');
                  }}
                  className="text-[11px] text-rose-600 hover:underline"
                >
                  Bỏ lọc
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Split View */}
      <div className="flex-1 min-h-0 flex relative">
        {/* Map Container (strictly isolated z-0) */}
        <div
          className={`relative flex-1 min-w-0 h-full isolate z-0 ${
            mobileTab === 'list' ? 'hidden md:block' : 'block'
          }`}
        >
          <div
            ref={mapContainerRef}
            className={`w-full h-full ${
              isPickAnchorMode || isPinningBuilding ? 'cursor-crosshair' : ''
            }`}
          />

          {(isPickAnchorMode || isPinningBuilding) && (
            <div className="absolute top-3 left-3 z-[500] max-w-sm bg-slate-900/90 text-white px-3.5 py-2.5 rounded-xl shadow-lg flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <Crosshair className="w-4 h-4 text-teal-400 shrink-0" />
                <span>
                  {isPinningBuilding
                    ? 'Chạm lên bản đồ để lưu vị trí chuẩn cho tòa nhà đang chọn'
                    : 'Chạm lên bất kỳ điểm nào trên bản đồ để tìm phòng xung quanh'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsPickAnchorMode(false);
                  setIsPinningBuilding(false);
                }}
                className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 font-medium shrink-0"
              >
                Huỷ
              </button>
            </div>
          )}

          {/* Tile Layer Switcher */}
          <div className="absolute top-3 right-3 z-[450] flex items-center gap-1 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl p-1 shadow-md">
            <Layers className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-0.5 hidden sm:block" />
            {Object.values(TILE_LAYERS).map((layer) => (
              <button
                key={layer.id}
                type="button"
                onClick={() => setTileMode(layer.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  tileMode === layer.id
                    ? 'bg-[#0D6E6E] text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {layer.label}
              </button>
            ))}
          </div>

          {/* Legend */}
          <div className="absolute bottom-3 left-3 z-[450] bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl px-3 py-2 shadow-md hidden sm:flex flex-wrap items-center gap-3 text-[11px] text-slate-700">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
              Còn trống
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600" />
              Sắp trống
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
              Đã cọc
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
              Đã thuê
            </span>
          </div>

          {/* Mobile Selected Building Sheet */}
          {selectedBuilding && mobileTab === 'map' && (
            <div className="md:hidden absolute bottom-3 left-3 right-3 z-[460] bg-white border border-slate-200 rounded-2xl shadow-xl p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">
                    {selectedBuilding.label}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                    <span>{selectedBuilding.district}</span>
                    <span>•</span>
                    <span className="font-semibold text-[#0D6E6E]">
                      {selectedBuilding.roomCount} phòng · từ{' '}
                      {formatPrice(selectedBuilding.minPrice)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBuildingKey(null)}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileTab('list')}
                  className="flex-1 py-1.5 px-3 rounded-lg bg-[#0D6E6E] text-white text-xs font-semibold"
                >
                  Xem {selectedBuilding.roomCount} phòng tại đây
                </button>
                <a
                  href={buildGoogleMapsUrl(selectedBuilding)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 py-1.5 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#0D6E6E]" />
                  <span>Chỉ đường</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Selected Building Rooms OR Sorted Buildings */}
        {(showSidebar || mobileTab === 'list') && (
          <aside
            className={`w-full md:w-[390px] lg:w-[420px] shrink-0 bg-white border-l border-slate-200 flex flex-col min-h-0 ${
              mobileTab === 'list' ? 'flex' : 'hidden md:flex'
            }`}
          >
            {selectedBuilding ? (
              <>
                <div className="p-3.5 border-b border-slate-200 bg-slate-50/70 space-y-2 shrink-0">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBuildingKey(null);
                        setIsPinningBuilding(false);
                      }}
                      className="text-xs font-semibold text-[#0D6E6E] hover:underline"
                    >
                      ← Quay lại danh sách ({filteredBuildings.length} tòa nhà)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBuildingKey(null);
                        setIsPinningBuilding(false);
                      }}
                      className="p-1 rounded text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">
                      {selectedBuilding.label}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                        {selectedBuilding.district}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border font-medium ${
                          (PRECISION_BADGES[selectedBuilding.precision] || PRECISION_BADGES.street)
                            .cls
                        }`}
                      >
                        {
                          (PRECISION_BADGES[selectedBuilding.precision] || PRECISION_BADGES.street)
                            .label
                        }
                      </span>
                      {selectedBuilding.distanceKm !== null && (
                        <span className="px-2 py-0.5 rounded-full bg-teal-50 text-[#0D6E6E] border border-teal-200 font-semibold tabular-nums">
                          Cách {activeAnchor?.label}: {formatDistanceLabel(selectedBuilding.distanceKm)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <a
                      href={buildGoogleMapsUrl(selectedBuilding)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0D6E6E] hover:bg-[#0A5858] text-white text-xs font-semibold transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Mở Google Maps</span>
                      <ExternalLink className="w-3 h-3 opacity-75" />
                    </a>

                    {user && !isFallbackSnapshot && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsPickAnchorMode(false);
                          setIsPinningBuilding((v) => !v);
                          setMobileTab('map');
                        }}
                        disabled={locationMutation.isPending}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                          isPinningBuilding
                            ? 'border-amber-500 bg-amber-50 text-amber-800'
                            : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                        }`}
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>
                          {isPinningBuilding ? 'Chạm bản đồ để lưu...' : 'Ghim lại vị trí'}
                        </span>
                      </button>
                    )}

                    {selectedBuilding.rooms[0]?.sheet_url && (
                      <a
                        href={selectedBuilding.rooms[0].sheet_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-800"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>Sheet gốc</span>
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                  {isLoadingBuildingDetails && (
                    <div className="text-[11px] text-slate-500 px-1">
                      Đang tải ảnh & chi tiết phòng...
                    </div>
                  )}

                  {selectedBuilding.rooms.map((rawRoom) => {
                    const room = hydratedMap.get(rawRoom.id) || rawRoom;
                    const statusInfo = STATUS_MAP[room.status] || {
                      label: room.status,
                      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
                    };
                    const isChecked = selectedRoomIds.includes(room.id);

                    return (
                      <div
                        key={room.id}
                        className={`rounded-xl border p-3 transition-colors space-y-2 ${
                          isChecked
                            ? 'border-[#0D6E6E] bg-teal-50/30'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            onClick={() => toggleSelectRoom(room.id)}
                            aria-label="Chọn phòng gửi Zalo"
                            className="mt-0.5 text-slate-400 hover:text-[#0D6E6E] shrink-0"
                          >
                            {isChecked ? (
                              <CheckSquare className="w-4 h-4 text-[#0D6E6E]" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>

                          {room.cover_url && (
                            <img
                              src={room.cover_url}
                              alt=""
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
                            />
                          )}

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-sm text-slate-900 truncate">
                                {room.code || `Phòng #${Math.abs(room.id)}`}
                              </span>
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold shrink-0 ${statusInfo.badgeClass}`}
                              >
                                {statusInfo.label}
                              </span>
                            </div>

                            <div className="flex items-baseline gap-2 mt-0.5">
                              <span className="text-sm font-bold text-[#0D6E6E] tabular-nums">
                                {formatPrice(room.price)}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {room.room_type}
                                {room.area_m2 ? ` · ${room.area_m2}m²` : ''}
                              </span>
                            </div>

                            {(room.available_from || room.landlord_name) && (
                              <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                                {room.available_from ? `Vào ở: ${room.available_from}` : ''}
                                {room.available_from && room.landlord_name ? ' · ' : ''}
                                {room.landlord_name ? `CN: ${room.landlord_name}` : ''}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => setDetailRoomId(room.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Chi tiết</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenZaloForRoomIds([room.id])}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0D6E6E] hover:bg-[#0A5858] text-white text-[11px] font-semibold"
                          >
                            <Send className="w-3 h-3" />
                            <span>Gửi Zalo</span>
                          </button>

                          {room.drive_url && (
                            <a
                              href={room.drive_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[11px] font-medium"
                            >
                              <FolderOpen className="w-3 h-3" />
                              <span>Ảnh</span>
                            </a>
                          )}

                          {room.sheet_url && (
                            <a
                              href={room.sheet_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-medium"
                            >
                              <FileSpreadsheet className="w-3 h-3" />
                              <span>Sheet</span>
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 shrink-0">
                  <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 min-w-0">
                    {activeAnchor ? (
                      <>
                        <MapPin className="w-4 h-4 text-rose-600 shrink-0" />
                        <span className="truncate">
                          Gần <strong>{activeAnchor.label}</strong> ({filteredBuildings.length} nơi)
                        </span>
                      </>
                    ) : (
                      <span>
                        Khu vực / Tòa nhà ({filteredBuildings.length.toLocaleString('vi-VN')})
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">Chạm để xem phòng</span>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                  {filteredBuildings.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                      <p>Không có phòng nào khớp bộ lọc hoặc bán kính hiện tại.</p>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="px-3 py-1.5 rounded-lg bg-[#0D6E6E] text-white font-medium"
                      >
                        Hiển thị lại toàn Hà Nội
                      </button>
                    </div>
                  ) : (
                    <>
                      {visibleSidebarBuildings.map((b) => {
                        const colors = STATUS_PIN_COLORS[b.bestStatus] || STATUS_PIN_COLORS.trong;
                        return (
                          <button
                            key={b.key}
                            type="button"
                            onClick={() => {
                              handleSelectBuilding(b);
                              setMobileTab('map');
                            }}
                            className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50 transition-colors flex items-start justify-between gap-2.5"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: colors.bg }}
                                />
                                <span className="text-xs font-semibold text-slate-900 truncate">
                                  {b.label}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-500">
                                <span>{b.district}</span>
                                <span>·</span>
                                <span className="font-medium text-slate-700">
                                  {b.roomCount} phòng
                                </span>
                                {b.distanceKm !== null && (
                                  <>
                                    <span>·</span>
                                    <span className="font-semibold text-[#0D6E6E] tabular-nums">
                                      {formatDistanceLabel(b.distanceKm)}
                                    </span>
                                  </>
                                )}
                                {b.precision === 'exact' && (
                                  <span className="inline-flex items-center gap-0.5 text-emerald-700 font-medium">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Đã ghim
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <div className="text-xs font-bold text-[#0D6E6E] tabular-nums">
                                {b.minPrice > 0 ? formatShortPrice(b.minPrice) : 'Thỏa thuận'}
                              </div>
                              {b.maxPrice > b.minPrice && (
                                <div className="text-[10px] text-slate-400 tabular-nums">
                                  đến {formatShortPrice(b.maxPrice)}
                                </div>
                              )}
                            </div>
                          </button>
                        );
                      })}
                      {filteredBuildings.length > visibleListLimit && (
                        <div className="p-3 text-center bg-slate-50">
                          <button
                            type="button"
                            onClick={() => setVisibleListLimit((n) => n + 40)}
                            className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
                          >
                            Xem thêm (còn {filteredBuildings.length - visibleListLimit} tòa nhà)
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </>
            )}

            {selectedRoomIds.length > 0 && (
              <div className="p-3 border-t border-slate-200 bg-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
                <span className="text-xs font-semibold tabular-nums">
                  Đã chọn {selectedRoomIds.length} phòng
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenZaloForRoomIds(selectedRoomIds)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D6E6E] hover:bg-[#0f8080] text-xs font-semibold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Gửi Zalo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRoomIds([])}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                    title="Bỏ chọn"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Drawers & Modals */}
      {detailRoom && (
        <RoomDetailDrawer
          room={detailRoom}
          onClose={() => setDetailRoomId(null)}
          onEdit={(r) => {
            setDetailRoomId(null);
            setEditingRoom(r);
          }}
          onDelete={(r) => {
            if (window.confirm(`Bạn có chắc muốn xoá phòng ${r.code || `#${r.id}`}?`)) {
              deleteMutation.mutate(r.id);
            }
          }}
          onStatusChange={(id, status) => statusMutation.mutate({ id, status })}
          onSendZalo={(roomList) => setZaloRooms(roomList)}
          onBookTour={(r) => setLeadCaptureRoom(r)}
        />
      )}

      {editingRoom && (
        <RoomFormModal room={editingRoom} onClose={() => setEditingRoom(null)} />
      )}

      {zaloRooms && <ZaloSendModal rooms={zaloRooms} onClose={() => setZaloRooms(null)} />}

      {leadCaptureRoom && (
        <LeadCaptureModal
          isOpen={Boolean(leadCaptureRoom)}
          onClose={() => setLeadCaptureRoom(null)}
          room={leadCaptureRoom}
        />
      )}
    </div>
  );
}
