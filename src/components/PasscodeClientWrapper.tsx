"use client";

import { PasscodeGate } from "./PasscodeGate";

export function PasscodeClientWrapper() {
  return <PasscodeGate onSuccess={() => window.location.reload()} />;
}
