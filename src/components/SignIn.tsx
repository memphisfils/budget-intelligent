import { useState } from 'react';
import { motion } from 'motion/react';
import { Wallet, ShieldCheck, Database, ArrowRight } from 'lucide-react';

interface SignInProps {
  onSignIn: () => Promise<void>;
  isLoading: boolean;
}

export default function SignIn({ onSignIn, isLoading }: SignInProps) {
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    try {
      setError(null);
      await onSignIn();
    } catch (err: any) {
      console.error(err);
      setError('Une erreur est survenue lors de la connexion. Veuillez réessayer.');
    }
  };

  return (
    <div id="signin-container" className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-12 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-100 p-8 sm:p-10"
      >
        <div className="flex flex-col items-center">
          {/* Logo */}
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/20 mb-6">
            <Wallet className="w-8 h-8 text-white" />
          </div>

          <h2 className="text-3xl font-bold tracking-tight text-slate-900 text-center font-sans">
            Budget & Dépenses
          </h2>
          <p className="mt-2 text-sm text-slate-500 text-center max-w-xs">
            Gérez vos finances personnelles de manière moderne, sécurisée et transparente.
          </p>
        </div>

        {/* Value Propositions */}
        <div className="mt-8 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
              <Database className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Synchronisation Google Sheets</h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Toutes vos transactions sont enregistrées directement dans votre propre feuille de calcul Google Sheets, vous garantissant un contrôle total de vos données.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-8 h-8 bg-emerald-50 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Confidentialité & Sécurité</h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Aucun serveur intermédiaire ne stocke vos données financières. Tout se passe entre votre navigateur et votre compte Google Drive sécurisé.
              </p>
            </div>
          </div>
        </div>

        {/* Info card about Sheets API and user permission */}
        <div className="mt-6 p-4 bg-amber-50 rounded-xl border border-amber-100 text-xs text-amber-800 leading-relaxed">
          <p>
            En vous connectant, l'application aura l'autorisation, <strong>avec votre accord</strong>, d'accéder à Google Drive et Google Sheets pour créer et modifier la feuille de calcul « <strong>Mon Budget & Dépenses</strong> ».
          </p>
        </div>

        {error && (
          <div className="mt-4 p-3 bg-rose-50 text-rose-800 text-xs rounded-lg border border-rose-100 text-center">
            {error}
          </div>
        )}

        {/* Sign in button */}
        <div className="mt-8">
          <button
            id="google-signin-btn"
            onClick={handleSignIn}
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-3 bg-slate-900 hover:bg-slate-800 text-white py-3.5 px-4 rounded-xl font-medium text-sm transition-all shadow-md active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed group cursor-pointer"
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="currentColor"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Se connecter avec Google</span>
                <ArrowRight className="w-4 h-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all ml-1" />
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
