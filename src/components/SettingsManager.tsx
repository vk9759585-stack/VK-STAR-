import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  Settings as SettingsIcon, 
  Store, 
  CreditCard, 
  Image as ImageIcon, 
  Save, 
  Trash2, 
  RefreshCcw, 
  Globe,
  MapPin,
  Tag,
  Hash
} from 'lucide-react';
import { Settings } from '../types';

interface SettingsManagerProps {
  settings: Settings | null;
  onUpdate: (updates: Partial<Settings>) => Promise<void>;
  onReset: () => Promise<void>;
  onClearHistory: () => Promise<void>;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function SettingsManager({ 
  settings, 
  onUpdate, 
  onReset, 
  onClearHistory,
  isOpen: externalOpen,
  onOpenChange 
}: SettingsManagerProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = externalOpen !== undefined ? externalOpen : internalOpen;
  
  const setIsOpen = (val: boolean) => {
    if (onOpenChange) {
      onOpenChange(val);
    } else {
      setInternalOpen(val);
    }
  };

  const [activeTab, setActiveTab] = useState<'general' | 'payments' | 'advanced'>('general');
  const [formData, setFormData] = useState<Settings>({
    restaurantName: '',
    tagline: '',
    address: '',
    upiId: '',
    logoUrl: '',
    currency: '₹',
    footerText: ''
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (settings) {
      setFormData(settings);
    }
  }, [settings]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 1024 * 1024) { // 1MB limit for firestore document size limits
        alert("Image size should be less than 1MB");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setFormData(prev => ({ ...prev, logoUrl: base64String }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onUpdate(formData);
      setIsOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <button 
        onClick={() => setIsOpen(true)}
        className="p-2.5 hover:bg-gray-100 rounded-xl transition-all active:scale-95"
        title="Settings"
      >
        <SettingsIcon size={20} className="text-gray-500" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="absolute inset-0 bg-[#0A0A0A]/40 backdrop-blur-sm"
            />
            
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Header */}
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-white sticky top-0 z-10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center text-orange-500">
                    <SettingsIcon size={20} />
                  </div>
                  <div>
                    <h2 className="text-lg font-display font-black text-[#1A1A1A]">Settings</h2>
                    <p className="text-[10px] text-gray-400 font-bold tracking-widest uppercase">Manage Restaurant Profile</p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsOpen(false)}
                  className="p-2 hover:bg-gray-100 rounded-xl transition-colors"
                >
                  <X size={20} className="text-gray-400" />
                </button>
              </div>

              <div className="flex flex-1 overflow-hidden">
                {/* Sidebar */}
                <div className="w-48 bg-gray-50 border-r border-gray-100 p-3 space-y-1">
                  <button 
                    onClick={() => setActiveTab('general')}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all ${activeTab === 'general' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'}`}
                  >
                    <Store size={16} />
                    Profile
                  </button>
                  <button 
                    onClick={() => setActiveTab('payments')}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all ${activeTab === 'payments' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'}`}
                  >
                    <CreditCard size={16} />
                    Payments
                  </button>
                  <button 
                    onClick={() => setActiveTab('advanced')}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all ${activeTab === 'advanced' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'}`}
                  >
                    <RefreshCcw size={16} />
                    System
                  </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-8 bg-white">
                  {activeTab === 'general' && (
                    <div className="space-y-6">
                      <div className="flex items-center gap-4 mb-8">
                        <div className="w-20 h-20 bg-gray-100 rounded-3xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-2 overflow-hidden relative group">
                          {formData.logoUrl ? (
                            <img src={formData.logoUrl} className="w-full h-full object-cover" alt="Logo" />
                          ) : (
                            <ImageIcon size={24} className="text-gray-300" />
                          )}
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <label className="cursor-pointer p-2 bg-white rounded-full">
                              <ImageIcon size={16} className="text-gray-600" />
                              <input 
                                type="file" 
                                accept="image/*"
                                className="hidden" 
                                onChange={handleLogoUpload}
                              />
                            </label>
                          </div>
                        </div>
                        <div className="flex-grow">
                          <h3 className="font-bold text-gray-900">Restaurant Logo</h3>
                          <p className="text-[10px] text-gray-400 uppercase font-black tracking-widest mt-1">Upload a photo or paste a URL</p>
                          <div className="flex gap-2 mt-2">
                            <input 
                              type="text" 
                              placeholder="https://..."
                              className="flex-1 bg-gray-50 border-gray-100 rounded-lg text-xs p-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
                              value={formData.logoUrl}
                              onChange={(e) => setFormData(prev => ({ ...prev, logoUrl: e.target.value }))}
                            />
                            {formData.logoUrl && (
                              <button 
                                type="button"
                                onClick={() => setFormData(prev => ({ ...prev, logoUrl: '' }))}
                                className="p-2 border border-red-100 hover:bg-red-50 text-red-500 rounded-lg transition-colors shrink-0"
                                title="Remove Logo"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="grid gap-4">
                        <div className="space-y-1.5 p-4 bg-orange-50/50 rounded-[2rem] border border-orange-100/50 shadow-sm transition-all focus-within:shadow-md focus-within:border-orange-200">
                          <label className="text-[10px] font-black uppercase tracking-widest text-orange-600 flex items-center gap-2 px-1">
                            <Store size={12} />
                            Primary Restaurant Name
                          </label>
                          <input 
                            type="text" 
                            className="w-full bg-white border-transparent rounded-2xl px-4 py-4 text-lg font-black italic focus:ring-0 focus:border-transparent transition-all outline-none placeholder:text-gray-200 text-[#1A1A1A]"
                            placeholder="e.g. My Awesome Bistro"
                            value={formData.restaurantName}
                            onChange={(e) => setFormData(prev => ({ ...prev, restaurantName: e.target.value }))}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-2">
                            <Tag size={12} />
                            Tagline / Type
                          </label>
                          <input 
                            type="text" 
                            className="w-full bg-gray-50 border-gray-100 rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all outline-none"
                            placeholder="Family Restaurant"
                            value={formData.tagline}
                            onChange={(e) => setFormData(prev => ({ ...prev, tagline: e.target.value }))}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-2">
                            <MapPin size={12} />
                            Address
                          </label>
                          <textarea 
                            className="w-full bg-gray-50 border-gray-100 rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all outline-none min-h-[80px]"
                            placeholder="Tarkulwa 274408"
                            value={formData.address}
                            onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'payments' && (
                    <div className="space-y-6">
                      <div className="p-6 bg-orange-50/50 rounded-3xl border border-orange-100/50">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="w-10 h-10 bg-orange-500 rounded-2xl flex items-center justify-center text-white">
                            <CreditCard size={20} />
                          </div>
                          <div>
                            <h3 className="font-bold text-gray-900">Payment Configuration</h3>
                            <p className="text-[10px] text-orange-600/60 font-black uppercase tracking-widest leading-none mt-1">UPI Settings</p>
                          </div>
                        </div>

                        <div className="grid gap-4 mt-6">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-2">
                              <Hash size={12} />
                              Google Pay / UPI ID
                            </label>
                            <input 
                              type="text" 
                              className="w-full bg-white border-orange-100/50 rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-orange-500/20 border-2 focus:border-orange-500 transition-all outline-none"
                              placeholder="username@okaxis"
                              value={formData.upiId}
                              onChange={(e) => setFormData(prev => ({ ...prev, upiId: e.target.value }))}
                            />
                            <p className="text-[9px] text-gray-400 font-medium">This ID will be used to generate the payment QR code on digital bills.</p>
                          </div>

                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-2">
                              <Globe size={12} />
                              Currency Symbol
                            </label>
                            <input 
                              type="text" 
                              className="w-20 bg-white border-orange-100/50 rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-orange-500/20 border-2 focus:border-orange-500 transition-all outline-none text-center"
                              placeholder="₹"
                              value={formData.currency}
                              onChange={(e) => setFormData(prev => ({ ...prev, currency: e.target.value }))}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Receipt Footer Text</label>
                        <input 
                          type="text" 
                          className="w-full bg-gray-50 border-gray-100 rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all outline-none"
                          placeholder="THANK YOU FOR DINING WITH US"
                          value={formData.footerText}
                          onChange={(e) => setFormData(prev => ({ ...prev, footerText: e.target.value }))}
                        />
                      </div>
                    </div>
                  )}

                  {activeTab === 'advanced' && (
                    <div className="space-y-8">
                      <div className="p-6 bg-red-50/50 rounded-3xl border border-red-100/50">
                        <h3 className="font-bold text-red-600 mb-2">Danger Zone</h3>
                        <p className="text-xs text-red-600/60 font-medium mb-6 leading-relaxed">
                          The following actions are destructive and cannot be undone. Please use with extreme caution.
                        </p>

                        <div className="grid gap-3">
                          <button 
                            onClick={onClearHistory}
                            className="w-full flex items-center justify-between px-6 py-4 bg-white border border-red-100 rounded-2xl text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <Trash2 size={18} />
                              <div>
                                <p className="font-bold text-sm">Clear History</p>
                                <p className="text-[9px] font-black uppercase tracking-widest opacity-60">Delete all paid bills</p>
                              </div>
                            </div>
                          </button>

                          <button 
                            onClick={onReset}
                            className="w-full flex items-center justify-between px-6 py-4 bg-white border border-red-100 rounded-2xl text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <RefreshCcw size={18} />
                              <div>
                                <p className="font-bold text-sm">Reset Entire System</p>
                                <p className="text-[9px] font-black uppercase tracking-widest opacity-60">Delete everything and reload</p>
                              </div>
                            </div>
                          </button>
                        </div>
                      </div>

                      <div className="text-center">
                        <p className="text-[10px] text-gray-400 font-bold tracking-widest uppercase">Resto Bill v2.0</p>
                        <p className="text-[8px] text-gray-300 font-mono mt-1 italic">Engineered with precision for family dining.</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
                <button 
                  onClick={() => setIsOpen(false)}
                  className="px-6 py-2.5 text-xs font-bold text-gray-400 hover:text-gray-600 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleSave}
                  disabled={isSaving}
                  className="px-8 py-2.5 bg-[#1A1A1A] text-white rounded-xl text-xs font-bold tracking-widest uppercase hover:bg-gray-800 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {isSaving ? (
                    <RefreshCcw size={14} className="animate-spin" />
                  ) : (
                    <Save size={14} />
                  )}
                  Save Changes
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
