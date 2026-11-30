import { Home, Car, User, Wrench, type LucideIcon } from 'lucide-react';
import type { ItemCategory } from '../types';

export const categoryOrder: ItemCategory[] = ['home', 'car', 'person', 'other'];

export const categoryInfo: Record<ItemCategory, { label: string; icon: LucideIcon; tile: string }> = {
  home: { label: 'Home', icon: Home, tile: 'bg-blue-50 text-blue-600' },
  car: { label: 'Vehicle', icon: Car, tile: 'bg-purple-50 text-purple-600' },
  person: { label: 'Person', icon: User, tile: 'bg-emerald-50 text-emerald-600' },
  other: { label: 'Other', icon: Wrench, tile: 'bg-gray-100 text-gray-600' },
};
