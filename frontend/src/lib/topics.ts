import { Building2, CalendarRange, Landmark, Megaphone, Scale, Vote } from '@lucide/vue';
import type { TopicIcon } from '../data/catalog';

export const topicIcons: Record<TopicIcon, typeof Landmark> = {
  landmark: Landmark,
  vote: Vote,
  building: Building2,
  scale: Scale,
  calendar: CalendarRange,
  megaphone: Megaphone,
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
/** Numeral romano para numerar módulos y apartados (1 → I). */
export const roman = (n: number) => ROMAN[n - 1] ?? String(n);
