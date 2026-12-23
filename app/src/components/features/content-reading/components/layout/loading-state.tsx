import Mascot from '@/components/shared/mascot/mascot';

/** Stands in for a document while it is fetched from storage. */
const LoadingState: React.FC = () => (
  <div role="status" className="flex h-full flex-col items-center justify-center gap-5">
    <Mascot className="w-12" />
    <p className="text-lg font-bold">Opening the book</p>
  </div>
);

export default LoadingState;
