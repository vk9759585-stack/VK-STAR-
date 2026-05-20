import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Bell, 
  Droplet, 
  Receipt, 
  Plus, 
  Minus, 
  Search, 
  Check, 
  CheckCircle2, 
  ChevronRight, 
  Sparkles, 
  ChefHat, 
  X,
  CreditCard
} from 'lucide-react';
import { Table, MenuItem, Category, Bill, Settings, CustomizationOption, OrderItem } from '../types';
import { CURRENCY_SYMBOL } from '../constants';
import { Toaster, toast } from 'sonner';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { QRCodeSVG } from 'qrcode.react';

interface CustomerDashboardProps {
  customerTableId: string;
  ownerId: string;
  tables: Table[];
  menu: MenuItem[];
  categories: Category[];
  settings: Settings | null;
  addItemToBill: (tableId: string, item: MenuItem, customizations?: CustomizationOption[]) => Promise<void>;
  updateItemQuantity: (tableId: string, itemId: string, delta: number) => Promise<void>;
  setItemQuantity: (tableId: string, itemId: string, qty: number) => Promise<void>;
  updateItemCustomizations: (tableId: string, itemId: string, customizations: CustomizationOption[]) => Promise<void>;
  updateCustomerName: (tableId: string, name: string) => Promise<void>;
  payBill: (tableId: string, method: 'cash' | 'upi' | 'card') => Promise<void>;
  bills: Bill[];
}

