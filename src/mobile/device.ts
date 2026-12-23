interface DeviceIdentity {
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
  userAgentData?: { mobile?: boolean };
}

/** Device identity, not viewport width, determines the mobile launch flow. */
export function isMobileDevice(device: DeviceIdentity): boolean {
  return device.userAgentData?.mobile === true
    || /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(device.userAgent)
    || (device.platform === 'MacIntel' && device.maxTouchPoints > 1);
}

export function currentMobileDevice(): boolean {
  return typeof navigator !== 'undefined' && isMobileDevice(navigator);
}
