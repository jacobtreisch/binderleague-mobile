import Ionicons from '@expo/vector-icons/Ionicons';
import { NativeTabs } from 'expo-router/native-tabs';
import { colors } from '../../../lib/theme';

/**
 * The system tab bar, in the app's gold and slate. On iOS 26 and later it's Apple's Liquid Glass bar, which floats
 * over the page and shrinks while you scroll down. Older iOS gets the frosted dark bar, and Android the Material one.
 * Works in Expo Go; no dev build needed.
 */
export default function TabsLayout() {
  return (
    <NativeTabs
      tintColor={colors.gold}
      iconColor={{ default: colors.textMuted, selected: colors.gold }}
      labelStyle={{ default: { color: colors.textMuted, fontWeight: '600' }, selected: { color: colors.gold, fontWeight: '700' } }}
      backgroundColor={colors.bgRaised}
      blurEffect="systemChromeMaterialDark"
      indicatorColor={colors.surfaceHigh}
      rippleColor={colors.surfaceHigh}
      minimizeBehavior="onScrollDown"
    >
      <NativeTabs.Trigger name="binder">
        <NativeTabs.Trigger.Label>Binder</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'rectangle.stack', selected: 'rectangle.stack.fill' }}
          src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="albums" />}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="scan">
        <NativeTabs.Trigger.Label>Scan</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'camera.viewfinder', selected: 'camera.viewfinder' }}
          src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="scan" />}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="play">
        <NativeTabs.Trigger.Label>Play</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'trophy', selected: 'trophy.fill' }}
          src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="trophy" />}
        />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="you">
        <NativeTabs.Trigger.Label>You</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }}
          src={<NativeTabs.Trigger.VectorIcon family={Ionicons} name="person-circle" />}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
