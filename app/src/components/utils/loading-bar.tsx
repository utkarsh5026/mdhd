import Mascot from '@/components/shared/mascot/mascot';

export interface LoadingFallbackProps {
  message?: string;
}

/** Full-screen stand-in while a route's code or data arrives. */
export const LoadingFallback: React.FC<LoadingFallbackProps> = ({ message = 'Loading' }) => (
  <div
    role="status"
    className="flex h-dvh flex-col items-center justify-center gap-6 overflow-hidden bg-desk"
  >
    <Mascot className="w-12 animate-bounce" />
    <span className="text-xl font-bold">{message}</span>
  </div>
);
