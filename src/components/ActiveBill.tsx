import { Bill, MenuItem, CustomizationOption, OrderItem, Settings } from '../types';
import { Plus, Minus, ReceiptText, CreditCard, ChevronRight, Settings2, QrCode, IndianRupee, X, Check, Printer, FileText, Sparkles, Pencil, Phone, Calendar, MessageSquare, ShieldCheck, Users, Calculator, Image as ImageIcon, AlertTriangle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useState, useEffect, ChangeEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { getMenuSuggestions } from '../services/aiService';

interface ActiveBillProps {
  bill: Bill | null;
  menu: MenuItem[];
  settings?: Settings | null;
  onUpdateQuantity: (itemId: string, delta: number) => void;
  onSetQuantity?: (itemId: string, quantity: number) => void;
  onUpdateCustomerInfo: (updates: { customerName?: string, customerId?: string }) => void;
  onAddItem: (item: MenuItem, customizations?: CustomizationOption[]) => void;
  onUpdateCustomizations: (itemId: string, customizations: CustomizationOption[]) => void;
  onPay: (method: 'cash' | 'upi' | 'card') => void;
  onPrint?: () => void;
  isMobile?: boolean;
}

interface QuantityInputProps {
  value: number;
  onChange: (val: number) => void;
}

function QuantityInput({ value, onChange }: QuantityInputProps) {
  const [localValue, setLocalValue] = useState(value.toString());

  useEffect(() => {
    setLocalValue(value.toString());
  }, [value]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLocalValue(val);
    
    if (val === '') return;
    
    const num = parseInt(val);
    if (!isNaN(num) && num >= 0) {
      onChange(num);
    }
  };

  return (
    <input 
      type="number"
      min="0"
      value={localValue}
      onChange={handleChange}
      onFocus={(e) => e.target.select()}
      className="text-[10px] font-bold w-10 text-center bg-transparent focus:bg-white rounded outline-none border-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none text-[#1A1A1A]"
    />
  );
}

export function ActiveBill({ bill, menu, settings, onUpdateQuantity, onSetQuantity, onUpdateCustomizations, onUpdateCustomerInfo, onAddItem, onPay, onPrint, isMobile = false }: ActiveBillProps) {
  const CURRENCY_SYMBOL = settings?.currency || '₹';
  const UPI_ID = settings?.upiId || 'Q892750370@ybl';
  const [showSettings, setShowSettings] = useState(false);
  const [showPaymentSelector, setShowPaymentSelector] = useState(false);
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [splitType, setSplitType] = useState<'equal' | 'item' | null>(null);
  const [guestCount, setGuestCount] = useState(2);
  const [guestItemAssignments, setGuestItemAssignments] = useState<Record<string, number>>({}); // itemId -> guestIndex (0 to guestCount-1)
  
  const [confirmingMethod, setConfirmingMethod] = useState<'cash' | 'upi' | 'card' | null>(null);
  const [sortBy, setSortBy] = useState<'added' | 'name'>('added');
  
  // Card Payment States
  const [cardDetails, setCardDetails] = useState({
    number: '',
    expiry: '',
    enquiry: '',
    mobile: ''
  });
  const [isProcessingCard, setIsProcessingCard] = useState(false);

  const [suggestions, setSuggestions] = useState<MenuItem[]>([]);
  const [isSuggesting, setIsSuggesting] = useState(false);
  
  const [selectedItemForOptions, setSelectedItemForOptions] = useState<MenuItem | null>(null);
  const [editingBillItemId, setEditingBillItemId] = useState<string | null>(null);
  const [activeCustomizations, setActiveCustomizations] = useState<CustomizationOption[]>([]);

  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState('');
  const [paymentError, setPaymentError] = useState(false);
  const [failedReason, setFailedReason] = useState('');
  const [showFinalPaymentConfirm, setShowFinalPaymentConfirm] = useState(false);
  const [methodToFinalize, setMethodToFinalize] = useState<'cash' | 'upi' | 'card' | null>(null);

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'cash' | 'upi' | 'card' | null>(null);

  const [showMobileConfirm, setShowMobileConfirm] = useState(false);
  const [mobileMethodToConfirm, setMobileMethodToConfirm] = useState<'cash' | 'upi' | 'card' | null>(null);

  useEffect(() => {
    if (bill && bill.items.length > 0) {
      const fetchSuggestions = async () => {
        setIsSuggesting(true);
        try {
          const suggestionIds = await getMenuSuggestions(bill.items, menu);
          const suggestedItems = menu.filter(m => suggestionIds.includes(m.id));
          setSuggestions(suggestedItems);
        } finally {
          setIsSuggesting(false);
        }
      };
      
      const timer = setTimeout(fetchSuggestions, 3000); // Increased debounce to 3s to save quota
      return () => clearTimeout(timer);
    }
  }, [bill?.id, bill?.items.length, menu.length]); // Safer dependency array

  if (!bill) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center p-8 bg-white/50 rounded-3xl border-2 border-dashed border-gray-200">
        <ReceiptText size={48} className="text-gray-300 mb-4" />
        <p className="text-gray-400 font-medium">Select a table to start an order</p>
      </div>
    );
  }

  const isEmpty = bill.items.length === 0;

  const guestTotals = Array.from({ length: guestCount }).map((_, gi) => 
    bill.items.reduce((sum, item) => {
      if (guestItemAssignments[item.id] === gi) {
        let finalPrice = item.price;
        if (item.discount && item.discount > 0) {
          if (item.discountType === 'percentage') {
            finalPrice = item.price * (1 - item.discount / 100);
          } else {
            finalPrice = Math.max(0, item.price - item.discount);
          }
        }
        const customizationsTotal = item.selectedCustomizations?.reduce((s, c) => s + c.price, 0) || 0;
        return sum + (finalPrice + customizationsTotal) * item.quantity;
      }
      return sum;
    }, 0)
  );

  const totalAssigned = guestTotals.reduce((a, b) => a + b, 0);
  const unassignedBalance = bill.total - totalAssigned;

  const handleSuggestionClick = (item: MenuItem) => {
    if (item.customizations && item.customizations.length > 0) {
      setSelectedItemForOptions(item);
      setEditingBillItemId(null);
      setActiveCustomizations([]);
    } else {
      onAddItem(item);
    }
  };

  const handleEditItemCustomizations = (item: OrderItem) => {
    const menuItem = menu.find(m => m.id === item.menuItemId);
    if (menuItem && menuItem.customizations && menuItem.customizations.length > 0) {
      setSelectedItemForOptions(menuItem);
      setEditingBillItemId(item.id);
      setActiveCustomizations(item.selectedCustomizations || []);
    }
  };

  const toggleCustomization = (option: CustomizationOption) => {
    setActiveCustomizations(prev => 
      prev.find(o => o.id === option.id)
        ? prev.filter(o => o.id !== option.id)
        : [...prev, option]
    );
  };

  const handleConfirmAdd = () => {
    if (selectedItemForOptions) {
      if (editingBillItemId) {
        onUpdateCustomizations(editingBillItemId, activeCustomizations);
      } else {
        onAddItem(selectedItemForOptions, activeCustomizations);
      }
      setSelectedItemForOptions(null);
      setEditingBillItemId(null);
      setActiveCustomizations([]);
    }
  };

  const handleExportTxt = () => {
    if (!bill) return;
    const itemsText = bill.items.map(item => {
      let finalPrice = item.price;
      if (item.discount && item.discount > 0) {
        if (item.discountType === 'percentage') {
          finalPrice = item.price * (1 - item.discount / 100);
        } else {
          finalPrice = Math.max(0, item.price - item.discount);
        }
      }
      const itemPrice = finalPrice + (item.selectedCustomizations?.reduce((s, c) => s + c.price, 0) || 0);
      const itemTotal = itemPrice * item.quantity;
      let text = `${item.quantity}x ${item.name}`;
      if (item.discount && item.discount > 0) {
        text += ` (Disc: ${item.discountType === 'percentage' ? `${item.discount}%` : `${CURRENCY_SYMBOL}${item.discount}`})`;
      }
      text += ` - ${CURRENCY_SYMBOL}${itemTotal.toFixed(2)}`;
      
      if (item.selectedCustomizations?.length) {
        text += `\n   + ${item.selectedCustomizations.map(c => c.name).join(', ')}`;
      }
      return text;
    }).join('\n');

    const content = `${settings?.restaurantName || 'Resto Bill'}\n` +
      `==========================\n` +
      `Bill ID: ${bill.id.toUpperCase()}\n` +
      `Table: ${bill.tableId.split('-')[1]}\n` +
      `Customer: ${bill.customerName || 'Walk-in Guest'}\n` +
      `Date: ${new Date(bill.createdAt).toLocaleString()}\n` +
      `==========================\n` +
      `ITEMS:\n${itemsText}\n` +
      `==========================\n` +
      `Subtotal: ${CURRENCY_SYMBOL}${bill.subtotal.toFixed(2)}\n` +
      `TOTAL: ${CURRENCY_SYMBOL}${bill.total.toFixed(2)}\n` +
      `==========================\n` +
      `Paid via: ${bill.paymentMethod?.toUpperCase() || 'Pending'}\n` +
      `==========================\n` +
      `Thank you for dining with us!`;

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bill_${bill.tableId}_${bill.id.slice(-8)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleConfirmPayment = (method: 'cash' | 'upi' | 'card', bypassMobileConfirm = false) => {
    if (isMobile && !bypassMobileConfirm) {
      setMobileMethodToConfirm(method);
      setShowMobileConfirm(true);
      return;
    }

    setVerificationStatus('Connecting to secure gateway...');
    setIsVerifyingPayment(true);
    setPaymentError(false);
    setFailedReason('');
    setConfirmingMethod(null);
    setShowPaymentSelector(false);

    // Simulation steps
    const steps = [
      { msg: 'Validating billing amount...', delay: 800 },
      { msg: 'Requesting authorization...', delay: 1600 },
      { msg: 'Verifying with bank...', delay: 2400 },
      { msg: 'Finalizing transaction...', delay: 3200 }
    ];

    // 20% chance of failure for simulation
    const willFail = Math.random() < 0.2;
    const failureStepIndex = willFail ? Math.floor(Math.random() * 3) : -1;

    steps.forEach((step, index) => {
      setTimeout(() => {
        if (paymentError) return;

        if (index === failureStepIndex) {
          setPaymentError(true);
          setFailedReason(
            method === 'card' 
              ? 'There was a problem completing your transaction using VISA •••• 1376. Please try again.'
              : 'Connection Timeout. Please check your network and try again.'
          );
          setVerificationStatus('Transaction Failed');
          return;
        }

        setVerificationStatus(step.msg);
        if (index === steps.length - 1) {
          setTimeout(() => {
            setIsVerifyingPayment(false);
            onPay(method);
          }, 800);
        }
      }, step.delay);
    });
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100 relative">
      <AnimatePresence>
        {isVerifyingPayment && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white rounded-[3rem] p-10 flex flex-col items-center max-w-sm w-full shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-1.5 bg-gray-100">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 3.5, ease: "linear" }}
                  className={`h-full shadow-[0_0_10px_rgba(249,115,22,0.5)] ${paymentError ? 'bg-red-500' : 'bg-orange-500'}`}
                />
              </div>

              <div className="relative mb-8">
                <motion.div
                  animate={{ 
                    scale: paymentError ? 1 : [1, 1.1, 1],
                    rotate: paymentError ? 0 : [0, 5, -5, 0]
                  }}
                  transition={{ repeat: Infinity, duration: 2 }}
                  className={`w-24 h-24 rounded-[2rem] flex items-center justify-center transition-colors ${paymentError ? 'bg-red-100 text-red-600' : 'bg-orange-100 text-orange-600'}`}
                >
                  {paymentError ? <X size={48} strokeWidth={3} /> : <ShieldCheck size={48} />}
                </motion.div>
                {!paymentError && (
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 3, ease: "linear" }}
                    className="absolute inset-[-10px] border-4 border-dashed border-orange-200 rounded-[2.5rem]"
                  />
                )}
              </div>

              <h3 className={`font-display font-black text-2xl mb-2 italic ${paymentError ? 'text-red-600' : 'text-[#1A1A1A]'}`}>
                {paymentError ? 'Payment Failed' : 'Security Check'}
              </h3>
              
              <div className="flex flex-col items-center gap-2 mb-6">
                <p className={`text-center text-[11px] font-bold uppercase tracking-widest ${paymentError ? 'text-red-400' : 'text-gray-400'}`}>
                   {verificationStatus}
                </p>
                {paymentError && (
                   <p className="text-center text-xs font-medium text-gray-500 px-4 leading-relaxed mt-2">
                     {failedReason}
                   </p>
                )}
              </div>

              {paymentError ? (
                <div className="w-full space-y-3">
                  <button
                    onClick={() => handleConfirmPayment(methodToFinalize || 'card')}
                    className="w-full py-4 bg-orange-500 text-white rounded-2xl font-black text-[10px] tracking-[0.2em] uppercase hover:bg-orange-600 transition-all active:scale-95 shadow-lg shadow-orange-200"
                  >
                    Try Again
                  </button>
                  <button
                    onClick={() => {
                      setIsVerifyingPayment(false);
                      setPaymentError(false);
                    }}
                    className="w-full py-4 bg-gray-50 text-gray-400 rounded-2xl font-black text-[10px] tracking-[0.2em] uppercase hover:bg-gray-100 hover:text-gray-600 transition-all active:scale-95 italic"
                  >
                    Cancel Verification
                  </button>
                </div>
              ) : (
                <div className="w-full space-y-3">
                  <div className="flex justify-between items-center p-4 bg-gray-50 rounded-2xl border border-gray-100">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Amount</span>
                    <span className="font-display font-black text-lg text-orange-600">{CURRENCY_SYMBOL}{bill.total.toFixed(2)}</span>
                  </div>
                </div>
              )}

              {!paymentError && (
                <p className="mt-8 text-[9px] text-gray-400 font-medium text-center leading-relaxed">
                  Please keep this screen open. Verifying transaction with encrypted bank connection...
                </p>
              )}
            </motion.div>
          </motion.div>
        )}

        {showSplitModal && (
          <div className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white rounded-[3rem] p-8 flex flex-col items-center max-w-md w-full shadow-2xl relative max-h-[90vh]"
            >
              <button onClick={() => setShowSplitModal(false)} className="absolute top-6 right-6 text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
              
              <div className="w-12 h-12 bg-orange-100 rounded-2xl flex items-center justify-center text-orange-600 mb-4">
                <Calculator size={24} />
              </div>
              
              <h3 className="font-display font-bold text-2xl mb-1 text-[#1A1A1A]">Split Bill</h3>
              <p className="text-sm text-gray-400 mb-8 font-mono">Table {bill.tableId.split('-')[1]} • Total: {CURRENCY_SYMBOL}{bill.total.toFixed(2)}</p>

              <div className="flex gap-2 mb-8 bg-gray-50 p-1 rounded-2xl w-full">
                <button 
                  onClick={() => setSplitType('equal')}
                  className={`flex-grow py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${splitType === 'equal' ? 'bg-white shadow-sm text-orange-600' : 'text-gray-400 hover:text-gray-600'}`}
                >
                  Equal Split
                </button>
                <button 
                  onClick={() => setSplitType('item')}
                  className={`flex-grow py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${splitType === 'item' ? 'bg-white shadow-sm text-orange-600' : 'text-gray-400 hover:text-gray-600'}`}
                >
                  By Item
                </button>
              </div>

              {splitType === 'equal' && (
                <div className="w-full space-y-6">
                  <div className="space-y-4">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block text-center">Number of Guests</label>
                    <div className="flex items-center justify-center gap-6">
                      <button 
                        onClick={() => setGuestCount(Math.max(2, guestCount - 1))}
                        className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center text-gray-600 hover:bg-orange-50 hover:text-orange-600 transition-all shadow-sm"
                      >
                        <Minus size={20} />
                      </button>
                      <div className="flex flex-col items-center">
                        <span className="text-5xl font-display font-black text-[#1A1A1A] italic">{guestCount}</span>
                        <span className="text-[10px] font-bold text-gray-300 uppercase tracking-widest">People</span>
                      </div>
                      <button 
                        onClick={() => setGuestCount(guestCount + 1)}
                        className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center text-gray-600 hover:bg-orange-50 hover:text-orange-600 transition-all shadow-sm"
                      >
                        <Plus size={20} />
                      </button>
                    </div>
                  </div>

                  <div className="bg-orange-50 rounded-[2rem] p-8 border border-orange-100 flex flex-col items-center">
                    <p className="text-[10px] font-bold text-orange-600 uppercase tracking-widest mb-2">Each Guest Pays</p>
                    <div className="flex items-baseline gap-1">
                      <span className="text-lg font-bold text-orange-700">{CURRENCY_SYMBOL}</span>
                      <span className="text-4xl font-display font-black text-orange-700 italic">
                        {(bill.total / guestCount).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {splitType === 'item' && (
                <div className="w-full flex-grow overflow-y-auto space-y-6 pr-2 scrollbar-none">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Number of Guests</label>
                      <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-1">
                        <button 
                          onClick={() => setGuestCount(Math.max(2, guestCount - 1))}
                          className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-gray-600 hover:text-orange-600 shadow-sm transition-all"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="text-sm font-bold w-4 text-center">{guestCount}</span>
                        <button 
                          onClick={() => setGuestCount(guestCount + 1)}
                          className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-gray-600 hover:text-orange-600 shadow-sm transition-all"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      {bill.items.map(item => {
                        const itemPrice = (item.price + (item.selectedCustomizations?.reduce((s, c) => s + c.price, 0) || 0)) * item.quantity;
                        return (
                          <div key={`split-${item.id}`} className="bg-gray-50 p-4 rounded-3xl border border-gray-100 group hover:border-orange-200 transition-colors">
                            <div className="flex justify-between items-start mb-3">
                              <div>
                                <p className="text-xs font-bold text-[#1A1A1A] uppercase tracking-tight">{item.name}</p>
                                <p className="text-[10px] text-gray-400 font-mono italic">{item.quantity}x {CURRENCY_SYMBOL}{(itemPrice / item.quantity).toFixed(2)}</p>
                              </div>
                              <span className="text-xs font-black text-orange-600">{CURRENCY_SYMBOL}{itemPrice.toFixed(2)}</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {Array.from({ length: guestCount }).map((_, gi) => (
                                <button
                                  key={gi}
                                  onClick={() => setGuestItemAssignments({...guestItemAssignments, [item.id]: gi})}
                                  className={`
                                    flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-bold uppercase transition-all
                                    ${guestItemAssignments[item.id] === gi 
                                      ? 'bg-orange-500 text-white shadow-lg shadow-orange-200' 
                                      : 'bg-white text-gray-400 border border-gray-100 hover:border-gray-300'
                                    }
                                  `}
                                >
                                  <Users size={12} />
                                  <span>G{gi + 1}</span>
                                </button>
                              ))}
                              <button
                                onClick={() => {
                                  const newAssignments = {...guestItemAssignments};
                                  delete newAssignments[item.id];
                                  setGuestItemAssignments(newAssignments);
                                }}
                                className={`
                                  flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-bold uppercase transition-all
                                  ${guestItemAssignments[item.id] === undefined 
                                    ? 'bg-gray-400 text-white' 
                                    : 'bg-white text-gray-300 border border-gray-100 hover:border-gray-300'
                                  }
                                `}
                              >
                                <span>Unassigned</span>
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <div className="pt-6 border-t-2 border-dashed border-gray-100 space-y-4">
                    <div className="flex justify-between items-end mb-2">
                       <h5 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Assignment Summary</h5>
                       <span className={`text-[10px] font-bold uppercase ${unassignedBalance > 0.01 ? 'text-orange-500' : 'text-green-500'}`}>
                         {unassignedBalance > 0.01 ? `${CURRENCY_SYMBOL}${unassignedBalance.toFixed(2)} Unassigned` : 'Fully Assigned'}
                       </span>
                    </div>

                    <div className="h-3 w-full bg-gray-100 rounded-full flex overflow-hidden shadow-inner mb-6">
                      {guestTotals.map((total, gi) => (
                        <div 
                          key={`bar-${gi}`}
                          style={{ width: `${(total / bill.total) * 100}%` }}
                          className={`h-full transition-all duration-500 ${
                            gi % 3 === 0 ? 'bg-orange-500' : gi % 3 === 1 ? 'bg-orange-400' : 'bg-orange-300'
                          }`}
                        />
                      ))}
                      {unassignedBalance > 0 && (
                        <div 
                          style={{ width: `${(unassignedBalance / bill.total) * 100}%` }}
                          className="h-full bg-gray-200 animate-pulse"
                        />
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {Array.from({ length: guestCount }).map((_, gi) => {
                        const guestTotal = guestTotals[gi];
                        return (
                          <div key={`summary-${gi}`} className={`p-4 rounded-3xl border transition-all ${guestTotal > 0 ? 'bg-white border-orange-200 shadow-lg shadow-orange-100/50' : 'bg-gray-50 border-transparent opacity-40'}`}>
                            <div className="flex items-center gap-2 mb-1">
                              <div className={`w-2 h-2 rounded-full ${gi % 3 === 0 ? 'bg-orange-500' : gi % 3 === 1 ? 'bg-orange-400' : 'bg-orange-300'}`} />
                              <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Guest {gi + 1}</p>
                            </div>
                            <p className="text-base font-display font-black text-[#1A1A1A] leading-none italic">{CURRENCY_SYMBOL}{guestTotal.toFixed(2)}</p>
                          </div>
                        )
                      })}
                      {unassignedBalance > 0.01 && (
                        <div className="p-4 rounded-3xl border border-dashed border-orange-300 text-center bg-orange-50/30 flex flex-col items-center justify-center">
                          <p className="text-[8px] font-black text-orange-400 uppercase mb-1 tracking-widest">Remaining</p>
                          <p className="text-sm font-black text-orange-600 leading-none italic">{CURRENCY_SYMBOL}{unassignedBalance.toFixed(2)}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <button
                onClick={() => setShowSplitModal(false)}
                className="w-full py-4 mt-8 bg-[#1A1A1A] text-white rounded-[1.5rem] font-bold text-[10px] tracking-widest uppercase shadow-xl shadow-gray-200 active:scale-95 transition-all"
              >
                Done
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedItemForOptions && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-sm rounded-[2rem] overflow-hidden shadow-2xl relative"
            >
              <button 
                onClick={() => setSelectedItemForOptions(null)}
                className="absolute top-6 right-6 text-gray-400 hover:text-gray-600 z-10"
              >
                <X size={24} />
              </button>

              <div className="flex flex-col max-h-[80vh]">
                <div className="p-8 pb-4">
                  <div className="mb-6">
                    <h4 className="text-[10px] font-bold text-orange-500 uppercase tracking-widest mb-1">{selectedItemForOptions.category}</h4>
                    <h3 className="text-2xl font-display font-bold text-[#1A1A1A]">{selectedItemForOptions.name}</h3>
                    <p className="text-sm text-gray-400 mt-2">{selectedItemForOptions.description}</p>
                  </div>
                </div>

                <div className="px-8 overflow-y-auto flex-grow pb-4">
                  <div className="space-y-4">
                    <h5 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Select Customizations</h5>
                    <div className="grid gap-2">
                      {selectedItemForOptions.customizations?.map((opt) => {
                        const isSelected = activeCustomizations.some(o => o.id === opt.id);
                        return (
                          <button
                            key={opt.id}
                            onClick={() => toggleCustomization(opt)}
                            className={`
                              flex items-center justify-between p-4 rounded-2xl border transition-all
                              ${isSelected 
                                ? 'bg-orange-50 border-orange-200 text-orange-700' 
                                : 'bg-gray-50 border-gray-100 text-gray-600 hover:bg-white hover:border-gray-200'
                              }
                            `}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`
                                w-5 h-5 rounded-md flex items-center justify-center border transition-all
                                ${isSelected ? 'bg-orange-500 border-orange-500 text-white' : 'bg-white border-gray-300'}
                              `}>
                                {isSelected && <Check size={14} strokeWidth={3} />}
                              </div>
                              <span className="text-sm font-bold">{opt.name}</span>
                            </div>
                            <span className="text-xs font-mono font-bold">
                              {opt.price > 0 ? `+${CURRENCY_SYMBOL}${opt.price.toFixed(2)}` : 'Free'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="p-8 pt-4 bg-gray-50 border-t border-gray-100">
                  <button
                    onClick={handleConfirmAdd}
                    className="w-full py-4 bg-[#1A1A1A] text-white rounded-2xl font-bold text-sm tracking-widest uppercase shadow-lg shadow-gray-200 active:scale-95 transition-all flex items-center justify-center gap-3"
                  >
                    <span>{editingBillItemId ? 'Update Item' : 'Add to Bill'}</span>
                    <div className="w-1.5 h-1.5 rounded-full bg-white/30" />
                    <span>{CURRENCY_SYMBOL}{(selectedItemForOptions.price + activeCustomizations.reduce((s, c) => s + c.price, 0)).toFixed(2)}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPaymentSelector && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white rounded-[3rem] p-10 flex flex-col items-center max-w-sm w-full shadow-2xl relative border border-gray-100"
            >
              <div className="w-16 h-16 bg-orange-50 rounded-[1.5rem] flex items-center justify-center text-orange-600 mb-6 shadow-inner">
                <ReceiptText size={32} />
              </div>
              
              <h3 className="font-display font-black text-2xl mb-1 text-[#1A1A1A] italic">Settle Bill</h3>
              <p className="text-sm text-gray-400 mb-8 font-mono">Table {bill.tableId.split('-')[1]} • {CURRENCY_SYMBOL}{bill.total.toFixed(2)}</p>
              
              <div className="grid grid-cols-3 gap-3 w-full mb-10">
                {/* UPI Option */}
                <button
                  onClick={() => setSelectedPaymentMethod('upi')}
                  className={`
                    flex flex-col items-center gap-3 p-4 rounded-2xl border-2 transition-all duration-300 group relative
                    ${selectedPaymentMethod === 'upi' 
                      ? 'bg-orange-50 border-orange-500 shadow-lg shadow-orange-100' 
                      : 'bg-gray-50 border-transparent hover:border-gray-200'
                    }
                  `}
                >
                  <div className={`
                    w-12 h-12 rounded-xl flex items-center justify-center transition-all
                    ${selectedPaymentMethod === 'upi' ? 'bg-orange-500 text-white' : 'bg-white text-orange-400 group-hover:text-orange-500'}
                  `}>
                    <QrCode size={24} />
                  </div>
                  <span className={`text-[10px] font-black uppercase tracking-tighter ${selectedPaymentMethod === 'upi' ? 'text-orange-600' : 'text-gray-400'}`}>UPI</span>
                  {selectedPaymentMethod === 'upi' && (
                    <motion.div layoutId="payment-tick" className="absolute -top-2 -right-2 w-5 h-5 bg-orange-500 text-white rounded-full flex items-center justify-center shadow-md">
                      <Check size={12} strokeWidth={4} />
                    </motion.div>
                  )}
                </button>

                {/* Card Option */}
                <button
                  onClick={() => setSelectedPaymentMethod('card')}
                  className={`
                    flex flex-col items-center gap-3 p-4 rounded-2xl border-2 transition-all duration-300 group relative
                    ${selectedPaymentMethod === 'card' 
                      ? 'bg-blue-50 border-blue-500 shadow-lg shadow-blue-100' 
                      : 'bg-gray-50 border-transparent hover:border-gray-200'
                    }
                  `}
                >
                  <div className={`
                    w-12 h-12 rounded-xl flex items-center justify-center transition-all
                    ${selectedPaymentMethod === 'card' ? 'bg-blue-500 text-white' : 'bg-white text-blue-400 group-hover:text-blue-500'}
                  `}>
                    <CreditCard size={24} />
                  </div>
                  <span className={`text-[10px] font-black uppercase tracking-tighter ${selectedPaymentMethod === 'card' ? 'text-blue-600' : 'text-gray-400'}`}>Card</span>
                  {selectedPaymentMethod === 'card' && (
                    <motion.div layoutId="payment-tick" className="absolute -top-2 -right-2 w-5 h-5 bg-blue-500 text-white rounded-full flex items-center justify-center shadow-md">
                      <Check size={12} strokeWidth={4} />
                    </motion.div>
                  )}
                </button>

                {/* Cash Option */}
                <button
                  onClick={() => setSelectedPaymentMethod('cash')}
                  className={`
                    flex flex-col items-center gap-3 p-4 rounded-2xl border-2 transition-all duration-300 group relative
                    ${selectedPaymentMethod === 'cash' 
                      ? 'bg-emerald-50 border-emerald-500 shadow-lg shadow-emerald-100' 
                      : 'bg-gray-50 border-transparent hover:border-gray-200'
                    }
                  `}
                >
                  <div className={`
                    w-12 h-12 rounded-xl flex items-center justify-center transition-all
                    ${selectedPaymentMethod === 'cash' ? 'bg-emerald-500 text-white' : 'bg-white text-emerald-400 group-hover:text-emerald-500'}
                  `}>
                    <IndianRupee size={24} />
                  </div>
                  <span className={`text-[10px] font-black uppercase tracking-tighter ${selectedPaymentMethod === 'cash' ? 'text-emerald-600' : 'text-gray-400'}`}>Cash</span>
                  {selectedPaymentMethod === 'cash' && (
                    <motion.div layoutId="payment-tick" className="absolute -top-2 -right-2 w-5 h-5 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-md">
                      <Check size={12} strokeWidth={4} />
                    </motion.div>
                  )}
                </button>
              </div>

              <div className="w-full space-y-4">
                <button
                  disabled={!selectedPaymentMethod}
                  onClick={() => {
                    if (selectedPaymentMethod === 'card' || selectedPaymentMethod === 'upi') {
                      setConfirmingMethod(selectedPaymentMethod);
                      setShowPaymentSelector(false);
                      setSelectedPaymentMethod(null);
                    } else if (selectedPaymentMethod === 'cash') {
                      setMethodToFinalize('cash');
                      handleConfirmPayment('cash');
                      setSelectedPaymentMethod(null);
                    }
                  }}
                  className={`
                    w-full py-5 rounded-[2rem] font-black text-[11px] tracking-[0.25em] uppercase transition-all shadow-xl active:scale-95 flex items-center justify-center gap-3
                    ${selectedPaymentMethod 
                      ? 'bg-orange-500 text-white shadow-orange-200' 
                      : 'bg-gray-100 text-gray-300 shadow-none cursor-not-allowed'
                    }
                  `}
                >
                  {selectedPaymentMethod ? 'Initiate Payment' : 'Select Method'}
                  <ChevronRight size={16} strokeWidth={3} className={selectedPaymentMethod ? 'translate-x-0' : 'translate-x-[-4px] opacity-0'} />
                </button>

                <button
                  onClick={() => {
                    setShowPaymentSelector(false);
                    setSelectedPaymentMethod(null);
                  }}
                  className="w-full flex items-center justify-center gap-2 text-gray-400 font-black text-[9px] tracking-[0.2em] uppercase hover:text-gray-600 transition-colors py-2"
                >
                  <X size={14} className="group-hover:rotate-90 transition-transform" />
                  Discard and Review
                </button>
              </div>

              <div className="mt-8 flex items-center gap-2 px-4 py-2 bg-gray-50 rounded-full border border-gray-100">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Secure Encrypted Gateway</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmingMethod === 'card' && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white rounded-[3rem] p-8 flex flex-col max-w-sm w-full shadow-2xl border border-gray-100"
            >
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center text-orange-600">
                    <CreditCard size={20} />
                  </div>
                  <h3 className="font-display font-black text-xl text-[#1A1A1A] italic">Card Payment</h3>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setConfirmingMethod(null)} className="text-gray-400 hover:text-gray-600">
                    <X size={20} />
                  </button>
                </div>
              </div>

              <div className="space-y-4 mb-8">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1">
                    <CreditCard size={10} /> Card Number
                  </label>
                  <input 
                    type="text"
                    placeholder="0000 0000 0000 0000"
                    value={cardDetails.number}
                    onChange={(e) => setCardDetails({...cardDetails, number: e.target.value})}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-mono focus:ring-2 focus:ring-orange-200 outline-none transition-all"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1">
                      <Calendar size={10} /> Expiry Date
                    </label>
                    <input 
                      type="text"
                      placeholder="MM/YY"
                      value={cardDetails.expiry}
                      onChange={(e) => setCardDetails({...cardDetails, expiry: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-mono focus:ring-2 focus:ring-orange-200 outline-none transition-all"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1">
                      <Phone size={10} /> Mobile Number
                    </label>
                    <input 
                      type="tel"
                      placeholder="9876543210"
                      value={cardDetails.mobile}
                      onChange={(e) => setCardDetails({...cardDetails, mobile: e.target.value})}
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm font-mono focus:ring-2 focus:ring-orange-200 outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1 flex items-center gap-1">
                    <MessageSquare size={10} /> Enquiry / Note
                  </label>
                  <input 
                    type="text"
                    placeholder="Optional message..."
                    value={cardDetails.enquiry}
                    onChange={(e) => setCardDetails({...cardDetails, enquiry: e.target.value})}
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:ring-2 focus:ring-orange-200 outline-none transition-all"
                  />
                </div>
              </div>

              <button
                onClick={() => {
                  setMethodToFinalize('card');
                  handleConfirmPayment('card');
                }}
                disabled={!cardDetails.number || !cardDetails.mobile || isProcessingCard}
                className="w-full py-4 bg-orange-500 text-white rounded-2xl font-black text-[10px] tracking-[0.2em] uppercase hover:bg-orange-600 transition-all active:scale-95 shadow-lg shadow-orange-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessingCard ? (
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                  >
                    <ShieldCheck size={18} />
                  </motion.div>
                ) : (
                  <>
                    <ShieldCheck size={18} />
                    Confirm Payment {CURRENCY_SYMBOL}{bill.total.toFixed(2)}
                  </>
                )}
              </button>
            </motion.div>
          </div>
        )}

         {confirmingMethod === 'upi' && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white rounded-[3rem] p-8 flex flex-col items-center max-w-sm w-full shadow-2xl border border-gray-100"
            >
              <div className="flex justify-between items-center w-full mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center text-orange-600">
                    <QrCode size={20} />
                  </div>
                  <h3 className="font-display font-black text-xl text-[#1A1A1A] italic">UPI Payment</h3>
                </div>
                <button onClick={() => setConfirmingMethod(null)} className="text-gray-400 hover:text-gray-600">
                  <X size={20} />
                </button>
              </div>

              <div className="bg-white p-6 border-4 border-orange-50 rounded-[2.5rem] mb-6 shadow-xl relative group">
                <QRCodeSVG 
                  value={`upi://pay?pa=${UPI_ID}&pn=${encodeURIComponent(settings?.restaurantName || 'RESTO BILL')}&am=${bill.total.toFixed(2)}&cu=INR&tn=BILL%20${bill.id.slice(-6).toUpperCase()}`} 
                  size={180} 
                  includeMargin={true}
                  level="H"
                />
                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-white/90 rounded-[2.2rem]">
                  <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest text-center px-4">Scan with any UPI App<br/>to pay</p>
                </div>
              </div>

              <div className="text-center mb-6 w-full">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">Total Payable</p>
                <div className="text-3xl font-black text-orange-600 italic mb-2">
                  {CURRENCY_SYMBOL}{bill.total.toFixed(2)}
                </div>
                <div className="flex flex-col items-center gap-1">
                  <p className="text-[9px] font-bold text-gray-500 uppercase tracking-tighter">Payee: {settings?.restaurantName || 'Restaurant'}</p>
                  <button 
                    onClick={() => {
                      navigator.clipboard.writeText(UPI_ID);
                    }}
                    className="flex items-center gap-1 text-[8px] font-bold text-orange-500 hover:text-orange-600 active:scale-95 transition-all"
                  >
                    ID: {UPI_ID} (Tap to copy)
                  </button>
                </div>
              </div>

              <div className="w-full space-y-3">
                <button
                  onClick={() => {
                    setMethodToFinalize('upi');
                    handleConfirmPayment('upi');
                  }}
                  className="w-full py-4 bg-orange-500 text-white rounded-2xl font-black text-[10px] tracking-[0.2em] uppercase hover:bg-orange-600 transition-all active:scale-95 shadow-lg shadow-orange-200"
                >
                  Confirm & Finalize
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showMobileConfirm && mobileMethodToConfirm && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white rounded-[2.5rem] p-8 max-w-sm w-full shadow-2xl relative border border-gray-100 flex flex-col items-center text-center"
            >
              <div className="w-16 h-16 bg-orange-50 rounded-3xl flex items-center justify-center text-orange-500 mb-6 font-semibold">
                <AlertTriangle size={32} />
              </div>
              
              <h3 className="font-display font-black text-2xl text-[#1A1A1A] italic mb-2">Confirm Payment?</h3>
              <p className="text-sm text-gray-500 font-medium leading-relaxed mb-6">
                Are you sure you want to finalize the payment of <strong className="text-[#1A1A1A] font-bold">{CURRENCY_SYMBOL}{bill.total.toFixed(2)}</strong> for Table <strong className="text-[#1A1A1A] font-semibold">{bill.tableId.split('-')[1]}</strong> via <strong className="text-orange-500 font-bold uppercase">{mobileMethodToConfirm}</strong>?
              </p>

              <div className="w-full space-y-3">
                <button
                  onClick={() => {
                    const method = mobileMethodToConfirm;
                    setShowMobileConfirm(false);
                    setMobileMethodToConfirm(null);
                    handleConfirmPayment(method, true);
                  }}
                  className="w-full py-4 bg-orange-500 text-white rounded-2xl font-black text-[10px] tracking-[0.2em] uppercase hover:bg-orange-600 transition-all active:scale-95 shadow-lg shadow-orange-200"
                >
                  Yes, Confirm & Pay
                </button>
                <button
                  onClick={() => {
                    setShowMobileConfirm(false);
                    setMobileMethodToConfirm(null);
                  }}
                  className="w-full py-4 bg-gray-50 text-gray-400 rounded-2xl font-black text-[10px] tracking-[0.2em] uppercase hover:bg-gray-100 hover:text-gray-600 transition-all active:scale-95 italic"
                >
                  No, Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="p-6 bg-[#1A1A1A] text-white">
        <div className="flex justify-between items-start mb-1">
          <div>
            <div className="flex items-center gap-3">
              <h3 className="font-display font-bold text-xl">Current Bill</h3>
              <p className="text-orange-400 text-sm font-medium">Table {bill.tableId.split('-')[1]}</p>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex items-center gap-1.5 px-2 py-1 bg-white/5 rounded-lg border border-white/10 focus-within:border-orange-500/50 transition-colors">
                <Users size={10} className="text-gray-500" />
                <input 
                  type="text"
                  placeholder="ADD GUEST NAME"
                  className="bg-transparent border-none text-[9px] font-bold uppercase tracking-widest text-white placeholder:text-gray-600 focus:outline-none w-28 p-0"
                  value={bill.customerName || ''}
                  onChange={(e) => onUpdateCustomerInfo({ customerName: e.target.value })}
                />
              </div>
              {bill.customerId && (
                <span className="text-[9px] text-gray-500 font-mono bg-white/5 px-1.5 py-1 rounded-lg border border-white/10 uppercase tracking-tighter">
                  ID: {bill.customerId}
                </span>
              )}
            </div>
          </div>
          <button 
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 rounded-lg transition-colors ${showSettings ? 'bg-orange-500 text-white' : 'text-gray-400 hover:bg-white/10'}`}
          >
            <Settings2 size={18} />
          </button>
        </div>
      </div>

      <div className="flex-grow overflow-y-auto p-6 scrollbar-none flex flex-col gap-6">
        <AnimatePresence mode="popLayout">
          {showSettings && (
            <motion.div
              key="bill-settings"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-gray-50 rounded-2xl p-4 overflow-hidden border border-gray-100"
            >
              <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Bill Details & Settings</h4>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Guest Name</label>
                  <input 
                    type="text"
                    placeholder="Guest Name"
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white focus:ring-1 focus:ring-orange-500 outline-none"
                    value={bill.customerName || ''}
                    onChange={(e) => onUpdateCustomerInfo({ customerName: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Guest ID / Phone</label>
                  <input 
                    type="text"
                    placeholder="999..."
                    className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-white focus:ring-1 focus:ring-orange-500 outline-none"
                    value={bill.customerId || ''}
                    onChange={(e) => onUpdateCustomerInfo({ customerId: e.target.value })}
                  />
                </div>
              </div>
            </motion.div>
          )}

          {!showSettings && suggestions.length > 0 && (
            <motion.div
              key="bill-suggestions"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-orange-50 rounded-2xl p-4 border border-orange-100"
            >
              <div className="flex items-center gap-2 mb-3">
                <Sparkles size={14} className="text-orange-500" />
                <h4 className="text-[10px] font-bold text-orange-700 uppercase tracking-widest">
                  {isEmpty ? 'Popular Choices' : "Chef's Suggestions"}
                </h4>
              </div>
              <div className="flex flex-col gap-2">
                {suggestions.map((item, idx) => (
                  <button
                    key={`suggestion-${item.id}-${idx}`}
                    onClick={() => handleSuggestionClick(item)}
                    className="flex items-center justify-between p-2 bg-white rounded-xl shadow-sm hover:translate-x-1 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gray-50 rounded-lg overflow-hidden border border-gray-100 flex-shrink-0">
                        {item.image ? (
                          <img src={item.image} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-200">
                            <ImageIcon size={14} />
                          </div>
                        )}
                      </div>
                      <div className="text-left">
                        <p className="text-xs font-bold text-[#1A1A1A] group-hover:text-orange-600 transition-colors uppercase tracking-tight">{item.name}</p>
                        <p className="text-[8px] text-gray-400 uppercase font-bold tracking-tighter opacity-60">{item.category}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                       <span className="text-xs font-bold text-orange-600">{CURRENCY_SYMBOL}{item.price}</span>
                       <div className="w-6 h-6 rounded-full bg-orange-50 text-orange-500 flex items-center justify-center">
                         <Plus size={12} />
                       </div>
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {isEmpty ? (
            <motion.div 
              key="bill-empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className={`flex flex-col items-center justify-center text-center ${suggestions.length > 0 ? 'py-6' : 'py-12'}`}
            >
              <p className="text-gray-400 text-xs font-medium uppercase tracking-widest opacity-60">
                {suggestions.length > 0 ? '--- or browse categories below ---' : 'No items added yet'}
              </p>
            </motion.div>
          ) : (
            <div className="flex-grow flex flex-col overflow-hidden">
              {!isEmpty && (
                <div className="px-6 py-3 flex items-center justify-between border-b border-gray-50 bg-white/50 backdrop-blur-sm sticky top-0 z-10">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest italic">Sorted by</span>
                    <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200">
                      <button 
                        onClick={() => setSortBy('added')}
                        className={`px-3 py-1 text-[9px] font-black uppercase tracking-widest rounded-md transition-all ${sortBy === 'added' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                      >
                        Time
                      </button>
                      <button 
                        onClick={() => setSortBy('name')}
                        className={`px-3 py-1 text-[9px] font-black uppercase tracking-widest rounded-md transition-all ${sortBy === 'name' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
                      >
                        Name
                      </button>
                    </div>
                  </div>
                  <div className="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-1 rounded-full border border-orange-100">
                    {bill.items.length} Items
                  </div>
                </div>
              )}
              
              <div key="bill-items" className="flex-grow overflow-y-auto px-6 space-y-3 py-2 scrollbar-none">
                <AnimatePresence mode="popLayout" initial={false}>
                  {[...bill.items]
                    .sort((a, b) => sortBy === 'name' ? a.name.localeCompare(b.name) : 0)
                    .map((item, index) => (
                    <motion.div
                      key={`active-${item.id}`}
                      layout
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20, scale: 0.95 }}
                      transition={{ 
                        type: "spring", 
                        stiffness: 500, 
                        damping: 30,
                        opacity: { duration: 0.2 }
                      }}
                      className="group"
                    >
                    <div className="flex items-center justify-between p-2 -mx-2 rounded-2xl transition-all duration-300 hover:bg-orange-50/50 group">
                      <button 
                        onClick={() => handleEditItemCustomizations(item)}
                        className={`flex-grow text-left p-1 rounded-xl transition-all cursor-pointer group/item ${
                          menu.find(m => m.id === item.menuItemId)?.customizations?.length 
                            ? 'hover:bg-orange-50' 
                            : 'cursor-default'
                        }`}
                      >
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <h5 className="font-bold text-sm text-[#1A1A1A] group-hover/item:text-orange-600 transition-colors uppercase tracking-tight leading-tight">{item.name}</h5>
                            {item.discount && item.discount > 0 && (
                              <span className="text-[7px] font-black text-white bg-green-500/80 px-1.5 py-0.5 rounded-[4px] tracking-tighter uppercase">
                                Offer
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            <p className={`text-[10px] font-mono italic font-medium ${item.discount && item.discount > 0 ? 'text-gray-300 line-through' : 'text-gray-400'}`}>
                              {CURRENCY_SYMBOL}{(item.price + (item.selectedCustomizations?.reduce((sum, c) => sum + c.price, 0) || 0)).toFixed(2)}
                            </p>
                            {item.discount && item.discount > 0 && (
                              <p className="text-[10px] text-green-600 font-bold font-mono">
                                {CURRENCY_SYMBOL}{((item.discountType === 'percentage' ? (item.price * (1 - item.discount / 100)) : Math.max(0, item.price - item.discount)) + (item.selectedCustomizations?.reduce((sum, c) => sum + c.price, 0) || 0)).toFixed(2)}
                              </p>
                            )}
                          </div>
                        </div>
                        
                        {item.selectedCustomizations && item.selectedCustomizations.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {item.selectedCustomizations.map(opt => (
                              <span key={opt.id} className="text-[7px] font-bold text-orange-600 bg-white border border-orange-100 px-1.5 py-0.5 rounded-full tracking-tighter uppercase whitespace-nowrap shadow-sm">
                                {opt.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                      
                      <div className="flex items-center gap-3 ml-2">
                        <div className="flex items-center gap-1.5 bg-gray-100/50 rounded-xl p-1.5 border border-gray-100">
                          <button 
                            onClick={() => onUpdateQuantity(item.id, -1)}
                            className="w-7 h-7 flex items-center justify-center bg-white hover:bg-orange-500 hover:text-white rounded-lg shadow-sm transition-all text-gray-500 active:scale-90"
                          >
                            {item.quantity === 1 ? <X size={12} strokeWidth={3} /> : <Minus size={12} strokeWidth={3} />}
                          </button>
                          <div className="min-w-[28px] text-center">
                            <QuantityInput 
                              value={item.quantity}
                              onChange={(val) => onSetQuantity && onSetQuantity(item.id, val)}
                            />
                          </div>
                          <button 
                            onClick={() => onUpdateQuantity(item.id, 1)}
                            className="w-7 h-7 flex items-center justify-center bg-white hover:bg-orange-500 hover:text-white rounded-lg shadow-sm transition-all text-gray-500 active:scale-90"
                          >
                            <Plus size={12} strokeWidth={3} />
                          </button>
                        </div>

                        <span className="font-display font-black text-sm min-w-[70px] text-right text-[#1A1A1A]">
                          {CURRENCY_SYMBOL}{(() => {
                        let finalPrice = item.price;
                        if (item.discount && item.discount > 0) {
                          if (item.discountType === 'percentage') {
                            finalPrice = item.price * (1 - item.discount / 100);
                          } else {
                            finalPrice = Math.max(0, item.price - item.discount);
                          }
                        }
                        const customizationsTotal = item.selectedCustomizations?.reduce((sum, c) => sum + c.price, 0) || 0;
                        return ((finalPrice + customizationsTotal) * item.quantity).toFixed(2);
                      })()}
                    </span>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="pt-12 pb-6 text-center space-y-4"
          >
            <div className="flex justify-center gap-1 opacity-20">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="w-1.5 h-1.5 bg-orange-600 rounded-full" />
              ))}
            </div>
            <div className="space-y-1">
              <p className="text-[10px] text-orange-600 font-black uppercase tracking-[0.4em] flex items-center justify-center gap-3">
                <Sparkles size={12} className="opacity-30" />
                {settings?.footerText || 'THANK YOU FOR DINING WITH US'}
                <Sparkles size={12} className="opacity-30" />
              </p>
              <p className="text-[8px] text-gray-400 font-bold uppercase tracking-[0.2em]">
                {settings?.tagline || 'Experience the taste of joy'}
              </p>
            </div>
          </motion.div>
        </div>
      </div>
      )}
    </AnimatePresence>
  </div>

      <div className="p-6 bg-gray-50 space-y-3">
        <div className="space-y-1 text-xs text-gray-500">
          <div className="flex justify-between">
            <span>Bill Subtotal</span>
            <span className="font-medium text-[#1A1A1A]">{CURRENCY_SYMBOL}{bill.subtotal.toFixed(2)}</span>
          </div>
        </div>
        
        <div className="pt-3 border-t border-gray-200 flex justify-between items-center">
          <div className="flex flex-col">
            <span className="font-display font-bold text-[#1A1A1A]">Total Amount</span>
            <button 
              disabled={isEmpty}
              onClick={() => {
                setSplitType('equal');
                setShowSplitModal(true);
              }}
              className={`flex items-center gap-1.5 transition-colors mt-1 ${isEmpty ? 'text-gray-300' : 'text-orange-500 hover:text-orange-600'}`}
            >
              <Calculator size={12} />
              <span className="text-[10px] font-bold uppercase tracking-widest">Split Bill</span>
            </button>
          </div>
          <motion.span 
            key={bill.total}
            initial={{ opacity: 0.5, y: -4, scale: 1.05 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
            className="font-display font-bold text-2xl text-orange-600 block"
          >
            {CURRENCY_SYMBOL}{bill.total.toFixed(2)}
          </motion.span>
        </div>

        <div className="flex gap-3">
          <button
            disabled={isEmpty}
            onClick={onPrint}
            className={`
              flex items-center justify-center p-4 rounded-2xl transition-all
              ${isEmpty 
                ? 'bg-gray-100 text-gray-300 cursor-not-allowed' 
                : 'bg-white text-[#1A1A1A] border border-gray-200 hover:bg-gray-50 active:scale-95'
              }
            `}
            title="Print Estimate"
          >
            <Printer size={18} />
          </button>
          <button
            disabled={isEmpty}
            onClick={handleExportTxt}
            className={`
              flex items-center justify-center p-4 rounded-2xl transition-all
              ${isEmpty 
                ? 'bg-gray-100 text-gray-300 cursor-not-allowed' 
                : 'bg-white text-[#1A1A1A] border border-gray-200 hover:bg-gray-50 active:scale-95'
              }
            `}
            title="Export as Text"
          >
            <FileText size={18} />
          </button>
          <button
            disabled={isEmpty}
            onClick={() => setShowPaymentSelector(true)}
            className={`
              flex-grow flex items-center justify-center gap-2 py-4 rounded-2xl font-bold uppercase tracking-widest text-[10px] transition-all
              ${isEmpty 
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed' 
                : 'bg-orange-500 text-white shadow-lg shadow-orange-200 hover:bg-orange-600 hover:shadow-orange-300 active:scale-95'
              }
            `}
          >
            <CreditCard size={18} />
            Settle Bill
          </button>
        </div>
      </div>
    </div>
  );
}
