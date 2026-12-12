import { useEffect, useState } from 'react';
import { hasPremium, subscribePremium } from '../premium';

export function useSubscriber(): boolean | null {
  const [subscriber, setSubscriber] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      void hasPremium().then((value) => {
        if (active) setSubscriber(value);
      });
    };
    refresh();
    const unsub = subscribePremium(refresh);
    return () => {
      active = false;
      unsub();
    };
  }, []);
  return subscriber;
}