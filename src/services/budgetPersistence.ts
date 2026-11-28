import { User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ExpenseCategory,
  ExpenseItem,
  IncomeCategory,
  PaymentMethod,
} from '../data/budgetData';
import { OperationType, db, handleFirestoreError } from '../firebase';

export interface UserBudgetProfile {
  uid: string;
  displayName: string;
  email?: string;
  monthlyBudget: number;
  budgetConfigured: boolean;
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserBudgetProfile | null) => void,
  onError: (err: Error) => void
) {
  const path = `users/${uid}`;
  const docRef = doc(db, 'users', uid);

  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      const data = snapshot.data();
      onData({
        uid: String(data.uid ?? uid),
        displayName: String(data.displayName ?? 'Usuario'),
        email: typeof data.email === 'string' ? data.email : undefined,
        monthlyBudget:
          typeof data.monthlyBudget === 'number' && Number.isFinite(data.monthlyBudget)
            ? data.monthlyBudget
            : 0,
        budgetConfigured: Boolean(data.budgetConfigured),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeUserMovements(
  uid: string,
  onData: (items: ExpenseItem[]) => void,
  onError: (err: Error) => void
) {
  const path = `users/${uid}/movements`;
  const q = query(collection(db, 'users', uid, 'movements'), where('uid', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ExpenseItem[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const type = d.type === 'income' ? 'income' : 'expense';
        return {
          id: String(d.id ?? docSnap.id),
          type,
          day: Number(d.day) || 1,
          dateISO: String(d.dateISO ?? '2026-11-27'),
          dateLabel: String(d.dateLabel ?? ''),
          shortDateLabel: String(d.shortDateLabel ?? ''),
          weekdayLabel: String(d.weekdayLabel ?? ''),
          description: String(d.description ?? ''),
          category: String(d.category ?? 'Alimentación') as ExpenseCategory | IncomeCategory,
          amount: Number(d.amount) || 0,
          createdAtLabel:
            typeof d.createdAtLabel === 'string' ? d.createdAtLabel : undefined,
          paymentMethod:
            typeof d.paymentMethod === 'string'
              ? (d.paymentMethod as PaymentMethod)
              : undefined,
          notes: typeof d.notes === 'string' ? d.notes : undefined,
          timestampMs: Number(d.timestampMs) || 0,
          isToday: String(d.dateISO) === '2026-11-27',
        };
      });

      items.sort((a, b) => {
        if (b.dateISO !== a.dateISO) return b.dateISO.localeCompare(a.dateISO);
        return (b.timestampMs ?? 0) - (a.timestampMs ?? 0);
      });

      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveInitialUserProfile(
  user: User,
  payload: { displayName: string; monthlyBudget: number },
  profileExists: boolean
): Promise<void> {
  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);
  const safeName = (payload.displayName.trim() || user.displayName || 'Usuario').slice(0, 60);
  const safeBudget = Math.max(0, Math.min(100_000_000_000, Math.round(payload.monthlyBudget)));
  const safeEmail = user.email ? user.email.trim().slice(0, 160) : undefined;

  try {
    if (profileExists) {
      await updateDoc(docRef, {
        displayName: safeName,
        monthlyBudget: safeBudget,
        budgetConfigured: true,
        ...(safeEmail ? { email: safeEmail } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        uid: user.uid,
        displayName: safeName,
        ...(safeEmail ? { email: safeEmail } : {}),
        monthlyBudget: safeBudget,
        budgetConfigured: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      profileExists ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function updateUserMonthlyBudget(
  uid: string,
  monthlyBudget: number
): Promise<void> {
  const path = `users/${uid}`;
  const safeBudget = Math.max(0, Math.min(100_000_000_000, Math.round(monthlyBudget)));

  try {
    await updateDoc(doc(db, 'users', uid), {
      monthlyBudget: safeBudget,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserDisplayName(
  uid: string,
  displayName: string
): Promise<void> {
  const path = `users/${uid}`;
  const safeName = displayName.trim().slice(0, 60);
  if (!safeName) return;

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: safeName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistUserMovement(
  uid: string,
  item: ExpenseItem
): Promise<void> {
  const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || `mov-${Date.now()}`;
  const path = `users/${uid}/movements/${safeId}`;

  const docData: Record<string, unknown> = {
    id: safeId,
    uid,
    type: item.type === 'income' ? 'income' : 'expense',
    day: Math.max(1, Math.min(31, Math.round(item.day || 1))),
    dateISO: /^\d{4}-\d{2}-\d{2}$/.test(item.dateISO) ? item.dateISO : '2026-11-27',
    dateLabel: (item.dateLabel || '27 nov. 2026').slice(0, 40),
    shortDateLabel: (item.shortDateLabel || '27 nov').slice(0, 24),
    weekdayLabel: (item.weekdayLabel || 'Vie').slice(0, 16),
    description: (item.description.trim() || 'Movimiento').slice(0, 120),
    category: String(item.category || 'Alimentación').slice(0, 60),
    amount: Math.max(1, Math.min(100_000_000_000, Math.round(item.amount))),
    timestampMs: item.timestampMs || Date.now(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (item.createdAtLabel) {
    docData.createdAtLabel = item.createdAtLabel.slice(0, 40);
  }
  if (item.paymentMethod) {
    docData.paymentMethod = item.paymentMethod.slice(0, 40);
  }
  if (item.notes) {
    docData.notes = item.notes.slice(0, 500);
  }

  try {
    await setDoc(doc(db, 'users', uid, 'movements', safeId), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
