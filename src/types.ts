export interface Transaction {
  id: string;
  date: string;
  description: string;
  category: string;
  amount: number;
  type: 'expense' | 'income';
}

export interface Budget {
  category: string;
  limit: number;
}

export interface SpreadsheetInfo {
  id: string;
  name: string;
}

export type CategoryType = 
  | 'Alimentation'
  | 'Logement'
  | 'Transport'
  | 'Loisirs'
  | 'Santé'
  | 'Éducation'
  | 'Shopping'
  | 'Revenu'
  | 'Autre';

export const CATEGORIES: CategoryType[] = [
  'Alimentation',
  'Logement',
  'Transport',
  'Loisirs',
  'Santé',
  'Éducation',
  'Shopping',
  'Revenu',
  'Autre'
];

export const CATEGORY_COLORS: Record<CategoryType, string> = {
  'Alimentation': '#f59e0b', // Amber
  'Logement': '#3b82f6', // Blue
  'Transport': '#8b5cf6', // Violet
  'Loisirs': '#ec4899', // Pink
  'Santé': '#10b981', // Emerald
  'Éducation': '#06b6d4', // Cyan
  'Shopping': '#f43f5e', // Rose
  'Revenu': '#22c55e', // Green
  'Autre': '#6b7280' // Gray
};
