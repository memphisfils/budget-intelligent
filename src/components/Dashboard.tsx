import { useState } from 'react';
import { motion } from 'motion/react';
import { 
  Plus, 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  PiggyBank, 
  ExternalLink, 
  LogOut, 
  RefreshCw,
  Sliders,
  Trash2,
  CalendarDays
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend 
} from 'recharts';
import { User } from 'firebase/auth';
import { Transaction, Budget, CATEGORIES, CategoryType, CATEGORY_COLORS } from '../types';
import TransactionsList from './TransactionsList';

interface DashboardProps {
  user: User;
  spreadsheetId: string;
  transactions: Transaction[];
  budgets: Budget[];
  isSyncing: boolean;
  lastSynced: Date | null;
  onSignOut: () => void;
  onSync: () => void;
  onAddTransactionClick: () => void;
  onEditTransactionClick: (t: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  onAddBudgetClick: () => void;
  onEditBudgetClick: (b: Budget) => void;
  onDeleteBudget: (category: string) => void;
}

export default function Dashboard({
  user,
  spreadsheetId,
  transactions,
  budgets,
  isSyncing,
  lastSynced,
  onSignOut,
  onSync,
  onAddTransactionClick,
  onEditTransactionClick,
  onDeleteTransaction,
  onAddBudgetClick,
  onEditBudgetClick,
  onDeleteBudget,
}: DashboardProps) {
  // Calculations
  const incomeTransactions = transactions.filter((t) => t.type === 'income');
  const expenseTransactions = transactions.filter((t) => t.type === 'expense');

  const totalIncome = incomeTransactions.reduce((acc, t) => acc + t.amount, 0);
  const totalExpense = expenseTransactions.reduce((acc, t) => acc + t.amount, 0);
  const netBalance = totalIncome - totalExpense;

  const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0;

  // Chart data 1: Expense breakdown by category
  const expenseByCategory = expenseTransactions.reduce<Record<string, number>>((acc, t) => {
    acc[t.category] = (acc[t.category] || 0) + t.amount;
    return acc;
  }, {});

  const pieChartData = Object.keys(expenseByCategory).map((cat) => ({
    name: cat,
    value: expenseByCategory[cat],
  }));

  // Chart data 2: Cashflow over last 6 months (or aggregate by month)
  // Get all unique months from transactions in YYYY-MM format
  const monthlyDataMap = transactions.reduce<Record<string, { month: string; income: number; expense: number }>>((acc, t) => {
    if (!t.date) return acc;
    const monthKey = t.date.substring(0, 7); // "YYYY-MM"
    if (!acc[monthKey]) {
      // Format as "MMM YY" (e.g., "Janv. 26")
      const dateObj = new Date(t.date);
      const label = dateObj.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
      acc[monthKey] = { month: label, income: 0, expense: 0 };
    }
    if (t.type === 'income') {
      acc[monthKey].income += t.amount;
    } else {
      acc[monthKey].expense += t.amount;
    }
    return acc;
  }, {});

  const barChartData = Object.keys(monthlyDataMap)
    .sort() // Sort chronologically
    .slice(-6) // Keep last 6 months
    .map((key) => monthlyDataMap[key]);

  // Compute actual spent per budget category
  const budgetSpent = budgets.map((b) => {
    const spent = expenseTransactions
      .filter((t) => t.category === b.category)
      .reduce((acc, t) => acc + t.amount, 0);
    const progress = b.limit > 0 ? (spent / b.limit) * 100 : 0;
    return {
      ...b,
      spent,
      progress,
    };
  });

  return (
    <div id="dashboard-wrapper" className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-md shadow-blue-500/10">
              <DollarSign className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-md font-bold text-slate-900 tracking-tight leading-none">Mon Budget</h1>
              <span className="text-[10px] font-medium text-slate-500">Synchro Sheets actif</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Sync indicator */}
            <div className="hidden sm:flex flex-col items-end text-right">
              <div className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${isSyncing ? 'bg-blue-500 animate-pulse' : 'bg-emerald-500'}`} />
                <span className="text-xs font-semibold text-slate-700">
                  {isSyncing ? 'Synchronisation...' : 'En ligne'}
                </span>
              </div>
              {lastSynced && (
                <span className="text-[10px] text-slate-400 mt-0.5">
                  Màj à {lastSynced.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              )}
            </div>

            <button
              onClick={onSync}
              disabled={isSyncing}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-all cursor-pointer disabled:opacity-40"
              title="Actualiser les données"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            </button>

            <a
              href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}`}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 text-emerald-800 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Ouvrir dans Google Sheets</span>
            </a>

