import { useState, useRef, useCallback, useEffect } from 'react';

interface CameraState {
  isActive: boolean;
  isLoading: boolean;
  error: string | null;
  hasPermission: boolean | null;
  permissionStatusName: 'granted' | 'prompt' | 'denied' | 'unsupported';
  deviceCount: number | null;
}

export function useCamera() {
  const [state, setState] = useState<CameraState>(() => ({
    isActive: false,
    isLoading: false,
    error: null,
    hasPermission: null,
    permissionStatusName:
      typeof navigator !== 'undefined' && typeof navigator.permissions?.query === 'function'
        ? 'prompt'
        : 'unsupported',
    deviceCount: null,
  }));
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestVersionRef = useRef(0);

  // Monitor browser permission state and hardware device count
  useEffect(() => {
    let active = true;

    // Detect camera hardware availability
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices.enumerateDevices()
        .then(devices => {
          if (!active) return;
          const videoInputs = devices.filter(d => d.kind === 'videoinput');
          setState(prev => ({ ...prev, deviceCount: videoInputs.length }));
        })
        .catch(() => {});
    }

    // Monitor Permissions API
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions.query({ name: 'camera' as PermissionName })
        .then((permissionStatus) => {
          if (!active) return;
          const statusName = permissionStatus.state as 'granted' | 'prompt' | 'denied';
          setState(prev => ({
            ...prev,
            hasPermission: statusName === 'granted' ? true : statusName === 'denied' ? false : null,
            permissionStatusName: statusName,
            error: statusName === 'denied'
              ? 'Camera access is currently blocked for this site in your browser. Because it is blocked, the browser will not display a popup dialog until you reset permission.'
              : prev.error,
          }));

          permissionStatus.onchange = () => {
            if (!active) return;
            const updated = permissionStatus.state as 'granted' | 'prompt' | 'denied';
            setState(prev => ({
              ...prev,
              hasPermission: updated === 'granted' ? true : updated === 'denied' ? false : null,
              permissionStatusName: updated,
              error: updated === 'denied'
                ? 'Camera access is blocked in this browser. The browser will not show a popup prompt until you reset permission via the address bar icon.'
                : null,
            }));
          };
        })
        .catch(() => {
          setState(prev => ({ ...prev, permissionStatusName: 'unsupported' }));
        });
    }

    return () => {
      active = false;
    };
  }, []);

  const startCamera = useCallback(async () => {
    const requestVersion = ++requestVersionRef.current;

    // Clean up any stale stream first
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setState(prev => ({ ...prev, isLoading: true, error: null }));

    const isLocalhost = typeof window !== 'undefined' && Boolean(
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname === '[::1]' ||
      window.location.hostname.endsWith('.localhost')
    );

    if (typeof window !== 'undefined' && !window.isSecureContext && !isLocalhost) {
      setState(prev => ({
        ...prev,
        isActive: false,
        isLoading: false,
        error: 'Camera access requires a secure page (localhost or HTTPS).',
        hasPermission: false,
      }));
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setState(prev => ({
        ...prev,
        isActive: false,
        isLoading: false,
        error: 'This browser or embedded view does not support camera access (navigator.mediaDevices.getUserMedia unavailable). Please open http://localhost:5173 directly in Chrome, Edge, or Firefox.',
        hasPermission: false,
      }));
      return;
    }

    try {
      // Stream request with fallback and 8-second safety timeout
      const requestStream = async (): Promise<MediaStream> => {
        const streamPromise = (async () => {
          try {
            return await navigator.mediaDevices.getUserMedia({
              video: { width: { ideal: 640 }, height: { ideal: 480 } },
            });
          } catch (firstErr) {
            console.warn('Ideal resolution constraint failed, trying basic { video: true }:', firstErr);
            return await navigator.mediaDevices.getUserMedia({ video: true });
          }
        })();

        let timerId: ReturnType<typeof setTimeout> | undefined;
        const timeoutPromise = new Promise<never>((_, reject) => {
          timerId = setTimeout(() => {
            const err = new Error('Camera request timed out.');
            err.name = 'TimeoutError';
            reject(err);
          }, 8000);
        });

        try {
          return await Promise.race([streamPromise, timeoutPromise]);
        } finally {
          if (timerId) clearTimeout(timerId);
        }
      };

      const stream = await requestStream();

      // Check if user cancelled while prompt was open
      if (requestVersionRef.current !== requestVersion) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        throw new Error('The video element is not ready. Please try again.');
      }

      // Explicitly set DOM properties to satisfy browser autoplay policies
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.setAttribute('playsinline', '');
      video.setAttribute('muted', '');
      video.srcObject = stream;

      // Non-blocking playback start — avoid hanging on unpainted elements
      video.play().catch(playErr => {
        console.warn('Autoplay notice (playback will proceed upon display):', playErr);
      });

      if (requestVersionRef.current === requestVersion) {
        setState({
          isActive: true,
          isLoading: false,
          error: null,
          hasPermission: true,
          permissionStatusName: 'granted',
          deviceCount: null,
        });
      }
    } catch (err) {
      console.error('Camera startup error:', err);
      if (requestVersionRef.current !== requestVersion) return;
      requestVersionRef.current += 1;

      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }

      const errorName = err instanceof Error ? err.name : '';
      let message = 'Could not access the camera. Check browser and system permissions.';
      let isDenied = false;

      if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
        isDenied = true;
        message = 'Camera permission was denied or suppressed. If Chrome did not show a popup dialog, camera access was previously blocked for localhost:5173. Click the lock or settings icon (🎚️) on the address bar to Allow Camera, or test in a New Incognito Window.';
      } else if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
        message = 'No camera hardware detected. Make sure your webcam is plugged in or use "Try Demo Portrait".';
      } else if (errorName === 'NotReadableError' || errorName === 'TrackStartError') {
        message = 'Camera is currently locked by another application (e.g. Zoom, Teams, Skype, OBS, or Windows Camera). Close other camera apps and try again.';
      } else if (errorName === 'OverconstrainedError') {
        message = 'Your camera does not support the requested video mode. Try another camera or use a sample portrait.';
      } else if (errorName === 'TimeoutError') {
        message = 'Camera request timed out. Please check if your browser opened a permission prompt near your address bar, or if Windows Camera privacy settings is blocking desktop apps.';
      } else if (err instanceof Error && err.message) {
        message = err.message;
      }

      setState(prev => ({
        ...prev,
        isActive: false,
        isLoading: false,
        error: message,
        hasPermission: isDenied ? false : prev.hasPermission,
        permissionStatusName: isDenied ? 'denied' : prev.permissionStatusName,
      }));
    }
  }, []);

  const stopCamera = useCallback(() => {
    requestVersionRef.current += 1;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setState(prev => ({ ...prev, isActive: false, isLoading: false, error: null }));
  }, []);

  const captureImage = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return null;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.7);
  }, []);

  useEffect(() => () => {
    requestVersionRef.current += 1;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }, []);

  return { state, videoRef, startCamera, stopCamera, captureImage };
}
