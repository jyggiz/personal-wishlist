import { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';

const PREF_KEY = 'wishlist.notif';

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const bytes = new Uint8Array(raw.length) as Uint8Array<ArrayBuffer>;
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function isIos() {
  return /iP(hone|od|ad)/.test(navigator.userAgent);
}

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export type NotifState = 'unsupported' | 'ios-hint' | 'denied' | 'off' | 'on';

function computeState(): NotifState {
  if (!('Notification' in window) || !('PushManager' in window)) return 'unsupported';
  if (isIos() && !isStandalone()) return 'ios-hint';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission === 'granted' && localStorage.getItem(PREF_KEY) === 'on') return 'on';
  return 'off';
}

export function useNotifications() {
  const [state, setState] = useState<NotifState>(computeState);

  useEffect(() => {
    setState(computeState());
  }, []);

  async function enable() {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) return;
    const result = await Notification.requestPermission();
    if (result === 'denied') {
      setState('denied');
      return;
    }
    if (result !== 'granted') return;

    const reg = await navigator.serviceWorker.ready;
    const vapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
    if (!vapidKey) return;

    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey),
    });

    await apiFetch('/subscribe', { method: 'POST', body: JSON.stringify(sub.toJSON()) });
    localStorage.setItem(PREF_KEY, 'on');
    setState('on');
  }

  async function disable() {
    const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
    const sub = await reg?.pushManager.getSubscription().catch(() => undefined);
    if (sub) {
      await apiFetch('/subscribe', {
        method: 'DELETE',
        body: JSON.stringify({ endpoint: sub.endpoint }),
      }).catch(() => undefined);
      await sub.unsubscribe().catch(() => undefined);
    }
    localStorage.removeItem(PREF_KEY);
    setState('off');
  }

  return { state, enable, disable };
}