            {/* Profile */}
            <div className="flex items-center gap-2.5 pl-4 border-l border-slate-100">
              {user.photoURL ? (
                <img referrerPolicy="no-referrer" src={user.photoURL} alt={user.displayName || 'Avatar'} className="w-8 h-8 rounded-full border border-slate-200" />
              ) : (
                <div className="w-8 h-8 bg-slate-200 rounded-full flex items-center justify-center font-bold text-slate-700 text-sm">
                  {user.displayName?.charAt(0) || user.email?.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="hidden md:block">
                <p className="text-xs font-bold text-slate-900 leading-none">{user.displayName || 'Utilisateur'}</p>
                <p className="text-[10px] text-slate-400 mt-0.5 max-w-[140px] truncate">{user.email}</p>
              </div>
              <button
                onClick={onSignOut}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer"
                title="Se déconnecter"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Scrollable Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* Action sheets link for mobile only */}
        <div className="block sm:hidden">
          <a
            href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}`}
            target="_blank"
            rel="noreferrer"
            className="w-full flex items-center justify-center gap-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 text-emerald-800 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Ouvrir dans Google Sheets</span>
          </a>
        </div>

        {/* Quick Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Balance */}
          <motion.div
            whileHover={{ y: -2 }}
            className="bg-white p-5 rounded-2xl shadow-xs border border-slate-100 flex items-center justify-between"
          >
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Solde Total</span>
              <p className={`text-2xl font-bold tabular-nums ${netBalance >= 0 ? 'text-slate-900' : 'text-rose-600'}`}>
                {netBalance.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €
              </p>
            </div>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
              netBalance >= 0 ? 'bg-blue-50 text-blue-600' : 'bg-rose-50 text-rose-600'
            }`}>
              <PiggyBank className="w-6 h-6" />
            </div>
          </motion.div>

