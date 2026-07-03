import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { Transaction, Budget, SpreadsheetInfo } from '../types';

// Initialize Firebase App
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/spreadsheets');
provider.addScope('https://www.googleapis.com/auth/drive.file');

let isSigningIn = false;
let cachedAccessToken: string | null = null;

// Initialize auth state listener
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        // Try to get token if auth listener fires but cache is empty (usually handled via popup directly)
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Handle Google Sign In
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get access token from Firebase Auth');
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Sign in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
  localStorage.removeItem('budget_spreadsheet_info');
};

// Drive and Sheets API Helpers
const callGoogleApi = async (url: string, options: RequestInit = {}): Promise<any> => {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Non authentifié ou jeton d\'accès expiré.');
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error(`Google API Error for URL ${url}:`, errorText);
    throw new Error(`Erreur API Google: ${response.statusText}`);
  }

  return response.status === 204 ? null : response.json();
};

// 1. Search for existing spreadsheet "Mon Budget & Dépenses"
export const findSpreadsheet = async (): Promise<SpreadsheetInfo | null> => {
  const query = encodeURIComponent("name = 'Mon Budget & Dépenses' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false");
  const url = `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)`;
  
  try {
    const data = await callGoogleApi(url);
    if (data.files && data.files.length > 0) {
      return {
        id: data.files[0].id,
        name: data.files[0].name,
      };
    }
    return null;
  } catch (error) {
    console.error('Error finding spreadsheet:', error);
    return null;
  }
};

// 2. Create the spreadsheet with tables formatted beautifully
export const createSpreadsheet = async (): Promise<SpreadsheetInfo> => {
  const url = 'https://sheets.googleapis.com/v4/spreadsheets';
  const body = {
    properties: {
      title: 'Mon Budget & Dépenses',
    },
    sheets: [
      {
        properties: {
          title: 'Transactions',
          gridProperties: {
            frozenRowCount: 1,
          }
        },
      },
      {
        properties: {
          title: 'Budgets',
          gridProperties: {
            frozenRowCount: 1,
          }
        },
      },
    ],
  };

  const spreadsheet = await callGoogleApi(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  const spreadsheetId = spreadsheet.spreadsheetId;

  // Set headers
  const batchUpdateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`;
  const headersBody = {
    valueInputOption: 'RAW',
    data: [
      {
        range: 'Transactions!A1:F1',
        values: [['ID', 'Date', 'Description', 'Catégorie', 'Montant', 'Type']],
      },
      {
        range: 'Budgets!A1:B1',
        values: [['Catégorie', 'Limite']],
      },
    ],
  };

  await callGoogleApi(batchUpdateUrl, {
    method: 'POST',
    body: JSON.stringify(headersBody),
  });

  // Setup basic formatting like currency or background colors for headers can be added if desired, 
  // but a simple table allows user to customize in Sheets easily!
  
  return {
    id: spreadsheetId,
    name: 'Mon Budget & Dépenses',
  };
};

// 3. Load Transactions
export const loadTransactions = async (spreadsheetId: string): Promise<Transaction[]> => {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Transactions!A2:F2000`;
  
  try {
    const data = await callGoogleApi(url);
    if (!data.values || data.values.length === 0) {
      return [];
    }

    return data.values.map((row: any[]): Transaction => {
      return {
        id: row[0] || '',
        date: row[1] || '',
        description: row[2] || '',
        category: row[3] || 'Autre',
        amount: parseFloat(row[4]) || 0,
        type: (row[5] as 'expense' | 'income') || 'expense',
      };
    });
  } catch (error) {
    console.error('Error loading transactions:', error);
    return [];
  }
};

// 4. Load Budgets
export const loadBudgets = async (spreadsheetId: string): Promise<Budget[]> => {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Budgets!A2:B100`;
  
  try {
    const data = await callGoogleApi(url);
    if (!data.values || data.values.length === 0) {
      return [];
    }

    return data.values.map((row: any[]): Budget => {
      return {
        category: row[0] || 'Autre',
        limit: parseFloat(row[1]) || 0,
      };
    });
  } catch (error) {
    console.error('Error loading budgets:', error);
    return [];
  }
};

// 5. Save all Transactions (Overwrites)
export const saveTransactions = async (spreadsheetId: string, transactions: Transaction[]): Promise<void> => {
  // Clear first
  const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Transactions!A2:F2000:clear`;
  await callGoogleApi(clearUrl, { method: 'POST' });

  if (transactions.length === 0) return;

  // Write values
  const writeUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Transactions!A2?valueInputOption=USER_ENTERED`;
  const body = {
    values: transactions.map(t => [t.id, t.date, t.description, t.category, t.amount, t.type]),
  };

  await callGoogleApi(writeUrl, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
};

// 6. Save all Budgets (Overwrites)
export const saveBudgets = async (spreadsheetId: string, budgets: Budget[]): Promise<void> => {
  // Clear first
  const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Budgets!A2:B100:clear`;
  await callGoogleApi(clearUrl, { method: 'POST' });

  if (budgets.length === 0) return;

  // Write values
  const writeUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Budgets!A2?valueInputOption=USER_ENTERED`;
  const body = {
    values: budgets.map(b => [b.category, b.limit]),
  };

  await callGoogleApi(writeUrl, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
};