export function CustomerDashboard({
  customerTableId,
  ownerId,
  tables,
  menu,
  categories,
  settings,
  addItemToBill,
  updateItemQuantity,
  setItemQuantity,
  updateItemCustomizations,
  updateCustomerName,
  payBill,
  bills
}: CustomerDashboardProps) {
  const [selectedCategory, setSelectedCategory] = useState<Category | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItemForCustomization, setSelectedItemForCustomization] = useState<MenuItem | null>(null);
  const [activeCustomizations, setActiveCustomizations] = useState<CustomizationOption[]>([]);
  const [customerNameInput, setCustomerNameInput] = useState('');
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [showSuccessScreen, setShowSuccessScreen] = useState(false);
  const [isCallingService, setIsCallingService] = useState<string | null>(null);

  const activeTable = tables.find(t => t.id === customerTableId);
  const activeBill = bills.find(b => b.tableId === customerTableId && b.status === 'open');

  useEffect(() => {
    if (activeBill?.customerName) {
      setCustomerNameInput(activeBill.customerName);
    }
  }, [activeBill]);

  const handleRequestAssistance = async (type: 'waiter' | 'water' | 'bill') => {
    setIsCallingService(type);
    try {
      await updateDoc(doc(db, 'users', ownerId, 'tables', customerTableId), {
        assistanceRequest: type,
        assistanceClearedAt: null
      });
      toast.success(`${type.toUpperCase()} assistance requested!`, {
        description: 'Floor staff has been notified in real-time.',
      });
    } catch (e) {
      console.error(e);
      toast.error('Failed to request assistance. Please call floor staff.');
    } finally {
      setIsCallingService(null);
    }
  };

  const handleCancelAssistance = async () => {
    try {
      await updateDoc(doc(db, 'users', ownerId, 'tables', customerTableId), {
        assistanceRequest: null
      });
      toast.info('Assistance call cancelled.');
    } catch (e) {
      console.error(e);
    }
  };

  const handleSetCustomerName = () => {
    const trimmed = customerNameInput.trim();
    if (trimmed) {
      updateCustomerName(customerTableId, trimmed);
      toast.success(`Welcome, ${trimmed}!`, {
        description: 'Your name has been attached to the table bill.'
      });
    }
  };

  const handleSelectItem = (item: MenuItem) => {
    if (item.customizations && item.customizations.length > 0) {
      setSelectedItemForCustomization(item);
      setActiveCustomizations([]);
    } else {
      addItemToBill(customerTableId, item, []);
      toast.success(`Added ${item.name} to order`);
    }
  };

  const handleApplyCustomizations = () => {
    if (selectedItemForCustomization) {
      addItemToBill(customerTableId, selectedItemForCustomization, activeCustomizations);
      toast.success(`Added ${selectedItemForCustomization.name} to order`);
      setSelectedItemForCustomization(null);
      setActiveCustomizations([]);
    }
  };

  const toggleCustomization = (option: CustomizationOption) => {
    if (activeCustomizations.some(c => c.id === option.id)) {
      setActiveCustomizations(activeCustomizations.filter(c => c.id !== option.id));
    } else {
      setActiveCustomizations([...activeCustomizations, option]);
    }
  };

  const filteredMenu = menu.filter(item => {
    const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const getCustomizationsPrice = () => {
    return activeCustomizations.reduce((sum, c) => sum + c.price, 0);
  };

  const handleProcessCheckout = async (method: 'upi' | 'card' | 'cash') => {
    try {
      await payBill(customerTableId, method);
      setShowCheckoutModal(false);
      setShowSuccessScreen(true);
      toast.success('Thank you! Checkout registered.');
    } catch (e) {
      toast.error('Failed to checkout. Please contact counter manager.');
    }
  };

  // Generate UPI payment URL
  const getUpiUrl = () => {
    if (!settings?.upiId || !activeBill) return '';
    const total = activeBill.total;
    const payeeName = settings.restaurantName || 'Restaurant';
    const note = `Table ${activeTable?.label || customerTableId} Order`;
    return `upi://pay?pa=${settings.upiId}&pn=${encodeURIComponent(payeeName)}&am=${total}&cu=INR&tn=${encodeURIComponent(note)}`;
  };

  if (showSuccessScreen) {
    return (
      <div id="customer-success" className="min-h-screen w-full flex flex-col items-center justify-center bg-[#F8F7F4] p-6 text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="max-w-md w-full bg-white rounded-[2.5rem] p-10 shadow-2xl border border-gray-100/50 flex flex-col items-center"
        >
          <div className="w-20 h-20 bg-green-500 rounded-3xl flex items-center justify-center text-white mb-6 shadow-lg shadow-green-500/20">
            <CheckCircle2 size={40} className="animate-pulse" />
          </div>
          <h1 className="text-3xl font-display font-black text-[#1A1A1A] italic mb-1">Payment Requested!</h1>
          <p className="text-gray-400 font-bold uppercase tracking-widest text-[10px] mb-6">Table {activeTable?.label || 'Guest'}</p>
          
          <div className="bg-gray-50 rounded-2xl p-6 w-full text-left mb-8 space-y-3 font-medium text-sm text-[#4E4E4E]">
            <p className="flex justify-between border-b border-gray-100 pb-2">
              <span>Checkout Status:</span>
              <span className="font-bold text-green-600">Pending Verification</span>
            </p>
            <p className="flex justify-between">
              <span>Table Status:</span>
              <span className="font-bold text-orange-600">Needs Cleaning</span>
            </p>
            <p className="text-center text-xs text-gray-400 font-bold mt-4 pt-2 border-t border-gray-100 uppercase tracking-widest leading-relaxed">
              Staff will inspect the table Shortly. Thank you for dining with us!
            </p>
          </div>

          <button
            id="btn-return-restaurant"
            onClick={() => {
              setShowSuccessScreen(false);
              window.location.reload();
            }}
            className="w-full py-4 bg-[#1A1A1A] text-white rounded-2xl font-bold text-sm tracking-widest uppercase hover:bg-gray-800 transition-all active:scale-95 shadow-lg shadow-gray-900/10"
          >
            Go Back
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div id="customer-dashboard" className="min-h-screen w-full bg-[#F8F7F4] text-[#1A1A1A] flex flex-col">
      <Toaster position="top-center" />

      {/* Header */}
      <header id="customer-header" className="sticky top-0 z-40 bg-white border-b border-gray-100 px-4 py-3 shadow-sm flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-orange-500 rounded-xl flex items-center justify-center text-white overflow-hidden shrink-0">
            {settings?.logoUrl ? (
              <img src={settings.logoUrl} alt="Logo" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <ChefHat size={22} />
            )}
          </div>
          <div>
            <h1 className="text-lg font-display font-black text-[#1A1A1A] italic leading-tight">{settings?.restaurantName || 'Table Service'}</h1>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{settings?.tagline || 'Digital Self Service'}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeTable && (
            <div className="bg-[#1A1A1A] text-white px-3 py-1.5 rounded-full font-bold text-xs uppercase tracking-widest flex items-center gap-1.5 shadow-sm">
              <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-ping" />
              Table {activeTable.label}
            </div>
          )}
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-grow max-w-lg w-full mx-auto px-4 py-6 space-y-6 pb-28">
        
        {/* Name Registration card */}
        {!activeBill?.customerName && (
          <div id="customer-name-card" className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-3">
            <div className="flex items-center gap-2 text-orange-600">
              <Sparkles size={16} />
              <span className="text-xs font-bold uppercase tracking-wider">Start Dining Session</span>
            </div>
            <p className="text-xs text-gray-500 leading-relaxed font-semibold">
              Enter your name to initiate self-service ordering at this table.
            </p>
            <div className="flex gap-2">
              <input
                id="input-customer-name"
                className="flex-grow bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3 text-xs font-bold outline-none focus:ring-2 focus:ring-orange-500"
                placeholder="Enter Your Name..."
                value={customerNameInput}
                onChange={(e) => setCustomerNameInput(e.target.value)}
              />
              <button
                id="btn-save-customer-name"
                onClick={handleSetCustomerName}
                className="px-5 bg-orange-500 text-white rounded-2xl font-bold text-xs uppercase tracking-wider hover:bg-orange-600 transition-all active:scale-95 shrink-0"
              >
                Let's Go
              </button>
            </div>
          </div>
        )}

        {/* Real-time Waiter Service Module */}
        <div id="customer-assistance-module" className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-gray-50 pb-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-[#8E8E8E]">Floor Assistance 🛎️</span>
            {activeTable?.assistanceRequest && (
              <span className="text-[9px] font-bold text-amber-600 bg-amber-50 px-2.5 py-0.5 rounded-full flex items-center gap-1.5 animate-pulse">
                Active Call: {activeTable.assistanceRequest.toUpperCase()}
              </span>
            )}
          </div>

          {activeTable?.assistanceRequest ? (
            <div className="bg-amber-50/50 rounded-2xl p-4 border border-amber-100 text-center space-y-3">
              <p className="text-xs font-bold text-amber-800 leading-relaxed">
                🛎️ Floor waiter has been pinged. Staff is on the way to your table.
              </p>
              <button
                id="btn-cancel-assistance"
                onClick={handleCancelAssistance}
                className="px-4 py-1.5 bg-white text-gray-500 border border-gray-200 rounded-xl text-[10px] font-bold uppercase tracking-wider hover:text-red-500 hover:border-red-100 transition-colors"
              >
                Cancel Call
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <button
                id="btn-call-waiter"
                onClick={() => handleRequestAssistance('waiter')}
                disabled={isCallingService !== null}
                className="p-3 bg-gray-50 hover:bg-orange-50 hover:text-orange-600 border border-gray-100/50 rounded-2xl flex flex-col items-center justify-center gap-1.5 text-gray-500 transition-all font-bold text-[10px]"
              >
                <Bell size={18} />
                <span>Call Waiter</span>
              </button>
              <button
                id="btn-call-water"
                onClick={() => handleRequestAssistance('water')}
                disabled={isCallingService !== null}
                className="p-3 bg-gray-50 hover:bg-blue-50 hover:text-blue-600 border border-gray-100/50 rounded-2xl flex flex-col items-center justify-center gap-1.5 text-gray-500 transition-all font-bold text-[10px]"
              >
                <Droplet size={18} />
                <span>Bring Water</span>
              </button>
              <button
                id="btn-call-bill"
                onClick={() => handleRequestAssistance('bill')}
                disabled={isCallingService !== null}
                className="p-3 bg-gray-50 hover:bg-amber-50 hover:text-amber-600 border border-gray-100/50 rounded-2xl flex flex-col items-center justify-center gap-1.5 text-gray-500 transition-all font-bold text-[10px]"
              >
                <Receipt size={18} />
                <span>Request Bill</span>
              </button>
            </div>
          )}
        </div>

        {/* Active Ticket / Running Bill summary */}
        {activeBill && activeBill.items.length > 0 && (
          <div id="customer-active-ticket" className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-gray-50 pb-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#8E8E8E]">Current Table Order Tally</span>
              <span className="text-[9px] font-bold text-green-600 bg-green-50 px-2.5 py-0.5 rounded-full uppercase">
                Active Session
              </span>
            </div>

            <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
              {activeBill.items.map((item) => (
                <div key={item.id} className="flex justify-between items-start text-xs font-medium">
                  <div className="space-y-0.5">
                    <p className="text-[#1A1A1A] font-bold">{item.name}</p>
                    {item.selectedCustomizations && item.selectedCustomizations.length > 0 && (
                      <p className="text-[10px] text-gray-400 font-semibold italic">
                        + {item.selectedCustomizations.map(c => c.name).join(', ')}
                      </p>
                    )}
                    <span className="text-[10px] text-gray-400 font-bold block">
                      {CURRENCY_SYMBOL}{item.price} × {item.quantity}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 bg-gray-50 p-1.5 rounded-xl border border-gray-100 shrink-0">
                    <button
                      onClick={() => updateItemQuantity(customerTableId, item.id, -1)}
                      className="p-1 text-gray-500 hover:text-red-500 transition-colors"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="font-bold text-xs px-1 text-[#1A1A1A]">{item.quantity}</span>
                    <button
                      onClick={() => updateItemQuantity(customerTableId, item.id, 1)}
                      className="p-1 text-gray-500 hover:text-green-500 transition-colors"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-gray-50 rounded-2xl p-4 flex justify-between items-center">
              <div className="text-left">
                <span className="block text-[8px] font-bold tracking-widest uppercase text-gray-400">GRAND TOTAL:</span>
                <span className="text-2xl font-display font-black text-orange-600">{CURRENCY_SYMBOL}{activeBill.total}</span>
              </div>
              <button
                id="btn-customer-checkout"
                onClick={() => setShowCheckoutModal(true)}
                className="px-5 py-3 bg-[#1A1A1A] hover:bg-gray-800 text-white rounded-xl text-xs font-bold uppercase tracking-widest transition-all active:scale-95 shadow-md shadow-gray-900/10"
              >
                Checkout & Pay
              </button>
            </div>
          </div>
        )}

        {/* Menu Section */}
        <section id="customer-menu" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-display font-black text-[#1A1A1A] italic">Browse Food Menu</h2>
            <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{filteredMenu.length} items</div>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              id="input-menu-search"
              className="w-full bg-white border border-gray-100 rounded-2xl pl-12 pr-4 py-3.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-orange-500 shadow-sm"
              placeholder="Search dishes or beverages..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Horizontal Categories */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 pt-1">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all uppercase tracking-wider ${
                selectedCategory === 'all' 
                  ? 'bg-orange-500 text-white shadow-md shadow-orange-500/15' 
                  : 'bg-white text-gray-500 border border-gray-100 hover:bg-gray-50'
              }`}
            >
              All Items
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all uppercase tracking-wider ${
                  selectedCategory === cat 
                    ? 'bg-orange-500 text-white shadow-md shadow-orange-500/15' 
                    : 'bg-white text-gray-500 border border-gray-100 hover:bg-gray-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Menu Items Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredMenu.map((item) => (
              <motion.div
                key={item.id}
                layout
                id={`customer-menuitem-${item.id}`}
                className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm hover:shadow-md transition-shadow flex gap-4 items-start relative overflow-hidden"
              >
                {item.image ? (
                  <div className="w-20 h-20 bg-gray-50 rounded-2xl overflow-hidden shrink-0">
                    <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="w-20 h-20 bg-orange-50 text-orange-400 rounded-2xl flex items-center justify-center font-display font-semibold italic text-lg shrink-0 border border-orange-100/30 uppercase tracking-widest leading-none">
                    {item.name.substring(0, 2)}
                  </div>
                )}

                <div className="flex-grow space-y-1 text-left min-w-0">
                  <h3 className="font-bold text-sm text-[#1A1A1A] truncate">{item.name}</h3>
                  <p className="text-[11px] text-gray-400 leading-relaxed font-semibold line-clamp-2">{item.description}</p>
                  
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex flex-col">
                      <span className="text-sm font-black text-orange-600 font-display">
                        {CURRENCY_SYMBOL}{item.price}
                      </span>
                      {item.discount && (
                        <span className="text-[8px] bg-green-50 text-green-600 px-1 py-0.5 rounded-md font-bold uppercase tracking-widest w-max mt-0.5">
                          -{item.discount}{item.discountType === 'percentage' ? '%' : ' off'}
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => handleSelectItem(item)}
                      className="p-1.5 bg-orange-50 hover:bg-orange-500 text-orange-600 hover:text-white rounded-xl transition-all font-bold text-xs uppercase tracking-wider flex items-center gap-1 active:scale-95 border border-orange-100/50"
                    >
                      <Plus size={14} />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}

            {filteredMenu.length === 0 && (
              <div className="text-center py-12 text-[#8E8E8E] bg-white rounded-3xl p-6 border border-gray-100/50 w-full col-span-full">
                <p className="font-bold uppercase tracking-widest text-[10px]">No Menu Items Found</p>
                <p className="text-xs text-gray-400 mt-1">Try resetting filters or category search keyword.</p>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Floating Cart Pill (Mobile shortcut) */}
      {activeBill && activeBill.items.length > 0 && !showCheckoutModal && (
        <div className="fixed bottom-6 inset-x-4 z-40 max-w-lg mx-auto md:px-0">
          <button
            onClick={() => {
              const el = document.getElementById('customer-active-ticket');
              el?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="w-full flex items-center justify-between bg-[#1A1A1A] text-white p-4 rounded-2xl shadow-xl shadow-gray-900/10 hover:bg-gray-800 transition-all font-bold text-xs uppercase tracking-widest"
          >
            <div className="flex items-center gap-2">
              <span className="bg-orange-500 text-white w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black">
                {activeBill.items.reduce((sum, i) => sum + i.quantity, 0)}
              </span>
              <span>Running Bill Tally:</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-orange-400 text-sm font-black font-display">{CURRENCY_SYMBOL}{activeBill.total}</span>
              <ChevronRight size={14} className="text-orange-400 animate-pulse" />
            </div>
          </button>
        </div>
      )}

      {/* Checkout Modal & Dynamic UPI QR */}
      <AnimatePresence>
        {showCheckoutModal && activeBill && (
          <div id="checkout-modal-overlay" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-md">
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="bg-white rounded-t-3xl sm:rounded-[2.5rem] w-full max-w-md p-6 max-h-[90vh] overflow-y-auto shadow-2xl relative space-y-6"
            >
              <button
                onClick={() => setShowCheckoutModal(false)}
                className="absolute top-4 right-4 p-2 bg-gray-50 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-full transition-colors"
              >
                <X size={16} />
              </button>

              <div className="text-center space-y-1 shrink-0 pt-2">
                <h2 className="text-2xl font-display font-black text-[#1A1A1A] italic">Secure Self Checkout</h2>
                <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">Table {activeTable?.label || 'Guest'}</p>
              </div>

              {/* QR Generation */}
              {settings?.upiId ? (
                <div className="flex flex-col items-center bg-gray-50 rounded-2xl p-6 text-center space-y-4">
                  <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
                    <QRCodeSVG 
                      value={getUpiUrl()} 
                      size={180}
                      level="H"
                      includeMargin={true}
                    />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-[#1A1A1A] uppercase tracking-wide">Scan with any UPI App</p>
                    <p className="text-[10px] text-gray-400 font-medium">GPay, PhonePe, Paytm, or BHIM</p>
                  </div>
                  <div className="text-sm font-bold text-orange-600 bg-orange-50 px-4 py-1.5 rounded-full font-display">
                    AMOUNT DUE: {CURRENCY_SYMBOL}{activeBill.total}
                  </div>
                </div>
              ) : (
                <div className="bg-amber-50 rounded-2xl p-4 text-center border border-amber-100">
                  <p className="text-xs font-bold text-amber-800 leading-relaxed">
                    UPI Payment not configured. Please use Card or Cash at the counter.
                  </p>
                </div>
              )}

              {/* Payment Methods */}
              <div className="space-y-3 shrink-0">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#8E8E8E]">Select Settlement Method</p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => handleProcessCheckout('upi')}
                    className="p-3 bg-gray-50 hover:bg-orange-50 border border-gray-100 rounded-2xl flex flex-col items-center gap-1.5 text-xs font-bold transition-all"
                  >
                    <CheckCircle2 size={16} className="text-orange-500" />
                    <span>UPI Paid</span>
                  </button>
                  <button
                    onClick={() => handleProcessCheckout('card')}
                    className="p-3 bg-gray-50 hover:bg-orange-50 border border-gray-100 rounded-2xl flex flex-col items-center gap-1.5 text-xs font-bold transition-all"
                  >
                    <CreditCard size={16} className="text-blue-500" />
                    <span>Card Paid</span>
                  </button>
                  <button
                    onClick={() => handleProcessCheckout('cash')}
                    className="p-3 bg-gray-50 hover:bg-orange-50 border border-gray-100 rounded-2xl flex flex-col items-center gap-1.5 text-xs font-bold transition-all"
                  >
                    <Receipt size={16} className="text-green-500" />
                    <span>Cash Paid</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Customizations Modal */}
      <AnimatePresence>
        {selectedItemForCustomization && (
          <div id="customizations-modal-overlay" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-md">
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="bg-white rounded-t-3xl sm:rounded-[2.5rem] w-full max-w-md p-6 max-h-[90vh] overflow-y-auto shadow-2xl relative space-y-6 text-left"
            >
              <button
                onClick={() => setSelectedItemForCustomization(null)}
                className="absolute top-4 right-4 p-2 bg-gray-50 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-full transition-colors"
              >
                <X size={16} />
              </button>

              <div className="space-y-1">
                <span className="text-[8px] bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">
                  Customize Dish
                </span>
                <h2 className="text-2xl font-display font-black text-[#1A1A1A] italic">{selectedItemForCustomization.name}</h2>
                <p className="text-xs text-gray-400 font-medium leading-relaxed">{selectedItemForCustomization.description}</p>
              </div>

              <div className="space-y-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#8E8E8E]">Available Customizations</p>
                <div className="space-y-2">
                  {selectedItemForCustomization.customizations?.map((option) => {
                    const isSelected = activeCustomizations.some(c => c.id === option.id);
                    return (
                      <button
                        key={option.id}
                        onClick={() => toggleCustomization(option)}
                        className={`w-full flex items-center justify-between p-3.5 rounded-2xl border transition-all font-bold text-xs ${
                          isSelected 
                            ? 'border-orange-500 bg-orange-50/30 text-orange-600' 
                            : 'border-gray-100 bg-gray-50/50 text-gray-500 hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-colors ${
                            isSelected ? 'bg-orange-500 border-orange-500 text-white' : 'border-gray-200'
                          }`}>
                            {isSelected && <Check size={12} />}
                          </div>
                          <span>{option.name}</span>
                        </div>
                        <span className="font-display font-black">+{CURRENCY_SYMBOL}{option.price}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-gray-50 p-4 rounded-2xl flex items-center justify-between">
                <div>
                  <span className="block text-[8px] font-bold uppercase tracking-widest text-gray-400">Total Selection Price:</span>
                  <span className="text-xl font-display font-black text-orange-600">
                    {CURRENCY_SYMBOL}{selectedItemForCustomization.price + getCustomizationsPrice()}
                  </span>
                </div>
                <button
                  id="btn-apply-customizations"
                  onClick={handleApplyCustomizations}
                  className="px-6 py-3 bg-[#1A1A1A] hover:bg-gray-800 text-white rounded-xl text-xs font-bold uppercase tracking-widest transition-all active:scale-95 shadow-md"
                >
                  Confirm Item
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