          {/* Card 2: Income */}
          <motion.div
            whileHover={{ y: -2 }}
            className="bg-white p-5 rounded-2xl shadow-xs border border-slate-100 flex items-center justify-between"
          >
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Revenus</span>
              <p className="text-2xl font-bold text-emerald-600 tabular-nums">
                + {totalIncome.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-6 h-6" />
            </div>
          </motion.div>

          {/* Card 3: Expenses */}
          <motion.div
            whileHover={{ y: -2 }}
            className="bg-white p-5 rounded-2xl shadow-xs border border-slate-100 flex items-center justify-between"
          >
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Dépenses</span>
              <p className="text-2xl font-bold text-rose-600 tabular-nums">
                - {totalExpense.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} €
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <TrendingDown className="w-6 h-6" />
            </div>
          </motion.div>

          {/* Card 4: Savings Rate */}
          <motion.div
            whileHover={{ y: -2 }}
            className="bg-white p-5 rounded-2xl shadow-xs border border-slate-100 flex items-center justify-between"
          >
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Taux d'Épargne</span>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {savingsRate.toFixed(1)} %
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
              <CalendarDays className="w-6 h-6" />
            </div>
          </motion.div>
        </div>

        {/* Graph Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Cashflow Trends */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 lg:col-span-8 flex flex-col h-[350px]">
            <h3 className="text-lg font-bold text-slate-900 mb-4 font-sans">Évolution Mensuelle</h3>
            <div className="flex-1 w-full text-xs">
              {barChartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-400">
                  En attente de transactions pour générer le graphique...
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip 
                      formatter={(value: number) => [`${value.toFixed(2)} €`]} 
                      contentStyle={{ background: '#0f172a', border: 'none', borderRadius: '12px', color: '#fff' }}
                    />
                    <Legend iconType="circle" wrapperStyle={{ paddingTop: '10px' }} />
                    <Bar dataKey="income" name="Revenus" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expense" name="Dépenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Expense Breakdown */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 lg:col-span-4 flex flex-col h-[350px]">
            <h3 className="text-lg font-bold text-slate-900 mb-4 font-sans">Répartition des Dépenses</h3>
            <div className="flex-1 w-full text-xs relative">
              {pieChartData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-400">
                  Aucune dépense enregistrée.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={85}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {pieChartData.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={CATEGORY_COLORS[entry.name as CategoryType] || '#94a3b8'} 
                        />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value: number) => [`${value.toLocaleString('fr-FR')} €`]}
                      contentStyle={{ background: '#0f172a', border: 'none', borderRadius: '12px', color: '#fff' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            {/* Simple Legend below */}
            <div className="flex flex-wrap gap-2 justify-center mt-2 overflow-y-auto max-h-[70px] pr-1">
              {pieChartData.map((item) => (
                <span key={item.name} className="inline-flex items-center gap-1.5 text-[10px] text-slate-600 font-medium">
                  <span 
                    className="w-2 h-2 rounded-full" 
                    style={{ backgroundColor: CATEGORY_COLORS[item.name as CategoryType] || '#94a3b8' }} 
                  />
                  {item.name}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Floating Add Transaction CTA and Budget Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column: Transactions List */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900 font-sans">Opérations</h2>
              <button
                onClick={onAddTransactionClick}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded-xl font-semibold text-xs shadow-md shadow-blue-500/10 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nouvelle opération</span>
              </button>
            </div>
            
            <TransactionsList 
              transactions={transactions}
              onEdit={onEditTransactionClick}
              onDelete={onDeleteTransaction}
            />
          </div>

          {/* Right Column: Monthly Budgets Tracking */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900 font-sans">Budgets Mensuels</h2>
              <button
                onClick={onAddBudgetClick}
                className="flex items-center gap-1.5 text-blue-600 hover:text-blue-700 font-semibold text-xs transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Définir</span>
              </button>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 space-y-5">
              {budgetSpent.length === 0 ? (
                <div className="text-center py-10">
                  <Sliders className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-500">Aucun budget défini</p>
                  <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                    Configurez des limites de dépenses mensuelles par catégorie pour suivre vos progrès en temps réel.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {budgetSpent.map((budget) => {
                    const isExceeded = budget.progress > 100;
                    const isWarning = budget.progress > 80 && budget.progress <= 100;
                    
                    let progressColor = 'bg-blue-500';
                    if (isExceeded) progressColor = 'bg-rose-500';
                    else if (isWarning) progressColor = 'bg-amber-500';

                    return (
                      <div key={budget.category} className="space-y-1.5 group">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-semibold text-slate-800 flex items-center gap-2">
                            <span 
                              className="w-2.5 h-2.5 rounded-full" 
                              style={{ backgroundColor: CATEGORY_COLORS[budget.category as CategoryType] }} 
                            />
                            {budget.category}
                          </span>
                          <span className="text-slate-400 font-medium font-mono text-[11px]">
                            <span className="font-bold text-slate-700">
                              {budget.spent.toLocaleString('fr-FR')} €
                            </span>{' '}
                            / {budget.limit.toLocaleString('fr-FR')} €
                          </span>
                        </div>

                        {/* Progress Bar container */}
                        <div className="relative">
                          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(budget.progress, 100)}%` }}
                              transition={{ duration: 0.8, ease: 'easeOut' }}
                              className={`h-full rounded-full ${progressColor}`}
                            />
                          </div>
                        </div>

                        {/* Budget status & Edit/Delete controls */}
                        <div className="flex justify-between items-center text-[10px]">
                          {isExceeded ? (
                            <span className="text-rose-600 font-medium">
                              Dépassement de {(budget.spent - budget.limit).toLocaleString('fr-FR')} € !
                            </span>
                          ) : (
                            <span className="text-slate-400 font-medium">
                              Reste {(budget.limit - budget.spent).toLocaleString('fr-FR')} €
                            </span>
                          )}

                          {/* Quick action buttons on hover */}
                          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => onEditBudgetClick(budget)}
                              className="text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                            >
                              Modifier
                            </button>
                            <span className="text-slate-200">|</span>
                            <button
                              onClick={() => onDeleteBudget(budget.category)}
                              className="text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

        </div>

      </main>
    </div>
  );
}
