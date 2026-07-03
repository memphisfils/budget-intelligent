import { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { 
  initAuth, 
  googleSignIn, 
  logout, 
  findSpreadsheet, 
  createSpreadsheet, 
  loadTransactions, 
  loadBudgets, 
  saveTransactions, 
  saveBudgets,
  getAccessToken
} from './lib/googleSheets';
import { Transaction, Budget } from './types';
import SignIn from './components/SignIn';
import Dashboard from './components/Dashboard';
import TransactionModal from './components/TransactionModal';
import BudgetModal from './components/BudgetModal';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const [spreadsheetId, setSpreadsheetId] = useState<string>('');
  const [appError, setAppError] = useState<string | null>(null);

  // App data
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);

  // Modals state
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [transactionToEdit, setTransactionToEdit] = useState<Transaction | null>(null);
  
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [budgetToEdit, setBudgetToEdit] = useState<Budget | null>(null);

  // 1. Initial Authentication state check
  useEffect(() => {
    const unsubscribe = initAuth(
      async (firebaseUser, token) => {
        setUser(firebaseUser);
        setNeedsAuth(false);
        setIsLoading(true);
        try {
          await initializeSpreadsheetAndLoad();
        } catch (err: any) {
          console.error(err);
          setAppError('Impossible de synchroniser avec Google Sheets. Veuillez vous reconnecter.');
          setNeedsAuth(true);
        } finally {
          setIsLoading(false);
        }
      },
      () => {
        setUser(null);
        setNeedsAuth(true);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // 2. Discover or create Google Sheet, then load data
  const initializeSpreadsheetAndLoad = async (forcedId?: string) => {
    setIsSyncing(true);
    setAppError(null);
    try {
      let sheetId = forcedId;
      
      // Try local storage cache first
      if (!sheetId) {
        const cached = localStorage.getItem('budget_spreadsheet_info');
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            sheetId = parsed.id;
          } catch (e) {
            localStorage.removeItem('budget_spreadsheet_info');
          }
        }
      }

      // If no cache, search Google Drive
      if (!sheetId) {
        const found = await findSpreadsheet();
        if (found) {
          sheetId = found.id;
          localStorage.setItem('budget_spreadsheet_info', JSON.stringify(found));
        } else {
          // Create a new spreadsheet
          const created = await createSpreadsheet();
          sheetId = created.id;
          localStorage.setItem('budget_spreadsheet_info', JSON.stringify(created));
        }
      }

      setSpreadsheetId(sheetId);

      // Load data from Sheets
      const [loadedTransactions, loadedBudgets] = await Promise.all([
        loadTransactions(sheetId),
        loadBudgets(sheetId),
      ]);

      setTransactions(loadedTransactions);
      setBudgets(loadedBudgets);
      setLastSynced(new Date());
    } catch (err: any) {
      console.error('Spreadsheet initialization error:', err);
      throw err;
    } finally {
      setIsSyncing(false);
    }
  };

  // 3. User manually clicks Google Login
  const handleSignIn = async () => {
    setIsLoading(true);
    setAppError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setNeedsAuth(false);
        await initializeSpreadsheetAndLoad();
      }
    } catch (err: any) {
      console.error('Sign-in failed:', err);
      setAppError('La connexion a échoué. Veuillez autoriser l\'accès à Google Drive et Sheets.');
      setNeedsAuth(true);
    } finally {
      setIsLoading(false);
    }
  };

  // 4. User signs out
  const handleSignOut = async () => {
    setIsLoading(true);
    try {
      await logout();
      setUser(null);
      setNeedsAuth(true);
      setTransactions([]);
      setBudgets([]);
      setSpreadsheetId('');
      setLastSynced(null);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  // 5. Manual refresh click
  const handleSync = async () => {
    if (!spreadsheetId) return;
    setIsSyncing(true);
    setAppError(null);
    try {
      const [loadedTransactions, loadedBudgets] = await Promise.all([
        loadTransactions(spreadsheetId),
        loadBudgets(spreadsheetId),
      ]);
      setTransactions(loadedTransactions);
      setBudgets(loadedBudgets);
      setLastSynced(new Date());
    } catch (err) {
      console.error(err);
      setAppError('La synchronisation a échoué. Veuillez actualiser la page ou vous reconnecter.');
    } finally {
      setIsSyncing(false);
    }
  };

  // 6. Save (Add/Edit) a Transaction
  const handleSaveTransaction = async (formData: Omit<Transaction, 'id'> & { id?: string }) => {
    if (!spreadsheetId) return;
    
    // Optimistic UI Update
    const previousTransactions = [...transactions];
    let updated: Transaction[];

    if (formData.id) {
      // Edit
      updated = transactions.map((t) => 
        t.id === formData.id 
          ? { ...t, ...formData, id: formData.id } 
          : t
      );
    } else {
      // Add
      const newTransaction: Transaction = {
        ...formData,
        id: `t_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      };
      updated = [newTransaction, ...transactions];
    }

    setTransactions(updated);
    setIsSyncing(true);

    try {
      await saveTransactions(spreadsheetId, updated);
      setLastSynced(new Date());
    } catch (err) {
      console.error('Error saving transaction:', err);
      // Revert on failure
      setTransactions(previousTransactions);
      setAppError('Échec de la sauvegarde dans Google Sheets. Rétablissement des données locales.');
    } finally {
      setIsSyncing(false);
    }
  };

  // 7. Delete a Transaction
  const handleDeleteTransaction = async (id: string) => {
    if (!spreadsheetId) return;

    // MANDATORY USER CONFIRMATION before mutative operations
    const confirmed = window.confirm('Êtes-vous sûr de vouloir supprimer définitivement cette transaction de votre Google Sheet ?');
    if (!confirmed) return;

    const previousTransactions = [...transactions];
    const updated = transactions.filter((t) => t.id !== id);

    setTransactions(updated);
    setIsSyncing(true);

    try {
      await saveTransactions(spreadsheetId, updated);
      setLastSynced(new Date());
    } catch (err) {
      console.error('Error deleting transaction:', err);
      setTransactions(previousTransactions);
      setAppError('Échec de la suppression dans Google Sheets.');
    } finally {
      setIsSyncing(false);
    }
  };

  // 8. Save (Add/Edit) a Budget
  const handleSaveBudget = async (budgetData: Budget) => {
    if (!spreadsheetId) return;

    const previousBudgets = [...budgets];
    const index = budgets.findIndex((b) => b.category === budgetData.category);
    let updated: Budget[];

    if (index >= 0) {
      // Edit existing budget limit
      const confirmed = window.confirm(`Voulez-vous modifier le budget mensuel pour "${budgetData.category}" à ${budgetData.limit} € ?`);
      if (!confirmed) return;
      
      updated = budgets.map((b) => 
        b.category === budgetData.category ? budgetData : b
      );
    } else {
      // Add new
      updated = [...budgets, budgetData];
    }

    setBudgets(updated);
    setIsSyncing(true);

    try {
      await saveBudgets(spreadsheetId, updated);
      setLastSynced(new Date());
    } catch (err) {
      console.error('Error saving budget:', err);
      setBudgets(previousBudgets);
      setAppError('Échec de l\'enregistrement du budget dans Google Sheets.');
    } finally {
      setIsSyncing(false);
    }
  };

  // 9. Delete a Budget category
  const handleDeleteBudget = async (category: string) => {
    if (!spreadsheetId) return;

    const confirmed = window.confirm(`Êtes-vous sûr de vouloir supprimer le budget mensuel de la catégorie "${category}" ?`);
    if (!confirmed) return;

    const previousBudgets = [...budgets];
    const updated = budgets.filter((b) => b.category !== category);

    setBudgets(updated);
    setIsSyncing(true);

    try {
      await saveBudgets(spreadsheetId, updated);
      setLastSynced(new Date());
    } catch (err) {
      console.error('Error deleting budget:', err);
      setBudgets(previousBudgets);
      setAppError('Échec de la suppression du budget.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Render initial Loading spinner
  if (isLoading) {
    return (
      <div id="loading-screen" className="min-h-screen bg-slate-50 flex flex-col justify-center items-center gap-3">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        <span className="text-xs font-semibold text-slate-500 font-sans">
          Chargement de votre espace financier...
        </span>
      </div>
    );
  }

  // Render Auth screen if not logged in
  if (needsAuth || !user) {
    return <SignIn onSignIn={handleSignIn} isLoading={isLoading} />;
  }

  return (
    <div id="app-root-container">
      {/* Toast Alert for Errors */}
      <AnimatePresence>
        {appError && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-md w-full px-4"
          >
            <div className="bg-rose-50 border border-rose-150 rounded-xl p-4 shadow-xl flex gap-3 text-rose-800">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
              <div className="flex-1 text-xs font-semibold">
                <p>{appError}</p>
                <button 
                  onClick={() => setAppError(null)}
                  className="mt-2 text-[10px] font-bold underline hover:text-rose-900 cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Dashboard view */}
      <Dashboard
        user={user}
        spreadsheetId={spreadsheetId}
        transactions={transactions}
        budgets={budgets}
        isSyncing={isSyncing}
        lastSynced={lastSynced}
        onSignOut={handleSignOut}
        onSync={handleSync}
        onAddTransactionClick={() => {
          setTransactionToEdit(null);
          setIsTransactionModalOpen(true);
        }}
        onEditTransactionClick={(t) => {
          setTransactionToEdit(t);
          setIsTransactionModalOpen(true);
        }}
        onDeleteTransaction={handleDeleteTransaction}
        onAddBudgetClick={() => {
          setBudgetToEdit(null);
          setIsBudgetModalOpen(true);
        }}
        onEditBudgetClick={(b) => {
          setBudgetToEdit(b);
          setIsBudgetModalOpen(true);
        }}
        onDeleteBudget={handleDeleteBudget}
      />

      {/* Transaction Modal Popup */}
      <TransactionModal
        isOpen={isTransactionModalOpen}
        onClose={() => setIsTransactionModalOpen(false)}
        onSave={handleSaveTransaction}
        transactionToEdit={transactionToEdit}
      />

      {/* Budget Modal Popup */}
      <BudgetModal
        isOpen={isBudgetModalOpen}
        onClose={() => setIsBudgetModalOpen(false)}
        onSave={handleSaveBudget}
        budgetToEdit={budgetToEdit}
        existingBudgets={budgets}
      />
    </div>
  );
}
