import { useCallback, useEffect, useState } from 'react';

function isIosDevice() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function isStandaloneDisplay() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function base64UrlToUint8Array(value) {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  return Uint8Array.from([...raw].map((character) => character.charCodeAt(0)));
}

async function getServiceWorkerRegistration() {
  if (!('serviceWorker' in navigator)) {
    throw new Error('service-worker-unavailable');
  }

  let registration = await navigator.serviceWorker.getRegistration('/');
  if (!registration) {
    const workerUrl = import.meta.env.DEV
      ? '/dev-sw.js?dev-sw'
      : '/sw.js';
    registration = await navigator.serviceWorker.register(workerUrl, {
      scope: '/'
    });
  }

  if (registration.active) return registration;

  const ready = navigator.serviceWorker.ready;
  const timeout = new Promise((_, reject) => {
    window.setTimeout(
      () => reject(new Error('service-worker-not-ready')),
      10_000
    );
  });
  await Promise.race([ready, timeout]);
  return registration;
}

export function usePushNotifications(authUser) {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [permission, setPermission] = useState('default');
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState('');
  const [testStatus, setTestStatus] = useState('');
  const isIos = isIosDevice();
  const isStandalone = isStandaloneDisplay();

  const refresh = useCallback(async () => {
    if (!authUser) {
      setSupported(false);
      setEnabled(false);
      setPermission('default');
      return;
    }

    const browserSupported =
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;
    setSupported(browserSupported);
    if (!browserSupported) return;

    try {
      const registration = await getServiceWorkerRegistration();
      const subscription = await registration.pushManager.getSubscription();
      setEnabled(Boolean(subscription));
      setPermission(Notification.permission);
      setErrorCode('');
    } catch {
      setErrorCode('support-check-failed');
    }
  }, [authUser]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const enable = useCallback(async () => {
    setBusy(true);
    setErrorCode('');
    try {
      if (!supported) throw new Error('unsupported');
      if (isIos && !isStandalone) throw new Error('install-required');

      const permissionResult = await Notification.requestPermission();
      setPermission(permissionResult);
      if (permissionResult !== 'granted') {
        throw new Error(
          permissionResult === 'denied'
            ? 'permission-denied'
            : 'permission-not-granted'
        );
      }

      const registration = await getServiceWorkerRegistration();
      const { publicKey } =
        await window.redrecAPI.getPushVapidPublicKey();
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: base64UrlToUint8Array(publicKey)
        });
      }
      await window.redrecAPI.registerPushSubscription(subscription.toJSON());
      setEnabled(true);
      setTestStatus('');
      return true;
    } catch (error) {
      const code =
        error instanceof Error && error.message
          ? error.message
          : 'enable-failed';
      setErrorCode(code);
      return false;
    } finally {
      setBusy(false);
    }
  }, [isIos, isStandalone, supported]);

  const disable = useCallback(async () => {
    setBusy(true);
    setErrorCode('');
    try {
      const registration = await getServiceWorkerRegistration();
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await window.redrecAPI.removePushSubscription(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setEnabled(false);
      setTestStatus('');
      return true;
    } catch {
      setErrorCode('disable-failed');
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const test = useCallback(async () => {
    setBusy(true);
    setErrorCode('');
    setTestStatus('');
    try {
      const result = await window.redrecAPI.testPushNotification();
      setTestStatus(result.sent > 0 ? 'sent' : 'none');
      return result;
    } catch {
      setErrorCode('test-failed');
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  return {
    supported,
    enabled,
    permission,
    busy,
    errorCode,
    testStatus,
    isIos,
    isStandalone,
    enable,
    disable,
    test
  };
}
