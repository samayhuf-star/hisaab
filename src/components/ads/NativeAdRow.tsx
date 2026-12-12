import React, { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { NativeAd, NativeAdView, NativeAsset, NativeAssetType } from 'react-native-google-mobile-ads';
import { C, F, Card } from '../../ui';
import { useSubscriber } from '../../hooks/useSubscriber';
import { ensureAdConfig, getAdUnits } from '../../ads/adSession';

export default function NativeAdRow() {
  const subscriber = useSubscriber();
  const [ad, setAd] = useState<NativeAd | null>(null);
  const [unitId, setUnitId] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web' || subscriber !== false) return;
    let cancelled = false;
    void (async () => {
      await ensureAdConfig();
      const id = getAdUnits()?.native;
      if (!id || cancelled) return;
      setUnitId(id);
      try {
        const loaded = await NativeAd.createForAdRequest(id);
        if (!cancelled) setAd(loaded);
      } catch {
        /* skip */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [subscriber]);

  if (Platform.OS === 'web' || subscriber !== false || !ad || !unitId) return null;

  return (
    <Card style={{ gap: 6 }}>
      <Text style={{ fontFamily: F.reg, fontSize: 11, color: C.muted }}>Sponsored</Text>
      <NativeAdView nativeAd={ad}>
        <NativeAsset assetType={NativeAssetType.HEADLINE}>
          <Text style={{ fontFamily: F.semi, fontSize: 15, color: C.ink }} />
        </NativeAsset>
        <NativeAsset assetType={NativeAssetType.BODY}>
          <Text style={{ fontFamily: F.reg, fontSize: 13, color: C.muted }} />
        </NativeAsset>
        <View style={{ marginTop: 6 }}>
          <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
            <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.green }} />
          </NativeAsset>
        </View>
      </NativeAdView>
    </Card>
  );
}