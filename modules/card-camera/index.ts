import { requireNativeView, requireOptionalNativeModule } from 'expo';
import type { ComponentType, Ref } from 'react';
import type { ViewProps } from 'react-native';

/** Where the live camera is with the card in view. */
export type CardCameraStatus = 'searching' | 'hold' | 'ready' | 'capturing';

export type CardCapture = {
  /** file:// URI of an upright JPEG, at most 2000 px on its long edge. */
  uri: string;
  width: number;
  height: number;
  /** True when the camera took it by itself; false for the shutter button. */
  auto: boolean;
  /** The card's corners in the photo (0..1, top-left, top-right, bottom-right, bottom-left), when the camera saw them. */
  corners?: number[];
};

export type CardCameraProps = ViewProps & {
  paused?: boolean;
  autoCapture?: boolean;
  torch?: boolean;
  accentColor?: string;
  onStatus?: (e: { nativeEvent: { status: CardCameraStatus } }) => void;
  onCapture?: (e: { nativeEvent: CardCapture }) => void;
  onCameraError?: (e: { nativeEvent: { message: string } }) => void;
};

export type CardCameraHandle = {
  /** Takes the photo now (the shutter button). The result arrives through onCapture. */
  capture(): Promise<void>;
};

type NativeModule = { isAvailable(): boolean };

// The module is only in development and store builds on iOS. Expo Go and Android get null and use the system camera.
const native = requireOptionalNativeModule<NativeModule>('CardCamera');

/** True when this build has the live card camera and the phone has a camera. */
export const cardCameraAvailable: boolean = (() => {
  try {
    return !!native && native.isAvailable();
  } catch {
    return false;
  }
})();

/** The native live camera view, or null where it isn't built in. */
export const CardCameraView: ComponentType<CardCameraProps & { ref?: Ref<CardCameraHandle> }> | null = cardCameraAvailable
  ? requireNativeView<CardCameraProps>('CardCamera')
  : null;
