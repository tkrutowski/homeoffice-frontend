import type { EnsureInstanceRunningPhase } from '@/composables/useEc2Control';

/** Faza startu serwera (EC2) pokazywana przez `ServerStartProgress`; `logging_in` tylko na stronie logowania. */
export type ServerStartPhase = EnsureInstanceRunningPhase | 'logging_in';
