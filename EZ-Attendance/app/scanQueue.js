import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { api } from './api';
import { notify } from './dialogs';
import { storage } from './storage';

// Scans made without a connection wait here until they can be sent.
// The server decides whether each one still counts or needs the lecturer's approval.

const MAX_WAITING = 10; // the phone keychain only holds small values
const RETRY_MS = 20000;
const key = (userId) => `scans-${userId}`;

const read = async (userId) => JSON.parse((await storage.get(key(userId))) ?? '[]');
const write = (userId, codes) => (codes.length ? storage.set(key(userId), JSON.stringify(codes)) : storage.remove(key(userId)));

export async function saveScan(userId, code) {
  const codes = await read(userId);
  if (!codes.includes(code)) {
    await write(userId, [...codes, code].slice(-MAX_WAITING));
  }
}

export function describeScan({ courseUnit, alreadyMarked, needsApproval }) {
  if (needsApproval) {
    return ['Sent for approval', `Your ${courseUnit} scan arrived late, so your lecturer needs to accept it.`];
  }
  return [alreadyMarked ? 'Already signed' : 'Attendance signed', `You are marked present for ${courseUnit}.`];
}

let sending = false;

async function sendWaiting(userId) {
  if (sending) return;
  sending = true;
  try {
    for (const code of await read(userId)) {
      let message;
      try {
        message = describeScan(await api('/attendance/scan', { code, offline: true }));
      } catch (error) {
        // Keep it unless the server has really refused this scan.
        if (![403, 404, 410, 422].includes(error.status)) return;
        message = ['Saved scan not accepted', error.message];
      }
      await write(userId, (await read(userId)).filter((other) => other !== code));
      notify(...message);
    }
  } finally {
    sending = false;
  }
}

/** Keeps trying to send saved scans while the app is open. Returns how many are waiting. */
export function useWaitingScans(userId) {
  const [waiting, setWaiting] = useState(0);

  const send = useCallback(async () => {
    if (!userId) return;
    try {
      setWaiting((await read(userId)).length);
      await sendWaiting(userId);
      setWaiting((await read(userId)).length);
    } catch {
      // Storage was unavailable; the next try may work.
    }
  }, [userId]);

  useFocusEffect(useCallback(() => { send(); }, [send]));
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && send());
    return () => subscription.remove();
  }, [send]);
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(send, RETRY_MS);
    return () => clearInterval(timer);
  }, [waiting, send]);

  return waiting;
}
