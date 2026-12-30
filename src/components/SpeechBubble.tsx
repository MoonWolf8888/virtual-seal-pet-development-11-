import { useEffect, useRef } from "react";
import type { World } from "../pet/world";

/** A chat bubble that follows whichever pet is talking, at home or out roaming. */
export default function SpeechBubble({ world }: { world: World }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const restRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      const box = boxRef.current!;
      const say = world.speechSpot();
      let x = 0;
      let y = 0;
      let visible = false;
      if (say) {
        if (say.roaming) {
          [x, y, visible] = [say.x, say.y, true];
        } else {
          const screen = document.querySelector(".screen")?.getBoundingClientRect();
          if (screen && screen.width > 0) {
            [x, y, visible] = [screen.left + say.x * screen.width, screen.top + say.y * screen.height, true];
          }
        }
      }
      box.classList.toggle("speech-on", visible);
      if (!say || !visible) return;

      // type the words out; the hidden rest keeps the bubble from changing size
      const chars = still ? say.text.length : Math.floor(say.age * 30);
      const letters = Array.from(say.text);
      textRef.current!.textContent = letters.slice(0, chars).join("");
      restRef.current!.textContent = letters.slice(chars).join("");

      const half = box.offsetWidth / 2;
      const left = Math.max(half + 6, Math.min(window.innerWidth - half - 6, x));
      box.style.left = `${left}px`;
      box.style.top = `${Math.max(box.offsetHeight + 12, y)}px`;
      box.style.setProperty("--tail", `${Math.max(14, Math.min(box.offsetWidth - 14, x - left + half))}px`);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [world]);

  return (
    <div ref={boxRef} className="speech pixel-font">
      <div className="speech-bubble">
        <span ref={textRef} />
        <span ref={restRef} className="invisible" />
      </div>
    </div>
  );
}
