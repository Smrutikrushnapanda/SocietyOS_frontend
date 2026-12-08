import { SocietySettingsBootstrap } from '../common/SocietySettings';
import { VisitorLiveStatus } from '../visitors/VisitorLiveStatus';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { GuardHeader } from './GuardHeader';
import { GuardBottomNav, GuardTabType } from './GuardBottomNav';
import { GuardScannerScreen } from './GuardScannerScreen';
import { usePassClock } from '../../hooks/usePassClock';
import { formatGuardCountdown, guardApprovalRemaining, isGuardEnteredToday, isGuardQueueVisitor, isTodayInSociety } from '../../lib/guard-passes';
import { GuardMobileSelect } from './GuardMobileSelect';
import { useVisitorStore, useToastStore, useAuthStore, useNoticeStore } from '../../store';
import { useSocietySettingsStore } from '../../store/useSocietySettingsStore';
import {
  IconLightning,
  IconCamera,
  IconClock,
  IconCar,
  IconCheck,
  IconClose,
  IconFlip,
  IconBuilding,
  IconDoor,
  IconQrCode
} from '../common/Icons';
import clsx from 'clsx';
import { getVisitorEntryDirectory, type VisitorEntryBuilding, type VisitorEntryFlat } from '../../lib/api/visitors.api';
import { parkingApi, type VisitorParkingBay } from '../../lib/api/parking.api';

// Vehicle plate validation: allows standard Indian numbers e.g. MH02AB1234, DL-01-C-1234, 22BH1234AA
const isValidPlateNumber = (plate: string): boolean => {
  const cleaned = plate.replace(/[\s-]/g, '').toUpperCase();
  const standardRegex = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$/;
  const bhSeriesRegex = /^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$/;
  return standardRegex.test(cleaned) || bhSeriesRegex.test(cleaned);
};

// 10-digit mobile phone number validation
const isValidPhoneNumber = (phone: string): boolean => {
  const digitsOnly = phone.replace(/\D/g, '');
  return digitsOnly.length === 10 && /^[6-9]\d{9}$/.test(digitsOnly);
};

