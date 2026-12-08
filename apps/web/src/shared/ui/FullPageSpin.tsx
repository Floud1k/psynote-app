import type { ReactNode } from 'react';

import { Spinner } from './feedback.js';

export function FullPageSpin(): ReactNode {
  return (
    <div className="bg-field grid min-h-dvh place-items-center" aria-busy>
      <Spinner className="size-6" />
    </div>
  );
}
