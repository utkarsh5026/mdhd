import { useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';

import styles from './mascot.module.css';

/** How long nothing has to happen before it nods off, in ms. */
const SLEEP_AFTER = 60_000;
/** Furthest the pupils travel from the middle of a lens, in drawing units. */
const REACH = 11;

interface MascotProps {
  className?: string;
  /**
   * Where it looks when nobody is moving a pointer, from -1 (left, up) to 1
   * (right, down) on each axis.
   */
  look?: { x: number; y: number };
  /** Raises its eyebrows, for a file hovering overhead. */
  surprised?: boolean;
  /** Changing this makes it hop. The value it starts with doesn't. */
  hopKey?: string | number;
}

/**
 * The book in glasses that keeps the reader company.
 *
 * It watches the pointer, glances at whatever `look` says, hops when something
 * goes well and dozes off when left alone. Purely decorative, so it is hidden
 * from assistive technology and never the only sign of anything. Always shown
 * small, about 40 to 48px wide, so its outlines are drawn heavy to stay clear.
 */
const Mascot: React.FC<MascotProps> = ({ className, look, surprised = false, hopKey }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [isAsleep, setIsAsleep] = useState(false);
  const [hop, setHop] = useState({ key: hopKey, isHopping: false });
  if (hop.key !== hopKey) setHop({ key: hopKey, isHopping: true });

  const { x = 0, y = 0.4 } = look ?? {};

  useEffect(() => {
    const style = svgRef.current?.style;
    style?.setProperty('--look-x', `${x * REACH}px`);
    style?.setProperty('--look-y', `${y * REACH}px`);
  }, [x, y]);

  useEffect(() => {
    let timer = 0;
    let frame = 0;

    const stayAwake = () => {
      setIsAsleep(false);
      clearTimeout(timer);
      timer = window.setTimeout(() => setIsAsleep(true), SLEEP_AFTER);
    };

    const follow = (event: PointerEvent) => {
      stayAwake();
      if (event.pointerType !== 'mouse' || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const svg = svgRef.current;
        if (!svg) return;
        const box = svg.getBoundingClientRect();
        const dx = event.clientX - (box.left + box.width / 2);
        const dy = event.clientY - (box.top + box.height * 0.22);
        const distance = Math.hypot(dx, dy) || 1;
        // Things close by need less of a turn than things across the room.
        const reach = REACH * Math.min(1, distance / 160);
        svg.style.setProperty('--look-x', `${(dx / distance) * reach}px`);
        svg.style.setProperty('--look-y', `${(dy / distance) * reach}px`);
      });
    };

    stayAwake();
    window.addEventListener('pointermove', follow, { passive: true });
    window.addEventListener('keydown', stayAwake);
    // Capture, because the page scrolls inside its own container.
    window.addEventListener('scroll', stayAwake, { passive: true, capture: true });
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', follow);
      window.removeEventListener('keydown', stayAwake);
      window.removeEventListener('scroll', stayAwake, { capture: true });
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      viewBox="0 0 200 190"
      fill="none"
      stroke="#16130f"
      strokeWidth="9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn(
        styles.mascot,
        isAsleep && !surprised && styles.asleep,
        surprised && styles.surprised,
        className
      )}
    >
      <g
        className={cn(styles.body, hop.isHopping && styles.hop)}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) setHop({ key: hopKey, isHopping: false });
        }}
      >
        <circle cx="72" cy="42" r="25" fill="#c9f0fc" />
        <circle cx="128" cy="42" r="25" fill="#c9f0fc" />
        <path d="M97 42h6" />
        <g className={styles.eyes} fill="#16130f" stroke="none">
          <circle className={styles.pupil} cx="72" cy="42" r="11" />
          <circle className={styles.pupil} cx="128" cy="42" r="11" />
        </g>
        <path className={styles.brows} stroke="var(--line)" d="M50 9q18-10 34-1M116 8q18-9 34 1" />
        <g className={styles.leftCover}>
          <path d="M8 74l80 24v88L8 162z" fill="#ff9f45" />
          <path d="M28 100l36 11v22l-36-11z" fill="#ffffff" />
        </g>
        <g className={styles.rightCover}>
          <path d="M192 74l-80 24v88l80-24z" fill="#ff9f45" />
          <path d="M152 86l18-5v56l-9-6-9 11z" fill="#ff5468" />
        </g>
        <path d="M88 98h24v88H88z" fill="#25c5f3" />
      </g>
      <g stroke="var(--line)" strokeWidth="8">
        <path className={styles.snore} d="M164 20h12l-12 14h12" />
        <path className={styles.snore} d="M182 0h9l-9 11h9" />
      </g>
    </svg>
  );
};

export default Mascot;
