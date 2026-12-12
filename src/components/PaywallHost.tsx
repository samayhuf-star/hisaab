import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Modal, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import PaywallScreen from '../screens/PaywallScreen';
import { setPaywallPresenter } from '../paywallBridge';
import { logPaywallShown } from '../analytics';
import { markPaywallOrPurchasePrompt } from '../ads/adSession';

export default function PaywallHost({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const pending = useRef<((ok: boolean) => void)[]>([]);
  const finished = useRef(false);

  const finish = useCallback((ok: boolean) => {
    if (finished.current) return;
    finished.current = true;
    setVisible(false);
    const waiters = pending.current.splice(0);
    waiters.forEach((resolve) => resolve(ok));
  }, []);

  const present = useCallback((source = 'unknown') => {
    finished.current = false;
    markPaywallOrPurchasePrompt();
    void logPaywallShown(source);
    setVisible(true);
    return new Promise<boolean>((resolve) => {
      pending.current.push(resolve);
    });
  }, []);

  useLayoutEffect(() => {
    setPaywallPresenter(present);
    const waiters = pending.current;
    return () => {
      setPaywallPresenter(null);
      const queued = waiters.splice(0);
      queued.forEach((resolve) => resolve(false));
    };
  }, [present]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => finish(false)}>
        {visible ? (
          <SafeAreaProvider>
            <PaywallScreen onClose={() => finish(false)} onUnlocked={() => finish(true)} />
          </SafeAreaProvider>
        ) : null}
      </Modal>
    </View>
  );
}
