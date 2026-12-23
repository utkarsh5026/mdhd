import * as SliderPrimitive from '@radix-ui/react-slider';
import * as React from 'react';
import { useState } from 'react';

import { cn } from '@/lib/utils';

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  onValueChange,
  onValueCommit,
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root>) {
  const controlled = value !== undefined;
  const initialRef = React.useRef(
    Array.isArray(value) ? value : Array.isArray(defaultValue) ? defaultValue : [min, max]
  );

  const [localValue, setLocalValue] = useState<number[]>(initialRef.current);
  const [prevValue, setPrevValue] = useState(value);
  const dragging = React.useRef(false);

  // Sync external value changes during render (avoids a double-render from useEffect)
  if (controlled && Array.isArray(value) && !dragging.current && value !== prevValue) {
    setPrevValue(value);
    setLocalValue(value);
  }

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      defaultValue={controlled ? undefined : defaultValue}
      value={controlled ? localValue : undefined}
      min={min}
      max={max}
      className={cn(
        'relative flex w-full touch-none items-center select-none data-disabled:opacity-50 data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-44 data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col',
        className
      )}
      onValueChange={(v) => {
        dragging.current = true;
        setLocalValue(v);
        onValueChange?.(v);
      }}
      onValueCommit={(v) => {
        dragging.current = false;
        onValueCommit?.(v);
      }}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className={cn(
          'bg-muted relative grow overflow-hidden rounded-full data-[orientation=horizontal]:h-3 border-2 border-line data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-1.5'
        )}
      >
        <SliderPrimitive.Range
          data-slot="slider-range"
          className={cn(
            'bg-primary absolute data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full'
          )}
        />
      </SliderPrimitive.Track>
      {Array.from({ length: (controlled ? localValue : initialRef.current).length }, (_, index) => (
        <SliderPrimitive.Thumb
          data-slot="slider-thumb"
          key={index}
          className="border-line bg-cyan ring-ring/50 block size-6 sm:size-4 shrink-0 rounded-full border-3 transition-[color,box-shadow] hover:ring-4 focus-visible:ring-4 focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-50"
        />
      ))}
    </SliderPrimitive.Root>
  );
}

export { Slider };
