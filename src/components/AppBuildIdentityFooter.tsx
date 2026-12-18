import { ModuleDetails } from '../foundation/ModuleDetails';
import React from 'react';
import { Text, View } from 'react-native';
import * as Application from 'expo-application';
import { formatAppBuildIdentity } from '../app-build-identity';

/** Read native installed metadata only; no app-config or hardcoded build fallback. */
export function AppBuildIdentityFooter({ foregroundColor, fontSize = 14 }: { foregroundColor: string; fontSize?: number }) {
  const identity = formatAppBuildIdentity(Application.nativeApplicationVersion, Application.nativeBuildVersion);
  return (
    <View style={{ paddingVertical: 12, paddingHorizontal: 4, alignItems: 'stretch' }}>
      <Text testID="app-build-identity" accessibilityLabel={identity} style={{ color: foregroundColor, fontSize, textAlign: 'center' }}>
        {identity}
      </Text>
      <ModuleDetails ink={foregroundColor} />
    </View>
  );
}