const GateNoticesStrip: React.FC = () => {
  const { notices } = useNoticeStore();
  const canReadNotices = useAuthStore(state => state.permissions.includes('notice:read'));
  if (!canReadNotices) return null;
  const publishedNotices = notices.filter((n) => n.status === 'PUBLISHED');

  if (publishedNotices.length === 0) return null;

  return (
    <div style={{ marginBottom: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {publishedNotices.slice(0, 2).map((notice) => (
        <div
          key={notice.id}
          style={{
            padding: '8px 12px',
            background: 'var(--pine-tint)',
            border: '1px solid rgba(46, 117, 89, 0.25)',
            borderRadius: 'var(--radius-sm)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span style={{ fontSize: '0.8125rem' }}>📢</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong style={{ fontSize: '0.75rem', color: 'var(--pine-dark)', display: 'block' }}>
              {notice.title}
            </strong>
            <span
              style={{
                fontSize: '0.6875rem',
                color: 'var(--neutral)',
                display: 'block',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {notice.content || notice.description}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};

export const GuardApp: React.FC = () => {
  const {
    visitors,
    isLoading,
    hasLoadedVisitors,
    error,
    loadGuardData,
    approveVisitorVisit,
    denyVisitorVisit,
    checkInVisitorVisit,
    logWalkInVisitor,
  } = useVisitorStore();
  const organizationId = useAuthStore(state => state.organizationId);
  const userId = useAuthStore(state => state.backendUser?.id);
  const sessionVersion = useAuthStore(state => state.sessionVersion);
  const canReadNotices = useAuthStore(state => state.permissions.includes('notice:read'));
  const canManageVisitors = useAuthStore(state => state.permissions.includes('visitor:manage'));
  const societyAccent = useSocietySettingsStore((state) => state.data?.branding.accent);
  const guardAccent = societyAccent === 'plum' ? 'plum' : 'blue';
  const { showToast } = useToastStore();

  const [currentTab, setCurrentTab] = useState<GuardTabType>('queue');
  const [queueFilter, setQueueFilter] = useState<'all' | 'requested' | 'approved' | 'entered'>('all');
  const approvalsInFlight = useRef(new Set<string>());
  const [verifyingVisits, setVerifyingVisits] = useState<string[]>([]);
  const [manualVerificationId, setManualVerificationId] = useState<string | null>(null);
  const [checkingInVisits, setCheckingInVisits] = useState<string[]>([]);
  const dispatchInFlight = useRef(false);
  const [isDispatching, setIsDispatching] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if (tab === 'queue' || tab === 'visitor-entry' || tab === 'vehicle-entry') {
      const frameId = window.requestAnimationFrame(() => setCurrentTab(tab));
      return () => window.cancelAnimationFrame(frameId);
    }
  }, []);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showToast('Live connection verified: Guard terminal online.');
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast('Network disconnected: Guard terminal is online-only.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [showToast]);

  const { loadNotices } = useNoticeStore();

  // Initial data loading from authoritative backend APIs
  useEffect(() => {
    if (organizationId) {
      loadGuardData();
    }
  }, [organizationId, loadGuardData]);

  useEffect(() => {
    if (organizationId && canReadNotices) void loadNotices();
  }, [organizationId, userId, canReadNotices, loadNotices]);

  // Visitor Entry Form State
  const [purpose, setPurpose] = useState('Other');
  const [entryFlatId, setEntryFlatId] = useState<string>('');
  const [entryName, setEntryName] = useState('');
  const [entryPhone, setEntryPhone] = useState('');
  const [entryVehicle, setEntryVehicle] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [cameraModalMode, setCameraModalMode] = useState<'visitor-photo' | 'plate-scan' | null>(null);
  const [plateScanDraft, setPlateScanDraft] = useState('');
  const [plateSnapshotUrl, setPlateSnapshotUrl] = useState<string | null>(null);

  // Video Ref for Snapshot Camera Modal
  const photoVideoRef = useRef<HTMLVideoElement | null>(null);
  const photoStreamRef = useRef<MediaStream | null>(null);
  const photoFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [photoCameraActive, setPhotoCameraActive] = useState(false);
  const [photoCameraError, setPhotoCameraError] = useState<string | null>(null);
  const [photoFacingMode, setPhotoFacingMode] = useState<'environment' | 'user'>('environment');
  const [photoTorchOn, setPhotoTorchOn] = useState(false);
  const [isScreenFlashBurst, setIsScreenFlashBurst] = useState(false);

  const stopPhotoStream = useCallback(() => {
    if (photoFlashTimerRef.current) {
      clearTimeout(photoFlashTimerRef.current);
      photoFlashTimerRef.current = null;
    }
    if (photoStreamRef.current) {
      photoStreamRef.current.getTracks().forEach((track) => track.stop());
      photoStreamRef.current = null;
    }
  }, []);

  const openCameraModal = (mode: 'visitor-photo' | 'plate-scan') => {
    setPhotoCameraError(null);
    setPhotoTorchOn(false);
    setIsScreenFlashBurst(false);
    setPhotoFacingMode('environment');
    if (mode === 'plate-scan') {
      setPlateScanDraft(entryVehicle);
      setPlateSnapshotUrl(null);
    }
    setCameraModalMode(mode);
  };

  const closePhotoModal = () => {
    stopPhotoStream();
    setPhotoCameraActive(false);
    setPhotoCameraError(null);
    setPhotoTorchOn(false);
    setIsScreenFlashBurst(false);
    setPlateSnapshotUrl(null);
    setCameraModalMode(null);
  };

  const togglePhotoFacing = () => {
    setPhotoTorchOn(false);
    setIsScreenFlashBurst(false);
    if (cameraModalMode === 'plate-scan' && plateSnapshotUrl) {
      setPlateSnapshotUrl(null);
    }
    setPhotoFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const togglePhotoTorch = async () => {
    if (photoFacingMode === 'user') {
      setPhotoTorchOn((prev) => !prev);
      return;
    }
    if (cameraModalMode === 'plate-scan' && plateSnapshotUrl) {
      showToast('Tap Retake to toggle rear flash on live camera.', 'info');
      return;
    }
    if (!photoStreamRef.current) {
      showToast('Camera feed unavailable for flash control.', 'info');
      return;
    }
    const track = photoStreamRef.current.getVideoTracks()[0];
    if (!track) {
      showToast('Flash / Torch not available on this camera hardware.', 'info');
      return;
    }
    try {
      const capabilities =
        (track.getCapabilities && (track.getCapabilities() as { torch?: boolean })) || {};
      if (capabilities.torch) {
        const nextTorch = !photoTorchOn;
        await (track as MediaStreamTrack & { applyConstraints: (c: unknown) => Promise<void> }).applyConstraints({
          advanced: [{ torch: nextTorch }],
        });
        setPhotoTorchOn(nextTorch);
      } else {
        showToast('Flash / Torch not available on this camera hardware.', 'info');
      }
    } catch {
      showToast('Flash / Torch toggle not supported on this device.', 'info');
    }
  };

  // Only fetch the minimal authorized directory when visitor entry is opened.
  const [buildings, setBuildings] = useState<VisitorEntryBuilding[]>([]);
  const [flats, setFlats] = useState<VisitorEntryFlat[]>([]);
  const [selectedTower, setSelectedTower] = useState<string>('');
  const [directoryError, setDirectoryError] = useState<string | null>(null);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryRetry, setDirectoryRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setBuildings([]);
    setFlats([]);
    setSelectedTower('');
    setEntryFlatId('');
    setDirectoryError(null);
    setDirectoryLoading(false);
    if (!organizationId || currentTab !== 'visitor-entry') return;
    if (!canManageVisitors) {
      setDirectoryError('Your role does not have permission to register visitors.');
      return;
    }
    setDirectoryLoading(true);
    void getVisitorEntryDirectory().then(directory => {
      if (!active) return;
      const firstTower = directory.buildings[0]?.id ?? '';
      setBuildings(directory.buildings);
      setFlats(directory.flats);
      setSelectedTower(firstTower);
      setEntryFlatId(directory.flats.find(flat => flat.building_id === firstTower)?.id ?? '');
    }).catch(() => {
      if (active) setDirectoryError('Could not load the visitor-entry directory. Please retry.');
    }).finally(() => {
      if (active) setDirectoryLoading(false);
    });
    return () => { active = false; };
  }, [organizationId, userId, sessionVersion, currentTab, canManageVisitors, directoryRetry]);

  // Derived available flats for currently selected tower
  const availableFlatsForTower = React.useMemo(() => {
    if (!selectedTower) return flats;
    return flats.filter((f) => f.building_id === selectedTower);
  }, [flats, selectedTower]);



  const queueNow = usePassClock(visitors.flatMap(visitor => [visitor.validityStart, visitor.validityEnd]), currentTab === 'queue' ? 1000 : 60000);

  // Authoritative common visitor bays; never substitute private or sample bays.
  const [selectedZone, setSelectedZone] = useState('');
  const [selectedBay, setSelectedBay] = useState<string | null>(null);
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [selectedVehicleOption, setSelectedVehicleOption] = useState('');
  const [parkingBaysData, setParkingBaysData] = useState<{ scope: string; bays: VisitorParkingBay[] } | null>(null);
  const [parkingLoading, setParkingLoading] = useState(false);
  const [parkingError, setParkingError] = useState<string | null>(null);
  const [parkingRetry, setParkingRetry] = useState(0);
  const [parkingBusy, setParkingBusy] = useState(false);
  const parkingMutationInFlight = useRef(false);
  const parkingScope = `${organizationId ?? ''}:${userId ?? ''}:${sessionVersion}`;
  const parkingBays = parkingBaysData?.scope === parkingScope ? parkingBaysData.bays : [];
  // Treat equivalent short zone labels (B, Zone B, zone-b) as one group.
  const parkingZoneKey = (zone?: string | null) => {
    const label = zone?.trim();
    if (!label) return 'Unzoned';
    const shortZone = /^(?:zone[\s-]+)?([a-z]|\d+)$/i.exec(label);
    return shortZone ? shortZone[1].toUpperCase() : label;
  };
  const parkingZoneLabel = (zone: string) => zone === 'Unzoned'
    ? 'General parking'
    : /^(?:[A-Z]|\d+)$/.test(zone)
      ? `Zone ${zone}`
      : zone;
  const parkingZones = Array.from(new Set(parkingBays.map(bay => parkingZoneKey(bay.zone))))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const currentZone = parkingZones.includes(selectedZone) ? selectedZone : parkingZones[0] ?? '';
  const chosenBay = parkingBays.find(bay => bay.id === selectedBay && parkingZoneKey(bay.zone) === currentZone);
  const parkingReady = Boolean(organizationId && isOnline && canManageVisitors && parkingBaysData?.scope === parkingScope && !parkingError);
  const freeBays = parkingBays.filter(bay => bay.status === 'AVAILABLE').length;
  const occupiedVisitorBays = parkingBays.filter(bay => bay.status === 'OCCUPIED').length;

  useEffect(() => {
    setSelectedBay(null);
    setSelectedZone('');
    setVehiclePlate('');
    setSelectedVehicleOption('');
    setParkingBaysData(null);
    setParkingError(null);
  }, [parkingScope]);

  useEffect(() => {
    if (currentTab !== 'vehicle-entry' || !organizationId || !isOnline || !canManageVisitors) return;
    let active = true;
    let requesting = false;
    const loadBays = async (initial = false) => {
      if (!active || requesting || parkingMutationInFlight.current) return;
      requesting = true;
      if (initial) setParkingLoading(true);
      try {
        const bays = await parkingApi.getVisitorBays();
        if (!Array.isArray(bays)) throw new Error('Invalid parking data');
        if (active && !parkingMutationInFlight.current) {
          setParkingBaysData({ scope: parkingScope, bays });
          setParkingError(null);
        }
      } catch {
        if (active) setParkingError('Unable to load visitor parking. Check the connection and retry.');
      } finally {
        requesting = false;
        if (active) setParkingLoading(false);
      }
    };
    void loadBays(true);
    const interval = window.setInterval(() => void loadBays(), 15000);
    const refresh = () => void loadBays();
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, [currentTab, organizationId, isOnline, canManageVisitors, parkingScope, parkingRetry]);

  // Only current-day checked-in vehicles or currently eligible approved visits.
  const recentScannedVehicles = React.useMemo(() => {
    const map = new Map<string, { plate: string; label: string }>();
    visitors.forEach(v => {
      if (!v.vehicleNo || !isValidPlateNumber(v.vehicleNo)) return;
      if (!(v.status === 'checked-in' && isTodayInSociety(v.visitDate, queueNow)) &&
          !(v.status === 'approved' && isGuardQueueVisitor(v, queueNow))) return;
      const plate = v.vehicleNo.replace(/[\s-]/g, '').toUpperCase();
      if (!map.has(plate)) map.set(plate, { plate, label: `${plate} — ${v.name} (Flat ${v.flat})` });
    });
    return Array.from(map.values());
  }, [visitors, queueNow]);

  // Snapshot Camera Lifecycle
  useEffect(() => {
    if (!cameraModalMode || (cameraModalMode === 'plate-scan' && plateSnapshotUrl)) {
      stopPhotoStream();
      return;
    }

    let isMounted = true;
    async function startPhotoCamera() {
      stopPhotoStream();
      try {
        if (!navigator?.mediaDevices?.getUserMedia) {
          throw new Error('Camera API not supported on this browser.');
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: photoFacingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        photoStreamRef.current = stream;
        if (photoVideoRef.current) {
          photoVideoRef.current.srcObject = stream;
          photoVideoRef.current.play().catch(() => {});
        }
        setPhotoCameraActive(true);
        setPhotoCameraError(null);
      } catch (err: unknown) {
        if (isMounted) {
          setPhotoCameraActive(false);
          setPhotoCameraError(
            err instanceof Error ? err.message : 'Unable to access camera.',
          );
        }
      }
    }

    void startPhotoCamera();

    return () => {
      isMounted = false;
      stopPhotoStream();
    };
  }, [cameraModalMode, plateSnapshotUrl, photoFacingMode, stopPhotoStream]);

  const takePhotoFrame = () => {
    if (photoVideoRef.current && photoVideoRef.current.videoWidth > 0) {
      const video = photoVideoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 400;
      canvas.height = video.videoHeight || 300;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (photoFacingMode === 'user') {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        if (cameraModalMode === 'plate-scan') {
          stopPhotoStream();
          setPhotoCameraActive(false);
          setPlateSnapshotUrl(dataUrl);
          showToast('Plate frame captured. Confirm or enter plate number below.', 'info');
          return;
        }
        setPhotoDataUrl(dataUrl);
        closePhotoModal();
        showToast('Visitor facial snapshot captured & timestamped.');
        return;
      }
    }
    showToast('Camera feed unavailable. Please ensure camera permissions are granted.', 'error');
    if (cameraModalMode !== 'plate-scan') {
      closePhotoModal();
    }
  };

  const handleApplyPlateScan = () => {
    const formatted = plateScanDraft.trim().toUpperCase();
    if (!formatted) {
      showToast('Enter or scan a vehicle plate number to apply.', 'error');
      return;
    }
    setEntryVehicle(formatted);
    closePhotoModal();
    showToast(`Plate ${formatted} added to visitor entry.`);
  };

  const capturePhotoSnapshot = () => {
    if (photoFacingMode === 'user' && photoTorchOn) {
      if (photoFlashTimerRef.current) {
        clearTimeout(photoFlashTimerRef.current);
      }
      setIsScreenFlashBurst(true);
      photoFlashTimerRef.current = setTimeout(() => {
        photoFlashTimerRef.current = null;
        setIsScreenFlashBurst(false);
        takePhotoFrame();
      }, 160);
      return;
    }
    takePhotoFrame();
  };

  const activeVisitors = visitors.filter(visitor => isGuardQueueVisitor(visitor, queueNow));
  const requestedVisitors = activeVisitors.filter(visitor => visitor.status === 'requested');
  const approvedVisitors = activeVisitors.filter(visitor => visitor.status === 'approved');
  const enteredToday = visitors.filter(visitor => isGuardEnteredToday(visitor, queueNow))
    .sort((a, b) => Date.parse(b.checkedInAtIso!) - Date.parse(a.checkedInAtIso!));
  const showingEntered = queueFilter === 'entered';

  const filteredVisitors =
    queueFilter === 'requested'
      ? requestedVisitors
      : queueFilter === 'approved'
      ? approvedVisitors
      : showingEntered
      ? enteredToday
      : activeVisitors;

  const handleApprove = async (id: string, name: string) => {
    if (approvalsInFlight.current.has(id)) return;
    const current = useVisitorStore.getState().visitors.find(visitor => visitor.id === id);
    if (manualVerificationId !== id || !current || current.status !== 'requested' || !isGuardQueueVisitor(current, Date.now()) || guardApprovalRemaining(current, Date.now()) > 0 || !canManageVisitors) {
      setManualVerificationId(null);
      showToast('This request is no longer awaiting manual verification.', 'error');
      return;
    }
    if (!isOnline) {
      showToast('Guard terminal is online-only. Active internet connection required.');
      return;
    }
    approvalsInFlight.current.add(id);
    setVerifyingVisits(ids => [...ids, id]);
    try {
      await approveVisitorVisit(id, true);
      setManualVerificationId(null);
      showToast(`Entry approved for ${name}! Ready for Gate Check-in.`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to approve visit', 'error');
    } finally {
      approvalsInFlight.current.delete(id);
      setVerifyingVisits(ids => ids.filter(visitId => visitId !== id));
    }
  };

  const handleDeny = async (id: string, name: string) => {
    if (approvalsInFlight.current.has(id)) return;
    const current = useVisitorStore.getState().visitors.find(visitor => visitor.id === id);
    if (!current || current.status !== 'requested' || !isGuardQueueVisitor(current, Date.now()) || !canManageVisitors) return;
    if (!isOnline) {
      showToast('Guard terminal is online-only. Active internet connection required.');
      return;
    }
    approvalsInFlight.current.add(id);
    setVerifyingVisits(ids => [...ids, id]);
    try {
      await denyVisitorVisit(id);
      setManualVerificationId(null);
      showToast(`Visitor ${name} turned away at gate.`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to deny visit', 'error');
    } finally {
      approvalsInFlight.current.delete(id);
      setVerifyingVisits(ids => ids.filter(visitId => visitId !== id));
    }
  };

  const handleCheckIn = async (id: string, name: string) => {
    if (approvalsInFlight.current.has(id)) return;
    const current = useVisitorStore.getState().visitors.find(visitor => visitor.id === id);
    if (!current || current.status !== 'approved' || !isGuardQueueVisitor(current, Date.now()) || !canManageVisitors) {
      showToast('Visitor is not currently approved for entry.', 'error');
      return;
    }
    if (!isOnline) {
      showToast('Guard terminal is online-only. Active internet connection required.');
      return;
    }
    approvalsInFlight.current.add(id);
    setCheckingInVisits(ids => [...ids, id]);
    try {
      await checkInVisitorVisit(id);
      showToast(`${name} checked in.`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to check in visit', 'error');
    } finally {
      approvalsInFlight.current.delete(id);
      setCheckingInVisits(ids => ids.filter(visitId => visitId !== id));
    }
  };

  const handleConfirmPreApprovedEntry = async (
    visitId: string,
    token: string,
    vehicleNo: string,
    _gateName: string
  ) => {
    if (!isOnline) throw new Error('Guard terminal is online-only. Active internet connection required.');
    await checkInVisitorVisit(visitId, token, vehicleNo);
    setIsScannerOpen(false);
    showToast('Guest entry recorded.', 'success');
    setCurrentTab('queue');
  };

  const handleSubmitVisitorEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dispatchInFlight.current) return;
    if (!isOnline) {
      showToast('Offline: Network connection required to log visitor entry.');
      return;
    }
    if (!entryName.trim()) {
      showToast('Please enter visitor name');
      return;
    }
    if (!selectedTower) {
      showToast('Please select a Tower / Building');
      return;
    }
    if (!entryFlatId) {
      showToast('Please select a destination flat');
      return;
    }
    if (entryPhone.trim() && !isValidPhoneNumber(entryPhone.trim())) {
      showToast('Please enter a valid 10-digit phone number (e.g. 9820012345)');
      return;
    }
    if (entryVehicle.trim() && !isValidPlateNumber(entryVehicle.trim())) {
      showToast('Please enter a valid vehicle plate number (e.g. MH02AB1234)');
      return;
    }

    const towerLabel = buildings.find(b => b.id === selectedTower)?.name;
    const selectedFlat = flats.find(flat => flat.id === entryFlatId && flat.building_id === selectedTower);
    if (!selectedFlat?.host_resident_id) {
      showToast('No unique active host resident is configured for this flat. Ask the society admin to assign a primary resident.', 'error');
      return;
    }
    const flatLabel = towerLabel ? `${towerLabel} - Flat ${selectedFlat.flat_identifier}` : `Flat ${selectedFlat.flat_identifier}`;

    dispatchInFlight.current = true;
    setIsDispatching(true);
    try {
      await logWalkInVisitor({
        name: entryName.trim(),
        phone: entryPhone.trim() || '0000000000',
        purpose,
        flat: flatLabel,
        hostResidentId: selectedFlat.host_resident_id,
        vehicleNo: entryVehicle.trim().toUpperCase() || null
      });

      showToast(`Visitor entry logged! Request sent for ${flatLabel}.`);

      setPurpose('Other');
      setEntryName('');
      setEntryPhone('');
      setEntryVehicle('');
      setPhotoDataUrl(null);
      setQueueFilter('all');
      setCurrentTab('queue');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to log visitor entry');
    } finally {
      dispatchInFlight.current = false;
      setIsDispatching(false);
    }
  };

  const changeParkingOccupancy = async (release: boolean) => {
    if (!parkingReady || !chosenBay || parkingBusy || parkingMutationInFlight.current || !navigator.onLine) return;
    const plate = release ? chosenBay.visitor_vehicle_plate : vehiclePlate.replace(/[\s-]/g, '').toUpperCase();
    if (!plate || !isValidPlateNumber(plate)) {
      showToast('Please enter a valid Indian vehicle registration number.');
      return;
    }
    if (release ? chosenBay.status !== 'OCCUPIED' : chosenBay.status !== 'AVAILABLE') return;
    if (release && !window.confirm(`Release bay ${chosenBay.slot_number} for vehicle ${plate}?`)) return;
    parkingMutationInFlight.current = true;
    setParkingBusy(true);
    const sameSession = () => {
      const auth = useAuthStore.getState();
      return `${auth.organizationId ?? ''}:${auth.backendUser?.id ?? ''}:${auth.sessionVersion}` === parkingScope;
    };
    try {
      const result = release
        ? await parkingApi.releaseVisitorBay(chosenBay.id, plate)
        : await parkingApi.occupyVisitorBay(chosenBay.id, plate);
      if (sameSession()) {
        setParkingBaysData(previous => previous?.scope === parkingScope
          ? { scope: parkingScope, bays: previous.bays.map(bay => bay.id === result.id ? { ...bay, ...result } : bay) }
          : previous);
        showToast(release ? `Bay ${chosenBay.slot_number} released.` : `Vehicle ${plate} assigned to bay ${chosenBay.slot_number}.`);
        setSelectedBay(null);
        setVehiclePlate('');
        setSelectedVehicleOption('');
      }
    } catch {
      if (sameSession()) showToast('Parking could not be updated. Refreshing available bays.');
    } finally {
      parkingMutationInFlight.current = false;
      setParkingBusy(false);
      if (sameSession()) setParkingRetry(value => value + 1);
    }
  };

  if (isScannerOpen) {
    return (
      <div
        className="guard-portal-scope"
        data-guard-accent={guardAccent}
        style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
      >
        <GuardScannerScreen
          onBack={() => setIsScannerOpen(false)}
          onConfirmEntry={handleConfirmPreApprovedEntry}
        />
      </div>
    );
  }

  return (
    <div
      className="guard-portal-scope"
      data-guard-accent={guardAccent}
      style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
    >
      <SocietySettingsBootstrap />
      <VisitorLiveStatus silent />
      <GuardHeader
        title={
          currentTab === 'queue'
            ? 'Visitor Approvals'
            : currentTab === 'visitor-entry'
            ? 'Log Visitor Entry'
            : 'Assign Parking Bay'
        }
        queueCount={activeVisitors.length}
        isOnline={isOnline}
        onOpenVisitorEntry={() => setCurrentTab('visitor-entry')}
      />

      <main className={clsx('phone-body', currentTab === 'vehicle-entry' && 'guard-parking-body')} style={{ paddingTop: 'var(--space-3)' }}>
        {!organizationId && (
          <div
            className="card"
            style={{
              padding: '12px 14px',
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid var(--danger)',
              borderRadius: 'var(--radius-md)',
              marginBottom: '12px',
            }}
          >
            <strong style={{ color: 'var(--danger)', fontSize: '0.8125rem', display: 'block' }}>
              Organization Context Required
            </strong>
            <span style={{ fontSize: '0.75rem', color: 'var(--neutral)' }}>
              Please select an organization to view visitors and log gate entries.
            </span>
          </div>
        )}

        {error && (
          <div
            className="card"
            style={{
              padding: '12px 14px',
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid var(--danger)',
              borderRadius: 'var(--radius-md)',
              marginBottom: '12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <strong style={{ color: 'var(--danger)', fontSize: '0.8125rem', display: 'block' }}>
                Error Loading Gate Data
              </strong>
              <span style={{ fontSize: '0.75rem', color: 'var(--neutral)' }}>{error}</span>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-outline"
              style={{ fontSize: '0.75rem', padding: '4px 10px' }}
              onClick={() => loadGuardData()}
            >
              Retry
            </button>
          </div>
        )}

        {/* 1. QUEUE TAB */}
        {currentTab === 'queue' && (
          <div className="guard-screen active" id="screen-queue">
            {/* Gate Broadcast Notices from Admin / Society */}
            <GateNoticesStrip />

            {/* FastPass Quick Scan Banner */}
            <button
              type="button"
              className="fastpass-quick-scan-strip"
              onClick={() => setIsScannerOpen(true)}
            >
              <div className="fastpass-scan-content">
                <div className="fastpass-scan-icon" aria-hidden="true">
                  <IconQrCode size={20} />
                </div>
                <div className="fastpass-scan-copy">
                  <span className="fastpass-scan-eyebrow">FASTPASS GATE ENTRY</span>
                  <strong>Scan Resident Pre-Approved QR</strong>
                  <span className="fastpass-scan-sub">Instant verification &amp; 1-tap check-in</span>
                </div>
              </div>
              <span className="fastpass-scan-cta">
                <IconCamera size={14} />
                <span>Scan</span>
              </span>
            </button>

            <div className="guard-today-label">
              <IconClock size={14} />
              <span>Today · {new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }).format(queueNow)} IST</span>
            </div>
            {/* Filter Pills */}
            <div className="guard-filter-strip guard-queue-filters" role="group" aria-label="Visitor queue filters">
              <button
                type="button"
                className={clsx('guard-filter-chip', queueFilter === 'all' && 'active')}
                aria-pressed={queueFilter === 'all'}
                onClick={() => setQueueFilter('all')}
              >
                All ({activeVisitors.length})
              </button>
              <button
                type="button"
                className={clsx(
                  'guard-filter-chip',
                  queueFilter === 'requested' && 'active'
                )}
                onClick={() => setQueueFilter('requested')}
                aria-pressed={queueFilter === 'requested'}
              >
                Waiting Approval ({requestedVisitors.length})
              </button>
              <button
                type="button"
                className={clsx(
                  'guard-filter-chip',
                  queueFilter === 'approved' && 'active'
                )}
                onClick={() => setQueueFilter('approved')}
                aria-pressed={queueFilter === 'approved'}
              >
                Ready to Check-in ({approvedVisitors.length})
              </button>
              <button type="button"
                className={clsx('guard-filter-chip', showingEntered && 'active')}
                aria-pressed={showingEntered}
                onClick={() => setQueueFilter('entered')}>
                <IconCheck size={13} /> Today Entered ({enteredToday.length})
              </button>
            </div>

            <div id="guard-queue-list">
              {showingEntered && <div className="guard-entered-heading">
                <span className="guard-entered-heading-icon" aria-hidden="true"><IconDoor size={20} /></span>
                <div><strong>{enteredToday.length} {enteredToday.length === 1 ? 'entry' : 'entries'} today</strong>
                  <span>Actual gate check-ins, including guests who have left.</span>
                </div>
              </div>}
              {isLoading && !hasLoadedVisitors && filteredVisitors.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-title">Loading Gate Queue...</div>
                  <div className="empty-state-desc">Fetching visitor requests for your terminal.</div>
                </div>
              ) : filteredVisitors.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-title">{showingEntered ? 'No entries today yet' : 'No Visitors Today'}</div>
                  <div className="empty-state-desc">{showingEntered ? 'Visitors will appear here once they have checked in at the gate.' : 'No current requests or valid passes match this filter.'}</div>
                </div>
              ) : (
                filteredVisitors.map((v) => {
                  const isVerifying = verifyingVisits.includes(v.id);
                  const isCheckingIn = checkingInVisits.includes(v.id);
                  const awaitingApproval = !showingEntered && v.status === 'requested';
                  const remaining = awaitingApproval ? guardApprovalRemaining(v, queueNow) : 0;
                  const mayCall = awaitingApproval && remaining === 0;
                  const initials = v.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
                  const isDelivery = ['delivery', 'amazon', 'blinkit', 'zomato'].some(purpose => v.purpose.toLowerCase().includes(purpose));

                  return (
                    <div key={v.id} className={clsx('guard-card', `status-${v.status}`, showingEntered && 'guard-entered-card')}>
                      <div className="guard-card-head">
                        <div className="visitor-avatar-wrap">
                          <div className={clsx('visitor-avatar', isDelivery && 'delivery')}>{initials}</div>
                          <div>
                            <div className="visitor-name-title">{v.name}</div>
                            <div className="visitor-purpose-tag">{v.purpose}</div>
                          </div>
                        </div>
                        <div className="flat-target-badge" title={v.flat}><span>FLAT</span>{v.flat}</div>
                      </div>
                      <div className="guard-info-row">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <IconClock size={12} />
                          <span>{showingEntered ? <>Entered: <strong>{new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }).format(new Date(v.checkedInAtIso!))} IST</strong></> : v.isPreApproved && !awaitingApproval ? 'Valid pass' : <>Requested: <strong>{v.requestedAt || 'Today'} IST</strong></>}</span>
                        </span>
                        {v.vehicleNo && <span className="plate-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><IconCar size={11} /><span>{v.vehicleNo}</span></span>}
                        <span className={clsx('guard-approval-status', !awaitingApproval && 'approved', showingEntered && 'guard-entry-status', showingEntered && v.status === 'checked-out' && 'has-left')}>
                          {showingEntered ? <><IconCheck size={12} />{v.status === 'checked-out' ? 'Checked out' : v.status === 'checked-in' ? 'Checked in' : 'Entry recorded'}</> : awaitingApproval ? 'Awaiting approval' : <><IconCheck size={12} />{v.isPreApproved ? 'Pre-approved' : 'Approved'}</>}
                        </span>
                      </div>

                      {awaitingApproval && <div className={clsx('guard-approval-timer', mayCall && 'elapsed')}>
                        <div className="guard-timer-copy">
                          <span>{mayCall ? 'Approval not received' : 'Waiting for resident response'}</span>
                          <strong className="guard-countdown" aria-label={mayCall ? 'Ten-minute wait complete' : 'Time remaining'}>{formatGuardCountdown(remaining)}</strong>
                        </div>
                        <div className="guard-timer-track"><span style={{ width: `${remaining / 6}%` }} /></div>
                        <span className="guard-timer-hint">{mayCall ? 'Call the flat and confirm before approving entry.' : 'Call / verify becomes available after ten minutes.'}</span>
                      </div>}
                      {!showingEntered && <div className="guard-action-grid">
                        {awaitingApproval ? <>
                          {mayCall ? <button type="button" className="btn btn-sm btn-primary" style={{ flex: 1 }} disabled={isVerifying || !isOnline || !canManageVisitors} aria-busy={isVerifying} onClick={() => setManualVerificationId(v.id)}>{isVerifying ? 'Verifying…' : 'Call Flat / Verify'}</button> : <span className="guard-waiting-action"><IconClock size={14} /> Awaiting resident</span>}
                          <button type="button" className="btn btn-sm btn-danger" disabled={isVerifying || !isOnline || !canManageVisitors} onClick={() => void handleDeny(v.id, v.name)}>Deny</button>
                        </> : <button type="button" className="btn btn-sm btn-barrier" style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }} disabled={isCheckingIn || isVerifying || !isOnline || !canManageVisitors} aria-busy={isCheckingIn} onClick={() => void handleCheckIn(v.id, v.name)}>
                          <IconCheck size={14} /><span>{isCheckingIn ? 'Checking in…' : 'Open Gate Barrier (Check In)'}</span>
                        </button>}
                      </div>}
                      {mayCall && manualVerificationId === v.id && <div className="guard-manual-verification">
                        <strong>Confirm resident verification</strong>
                        <p>Contact {v.flat === '—' ? 'the host' : v.flat} using the gate intercom or phone. Only confirm after the resident explicitly approves this visitor.</p>
                        <div className="guard-action-grid">
                          <button type="button" className="btn btn-sm btn-outline" onClick={() => setManualVerificationId(null)} disabled={isVerifying}>Cancel</button>
                          <button type="button" className="btn btn-sm btn-primary" onClick={() => void handleApprove(v.id, v.name)} disabled={isVerifying || !isOnline || !canManageVisitors}>{isVerifying ? 'Verifying…' : 'Confirm Verified Approval'}</button>
                        </div>
                      </div>}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* 2. VISITOR ENTRY TAB */}
        {currentTab === 'visitor-entry' && (
          <div className="guard-screen active" id="screen-visitor-entry">
            <span className="form-label" style={{ marginBottom: '6px' }}>
              Purpose of Visit
            </span>
            <div className="purpose-select-grid">
              {[
                {
                  id: 'Other',
                  label: 'Other',
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="9" />
                      <circle cx="8.5" cy="12" r="0.75" />
                      <circle cx="12" cy="12" r="0.75" />
                      <circle cx="15.5" cy="12" r="0.75" />
                    </svg>
                  )
                },
                {
                  id: 'Delivery',
                  label: 'Delivery',
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" strokeWidth="2">
                      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                      <line x1="12" y1="22.08" x2="12" y2="12" />
                    </svg>
                  )
                },
                {
                  id: 'Guest',
                  label: 'Guest',
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" strokeWidth="2">
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                    </svg>
                  )
                },
                {
                  id: 'Cab / Ride',
                  label: 'Cab / Taxi',
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" strokeWidth="2">
                      <rect width="16" height="10" x="4" y="5" rx="2" />
                      <circle cx="7" cy="18" r="2" />
                      <circle cx="17" cy="18" r="2" />
                      <line x1="9" y1="18" x2="15" y2="18" />
                    </svg>
                  )
                },
                {
                  id: 'Service',
                  label: 'Service',
                  icon: (
                    <svg viewBox="0 0 24 24" fill="none" strokeWidth="2">
                      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                    </svg>
                  )
                }
              ].map((t) => (
                <div
                  key={t.id}
                  className={clsx('purpose-tile', purpose === t.id && 'active')}
                  onClick={() => setPurpose(t.id)}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </div>
              ))}
            </div>

            {/* Live Camera Snapshot Box */}
            <div
              className="camera-scanner"
              style={{
                position: 'relative',
                cursor: 'pointer',
                backgroundImage: photoDataUrl ? `url(${photoDataUrl})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              }}
              onClick={() => openCameraModal('visitor-photo')}
            >
              {!photoDataUrl && <div className="scanner-reticle"></div>}
              {!photoDataUrl && (
                <svg
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#e08a2c"
                  strokeWidth="2"
                  style={{ zIndex: 2 }}
                >
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              )}
              <span className="scanner-text" style={{ background: photoDataUrl ? 'rgba(0,0,0,0.6)' : undefined, padding: '4px 8px', borderRadius: '4px' }}>
                {photoDataUrl ? (
                  <span className="guard-photo-captured">
                    <IconCheck size={14} /> Photo Captured (Tap to Retake)
                  </span>
                ) : (
                  'Tap to Open Camera & Snap Photo'
                )}
              </span>
            </div>

            {/* 1. Visitor Full Name * */}
            <div className="form-group">
              <label className="form-label">Visitor Full Name *</label>
              <input
                className="input"
                placeholder="e.g. Rahul Patil (Zomato)"
                value={entryName}
                onChange={(e) => setEntryName(e.target.value)}
              />
            </div>

            {/* 2. Tower / Building * */}
            <div className="form-group">
              <label className="form-label">Tower / Building *</label>
              {directoryLoading && <p role="status">Loading towers and flats…</p>}
              {directoryError && <div role="alert">
                {directoryError}
                {canManageVisitors && <button type="button" className="btn" onClick={() => setDirectoryRetry(value => value + 1)}>Retry</button>}
              </div>}
              <GuardMobileSelect
                id="guard-entry-tower"
                sheetTitle="Select Tower / Building"
                placeholder="Select Tower"
                value={selectedTower}
                disabled={directoryLoading || !canManageVisitors}
                leadingIcon={<IconBuilding size={15} />}
                countLabel={`${buildings.length} ${buildings.length === 1 ? 'Tower' : 'Towers'}`}
                options={buildings.map((b) => ({
                  value: b.id,
                  label: b.name,
                  subtitle: b.code ? `Code: ${b.code}` : 'Residential Tower',
                  icon: <IconBuilding size={16} />,
                }))}
                onChange={(newTower) => {
                  setSelectedTower(newTower);
                  const matching = flats.filter((f) => f.building_id === newTower);
                  setEntryFlatId(matching[0]?.id ?? '');
                }}
              />
            </div>

            {/* 3. Destination Flat According to Tower * */}
            <div className="form-group">
              <label className="form-label">Destination Flat *</label>
              <GuardMobileSelect
                id="guard-entry-flat"
                sheetTitle="Select Destination Flat"
                placeholder={selectedTower ? 'Select Flat' : 'Select Tower First'}
                value={entryFlatId}
                disabled={!selectedTower}
                leadingIcon={<IconDoor size={15} />}
                countLabel={`${availableFlatsForTower.length} ${availableFlatsForTower.length === 1 ? 'Flat' : 'Flats'}`}
                emptyMessage="No flats configured for this tower"
                options={availableFlatsForTower.map((fl) => ({
                  value: fl.id,
                  label: `Flat ${fl.flat_identifier}`,
                  subtitle: fl.flat_type || undefined,
                  icon: <IconDoor size={16} />,
                }))}
                onChange={(val) => setEntryFlatId(val)}
              />
            </div>

            {/* 4. Phone Number (Optional) with 10-digit validation */}
            <div className="form-group">
              <label className="form-label">Phone Number (Optional)</label>
              <input
                className="input"
                type="tel"
                placeholder="e.g. 9820012345 (10-digit mobile)"
                maxLength={10}
                value={entryPhone}
                onChange={(e) => setEntryPhone(e.target.value.replace(/\D/g, ''))}
              />
              {entryPhone.length > 0 && entryPhone.length < 10 && (
                <span style={{ fontSize: '0.72rem', color: 'var(--danger)', marginTop: '3px', display: 'block' }}>
                  Please enter 10 digits ({entryPhone.length}/10 entered)
                </span>
              )}
            </div>

            {/* 5. Vehicle Plate Number (if any) with validation & Scan trigger */}
            <div className="form-group">
              <label className="form-label" htmlFor="guard-entry-vehicle">
                Vehicle Plate Number (if any)
              </label>
              <input
                id="guard-entry-vehicle"
                className="input"
                placeholder="e.g. MH02AB1234"
                style={{ textTransform: 'uppercase' }}
                value={entryVehicle}
                onChange={(e) => setEntryVehicle(e.target.value.toUpperCase())}
              />
              <span style={{ fontSize: '0.72rem', color: 'var(--neutral)', marginTop: '3px', display: 'block' }}>
                Format: State Code + District + Series + Number (e.g. MH02AB1234)
              </span>
              <button
                type="button"
                id="guard-scan-plate-btn"
                className="guard-plate-scan-btn"
                onClick={() => openCameraModal('plate-scan')}
              >
                <span className="guard-plate-scan-icon" aria-hidden="true">
                  <IconCamera size={16} />
                </span>
                <span className="guard-plate-scan-copy">
                  <strong>Scan Number Plate</strong>
                  <span>Open plate camera &amp; fill plate input</span>
                </span>
                <span className="guard-plate-scan-pill">SCAN</span>
              </button>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{
                width: '100%',
                marginTop: '4px',
                padding: '12px',
                background: 'linear-gradient(135deg, #0284c7 0%, #0f4c81 100%)',
                borderColor: '#0f4c81',
                color: '#ffffff',
                boxShadow: '0 3px 10px rgba(15, 76, 129, 0.35)',
              }}
              onClick={handleSubmitVisitorEntry}
              disabled={isDispatching}
              aria-busy={isDispatching}
            >
              {isDispatching ? 'Dispatching WhatsApp Approval Request…' : 'Dispatch WhatsApp Approval Request →'}
            </button>
          </div>
        )}

        {/* 3. VEHICLE ENTRY TAB */}
        {currentTab === 'vehicle-entry' && (
          <div className="guard-screen active" id="screen-vehicle-entry">
            <div className="guard-parking-overview">
              <div><strong>Visitor parking</strong><span>Live common bays only</span></div>
              <button type="button" className="btn btn-sm" onClick={() => setParkingRetry(value => value + 1)} disabled={!isOnline || !canManageVisitors || parkingLoading || parkingBusy}>{parkingLoading ? 'Loading…' : 'Refresh'}</button>
              <div className="guard-parking-counts">
                <span><b>{parkingReady ? freeBays : '—'}</b> Available</span>
                <span><b>{parkingReady ? occupiedVisitorBays : '—'}</b> Occupied</span>
                <span><b>{parkingReady ? parkingBays.length - freeBays - occupiedVisitorBays : '—'}</b> Other</span>
              </div>
            </div>
            {!organizationId || !canManageVisitors || !isOnline || parkingError || parkingLoading || parkingBaysData?.scope !== parkingScope || parkingBays.length === 0 ? (
              <div className="guard-parking-state" role="status">
                <strong>{!organizationId ? 'Select a society' : !canManageVisitors ? 'Parking access unavailable' : !isOnline ? 'Offline — parking disabled' : parkingError ? 'Parking unavailable' : parkingLoading || parkingBaysData?.scope !== parkingScope ? 'Loading visitor bays…' : 'No visitor bays configured'}</strong>
                <span>{parkingError || (!isOnline ? 'Reconnect to see and update real availability.' : parkingReady && !parkingBays.length ? 'Ask your society admin to configure common visitor parking.' : 'Only real, unassigned common bays are shown.')}</span>
              </div>
            ) : <>
              <div className="guard-zone-heading">
                <span>Parking zones</span>
                <small>{parkingZones.length} {parkingZones.length === 1 ? 'zone' : 'zones'}</small>
              </div>
              <div className="bay-zone-switch guard-bay-zones" role="group" aria-label="Parking zones">
                {parkingZones.map(zone => {
                  const zoneBays = parkingBays.filter(bay => parkingZoneKey(bay.zone) === zone);
                  const available = zoneBays.filter(bay => bay.status === 'AVAILABLE').length;
                  const selected = currentZone === zone;
                  const label = parkingZoneLabel(zone);
                  return (
                    <button key={zone} type="button" className={clsx('bay-zone-btn', selected && 'active')} aria-pressed={selected}
                      aria-label={`${label}, ${available} of ${zoneBays.length} bays available`}
                      onClick={() => { setSelectedZone(zone); setSelectedBay(null); }} disabled={parkingBusy}>
                      <span className="guard-zone-card-top">
                        <span className="guard-zone-icon" aria-hidden="true"><IconCar size={15} /></span>
                        <strong className="guard-zone-name">{label}</strong>
                        <span className="guard-zone-selected" aria-hidden="true">{selected && <IconCheck size={11} />}</span>
                      </span>
                      <span className="guard-zone-card-bottom">
                        <span className={clsx('guard-zone-availability', available > 0 && 'has-available')}><i aria-hidden="true" /><b>{available}</b> free</span>
                        <span className="guard-zone-total">{zoneBays.length} total</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <span className="form-label">Select a free bay to assign or a visitor vehicle to release</span>
              <div className="tactile-bay-grid">
                {parkingBays.filter(bay => parkingZoneKey(bay.zone) === currentZone).map(bay => {
                  const available = bay.status === 'AVAILABLE';
                  const releasable = bay.status === 'OCCUPIED' && Boolean(bay.visitor_vehicle_plate);
                  return (
                    <button type="button" key={bay.id}
                      className={clsx('tactile-bay-tile', available ? 'free' : bay.status === 'OCCUPIED' ? 'occupied' : 'reserved', releasable && 'visitor-occupied', selectedBay === bay.id && 'selected')}
                      aria-pressed={selectedBay === bay.id}
                      disabled={!parkingReady || parkingBusy || (!available && !releasable)}
                      onClick={() => setSelectedBay(bay.id)}
                      aria-label={`Bay ${bay.slot_number}, ${available ? 'available' : bay.visitor_vehicle_plate || bay.status}, ${bay.slot_type}`}>
                      <span className="bay-num">{bay.slot_number}</span>
                      <span className="bay-type">{available ? `FREE · ${bay.slot_type}` : bay.visitor_vehicle_plate || bay.status}</span>
                    </button>
                  );
                })}
              </div>
              <div className="barrier-summary-card" role="status" aria-live="polite">
                <span className="parking-summary-icon" aria-hidden="true"><IconCar size={19} /></span>
                <div className="parking-summary-copy">
                  <span>{chosenBay?.visitor_vehicle_plate ? 'Visitor vehicle' : 'Selected parking bay'}</span>
                  <strong>{chosenBay ? `Bay ${chosenBay.slot_number}${chosenBay.visitor_vehicle_plate ? ' · ' + chosenBay.visitor_vehicle_plate : ''}` : 'None selected'}</strong>
                </div>
                <span className="parking-summary-zone">{chosenBay?.slot_type || 'Visitor / common'}</span>
              </div>
              {chosenBay?.status === 'OCCUPIED' && chosenBay.visitor_vehicle_plate ? (
                <button type="button" className="btn btn-barrier" disabled={!parkingReady || parkingBusy} onClick={() => void changeParkingOccupancy(true)}>{parkingBusy ? 'Updating…' : 'Release visitor bay'}</button>
              ) : <>
            <div className="form-group">
              <label className="form-label">Vehicle Registration Plate *</label>
              <GuardMobileSelect
                id="guard-vehicle-select"
                sheetTitle="Select Vehicle Plate"
                placeholder={
                  recentScannedVehicles.length > 0
                    ? 'Select from approved or entered vehicles'
                    : 'Choose Vehicle Plate Option'
                }
                value={selectedVehicleOption}
                leadingIcon={<IconCar size={15} />}
                searchable={recentScannedVehicles.length > 4}
                options={[
                  ...recentScannedVehicles.map((item) => ({
                    value: item.plate,
                    label: item.plate,
                    subtitle: item.label.includes('—')
                      ? item.label.split('—').slice(1).join('—').trim()
                      : undefined,
                    icon: <IconCar size={16} />,
                  })),
                  {
                    value: 'OTHER',
                    label: 'Enter Other Vehicle Plate Number',
                    subtitle: 'Type registration number manually',
                    icon: <IconCar size={16} />,
                  },
                ]}
                onChange={(val) => {
                  setSelectedVehicleOption(val);
                  if (val === 'OTHER') {
                    setVehiclePlate('');
                  } else if (val) {
                    setVehiclePlate(val);
                  }
                }}
              />

              {(selectedVehicleOption === 'OTHER' || recentScannedVehicles.length === 0 || selectedVehicleOption === '') && (
                <div style={{ marginTop: '8px' }}>
                  <input
                    className="input"
                    placeholder="e.g. MH02AB1234 or DL1CAB1234"
                    style={{
                      textTransform: 'uppercase',
                      fontWeight: 700,
                      fontFamily: 'monospace'
                    }}
                    value={vehiclePlate}
                    onChange={(e) => {
                      const upper = e.target.value.toUpperCase();
                      setVehiclePlate(upper);
                      if (selectedVehicleOption !== 'OTHER' && upper) {
                        setSelectedVehicleOption('OTHER');
                      }
                    }}
                  />
                  <span style={{ fontSize: '0.72rem', color: 'var(--neutral)', marginTop: '4px', display: 'block' }}>
                    Indian registration (e.g. MH02AB1234 or 24BH1234A)
                  </span>
                </div>
              )}
            </div>
                <button type="button" className="btn btn-barrier" style={{ width: '100%', padding: '12px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  disabled={!parkingReady || parkingBusy || !chosenBay || chosenBay.status !== 'AVAILABLE' || !isValidPlateNumber(vehiclePlate)}
                  onClick={() => void changeParkingOccupancy(false)}>
                  <IconCheck size={16} />
                  <span>{parkingBusy ? 'Assigning…' : 'Assign visitor parking'}</span>
                </button>
              </>}
              <span className="guard-parking-note">Parking allocation only. Visitor gate check-in is verified separately.</span>
            </>}
          </div>
        )}
      </main>

      <GuardBottomNav
        currentTab={currentTab}
        onTabChange={setCurrentTab}
      />

      {/* Full-Screen Camera Modal (Visitor Photo / Vehicle Plate Scan) */}
      {cameraModalMode && (
        <div
          className={clsx(
            'guard-photo-modal',
            photoFacingMode === 'user' && photoTorchOn && 'is-front-flash',
          )}
          role="dialog"
          aria-modal="true"
          aria-label={cameraModalMode === 'plate-scan' ? 'Scan Vehicle Plate' : 'Snap Visitor Photo'}
        >
          <div className="guard-photo-modal-header">
            <h3 className="guard-photo-modal-title">
              {cameraModalMode === 'plate-scan' ? <IconCar size={18} /> : <IconCamera size={18} />}
              <span>
                {cameraModalMode === 'plate-scan' ? 'Scan Vehicle Plate' : 'Snap Visitor Photo'}
              </span>
            </h3>
            <div className="guard-photo-modal-controls">
              <button
                type="button"
                className="guard-photo-hud-btn"
                onClick={togglePhotoFacing}
                aria-label="Flip Camera"
                title="Flip Camera"
              >
                <IconFlip size={15} />
                <span>Flip</span>
              </button>
              <button
                type="button"
                className={clsx('guard-photo-hud-btn', photoTorchOn && 'is-active')}
                onClick={() => void togglePhotoTorch()}
                aria-label={photoTorchOn ? 'Turn Flash Off' : 'Turn Flash On'}
                aria-pressed={photoTorchOn}
                title="Toggle Flash"
              >
                <IconLightning size={15} />
                <span>{photoTorchOn ? 'Flash On' : 'Flash'}</span>
              </button>
              <button
                type="button"
                className="guard-photo-hud-close"
                onClick={closePhotoModal}
                aria-label="Close Camera"
              >
                <IconClose size={18} />
              </button>
            </div>
          </div>

          <div className="guard-photo-stage">
            {cameraModalMode === 'plate-scan' && plateSnapshotUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={plateSnapshotUrl}
                alt="Captured vehicle plate frame"
                className="guard-photo-video"
              />
            ) : (
              <video
                ref={photoVideoRef}
                autoPlay
                playsInline
                muted
                className={clsx(
                  'guard-photo-video',
                  photoFacingMode === 'user' && 'is-mirrored',
                )}
                style={{ display: photoCameraActive ? 'block' : 'none' }}
              />
            )}
            {photoFacingMode === 'user' && photoTorchOn && (
              <div className="guard-photo-screen-glow" aria-hidden="true" />
            )}
            {isScreenFlashBurst && (
              <div className="guard-photo-flash-burst" aria-hidden="true" />
            )}
            {!photoCameraActive && !(cameraModalMode === 'plate-scan' && plateSnapshotUrl) && (
              <div className="guard-photo-fallback">
                {cameraModalMode === 'plate-scan' ? <IconCar size={36} /> : <IconCamera size={36} />}
                <strong>Camera Feed Initializing</strong>
                <span>
                  {photoCameraError ||
                    (cameraModalMode === 'plate-scan'
                      ? 'Allow camera access to scan vehicle plate, or enter plate below.'
                      : 'Allow camera permission to capture visitor photo.')}
                </span>
              </div>
            )}
            {cameraModalMode === 'plate-scan' ? (
              <div className="guard-plate-reticle" aria-hidden="true">
                <div className="guard-plate-reticle-beam" />
              </div>
            ) : (
              <div className="guard-photo-reticle" aria-hidden="true" />
            )}
            <span className="guard-photo-hint">
              {cameraModalMode === 'plate-scan'
                ? plateSnapshotUrl
                  ? 'Plate frame captured · Review & apply below'
                  : 'Align license plate inside frame'
                : photoFacingMode === 'user'
                ? photoTorchOn
                  ? 'Front Screen Flash Active · Align face'
                  : 'Front Camera · Align face inside frame'
                : 'Rear Camera · Align face inside frame'}
            </span>
          </div>

          {cameraModalMode === 'plate-scan' && (
            <div className="guard-plate-result-bar">
              <label className="guard-plate-result-label" htmlFor="guard-plate-scan-input">
                Scanned / Detected Plate Number
              </label>
              <div className="guard-plate-result-row">
                <input
                  id="guard-plate-scan-input"
                  className="guard-plate-result-input"
                  placeholder="MH02AB1234"
                  value={plateScanDraft}
                  onChange={(e) => setPlateScanDraft(e.target.value.toUpperCase())}
                />
                {plateSnapshotUrl ? (
                  <button
                    type="button"
                    className="guard-plate-retake-btn"
                    onClick={() => setPlateSnapshotUrl(null)}
                  >
                    Retake
                  </button>
                ) : (
                  <button
                    type="button"
                    className="guard-plate-retake-btn"
                    onClick={capturePhotoSnapshot}
                  >
                    Snap Frame
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="guard-photo-footer">
            <button
              type="button"
              className="guard-photo-cancel"
              onClick={closePhotoModal}
            >
              Cancel
            </button>
            {cameraModalMode === 'plate-scan' ? (
              <button
                type="button"
                className="guard-photo-capture"
                onClick={handleApplyPlateScan}
              >
                <IconCheck size={17} />
                <span>Use Plate Number</span>
              </button>
            ) : (
              <button
                type="button"
                className="guard-photo-capture"
                onClick={capturePhotoSnapshot}
              >
                <IconCamera size={17} />
                <span>Capture Photo</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
