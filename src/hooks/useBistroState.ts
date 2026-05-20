import { useState, useEffect } from 'react';
import { 
  collection, 
  onSnapshot, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  getDoc,
  query, 
  orderBy, 
  where,
  writeBatch
} from 'firebase/firestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType, auth } from '../lib/firebase';
import { Table, Bill, MenuItem, OrderItem, Category, CustomizationOption, Settings } from '../types';
import { TABLES_COUNT, INITIAL_MENU, CURRENCY_SYMBOL, UPI_ID } from '../constants';

export function useBistroState() {
  const [tables, setTables] = useState<Table[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);

  const [customerTableId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('table') || null;
  });

  const [ownerId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const owner = params.get('owner');
    if (owner) {
      localStorage.setItem('last_owner_id', owner);
    }
    return owner || localStorage.getItem('last_owner_id') || null;
  });

  const [activeTableId, setActiveTableId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('table') || null;
  });

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  // Listeners
  useEffect(() => {
    const targetUid = user?.uid || ownerId;
    if (!targetUid) {
      setTables([]);
      setBills([]);
      setMenu([]);
      setCategories([]);
      return;
    }

    const userUid = targetUid;

    // Tables
    const unsubTables = onSnapshot(collection(db, 'users', userUid, 'tables'), (snap) => {
      setIsSyncing(snap.metadata.hasPendingWrites);
      const data = snap.docs.map(d => d.data() as Table);
      
      // Ensure unique IDs
      const uniqueTables = Array.from(new Map(data.map(t => [t.id, t])).values());

      if (data.length === 0) {
        // Initial seed if empty and the current user is the owner
        if (user && user.uid === userUid) {
          const batch = writeBatch(db);
          const initialTables = Array.from({ length: TABLES_COUNT }, (_, i) => ({
            id: `table-${i + 1}`,
            label: `${i + 1}`,
            status: 'available',
          } as Table));
          initialTables.forEach(t => batch.set(doc(db, 'users', userUid, 'tables', t.id), t));
          batch.commit().catch(e => handleFirestoreError(e, OperationType.WRITE, `users/${userUid}/tables`));
        }
      } else {
        setTables(uniqueTables.sort((a, b) => {
          const numA = parseInt(a.label);
          const numB = parseInt(b.label);
          return numA - numB;
        }));
      }
    }, (err) => handleFirestoreError(err, OperationType.LIST, `users/${userUid}/tables`));

    // Menu
    const unsubMenu = onSnapshot(collection(db, 'users', userUid, 'menu'), (snap) => {
      setIsSyncing(prev => prev || snap.metadata.hasPendingWrites);
      const data = snap.docs.map(d => d.data() as MenuItem);
      // Ensure unique IDs
      const uniqueMenu = Array.from(new Map(data.map(m => [m.id, m])).values());
      
      if (data.length === 0) {
        if (user && user.uid === userUid) {
          const batch = writeBatch(db);
          INITIAL_MENU.forEach(m => batch.set(doc(db, 'users', userUid, 'menu', m.id), m));
          batch.commit().catch(e => handleFirestoreError(e, OperationType.WRITE, `users/${userUid}/menu`));
        }
      } else {
        setMenu(uniqueMenu);
      }
    }, (err) => handleFirestoreError(err, OperationType.LIST, `users/${userUid}/menu`));

    // Categories
    const unsubCats = onSnapshot(collection(db, 'users', userUid, 'categories'), (snap) => {
      setIsSyncing(prev => prev || snap.metadata.hasPendingWrites);
      const rawNames = snap.docs.map(d => (d.data() as { name: string }).name);
      // Ensure unique names in state
      const uniqueCats = Array.from(new Set(rawNames));

      if (rawNames.length === 0) {
        if (user && user.uid === userUid) {
          const batch = writeBatch(db);
          const initialCats = Array.from(new Set(INITIAL_MENU.map(item => item.category)));
          initialCats.forEach(c => batch.set(doc(db, 'users', userUid, 'categories', c), { name: c }));
          batch.commit().catch(e => handleFirestoreError(e, OperationType.WRITE, `users/${userUid}/categories`));
        }
      } else {
        setCategories(uniqueCats);
      }
    }, (err) => handleFirestoreError(err, OperationType.LIST, `users/${userUid}/categories`));

    // Bills
    const unsubBills = onSnapshot(collection(db, 'users', userUid, 'bills'), (snap) => {
      setIsSyncing(prev => prev || snap.metadata.hasPendingWrites);
      const data = snap.docs.map(d => d.data() as Bill);
      const uniqueBills = Array.from(new Map(data.map(b => [b.id, b])).values());
      setBills(uniqueBills);
    }, (err) => handleFirestoreError(err, OperationType.LIST, `users/${userUid}/bills`));

    // Settings
    const settingsRef = doc(db, 'users', userUid, 'settings', 'config');
    const unsubSettings = onSnapshot(settingsRef, (docSnap) => {
      if (docSnap.exists()) {
        setSettings(docSnap.data() as Settings);
      } else {
        if (user && user.uid === userUid) {
          const defaultSettings: Settings = {
            restaurantName: 'Resto Bill',
            tagline: 'Family Restaurant',
            address: 'Tarkulwa 274408',
            upiId: UPI_ID,
            logoUrl: '',
            currency: CURRENCY_SYMBOL,
            footerText: 'THANK YOU FOR DINING WITH RESTO BILL'
          };
          setDoc(settingsRef, defaultSettings).catch(e => handleFirestoreError(e, OperationType.WRITE, `users/${userUid}/settings/config`));
        }
      }
    }, (err) => handleFirestoreError(err, OperationType.GET, `users/${userUid}/settings/config`));

    // Auto-delete history older than 30 days
    const cleanupHistory = async () => {
      const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
      const now = Date.now();
      const oldBills = bills.filter(b => 
        (b.status === 'paid') && 
        ((b.paidAt || b.createdAt) < now - THIRTY_DAYS_MS)
      );

      if (oldBills.length > 0) {
        try {
          const batch = writeBatch(db);
          // Limit to 400 to stay well within Firestore batch limit of 500
          oldBills.slice(0, 400).forEach(b => {
            batch.delete(doc(db, 'users', userUid, 'bills', b.id));
          });
          await batch.commit();
          console.log(`Auto-deleted ${Math.min(oldBills.length, 400)} old bills from history.`);
        } catch (e) {
          console.error('Failed to auto-delete old history:', e);
        }
      }
    };

    // Run cleanup once when bills are loaded and user is authenticated
    if (bills.length > 0) {
      cleanupHistory();
    }

    return () => {
      unsubTables();
      unsubMenu();
      unsubCats();
      unsubBills();
      unsubSettings();
    };
  }, [user, bills.length > 0]); // Re-run when user or readiness changes

  const calculateTotals = (items: OrderItem[]) => {
    const subtotal = items.reduce((sum, item) => {
      const customizationsTotal = item.selectedCustomizations?.reduce((cSum, c) => cSum + c.price, 0) || 0;
      let finalPrice = item.price;
      
      if (item.discount && item.discount > 0) {
        if (item.discountType === 'percentage') {
          finalPrice = item.price * (1 - item.discount / 100);
        } else {
          finalPrice = Math.max(0, item.price - item.discount);
        }
      }

      return sum + ((finalPrice + customizationsTotal) * item.quantity);
    }, 0);
    const total = subtotal;
    return { subtotal, total };
  };

  const sanitizeObject = <T extends object>(obj: T): T => {
    const sanitized = { ...obj };
    Object.keys(sanitized).forEach(key => {
      if ((sanitized as any)[key] === undefined) {
        delete (sanitized as any)[key];
      }
    });
    return sanitized;
  };

  const sanitizeItems = (items: OrderItem[]): OrderItem[] => {
    return items.map(item => sanitizeObject({
      ...item,
      selectedCustomizations: item.selectedCustomizations || []
    }));
  };

  const getOrCreateBill = async (tableId: string): Promise<Bill> => {
    const table = tables.find(t => t.id === tableId);
    if (table?.currentBillId) {
      const existingBill = bills.find(b => b.id === table.currentBillId);
      if (existingBill) return existingBill;
    }

    const newBill: Bill = {
      id: `bill-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      tableId,
      items: [],
      status: 'open',
      subtotal: 0,
      total: 0,
      createdAt: Date.now(),
    };

    const targetUid = user?.uid || ownerId;
    if (!targetUid) return newBill;

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', targetUid, 'bills', newBill.id), newBill);
      batch.update(doc(db, 'users', targetUid, 'tables', tableId), { 
        status: 'occupied', 
        currentBillId: newBill.id 
      });
      await batch.commit();
      return newBill;
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, `users/${targetUid}/bills/${newBill.id}`);
      throw e;
    }
  };

  const addItemToBill = async (tableId: string, menuItem: MenuItem, selectedCustomizations?: CustomizationOption[]) => {
    const targetUid = user?.uid || ownerId;
    if (!targetUid) return;
    const bill = await getOrCreateBill(tableId);
    
    const customizationIds = selectedCustomizations?.map(c => c.id).sort().join(',') || '';
    
    const existingItemIndex = bill.items.findIndex(i => {
      const itemCustomizationIds = i.selectedCustomizations?.map(c => c.id).sort().join(',') || '';
      return i.menuItemId === menuItem.id && itemCustomizationIds === customizationIds;
    });

    let newItems: OrderItem[];
    
    if (existingItemIndex >= 0) {
      newItems = [...bill.items];
      newItems[existingItemIndex] = {
        ...newItems[existingItemIndex],
        quantity: newItems[existingItemIndex].quantity + 1
      };
    } else {
      newItems = [...bill.items, {
        id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        menuItemId: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: 1,
        selectedCustomizations: selectedCustomizations || [],
        discount: menuItem.discount,
        discountType: menuItem.discountType
      }];
    }
    
    const totals = calculateTotals(newItems);
    const sanitizedItems = sanitizeItems(newItems);
    try {
      await updateDoc(doc(db, 'users', targetUid, 'bills', bill.id), { items: sanitizedItems, ...totals });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${targetUid}/bills/${bill.id}`);
    }
  };

  const updateItemQuantity = async (tableId: string, itemId: string, delta: number) => {
    const targetUid = user?.uid || ownerId;
    if (!targetUid) return;
    const table = tables.find(t => t.id === tableId);
    if (!table?.currentBillId) return;

    const bill = bills.find(b => b.id === table.currentBillId);
    if (!bill) return;
    
    const newItems = bill.items.map(item => {
      if (item.id === itemId) {
        const newQty = Math.max(0, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }).filter(item => item.quantity > 0);
    
    const totals = calculateTotals(newItems);
    const sanitizedItems = sanitizeItems(newItems);
    try {
      await updateDoc(doc(db, 'users', targetUid, 'bills', bill.id), { items: sanitizedItems, ...totals });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${targetUid}/bills/${bill.id}`);
    }
  };

  const setItemQuantity = async (tableId: string, itemId: string, quantity: number) => {
    const targetUid = user?.uid || ownerId;
    if (!targetUid) return;
    const table = tables.find(t => t.id === tableId);
    if (!table?.currentBillId) return;

    const bill = bills.find(b => b.id === table.currentBillId);
    if (!bill) return;
    
    const newItems = bill.items.map(item => {
      if (item.id === itemId) {
        return { ...item, quantity: Math.max(0, quantity) };
      }
      return item;
    }).filter(item => item.quantity > 0);
    
    const totals = calculateTotals(newItems);
    const sanitizedItems = sanitizeItems(newItems);
    try {
      await updateDoc(doc(db, 'users', targetUid, 'bills', bill.id), { items: sanitizedItems, ...totals });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${targetUid}/bills/${bill.id}`);
    }
  };

  const updateItemCustomizations = async (tableId: string, itemId: string, selectedCustomizations: CustomizationOption[]) => {
    const targetUid = user?.uid || ownerId;
    if (!targetUid) return;
    const table = tables.find(t => t.id === tableId);
    if (!table?.currentBillId) return;

    const bill = bills.find(b => b.id === table.currentBillId);
    if (!bill) return;

    const newItems = bill.items.map(item => {
      if (item.id === itemId) {
        return { ...item, selectedCustomizations: selectedCustomizations || [] };
      }
      return item;
    });

    const totals = calculateTotals(newItems);
    const sanitizedItems = sanitizeItems(newItems);
    try {
      await updateDoc(doc(db, 'users', targetUid, 'bills', bill.id), { items: sanitizedItems, ...totals });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${targetUid}/bills/${bill.id}`);
    }
  };

  const updateCustomerName = async (tableId: string, name: string) => {
    const targetUid = user?.uid || ownerId;
    if (!targetUid) return;
    const table = tables.find(t => t.id === tableId);
    if (!table?.currentBillId) {
      const bill = await getOrCreateBill(tableId);
      await updateBillCustomerInfo(bill.id, { customerName: name });
    } else {
      await updateBillCustomerInfo(table.currentBillId, { customerName: name });
    }
  };

  const updateBillCustomerInfo = async (billId: string, updates: { customerName?: string, customerId?: string }) => {
    const targetUid = user?.uid || ownerId;
    if (!targetUid) return;
    try {
      await updateDoc(doc(db, 'users', targetUid, 'bills', billId), sanitizeObject(updates));
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${targetUid}/bills/${billId}`);
    }
  };

  const addCategory = async (name: string) => {
    if (!user) return;
    const trimmedName = name.trim();
    if (trimmedName && trimmedName.toLowerCase() !== 'all' && !categories.includes(trimmedName)) {
      try {
        await setDoc(doc(db, 'users', user.uid, 'categories', trimmedName), { name: trimmedName });
      } catch (e) {
        handleFirestoreError(e, OperationType.CREATE, `users/${user.uid}/categories/${trimmedName}`);
      }
    }
  };

  const updateCategory = async (oldName: string, newName: string) => {
    if (!user) return;
    const trimmedNewName = newName.trim();
    if (!trimmedNewName || trimmedNewName.toLowerCase() === 'all' || categories.includes(trimmedNewName)) return;

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'users', user.uid, 'categories', oldName));
      batch.set(doc(db, 'users', user.uid, 'categories', trimmedNewName), { name: trimmedNewName });
      
      const itemsToUpdate = menu.filter(item => item.category === oldName);
      itemsToUpdate.forEach(item => {
        batch.update(doc(db, 'users', user.uid, 'menu', item.id), { category: trimmedNewName });
      });
      
      await batch.commit();
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, `users/${user.uid}/categories`);
    }
  };

  const removeCategory = async (name: string, reassignTo: string) => {
    if (!user) return;
    if (!categories.includes(name) || !categories.includes(reassignTo) || name === reassignTo) return;

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'users', user.uid, 'categories', name));
      
      const itemsToUpdate = menu.filter(item => item.category === name);
      itemsToUpdate.forEach(item => {
        batch.update(doc(db, 'users', user.uid, 'menu', item.id), { category: reassignTo });
      });
      
      await batch.commit();
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, `users/${user.uid}/categories`);
    }
  };

  const speakHindi = (amount: number) => {
    if (!window.speechSynthesis) return;

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const text = `${amount} रुपये प्राप्त हुए`;
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Try to find a Hindi voice
    const voices = window.speechSynthesis.getVoices();
    const hindiVoice = voices.find(v => v.lang.startsWith('hi'));
    
    if (hindiVoice) {
      utterance.voice = hindiVoice;
    }
    
    utterance.lang = 'hi-IN';
    utterance.rate = 0.9; // Slightly slower for better clarity
    utterance.pitch = 1;
    
    window.speechSynthesis.speak(utterance);
  };

  const payBill = async (tableId: string, paymentMethod: 'cash' | 'upi' | 'card' = 'cash') => {
    const targetUid = user?.uid || ownerId;
    if (!targetUid) return;
    const table = tables.find(t => t.id === tableId);
    if (!table?.currentBillId) return;

    const bill = bills.find(b => b.id === table.currentBillId);
    if (!bill) return;

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', targetUid, 'bills', table.currentBillId), { 
        status: 'paid', 
        paidAt: Date.now(), 
        paymentMethod 
      });
      batch.update(doc(db, 'users', targetUid, 'tables', tableId), { 
        status: 'needs-cleaning', 
        currentBillId: null 
      });
      await batch.commit();
      
      // Voice notification in Hindi
      speakHindi(bill.total);
      
      setActiveTableId(null);
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, `users/${targetUid}/bills/payment`);
    }
  };

  const activeBill = activeTableId 
    ? bills.find(b => b.id === tables.find(t => t.id === activeTableId)?.currentBillId) 
    : null;

  const addMenuItem = async (item: Omit<MenuItem, 'id'>) => {
    if (!user) return;
    const id = `menu-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const newItem: MenuItem = sanitizeObject({ ...item, id });
    try {
      await setDoc(doc(db, 'users', user.uid, 'menu', id), newItem);
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, `users/${user.uid}/menu/${id}`);
    }
  };

  const updateMenuItem = async (id: string, updates: Partial<Omit<MenuItem, 'id'>>) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'menu', id), sanitizeObject(updates));
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${user.uid}/menu/${id}`);
    }
  };

  const removeMenuItem = async (id: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'menu', id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `users/${user.uid}/menu/${id}`);
    }
  };

  const markTableClean = async (tableId: string) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'tables', tableId), { status: 'available' });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${user.uid}/tables/${tableId}`);
    }
  };

  const updateSettings = async (updates: Partial<Settings>) => {
    if (!user) return;
    try {
      await setDoc(doc(db, 'users', user.uid, 'settings', 'config'), updates, { merge: true });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${user.uid}/settings/config`);
    }
  };

  const resetData = async () => {
    if (!user) return;
    if (!confirm('Are you sure you want to reset all data in the database?')) return;
    
    try {
      const batch = writeBatch(db);
      tables.forEach(t => batch.delete(doc(db, 'users', user.uid, 'tables', t.id)));
      menu.forEach(m => batch.delete(doc(db, 'users', user.uid, 'menu', m.id)));
      categories.forEach(c => batch.delete(doc(db, 'users', user.uid, 'categories', c)));
      bills.forEach(b => batch.delete(doc(db, 'users', user.uid, 'bills', b.id)));
      await batch.commit();
      window.location.reload();
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `users/${user.uid}/reset-data`);
    }
  };

  const clearHistory = async () => {
    if (!user) return;
    const historicalBills = bills.filter(b => b.status === 'paid');
    if (historicalBills.length === 0) return;
    if (!confirm(`Are you sure you want to delete all ${historicalBills.length} historical bills? This cannot be undone.`)) return;

    try {
      const batch = writeBatch(db);
      historicalBills.forEach(b => batch.delete(doc(db, 'users', user.uid, 'bills', b.id)));
      await batch.commit();
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `users/${user.uid}/clear-history`);
    }
  };

  return {
    tables,
    menu,
    categories,
    activeTableId,
    setActiveTableId,
    activeBill,
    addItemToBill,
    updateItemQuantity,
    setItemQuantity,
    updateItemCustomizations,
    updateCustomerName,
    updateBillCustomerInfo,
    updateCategory,
    removeCategory,
    addCategory,
    addMenuItem,
    updateMenuItem,
    removeMenuItem,
    payBill,
    markTableClean,
    bills,
    settings,
    updateSettings,
    resetData,
    clearHistory,
    user,
    loading,
    isSyncing,
    customerTableId,
    ownerId
  };
}

