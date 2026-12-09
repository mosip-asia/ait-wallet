import {useCallback, useContext, useEffect, useRef, useState} from 'react';
import {GlobalContext} from '../../../shared/GlobalContext';
import {googleErrorCode} from './googleAuth';
import {
  GoogleProfile,
  loadGoogleProfile,
  signInGoogleAccount,
  signOutGoogleAccount,
  subscribeGoogleAccount,
} from './googleAccount';

export function useGoogleAccount() {
  const {appService} = useContext(GlobalContext);
  const [profile, setProfile] = useState<GoogleProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const store = appService.getSnapshot().context.serviceRefs.store;
  const key = useCallback(() => {
    const snapshot = store.getSnapshot();
    if (!snapshot?.matches('ready'))
      throw new Error('Wallet storage is not ready');
    // Hardware-keystore-backed storage intentionally uses an empty key string.
    return snapshot.context.encryptionKey;
  }, [store]);

  useEffect(() => {
    mounted.current = true;
    let generation = 0;
    const refresh = () => {
      const request = ++generation;
      Promise.resolve()
        .then(() => loadGoogleProfile(key()))
        .then(value => {
          if (mounted.current && request === generation) setProfile(value);
        })
        .catch(() => {
          if (mounted.current && request === generation) setError('storage');
        });
    };
    const unsubscribe = subscribeGoogleAccount(refresh);
    refresh();
    return () => {
      mounted.current = false;
      generation++;
      unsubscribe();
    };
  }, [key]);

  const run = async (action: 'signIn' | 'signOut'): Promise<boolean> => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const encryptionKey = key();
      if (action === 'signIn') {
        const user = await signInGoogleAccount(encryptionKey);
        if (mounted.current) setProfile(user);
      } else {
        await signOutGoogleAccount(encryptionKey);
        if (mounted.current) setProfile(null);
      }
      return mounted.current;
    } catch (failure) {
      if (mounted.current) setError(googleErrorCode(failure));
      return false;
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  return {
    profile,
    busy,
    error,
    signIn: () => run('signIn'),
    signOut: () => run('signOut'),
  };
}
