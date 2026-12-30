import { useEffect, useRef, useState } from "react";
import Roam from "../components/Roam";
import SpeechBubble from "../components/SpeechBubble";
import { World } from "../pet/world";

/**
 * Rendered in the transparent, always-on-top Electron overlay window.
 * It only draws roaming pets and their speech; the rest of the desktop shows through.
 * Clicks pass through except when the cursor is over a pet (handled in Roam).
 */
export default function DesktopOverlay() {
  const [world] = useState(() => new World());
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.classList.add("overlay-mode");
    document.body.classList.add("overlay-mode");

    // A slow chat tick so roaming pets still say little things on the desktop.
    const chat = window.setInterval(() => world.chatTick(0.25), 250);

    // The overlay is a second window over the same save. If the main window changes
    // the player's pets or settings, reload to pick up the shared localStorage save.
    const onStorage = (e: StorageEvent) => {
      if (e.key === "seal-cube-v1") window.location.reload();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.clearInterval(chat);
      window.removeEventListener("storage", onStorage);
    };
  }, [world]);

  return (
    <div ref={rootRef} className="desktop-overlay-root">
      <Roam world={world} isDesktop onChange={() => {}} />
      <SpeechBubble world={world} />
    </div>
  );
}
