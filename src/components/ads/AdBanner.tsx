import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { useSubscriber } from '../../hooks/useSubscriber';
import { ensureAdConfig, getAdUnits } from '../../ads/adSession';

export default function AdBanner() {
  const subscriber = useSubscriber();
  const [unitId, setUnitId] = useState<string | null>(null);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    void ensureAdConfig().then(() => setUnitId(getAdUnits()?.banner ?? null));
  }, []);
  if (Platform.OS === 'web' || subscriber !== false || !unitId) return null;
  return (
    <View style={{ alignItems: 'center', paddingVertical: 6 }}>
      <BannerAd unitId={unitId} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />
    </View>
  );
}