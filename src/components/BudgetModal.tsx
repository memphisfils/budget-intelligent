import { useState, useEffect, FormEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Tag, CircleAlert } from 'lucide-react';
import { Budget, CATEGORIES, CategoryType } from '../types';

interface BudgetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (budget: Budget) => void;
  budgetToEdit?: Budget | null;
  existingBudgets: Budget[];
}

export default function BudgetModal({
  isOpen,
  onClose,
  onSave,
  budgetToEdit,
  existingBudgets,
}: BudgetModalProps) {
  const [category, setCategory] = useState<CategoryType>('Alimentation');
  const [limit, setLimit] = useState<number | ''>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (budgetToEdit) {
      setCategory(budgetToEdit.category as CategoryType);
      setLimit(budgetToEdit.limit);
      setError(null);
    } else {
      // Find a category that doesn't have a budget yet
      const usedCategories = existingBudgets.map(b => b.category);
      const availableCategory = CATEGORIES.find(c => c !== 'Revenu' && !usedCategories.includes(c));
      
      setCategory(availableCategory || 'Alimentation');
      setLimit('');
      setError(null);
    }
  }, [budgetToEdit, isOpen, existingBudgets]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (limit === '' || limit <= 0) {
      setError('Veuillez entrer un montant valide supérieur à 0.');
      return;
    }

    if (category === 'Revenu') {
      setError('Impossible de configurer un budget de dépenses pour la catégorie "Revenu".');
      return;
    }

    // If creating a new budget, make sure it doesn't already exist
    if (!budgetToEdit) {
      const alreadyExists = existingBudgets.some(b => b.category === category);
      if (alreadyExists) {
        setError(`Un budget existe déjà pour la catégorie "${category}". Modifiez-le plutôt.`);
        return;
      }
    }

    onSave({
      category,
      limit: Number(limit),
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div id="budget-modal-overlay" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 15 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 15 }}
            transition={{ type: 'spring', duration: 0.4 }}
            className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 overflow-hidden z-10"
          >
            {/* Header */}
            <div className="flex justify-between items-center pb-4 mb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 font-sans">
                {budgetToEdit ? 'Modifier le budget' : 'Définir un budget'}
              </h3>
              <button
                onClick={onClose}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Category Input */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Catégorie
                </label>
                <div className="relative">
                  <Tag className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 pointer-events-none" />
                  <select
                    value={category}
                    disabled={!!budgetToEdit}
                    onChange={(e) => setCategory(e.target.value as CategoryType)}
                    className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-950 focus:outline-none focus:border-blue-500 focus:bg-white transition-all text-sm appearance-none cursor-pointer disabled:opacity-60"
                  >
                    {CATEGORIES.filter(cat => cat !== 'Revenu').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Limit input */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                  Limite Mensuelle (€)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-medium text-sm">
                    €
                  </span>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    required
                    placeholder="ex. 200"
                    value={limit}
                    onChange={(e) => setLimit(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full pl-8 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-950 font-medium placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all text-sm"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 bg-rose-50 text-rose-800 text-xs rounded-lg border border-rose-100 flex items-start gap-2">
                  <CircleAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Action buttons */}
              <div className="flex gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-sm font-medium transition-all cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-medium transition-all shadow-md active:scale-[0.98] cursor-pointer"
                >
                  Confirmer
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
