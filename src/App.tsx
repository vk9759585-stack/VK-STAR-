import React, { useState, useEffect } from 'react';
import { useBistroState } from './hooks/useBistroState';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { TableCard } from './components/TableCard';
import { MenuGrid } from './components/MenuGrid';
import { ActiveBill } from './components/ActiveBill';
import { Receipt } from './components/Receipt';
import { MenuManager } from './components/MenuManager';
import { CustomerDashboard } from './components/CustomerDashboard';
import { ChefHat, History, LayoutDashboard, Settings as SettingsIcon, LogOut, ChevronLeft, Lock, AlertTriangle, Trash2, Wifi, WifiOff, X, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Toaster, toast } from 'sonner';
import { Bill } from './types';
import { RefreshCcw } from 'lucide-react';
import { CURRENCY_SYMBOL } from './constants';
import { signInWithGoogle, signInWithGoogleRedirect, getRedirectSignInResult, signOut } from './lib/firebase';
import SettingsManager from './components/SettingsManager';

export default function App() {
  const {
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
  } = useBistroState();

  const [currentView, setCurrentView] = useState<'floor' | 'history' | 'menu'>('floor');
  const [lastPaidBill, setLastPaidBill] = useState<Bill | null>(null);
  const [showProforma, setShowProforma] = useState(false);
  const [selectedHistoricalBill, setSelectedHistoricalBill] = useState<Bill | null>(null);
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [isZenMode, setIsZenMode] = useState(false);
  const [isBillMobileOpen, setIsBillMobileOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [showResetConfirmation, setShowResetConfirmation] = useState(false);
  const [isEditingRestaurantName, setIsEditingRestaurantName] = useState(false);
  const [tempRestaurantName, setTempRestaurantName] = useState('');

  const isOnline = useOnlineStatus();

  useEffect(() => {
    // Check for redirect result on mount
    getRedirectSignInResult().catch((error: any) => {
      if (error.code !== 'auth/no-current-user') {
        console.error('Redirect sign in error:', error);
        setAuthError(error.message);
      }
    });
  }, []);

  const handleSignIn = async () => {
    if (isAuthenticating) return;
    
    try {
      setIsAuthenticating(true);
      setAuthError(null);
      await signInWithGoogle();
    } catch (error: any) {
      console.error('Sign in error:', error);
      
      // Handle specific cancellation error with a friendly message
      if (error.code === 'auth/cancelled-popup-request') {
        setAuthError('Sign-in was interrupted. This usually happens in iframes. Please try again or open this app in a new tab.');
      } else {
        setAuthError(error.message || 'Failed to sign in');
      }
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSignInWithRedirect = async () => {
    if (isAuthenticating) return;
    
    try {
      setIsAuthenticating(true);
      setAuthError(null);
      await signInWithGoogleRedirect();
    } catch (error: any) {
      console.error('Redirect sign in error:', error);
      setAuthError(error.message || 'Failed to sign in with redirect');
      setIsAuthenticating(false);
    }
  };

  // Handle table selector from URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tableId = params.get('table');
    if (tableId && tables.some(t => t.id === tableId)) {
      setActiveTableId(tableId);
      // Clean up URL without refreshing
      const newUrl = window.location.pathname;
      window.history.replaceState({}, '', newUrl);
    }
  }, [tables, setActiveTableId]);


  const handlePay = (method: 'cash' | 'upi' | 'card') => {
    if (activeTableId) {
      const billToPay = activeBill;
      if (billToPay) {
        setLastPaidBill({ ...billToPay, status: 'paid', paidAt: Date.now(), paymentMethod: method });
        payBill(activeTableId, method);
        setIsBillMobileOpen(false);
        
        // Show success notification
        toast.success('Transaction Successful', {
          description: `Bill for Table ${activeTableId.split('-')[1]} paid via ${method.toUpperCase()}`,
        });
      }
    }
  };

  const paidBills = bills
    .filter(b => b.status === 'paid')
    .filter(b => {
      if (!historySearchQuery) return true;
      const query = historySearchQuery.toLowerCase();
      const tableId = b.tableId.split('-')[1];
      const guestName = b.customerName?.toLowerCase() || '';
      const guestId = b.customerId?.toLowerCase() || '';
      const billId = b.id.slice(-6).toLowerCase();
      return tableId.includes(query) || guestName.includes(query) || guestId.includes(query) || billId.includes(query);
    })
    .sort((a, b) => (b.paidAt || 0) - (a.paidAt || 0));

  const isCustomerMode = !user && !!customerTableId && !!ownerId;

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#F8F7F4]">
        <motion.div 
          animate={{ scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="text-orange-500"
        >
          <ChefHat size={48} />
        </motion.div>
      </div>
    );
  }

  if (!user && !isCustomerMode) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#F8F7F4] p-6">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-[2.5rem] p-10 shadow-2xl border border-gray-100 text-center"
        >
          <div className="w-20 h-20 bg-orange-500 rounded-3xl flex items-center justify-center text-white mx-auto mb-8 shadow-lg shadow-orange-500/20 overflow-hidden shrink-0">
            {settings?.logoUrl ? (
              <img src={settings.logoUrl} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <Lock size={40} />
            )}
          </div>
          <h1 className="text-3xl font-display font-black text-[#1A1A1A] mb-2 italic">{settings?.restaurantName || 'Resto Bill'}</h1>
          <p className="text-gray-400 font-bold tracking-widest uppercase text-xs mb-8">{settings?.tagline || 'Management System'}</p>
          
          <div className="space-y-4">
            <p className="text-sm text-gray-500 leading-relaxed">
              Authorized access only. Please sign in with your Google account to manage restaurant operations.
            </p>

            {authError && (
              <div className="space-y-3">
                <div className="p-4 bg-red-50 rounded-2xl border border-red-100 text-red-600 text-[11px] font-semibold leading-relaxed text-left">
                  <p className="flex items-center gap-2 mb-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                    Authentication Issue
                  </p>
                  <div className="font-mono text-[9px] bg-white/50 p-2 rounded-lg border border-red-100/50 my-2 break-all">
                    {authError}
                  </div>
                </div>


              </div>
            )}

            <div className="grid gap-3 mt-4">
              <button 
                onClick={handleSignIn}
                disabled={isAuthenticating}
                className={`
                  w-full py-4 bg-[#1A1A1A] text-white rounded-2xl font-bold text-sm tracking-widest uppercase transition-all flex items-center justify-center gap-3 active:scale-95
                  ${isAuthenticating ? 'opacity-50 cursor-wait' : 'hover:bg-gray-800'}
                `}
              >
                {isAuthenticating ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : null}
                {isAuthenticating ? 'Authenticating...' : 'Sign In with Google'}
              </button>

              {authError && (
                <button 
                  onClick={handleSignInWithRedirect}
                  className="w-full py-3 bg-white border border-gray-100 text-gray-500 rounded-2xl font-bold text-[10px] tracking-widest uppercase hover:bg-gray-50 transition-all flex items-center justify-center gap-3 active:scale-95"
                >
                  Try Redirect Sign-In
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  if (isCustomerMode) {
    return (
      <CustomerDashboard
        customerTableId={customerTableId!}
        ownerId={ownerId!}
        tables={tables}
        menu={menu}
        categories={categories}
        settings={settings}
        addItemToBill={addItemToBill}
        updateItemQuantity={updateItemQuantity}
        setItemQuantity={setItemQuantity}
        updateItemCustomizations={updateItemCustomizations}
        updateCustomerName={updateCustomerName}
        payBill={payBill}
        bills={bills}
      />
    );
  }

  return (
    <div className={`flex h-screen overflow-hidden bg-[#F8F7F4] ${isZenMode ? 'zen-mode' : ''}`}>
      <Toaster position="top-center" richColors />
      {/* Desktop Sidebar Navigation */}
      <aside className={`transition-all duration-300 ease-in-out hidden lg:flex ${isZenMode ? 'w-0 opacity-0 -ml-64' : 'w-64'} bg-white border-r border-gray-100 flex-col p-4 overflow-hidden`}>
        <div className="flex items-center gap-3 px-4 py-8 mb-8">
          <div className="w-10 h-10 bg-[#1A1A1A] rounded-xl flex items-center justify-center text-white shrink-0 overflow-hidden">
            {settings?.logoUrl ? (
              <img src={settings.logoUrl} className="w-full h-full object-cover" alt="Logo" />
            ) : (
              <ChefHat size={24} />
            )}
          </div>
          <div className="truncate flex-grow">
            {isEditingRestaurantName ? (
              <div className="flex items-center gap-1 group">
                <input
                  autoFocus
                  className="bg-gray-50 border border-orange-200 rounded px-2 py-1 text-sm font-bold w-full outline-none focus:ring-1 focus:ring-orange-500"
                  value={tempRestaurantName}
                  onChange={(e) => setTempRestaurantName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      updateSettings({ restaurantName: tempRestaurantName });
                      setIsEditingRestaurantName(false);
                      toast.success('Restaurant name updated');
                    }
                    if (e.key === 'Escape') setIsEditingRestaurantName(false);
                  }}
                />
                <button 
                  onClick={() => {
                    updateSettings({ restaurantName: tempRestaurantName });
                    setIsEditingRestaurantName(false);
                    toast.success('Restaurant name updated');
                  }}
                  className="p-1 text-green-600 hover:bg-green-50 rounded transition-colors"
                >
                  <Check size={14} />
                </button>
              </div>
            ) : (
              <div 
                className="group cursor-pointer relative" 
                onClick={() => {
                  setTempRestaurantName(settings?.restaurantName || 'Resto Bill');
                  setIsEditingRestaurantName(true);
                }}
              >
                <h1 className="font-display font-black text-xl italic tracking-tight group-hover:text-orange-600 transition-colors">{settings?.restaurantName || 'Resto Bill'}</h1>
                <p className="text-[10px] text-gray-400 font-bold tracking-widest uppercase">{settings?.tagline || 'Family Restaurant'}</p>
                <div className="absolute -right-2 top-0 opacity-0 group-hover:opacity-100 transition-opacity bg-orange-100 text-orange-600 p-1 rounded-md scale-75">
                  <SettingsIcon size={12} />
                </div>
              </div>
            )}
          </div>
        </div>

        <nav className="flex-grow space-y-2">
          <button 
            onClick={() => setCurrentView('floor')}
            className={`
              w-full flex items-center gap-3 p-3 rounded-2xl transition-all
              ${currentView === 'floor' ? 'bg-orange-50 text-orange-600' : 'text-gray-400 hover:bg-gray-50'}
            `}
          >
            <LayoutDashboard size={22} />
            <span className="font-semibold">Floor Plan</span>
          </button>
          <button 
            onClick={() => setCurrentView('menu')}
            className={`
              w-full flex items-center gap-3 p-3 rounded-2xl transition-all
              ${currentView === 'menu' ? 'bg-orange-50 text-orange-600' : 'text-gray-400 hover:bg-gray-50'}
            `}
          >
            <History size={22} className="rotate-90" />
            <span className="font-semibold">Menu Editor</span>
          </button>
          <button 
            onClick={() => setCurrentView('history')}
            className={`
              w-full flex items-center gap-3 p-3 rounded-2xl transition-all
              ${currentView === 'history' ? 'bg-orange-50 text-orange-600' : 'text-gray-400 hover:bg-gray-50'}
            `}
          >
            <History size={22} />
            <span className="font-semibold">History</span>
          </button>
        </nav>

        <div className="pt-8 mt-auto border-t border-gray-50 space-y-2">
          <SettingsManager 
            settings={settings}
            onUpdate={updateSettings}
            onReset={resetData}
            onClearHistory={clearHistory}
            isOpen={showSettings}
            onOpenChange={setShowSettings}
          />
          <button 
            onClick={() => signOut()}
            className="w-full flex items-center gap-3 p-3 rounded-2xl text-[#FF4444] hover:bg-red-50 transition-all font-sans"
          >
            <LogOut size={22} />
            <span className="font-semibold px-1">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-grow flex flex-col overflow-hidden">
        <header className="p-4 lg:p-10 pb-0 flex justify-between items-center lg:items-end">
          <div className="flex items-center gap-4 lg:block">
            {currentView !== 'floor' && (
              <button 
                onClick={() => setCurrentView('floor')}
                className="lg:hidden p-2 bg-white rounded-xl shadow-sm text-gray-400 active:scale-95 transition-all"
              >
                <ChevronLeft size={20} />
              </button>
            )}
            <div className="lg:hidden w-8 h-8 bg-[#1A1A1A] rounded-lg flex items-center justify-center text-white overflow-hidden shrink-0">
              {settings?.logoUrl ? (
                <img src={settings.logoUrl} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <ChefHat size={18} />
              )}
            </div>
            <div>
              <h1 className="text-[9px] font-black text-orange-600 uppercase tracking-widest leading-none mb-0.5 lg:hidden">
                {settings?.restaurantName || 'Resto Bill'}
              </h1>
              <h2 className="text-xl lg:text-3xl font-display font-bold text-[#1A1A1A]">
                {currentView === 'menu' ? 'Menu Management' : currentView === 'history' ? 'Bill History' : 'Restaurant Floor'}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                <button 
                  onClick={() => setIsZenMode(!isZenMode)}
                  className="hidden lg:flex items-center gap-1.5 px-2 py-0.5 bg-gray-100 hover:bg-gray-200 text-[#8E8E8E] hover:text-[#1A1A1A] rounded-md text-[10px] font-bold uppercase tracking-wider transition-all"
                >
                  <LayoutDashboard size={12} />
                  {isZenMode ? 'Show Navigation' : 'Full View'}
                </button>
                <p className="hidden lg:block text-[#8E8E8E] text-sm">
                  {currentView === 'menu' 
                    ? `${menu.length} items in catalog across ${categories.length} categories`
                    : currentView === 'history' 
                    ? `${paidBills.length} recorded transactions`
                    : `${tables.filter(t => t.status === 'occupied').length} active tables currently serving`
                  }
                </p>
              </div>
            </div>
          </div>
          
          <div className="relative">
            <button 
              onClick={() => setShowProfileDropdown(!showProfileDropdown)}
              className="flex items-center gap-2 lg:gap-4 bg-white p-1 lg:p-2 rounded-xl lg:rounded-2xl shadow-sm border border-white relative overflow-hidden active:scale-95 transition-all hover:bg-gray-50 cursor-pointer"
            >
              <AnimatePresence>
                {!isOnline && (
                  <motion.div
                    key="offline-status"
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.5 }}
                    className="flex items-center gap-2 px-3 py-1 bg-red-50 text-red-600 rounded-lg text-[10px] font-black uppercase tracking-widest border border-red-100"
                  >
                    <WifiOff size={14} />
                    <span>Offline</span>
                  </motion.div>
                )}
                {isOnline && (
                  <motion.div
                    key="online-status"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="hidden sm:flex items-center gap-2 px-3 py-1 bg-green-50 text-green-600 rounded-lg text-[10px] font-black uppercase tracking-widest border border-green-100"
                  >
                    <Wifi size={14} />
                    <span>Live</span>
                  </motion.div>
                )}
                {isSyncing && (
                  <motion.div
                    key="syncing-indicator"
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                    className="p-1.5 bg-orange-50 text-orange-500 rounded-full border border-orange-100 shadow-sm"
                    title="Syncing pending changes..."
                  >
                    <RefreshCcw size={12} />
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="hidden sm:block px-4 py-1 lg:py-2 text-right">
                <p className="text-[8px] lg:text-[10px] text-gray-400 font-bold uppercase tracking-widest">Shift Manager</p>
                <p className="text-xs lg:text-sm font-bold truncate max-w-[150px]">
                  {user.displayName || user.email}
                </p>
              </div>
              <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-lg lg:rounded-xl bg-orange-100 flex items-center justify-center text-orange-600 overflow-hidden shrink-0">
                 {user.photoURL ? (
                   <img src={user.photoURL} alt="User" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                 ) : (
                   <span className="text-[10px] lg:text-xs font-black">
                     {user.displayName?.split(' ').map(n => n[0]).join('') || '??'}
                   </span>
                 )}
              </div>
            </button>

            {showProfileDropdown && (
              <div 
                className="fixed inset-0 z-[70]"
                onClick={() => setShowProfileDropdown(false)}
              />
            )}

            <AnimatePresence>
              {showProfileDropdown && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-72 bg-white rounded-3xl shadow-2xl border border-gray-100 p-4 z-[80] overflow-hidden flex flex-col space-y-4"
                >
                  <div className="flex items-center gap-3 p-2.5 bg-orange-50/50 border border-orange-100/30 rounded-2xl">
                    <div className="w-11 h-11 rounded-xl bg-[#1A1A1A] flex items-center justify-center text-white overflow-hidden shrink-0">
                      {settings?.logoUrl ? (
                        <img src={settings.logoUrl} alt="Restaurant Logo" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      ) : (
                        <ChefHat size={18} />
                      )}
                    </div>
                    <div className="truncate flex-grow text-left">
                      <p className="text-xs font-black text-orange-950 truncate italic">{settings?.restaurantName || 'Resto Bill'}</p>
                      <p className="text-[9px] text-orange-600/70 font-bold uppercase tracking-widest truncate leading-tight mt-0.5">{settings?.tagline || 'Family Restaurant'}</p>
                    </div>
                  </div>

                  <div className="border-t border-gray-100/80 my-1" />

                  <div className="flex items-center gap-3 p-2 bg-gray-50 rounded-2xl">
                    <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600 overflow-hidden shrink-0">
                      {user.photoURL ? (
                        <img src={user.photoURL} alt="User Profile" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-sm font-black uppercase">
                          {user.displayName?.split(' ').map(n => n[0]).join('') || '??'}
                        </span>
                      )}
                    </div>
                    <div className="truncate flex-grow text-left">
                      <p className="text-xs font-black text-[#1A1A1A] truncate">{user.displayName || 'Active Manager'}</p>
                      <p className="text-[10px] text-gray-400 font-medium truncate">{user.email}</p>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <button 
                      onClick={() => {
                        setShowProfileDropdown(false);
                        setShowSettings(true);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left rounded-2xl text-xs font-bold text-gray-600 hover:text-orange-600 hover:bg-orange-50 transition-all font-sans"
                    >
                      <SettingsIcon size={16} />
                      Restaurant Settings
                    </button>

                    <button 
                      onClick={() => {
                        setShowProfileDropdown(false);
                        signOut();
                      }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left rounded-2xl text-xs font-bold text-red-600 hover:bg-red-50 transition-all font-sans"
                    >
                      <LogOut size={16} />
                      Log Out Account
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        <div className="flex-grow flex gap-8 p-4 lg:p-10 overflow-hidden relative">
          <AnimatePresence mode="wait">
            {currentView === 'menu' ? (
              <motion.div 
                key="menu-view"
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -20, opacity: 0 }}
                className="flex-grow flex flex-col gap-6 overflow-hidden"
              >
                <div className="flex-grow overflow-y-auto pr-2">
                  <MenuManager 
                    menu={menu}
                    categories={categories}
                    onAddItem={addMenuItem}
                    onUpdateItem={updateMenuItem}
                    onRemoveItem={removeMenuItem}
                    onAddCategory={addCategory}
                    onUpdateCategory={updateCategory}
                    onRemoveCategory={removeCategory}
                  />
                </div>
              </motion.div>
            ) : currentView === 'history' ? (
              <motion.div 
                key="history-view"
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -20, opacity: 0 }}
                className="flex-grow flex flex-col gap-6 overflow-hidden"
              >
                <div className="flex-grow bg-white rounded-3xl lg:rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden flex flex-col mb-4 lg:mb-0 mt-8">
                  <div className="p-4 lg:p-6 border-b border-gray-100 bg-gray-50/30">
                    <div className="flex gap-4 items-center">
                      <div className="relative flex-grow">
                        <History className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input 
                          type="text"
                          placeholder="Search by Guest, Table or Bill ID..."
                          value={historySearchQuery}
                          onChange={(e) => setHistorySearchQuery(e.target.value)}
                          className="w-full pl-12 pr-4 py-3 bg-white border border-gray-100 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-orange-500/10 transition-all"
                        />
                        {historySearchQuery && (
                          <button 
                            onClick={() => setHistorySearchQuery('')}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500 transition-colors"
                          >
                            <X size={16} />
                          </button>
                        )}
                      </div>
                      <button
                        onClick={clearHistory}
                        title="Clear History"
                        className="p-3 bg-white border border-gray-100 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all shadow-sm flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider"
                      >
                        <Trash2 size={18} />
                        <span className="hidden md:inline">Clear History</span>
                      </button>
                    </div>
                  </div>
                  <div className="px-4 lg:px-6 py-4 border-b border-gray-50 grid grid-cols-4 text-[8px] lg:text-[10px] font-bold text-gray-400 uppercase tracking-widest bg-white">
                    <span>Bill ID</span>
                    <span>Table</span>
                    <span className="hidden sm:block">Time Paid</span>
                    <span className="sm:hidden">Time</span>
                    <span className="text-right">Total</span>
                  </div>
                  <div className="flex-grow overflow-y-auto px-4 lg:px-6">
                    {paidBills.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-gray-400 italic text-sm">
                        No recorded transactions
                      </div>
                    ) : (
                      paidBills.map((bill, idx) => (
                        <motion.div 
                          key={`${bill.id}-${idx}`}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.03 }}
                          onClick={() => setSelectedHistoricalBill(bill)}
                          className="grid grid-cols-4 py-3 lg:py-4 border-b border-gray-50 items-center text-xs lg:text-sm hover:bg-gray-50 transition-colors px-1 lg:px-2 rounded-lg lg:rounded-xl cursor-pointer select-none active:scale-[0.99]"
                        >
                          <span className="font-mono text-gray-400 truncate pr-4">{bill.id.slice(-6).toUpperCase()}</span>
                          <div className="flex flex-col">
                            <span className="font-bold"># {bill.tableId.split('-')[1]}</span>
                            <div className="flex items-center gap-2">
                               {(bill.customerName || bill.customerId) && (
                                 <span className="text-[10px] text-gray-400 truncate tracking-wide">
                                   {bill.customerName}{bill.customerName && bill.customerId ? ` (${bill.customerId})` : bill.customerId}
                                 </span>
                               )}
                               <span className={`text-[8px] px-1 rounded uppercase font-bold ${
                                 bill.paymentMethod === 'cash' ? 'bg-green-100 text-green-600' : 
                                 bill.paymentMethod === 'upi' ? 'bg-blue-100 text-blue-600' : 'bg-purple-100 text-purple-600'
                               }`}>
                                 {bill.paymentMethod}
                               </span>
                            </div>
                          </div>
                          <span className="text-gray-500">
                            {new Date(bill.paidAt || 0).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            <span className="hidden lg:inline text-[10px] ml-1 text-gray-300">
                              {new Date(bill.paidAt || 0).toLocaleDateString()}
                            </span>
                          </span>
                          <span className="text-right font-display font-bold text-orange-600">
                            {settings?.currency || '₹'}{bill.total.toFixed(2)}
                          </span>
                        </motion.div>
                      ))
                    )}
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="floor-view"
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -20, opacity: 0 }}
                className="flex-grow flex gap-8 overflow-hidden"
              >
                {/* Left Side: Table Grid or Menu */}
                <div className="flex-grow flex flex-col gap-6 lg:gap-8 overflow-hidden pb-16 lg:pb-0">
                  <AnimatePresence mode="wait">
                    {activeTableId ? (
                      <motion.div
                        key="menu"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        className="flex-grow flex flex-col overflow-hidden"
                      >
                        <div className="flex items-center gap-4 mb-4 lg:mb-6">
                          <button 
                            onClick={() => {
                              setActiveTableId(null);
                              setIsBillMobileOpen(false);
                            }}
                            className="p-2 lg:p-3 bg-white rounded-lg lg:rounded-xl shadow-sm text-gray-400 hover:text-[#1A1A1A] transition-all"
                          >
                            <History size={16} className="rotate-180" />
                          </button>
                          <h3 className="font-display font-bold text-sm lg:text-xl">Table {activeTableId.split('-')[1]}</h3>
                        </div>
                        <MenuGrid 
                          menu={menu} 
                          categories={categories}
                          isZenMode={isZenMode}
                          onAddItem={(item, customizations) => activeTableId && addItemToBill(activeTableId, item, customizations)} 
                          onAddCategory={addCategory}
                        />
                        <button 
                          onClick={() => {
                            setActiveTableId(null);
                            setIsBillMobileOpen(false);
                          }}
                          className="w-full mt-6 py-4 bg-white text-gray-500 rounded-2xl font-bold text-xs tracking-widest uppercase border border-gray-100 shadow-sm flex items-center justify-center gap-2 lg:hidden active:scale-95 transition-all mb-4"
                        >
                          <LayoutDashboard size={16} />
                          Back to Tables
                        </button>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="tables"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        className={`flex-grow grid grid-cols-2 md:grid-cols-3 ${isZenMode ? 'lg:grid-cols-5 xl:grid-cols-6' : 'xl:grid-cols-4'} gap-4 lg:gap-6 overflow-y-auto pr-2 pb-4`}
                      >
                        {tables.map((table) => {
                          const activeBillForTable = bills.find(b => b.tableId === table.id && b.status === 'open');
                          return (
                            <TableCard
                              key={table.id}
                              table={table}
                              settings={settings}
                              customerName={activeBillForTable?.customerName}
                              isActive={activeTableId === table.id}
                              onClick={() => {
                                setActiveTableId(table.id);
                                setIsBillMobileOpen(false);
                              }}
                              onClean={() => markTableClean(table.id)}
                              ownerId={user?.uid}
                            />
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Desktop: Right Side Active Bill Panel */}
                <div className={`transition-all duration-500 ease-in-out hidden lg:block ${isZenMode ? 'w-0 opacity-0 ml-8' : 'w-[400px]'} shrink-0 overflow-hidden`}>
                  <div className="w-[400px]">
                    <ActiveBill 
                      bill={activeBill} 
                      menu={menu}
                      settings={settings}
                      onUpdateQuantity={(itemId, delta) => activeTableId && updateItemQuantity(activeTableId, itemId, delta)}
                      onSetQuantity={(itemId, quantity) => activeTableId && setItemQuantity(activeTableId, itemId, quantity)}
                      onUpdateCustomizations={(itemId, customizations) => activeTableId && updateItemCustomizations(activeTableId, itemId, customizations)}
                      onUpdateCustomerInfo={(updates) => activeBill && updateBillCustomerInfo(activeBill.id, updates)}
                      onAddItem={(item, customizations) => activeTableId && addItemToBill(activeTableId, item, customizations)}
                      onPay={handlePay}
                      onPrint={() => setShowProforma(true)}
                    />
                  </div>
                </div>

                {/* Mobile: Floating Bill Button */}
                {activeTableId && activeBill && (
                  <div className="lg:hidden fixed bottom-24 right-4 z-40">
                    <motion.button
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => setIsBillMobileOpen(true)}
                      className="relative p-4 bg-orange-500 text-white rounded-full shadow-2xl flex items-center justify-center"
                    >
                      <ChefHat size={24} />
                      {activeBill.items.length > 0 && (
                        <span className="absolute -top-1 -right-1 w-6 h-6 bg-black text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-orange-500 animate-bounce">
                          {activeBill.items.length}
                        </span>
                      )}
                    </motion.button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 w-full bg-white border-t border-gray-100 flex items-center justify-around p-4 z-50">
        <button 
          onClick={() => setCurrentView('floor')}
          className={`flex flex-col items-center gap-1 ${currentView === 'floor' ? 'text-orange-500' : 'text-gray-400'}`}
        >
          <LayoutDashboard size={20} />
          <span className="text-[10px] font-bold uppercase">Floor</span>
        </button>
        <button 
          onClick={() => setCurrentView('menu')}
          className={`flex flex-col items-center gap-1 ${currentView === 'menu' ? 'text-orange-500' : 'text-gray-400'}`}
        >
          <History size={20} className="rotate-90" />
          <span className="text-[10px] font-bold uppercase">Menu</span>
        </button>
        <button 
          onClick={() => setCurrentView('history')}
          className={`flex flex-col items-center gap-1 ${currentView === 'history' ? 'text-orange-500' : 'text-gray-400'}`}
        >
          <History size={20} />
          <span className="text-[10px] font-bold uppercase">History</span>
        </button>
      </nav>

      {/* Mobile Active Bill Slide-up Drawer */}
      <AnimatePresence>
        {isBillMobileOpen && activeTableId && activeBill && (
          <motion.div
            key="mobile-bill-drawer-root"
            initial="initial"
            animate="animate"
            exit="exit"
            className="lg:hidden fixed inset-0 z-[60]"
          >
            <motion.div
              key="mobile-bill-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsBillMobileOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div
              key="mobile-bill-sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute bottom-0 left-0 w-full h-[85vh] bg-white rounded-t-[2.5rem] shadow-2xl z-[70] flex flex-col"
            >
              <div className="w-12 h-1.5 bg-gray-200 rounded-full mx-auto my-4 shrink-0" onClick={() => setIsBillMobileOpen(false)} />
              <div className="flex-grow overflow-hidden">
                <ActiveBill 
                  bill={activeBill} 
                  menu={menu}
                  settings={settings}
                  onUpdateQuantity={(itemId, delta) => updateItemQuantity(activeTableId, itemId, delta)}
                  onSetQuantity={(itemId, quantity) => setItemQuantity(activeTableId, itemId, quantity)}
                  onUpdateCustomizations={(itemId, customizations) => updateItemCustomizations(activeTableId, itemId, customizations)}
                  onUpdateCustomerInfo={(updates) => activeBill && updateBillCustomerInfo(activeBill.id, updates)}
                  onAddItem={(item, customizations) => addItemToBill(activeTableId, item, customizations)}
                  onPay={handlePay}
                  onPrint={() => setShowProforma(true)}
                  isMobile={true}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showResetConfirmation && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-[2.5rem] p-8 max-w-sm w-full shadow-2xl relative border border-gray-100"
            >
              <div className="w-16 h-16 bg-red-50 rounded-3xl flex items-center justify-center text-red-500 mx-auto mb-6">
                <AlertTriangle size={32} />
              </div>
              
              <div className="text-center mb-8">
                <h3 className="font-display font-black text-2xl text-[#1A1A1A] italic mb-2">Reset System?</h3>
                <p className="text-sm text-gray-500 font-medium leading-relaxed">
                  This will permanently delete all menu items, categories, tables, and bill history. This action cannot be undone.
                </p>
              </div>

              <div className="space-y-3">
                <button
                  onClick={() => {
                    resetData();
                    setShowResetConfirmation(false);
                  }}
                  className="w-full py-4 bg-red-500 text-white rounded-2xl font-black text-[10px] tracking-[0.2em] uppercase hover:bg-red-600 transition-all active:scale-95 shadow-lg shadow-red-200 flex items-center justify-center gap-2"
                >
                  <Trash2 size={16} />
                  Delete Everything
                </button>
                <button
                  onClick={() => setShowResetConfirmation(false)}
                  className="w-full py-4 bg-gray-50 text-gray-400 rounded-2xl font-black text-[10px] tracking-[0.2em] uppercase hover:bg-gray-100 hover:text-gray-600 transition-all active:scale-95"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {lastPaidBill && (
          <Receipt 
            key={`receipt-active-${lastPaidBill.id}`} 
            bill={lastPaidBill} 
            settings={settings}
            onClose={() => setLastPaidBill(null)} 
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showProforma && activeBill && (
          <Receipt 
            key={`receipt-proforma-${activeBill.id}`} 
            bill={activeBill} 
            settings={settings}
            onClose={() => setShowProforma(false)} 
          />
        )}
      </AnimatePresence>


      <AnimatePresence>
        {selectedHistoricalBill && (
          <Receipt 
            key={`receipt-history-${selectedHistoricalBill.id}`}
            bill={selectedHistoricalBill} 
            settings={settings}
            onClose={() => setSelectedHistoricalBill(null)} 
            isHistorical={true}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
