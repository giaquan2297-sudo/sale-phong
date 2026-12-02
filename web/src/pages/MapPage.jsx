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
  Info,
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
  formatShortPrice,
  groupRoomsIntoBuildings,
  haversineKm,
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
  { value: '1', label: 'Trong 1 km' },
  { value: '2', label: 'Trong 2 km' },
  { value: '3', label: 'Trong 3 km' },
  { value: '5', label: 'Trong 5 km' },
  { value: 'all', label: 'Cả Hà Nội' },
];

const TILE_LAYERS = {
  voyager: {
    id: 'voyager',
    label: 'Bản đồ',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 19,
  },
  osm: {
    id: 'osm',
    label: 'Đường phố',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap',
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

export default function MapPage() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();

  const initialRoomId = Number(searchParams.get('roomId')) || null;
  const initialLandmarkId = searchParams.get('landmark') || '';

  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    district: searchParams.get('district') || '',
    status: searchParams.get('status') || 'trong,sap_trong',
    min_price: '',
    max_price: '',
  });

  const [selectedLandmarkId, setSelectedLandmarkId] = useState(initialLandmarkId);
  const [customAnchor, setCustomAnchor] = useState(null); // { lat, lng, label }
  const [radiusKm, setRadiusKm] = useState('2');
  const [tileMode, setTileMode] = useState('voyager');
  const [showSidebar, setShowSidebar] = useState(true);
  const [mobileTab, setMobileTab] = useState('map'); // 'map' | 'list'
  const [isPickAnchorMode, setIsPickAnchorMode] = useState(false);
  const [isPinningBuilding, setIsPinningBuilding] = useState(false);

  const [selectedBuildingKey, setSelectedBuildingKey] = useState(null);
  const [selectedRoomIds, setSelectedRoomIds] = useState([]);
  const [detailRoomId, setDetailRoomId] = useState(null);
  const [editingRoom, setEditingRoom] = useState(null);
  const [zaloRooms, setZaloRooms] = useState(null);
  const [leadCaptureRoom, setLeadCaptureRoom] = useState(null);
  const [deepLinkHandled, setDeepLinkHandled] = useState(false);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const anchorLayerRef = useRef(null);
  const lastInitialViewRef = useRef(false);

  const [mapViewport, setMapViewport] = useState({
    zoom: 12,
    bounds: null,
  });

  // Keep fresh mode flags in refs for Leaflet click handler
  const modeRef = useRef({
    isPickAnchorMode: false,
    isPinningBuilding: false,
    selectedBuilding: null,
  });

  const { data: statsData } = useQuery({
    queryKey: ['rooms', 'stats'],
    queryFn: api.getRoomStats,
  });

  const districtCountMap = useMemo(() => {
    const m = {};
    for (const item of statsData?.by_district || []) {
      if (item.district) m[item.district] = item;
    }
    return m;
  }, [statsData]);

  const { data: mapResponse, isLoading, isFetching } = useQuery({
    queryKey: ['rooms', 'map', filters],
    queryFn: () =>
      api.getMapRooms({
        status: filters.status,
        district: filters.district,
        min_price: filters.min_price,
        max_price: filters.max_price,
        q: filters.search,
        limit: 8000,
      }),
    staleTime: 30_000,
  });

  const rawRooms = mapResponse?.items || [];
  const totalMatchingRooms = mapResponse?.total ?? rawRooms.length;

  const activeAnchor = useMemo(() => {
    if (selectedLandmarkId) {
      const lm = HANOI_LANDMARKS.find((l) => l.id === selectedLandmarkId);
      if (lm) return { lat: lm.lat, lng: lm.lng, label: lm.shortName, fullLabel: lm.name };
    }
    if (customAnchor) return customAnchor;
    return null;
  }, [selectedLandmarkId, customAnchor]);

  const allBuildings = useMemo(() => groupRoomsIntoBuildings(rawRooms), [rawRooms]);

  const filteredBuildings = useMemo(() => {
    const withDist = allBuildings.map((b) => ({
      ...b,
      distanceKm: activeAnchor
        ? haversineKm(activeAnchor.lat, activeAnchor.lng, b.lat, b.lng)
        : null,
    }));

    const radiusNum = radiusKm === 'all' ? null : Number(radiusKm);
    const list =
      activeAnchor && radiusNum
        ? withDist.filter((b) => b.distanceKm !== null && b.distanceKm <= radiusNum)
        : withDist;

    if (activeAnchor) {
      return [...list].sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
    }
    return [...list].sort(
      (a, b) => b.availableCount - a.availableCount || (a.minPrice || 9e9) - (b.minPrice || 9e9)
    );
  }, [allBuildings, activeAnchor, radiusKm]);

  const filteredRoomCount = useMemo(
    () => filteredBuildings.reduce((acc, b) => acc + b.roomCount, 0),
    [filteredBuildings]
  );

  const selectedBuilding = useMemo(
    () => filteredBuildings.find((b) => b.key === selectedBuildingKey) || null,
    [filteredBuildings, selectedBuildingKey]
  );

  // Hydrate full details (photos, utilities, landlord phone) for clicked building
  const selectedBuildingRoomIds = useMemo(
    () => (selectedBuilding ? selectedBuilding.rooms.slice(0, 40).map((r) => r.id) : []),
    [selectedBuilding]
  );

  const { data: hydratedBuildingRooms = [], isFetching: isLoadingBuildingDetails } = useQuery({
    queryKey: ['rooms', 'byIds', selectedBuildingRoomIds],
    queryFn: () => api.getRoomsByIds(selectedBuildingRoomIds),
    enabled: selectedBuildingRoomIds.length > 0,
  });

  const hydratedMap = useMemo(() => {
    const m = new Map();
    for (const r of Array.isArray(hydratedBuildingRooms) ? hydratedBuildingRooms : []) {
      m.set(r.id, r);
    }
    return m;
  }, [hydratedBuildingRooms]);

  const { data: detailRoom } = useQuery({
    queryKey: ['room', detailRoomId],
    queryFn: () => api.getRoom(detailRoomId),
    enabled: Boolean(detailRoomId),
  });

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

  // Initialize Leaflet map once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: HANOI_CENTER,
      zoom: 12,
      minZoom: 10,
      maxZoom: 19,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const tileCfg = TILE_LAYERS.voyager;
    tileLayerRef.current = L.tileLayer(tileCfg.url, {
      attribution: tileCfg.attribution,
      maxZoom: tileCfg.maxZoom,
    }).addTo(map);

    anchorLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);

    const syncViewport = () => {
      setMapViewport({
        zoom: map.getZoom(),
        bounds: map.getBounds(),
      });
    };

    map.on('moveend zoomend', syncViewport);

    map.on('click', (e) => {
      const { lat, lng } = e.latlng;
      const cur = modeRef.current;
      if (cur.isPinningBuilding && cur.selectedBuilding) {
        const repRoom = cur.selectedBuilding.rooms[0];
        if (repRoom?.id) {
          cur.saveLocation(repRoom.id, Number(lat.toFixed(6)), Number(lng.toFixed(6)));
        }
        return;
      }
      if (cur.isPickAnchorMode) {
        setSelectedLandmarkId('');
        setCustomAnchor({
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
    syncViewport();

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      anchorLayerRef.current = null;
    };
  }, [toast]);

  // Swap tile layer when tileMode changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const cfg = TILE_LAYERS[tileMode] || TILE_LAYERS.voyager;
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [tileMode]);

  // Invalidate Leaflet container size when panel layout changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const t = setTimeout(() => {
      map.invalidateSize();
    }, 180);
    return () => clearTimeout(t);
  }, [showSidebar, mobileTab]);

  // Fly to district / landmark when selected
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (activeAnchor) {
      const targetZoom = radiusKm === '1' ? 15 : radiusKm === '2' ? 14 : radiusKm === '3' ? 13 : 12;
      map.flyTo([activeAnchor.lat, activeAnchor.lng], targetZoom, { duration: 0.6 });
      lastInitialViewRef.current = true;
      return;
    }

    if (filters.district && DISTRICT_CENTROIDS[filters.district]) {
      map.flyTo(DISTRICT_CENTROIDS[filters.district], 14, { duration: 0.6 });
      lastInitialViewRef.current = true;
    } else if (lastInitialViewRef.current && !filters.district) {
      map.flyTo(HANOI_CENTER, 12, { duration: 0.6 });
    }
  }, [filters.district, activeAnchor, radiusKm]);

  // Handle deep-link ?roomId=123
  useEffect(() => {
    if (!initialRoomId || deepLinkHandled || allBuildings.length === 0) return;
    const found = allBuildings.find((b) => b.rooms.some((r) => r.id === initialRoomId));
    if (found) {
      setSelectedBuildingKey(found.key);
      setDetailRoomId(initialRoomId);
      setShowSidebar(true);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.flyTo([found.lat, found.lng], 16, { duration: 0.6 });
      }
      setDeepLinkHandled(true);
    }
  }, [initialRoomId, deepLinkHandled, allBuildings]);

  // Draw anchor pin + radius circle
  useEffect(() => {
    const layer = anchorLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (!activeAnchor) return;

    const rKm = radiusKm === 'all' ? 0 : Number(radiusKm);
    if (rKm > 0) {
      L.circle([activeAnchor.lat, activeAnchor.lng], {
        radius: rKm * 1000,
        color: '#0D6E6E',
        weight: 2,
        dashArray: '6 6',
        fillColor: '#0D6E6E',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(layer);
    }

    const icon = L.divIcon({
      className: 'sale-tro-anchor-icon',
      iconSize: [180, 34],
      iconAnchor: [90, 17],
      html: `<div style="display:inline-flex;align-items:center;gap:5px;background:#0f172a;color:#fff;padding:4px 10px;border-radius:9999px;font-size:11px;font-weight:700;border:2px solid #ffffff;box-shadow:0 4px 12px rgba(15,23,42,0.35);white-space:nowrap;">
        <span style="width:8px;height:8px;border-radius:9999px;background:#2dd4bf;display:inline-block;"></span>
        <span>${escapeHtml(activeAnchor.label)}</span>
      </div>`,
    });

    L.marker([activeAnchor.lat, activeAnchor.lng], { icon, zIndexOffset: 900 }).addTo(layer);
  }, [activeAnchor, radiusKm]);

  // Render 3-tier viewport markers cleanly on map
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (filteredBuildings.length === 0) return;

    const zoom = mapViewport.zoom || map.getZoom();
    const bounds = mapViewport.bounds ? mapViewport.bounds.pad(0.18) : null;

    // Tier 1: Overview District Aggregates at low zoom when browsing all of Hanoi
    if (zoom <= 11 && !filters.district && !activeAnchor) {
      const byDistrict = new Map();
      for (const b of filteredBuildings) {
        const d = b.district || 'Chưa xác định';
        const cur = byDistrict.get(d) || { district: d, rooms: 0, avail: 0, minPrice: 0 };
        cur.rooms += b.roomCount;
        cur.avail += b.availableCount;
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
          html: `<div class="sale-tro-pin-badge" style="background:#0D6E6E;color:#fff;border:2px solid #fff;border-radius:9999px;padding:4px 10px;box-shadow:0 4px 12px rgba(13,110,110,0.32);text-align:center;cursor:pointer;white-space:nowrap;">
            <div style="font-size:11px;font-weight:700;line-height:1.2;">${escapeHtml(item.district)}</div>
            <div style="font-size:10px;opacity:0.92;line-height:1.2;">${item.rooms.toLocaleString('vi-VN')} phòng${item.minPrice > 0 ? ` · từ ${escapeHtml(formatShortPrice(item.minPrice))}` : ''}</div>
          </div>`,
        });
        const marker = L.marker(center, { icon });
        marker.on('click', () => {
          setFilters((prev) => ({ ...prev, district: item.district }));
        });
        marker.addTo(layer);
      }
      return;
    }

    const visibleBuildings = bounds
      ? filteredBuildings.filter((b) => bounds.contains([b.lat, b.lng]))
      : filteredBuildings;

    // Tier 2: Screen-space grid clusters when medium zoom has many visible buildings
    if (zoom <= 13 && visibleBuildings.length > 95) {
      const cellSize = 62;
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
            html: `<div class="sale-tro-pin-badge" style="display:inline-flex;align-items:center;justify-content:center;background:${isSelected ? '#0f172a' : colors.bg};color:${colors.text};border:2px solid ${isSelected ? '#2dd4bf' : '#fff'};border-radius:9999px;padding:3px 9px;font-size:11px;font-weight:700;box-shadow:0 2px 8px rgba(15,23,42,0.28);white-space:nowrap;cursor:pointer;">${escapeHtml(text)}</div>`,
          });
          const marker = L.marker([b.lat, b.lng], { icon, zIndexOffset: isSelected ? 600 : 100 });
          marker.on('click', () => {
            setSelectedBuildingKey(b.key);
            setShowSidebar(true);
            setMobileTab('list');
          });
          marker.addTo(layer);
        } else {
          const size = cell.roomSum >= 100 ? 44 : cell.roomSum >= 30 ? 38 : 34;
          const icon = L.divIcon({
            className: 'sale-tro-cluster-icon',
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
            html: `<div class="sale-tro-pin-badge" style="width:${size}px;height:${size}px;border-radius:9999px;background:#0D6E6E;color:#fff;border:2.5px solid #fff;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;box-shadow:0 4px 12px rgba(13,110,110,0.34);cursor:pointer;">${cell.roomSum}</div>`,
          });
          const marker = L.marker([avgLat, avgLng], { icon });
          marker.on('click', () => {
            map.flyTo([avgLat, avgLng], Math.min(16, zoom + 2), { duration: 0.45 });
          });
          marker.addTo(layer);
        }
      }
      return;
    }

    // Tier 3: Individual Building Price Pins (cap at 240 in current viewport for smooth FPS)
    const pinsToRender = visibleBuildings.slice(0, 240);
    for (const b of pinsToRender) {
      const isSelected = b.key === selectedBuildingKey;
      const colors = STATUS_PIN_COLORS[b.bestStatus] || STATUS_PIN_COLORS.trong;
      const priceLabel = b.minPrice > 0 ? formatShortPrice(b.minPrice) : 'Xem';
      const label = b.roomCount > 1 ? `${b.roomCount}p · ${priceLabel}` : priceLabel;

      const icon = L.divIcon({
        className: 'sale-tro-pin-icon',
        iconSize: [96, 30],
        iconAnchor: [48, 15],
        html: `<div class="sale-tro-pin-badge" style="display:inline-flex;align-items:center;justify-content:center;gap:3px;background:${isSelected ? '#0f172a' : colors.bg};color:${colors.text};border:2px solid ${isSelected ? '#2dd4bf' : '#ffffff'};border-radius:9999px;padding:3px 10px;font-size:11px;font-weight:700;box-shadow:${isSelected ? '0 6px 16px rgba(15,23,42,0.45)' : '0 2px 8px rgba(15,23,42,0.28)'};white-space:nowrap;cursor:pointer;">${escapeHtml(label)}</div>`,
      });

      const marker = L.marker([b.lat, b.lng], {
        icon,
        zIndexOffset: isSelected ? 700 : 120,
      });
      marker.bindTooltip(
        `<div style="font-size:11px;"><strong>${escapeHtml(b.label)}</strong><br/>${b.roomCount} phòng · ${escapeHtml(b.district)}</div>`,
        { direction: 'top', offset: [0, -10] }
      );
      marker.on('click', () => {
        setSelectedBuildingKey(b.key);
        setShowSidebar(true);
      });
      marker.addTo(layer);
    }
  }, [filteredBuildings, mapViewport, filters.district, activeAnchor, selectedBuildingKey]);

  const handleSelectBuilding = useCallback((building) => {
    setSelectedBuildingKey(building.key);
    setShowSidebar(true);
    setIsPinningBuilding(false);
    if (mapInstanceRef.current) {
      const curZoom = mapInstanceRef.current.getZoom();
      mapInstanceRef.current.flyTo([building.lat, building.lng], Math.max(curZoom, 15), {
        duration: 0.45,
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
        setSelectedLandmarkId('');
        setCustomAnchor({
          lat: Number(latitude.toFixed(6)),
          lng: Number(longitude.toFixed(6)),
          label: 'Vị trí của bạn',
          fullLabel: 'Vị trí GPS hiện tại',
        });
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
      search: '',
      district: '',
      status: 'trong,sap_trong',
      min_price: '',
      max_price: '',
    });
    setSelectedLandmarkId('');
    setCustomAnchor(null);
    setRadiusKm('2');
    setSelectedBuildingKey(null);
    setIsPickAnchorMode(false);
    setIsPinningBuilding(false);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo(HANOI_CENTER, 12, { duration: 0.5 });
    }
  };

  const toggleSelectRoom = (roomId) => {
    setSelectedRoomIds((prev) =>
      prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId]
    );
  };

  const handleOpenZaloForRoomIds = async (ids) => {
    if (!ids || ids.length === 0) return;
    try {
      const fullRooms = await api.getRoomsByIds(ids);
      const list = Array.isArray(fullRooms) && fullRooms.length > 0
        ? fullRooms
        : rawRooms.filter((r) => ids.includes(r.id));
      if (list.length === 0) {
        toast('Không tìm thấy thông tin phòng để gửi', 'error');
        return;
      }
      setZaloRooms(list);
    } catch {
      const fallback = rawRooms.filter((r) => ids.includes(r.id));
      if (fallback.length > 0) setZaloRooms(fallback);
    }
  };

  const matchedPresetVal = useMemo(() => {
    const found = PRICE_PRESETS.find(
      (p) => p.min === filters.min_price && p.max === filters.max_price
    );
    return found ? `${found.min}|${found.max}` : 'custom';
  }, [filters.min_price, filters.max_price]);

  const universityLandmarks = useMemo(
    () => HANOI_LANDMARKS.filter((l) => l.category === 'university'),
    []
  );
  const hubLandmarks = useMemo(
    () => HANOI_LANDMARKS.filter((l) => l.category !== 'university'),
    []
  );

  return (
    <div className="flex flex-col h-[calc(100vh-3.75rem)] md:h-screen overflow-hidden bg-[#F6F7F9]">
      {/* Top Map Filter Bar */}
      <div className="bg-white border-b border-slate-200 px-3 sm:px-4 py-2.5 space-y-2 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#0D6E6E]/10 text-[#0D6E6E] flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                Bản đồ phòng trọ Hà Nội
              </h2>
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
                    {totalMatchingRooms > rawRooms.length ? ' (đang giới hạn 8.000 phòng)' : ''}
                    {isFetching ? ' · Đang cập nhật...' : ''}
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

        {/* Filter Controls Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-2">
          {/* Search */}
          <div className="col-span-2 lg:col-span-3 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              placeholder="Tìm tên đường, ngõ, mã phòng..."
              className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0D6E6E]"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => setFilters((p) => ({ ...p, search: '' }))}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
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

          {/* University / Landmark selector */}
          <select
            value={selectedLandmarkId}
            onChange={(e) => {
              setSelectedLandmarkId(e.target.value);
              if (e.target.value) setCustomAnchor(null);
            }}
            aria-label="Tìm gần trường Đại học hoặc địa điểm"
            className="col-span-2 lg:col-span-2 rounded-lg border border-teal-300 bg-teal-50/60 px-2.5 py-1.5 text-xs font-medium text-[#0D6E6E] focus:outline-none focus:border-[#0D6E6E]"
          >
            <option value="">🎓 Gần trường ĐH / Điểm...</option>
            <optgroup label="Trường Đại học & Học viện">
              {universityLandmarks.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.shortName} ({l.district})
                </option>
              ))}
            </optgroup>
            <optgroup label="Trung tâm & Khu vực lớn">
              {hubLandmarks.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.shortName} ({l.district})
                </option>
              ))}
            </optgroup>
          </select>

          {/* Radius + Quick Actions */}
          <div className="col-span-2 lg:col-span-2 flex items-center gap-1.5">
            {activeAnchor && (
              <select
                value={radiusKm}
                onChange={(e) => setRadiusKm(e.target.value)}
                aria-label="Bán kính tìm"
                className="rounded-lg border border-teal-300 bg-white px-2 py-1.5 text-xs font-medium text-teal-800 focus:outline-none"
              >
                {RADIUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}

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
              <span className="hidden xl:inline">Chấm điểm</span>
            </button>

            <button
              type="button"
              onClick={handleUseMyLocation}
              title="Tìm phòng quanh vị trí hiện tại của bạn"
              className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            >
              <LocateFixed className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleResetFilters}
              title="Đặt lại bộ lọc"
              className="p-1.5 rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Split View: Map Left + Details/List Right */}
      <div className="flex-1 min-h-0 flex relative">
        {/* Map Container (strictly isolated z-0 so Drawers/Modals always float above Leaflet) */}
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

          {/* Top-Left Interactive Banner when picking anchor / pinning building */}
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

          {/* Top-Right Tile Layer Switcher */}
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

          {/* Bottom-Left Status Legend */}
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

          {/* Mobile Selected Building Floating Sheet (when on map tab) */}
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

        {/* Right Sidebar: Selected Building Rooms OR Sorted List */}
        {(showSidebar || mobileTab === 'list') && (
          <aside
            className={`w-full md:w-[390px] lg:w-[420px] shrink-0 bg-white border-l border-slate-200 flex flex-col min-h-0 ${
              mobileTab === 'list' ? 'flex' : 'hidden md:flex'
            }`}
          >
            {selectedBuilding ? (
              <>
                {/* Building Detail Header */}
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
                          Cách {activeAnchor?.label}: {selectedBuilding.distanceKm.toFixed(2)} km
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Building Actions */}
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

                    {user && (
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

                {/* Rooms in Selected Building */}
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
                              className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
                            />
                          )}

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-sm text-slate-900 truncate">
                                {room.code || `Phòng #${room.id}`}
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
                {/* Building Overview List Header */}
                <div className="px-3.5 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 shrink-0">
                  <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    {activeAnchor ? (
                      <>
                        <GraduationCap className="w-4 h-4 text-[#0D6E6E]" />
                        <span>
                          Gần <strong>{activeAnchor.label}</strong>
                        </span>
                      </>
                    ) : (
                      <span>
                        Danh sách khu vực / tòa nhà ({filteredBuildings.length.toLocaleString('vi-VN')})
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400">Chạm để phóng to</span>
                </div>

                {/* Note about coordinates */}
                <div className="px-3.5 py-2 bg-teal-50/60 border-b border-teal-100 text-[11px] text-[#0D6E6E] flex items-start gap-1.5 shrink-0">
                  <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    Tọa độ được xác định tự động theo tên phố/ngõ Hà Nội. Chọn tòa nhà để xem từng phòng, mở Google Maps hoặc ghim lại vị trí chính xác.
                  </span>
                </div>

                {/* Scrollable Buildings List (top 120 rendered for speed) */}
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
                    filteredBuildings.slice(0, 120).map((b) => {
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
                                    {b.distanceKm.toFixed(2)} km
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
                    })
                  )}
                  {filteredBuildings.length > 120 && (
                    <div className="p-3 text-center text-[11px] text-slate-500 bg-slate-50">
                      Đang hiện 120/{filteredBuildings.length.toLocaleString('vi-VN')} tòa nhà đầu tiên. Phóng to bản đồ hoặc lọc theo quận / từ khóa để thu hẹp.
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Floating Batch Zalo Selection Bar inside Sidebar */}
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
