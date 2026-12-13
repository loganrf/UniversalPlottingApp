/** Small re-exports and checks for form fields. */
export { formatDirection, parseDirection, parsePositive } from '../core/geo';
import { isValidTime } from '../core/plot';

export const isValidTimeText = (t: string): boolean => isValidTime(t.trim());
