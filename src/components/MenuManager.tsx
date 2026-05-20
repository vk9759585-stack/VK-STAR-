import { MenuItem, Category, CustomizationOption } from '../types';
import { Plus, Trash2, Tag, IndianRupee, TextQuote, X, ListPlus, AlertTriangle, Settings2, Edit3, Save, Image as ImageIcon, Upload, Camera } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import React, { useState } from 'react';
import { CURRENCY_SYMBOL } from '../constants';

interface MenuManagerProps {
  menu: MenuItem[];
  categories: Category[];
  onAddItem: (item: Omit<MenuItem, 'id'>) => void;
  onUpdateItem: (id: string, updates: Partial<Omit<MenuItem, 'id'>>) => void;
  onRemoveItem: (id: string) => void;
  onAddCategory: (name: string) => void;
  onUpdateCategory: (oldName: string, newName: string) => void;
  onRemoveCategory: (name: string, reassignTo: string) => void;
}

export function MenuManager({ 
  menu, 
  categories, 
  onAddItem, 
  onUpdateItem, 
  onRemoveItem, 
  onAddCategory,
  onUpdateCategory,
  onRemoveCategory
}: MenuManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [isManagingCategories, setIsManagingCategories] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryToRemove, setCategoryToRemove] = useState<Category | null>(null);
  const [reassignCategory, setReassignCategory] = useState<Category>('');
  
  const [newItem, setNewItem] = useState({
    name: '',
    price: '',
    category: categories[0] || 'Appetizers',
    description: '',
    image: '',
    discount: '',
    discountType: 'percentage' as 'percentage' | 'fixed'
  });
  const [customizations, setCustomizations] = useState<Omit<CustomizationOption, 'id'>[]>([]);
  const [metadataEntries, setMetadataEntries] = useState<{ key: string, value: string }[]>([]);
  const [itemToDelete, setItemToDelete] = useState<MenuItem | null>(null);

  const handleEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setNewItem({
      name: item.name,
      price: item.price.toString(),
      category: item.category,
      description: item.description,
      image: item.image || '',
      discount: item.discount?.toString() || '',
      discountType: item.discountType || 'percentage'
    });
    setCustomizations(item.customizations?.map(({ name, price }) => ({ name, price })) || []);
    setMetadataEntries(
      item.metadata 
        ? Object.entries(item.metadata).map(([key, value]) => ({ key, value }))
        : []
    );
    setIsAdding(true);
  };

  const handleCancel = () => {
    setIsAdding(false);
    setEditingId(null);
    setNewItem({
      name: '',
      price: '',
      category: categories[0] || 'Appetizers',
      description: '',
      image: '',
      discount: '',
      discountType: 'percentage'
    });
    setCustomizations([]);
    setMetadataEntries([]);
  };

  const addCustomizationRow = () => {
    setCustomizations([...customizations, { name: '', price: 0 }]);
  };

  const updateCustomization = (index: number, updates: Partial<Omit<CustomizationOption, 'id'>>) => {
    setCustomizations(prev => prev.map((c, i) => i === index ? { ...c, ...updates } : c));
  };

  const removeCustomization = (index: number) => {
    setCustomizations(prev => prev.filter((_, i) => i !== index));
  };

  const addMetadataRow = () => {
    setMetadataEntries([...metadataEntries, { key: '', value: '' }]);
  };

  const updateMetadata = (index: number, updates: Partial<{ key: string, value: string }>) => {
    setMetadataEntries(prev => prev.map((m, i) => i === index ? { ...m, ...updates } : m));
  };

  const removeMetadata = (index: number) => {
    setMetadataEntries(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newItem.name && newItem.price) {
      const validCustomizations = customizations
        .filter(c => c.name.trim() !== '')
        .map(c => ({ ...c, id: `opt-${Math.random().toString(36).substr(2, 9)}` }));

      const metadata: Record<string, string> = {};
      metadataEntries.forEach(entry => {
        if (entry.key.trim()) {
          metadata[entry.key.trim()] = entry.value.trim();
        }
      });

      const itemData = {
        name: newItem.name,
        price: parseFloat(newItem.price),
        category: newItem.category,
        description: newItem.description,
        image: newItem.image,
        customizations: validCustomizations,
        metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
        discount: newItem.discount ? parseFloat(newItem.discount) : undefined,
        discountType: newItem.discount ? newItem.discountType : undefined
      };

      if (editingId) {
        onUpdateItem(editingId, itemData);
      } else {
        onAddItem(itemData);
      }

      handleCancel();
    }
  };

  const confirmDelete = () => {
    if (itemToDelete) {
      onRemoveItem(itemToDelete.id);
      setItemToDelete(null);
    }
  };

  const handleUpdateCategory = (oldName: string) => {
    if (newCategoryName.trim() && newCategoryName !== oldName) {
      onUpdateCategory(oldName, newCategoryName);
    }
    setEditingCategoryId(null);
    setNewCategoryName('');
  };

  const handleRemoveCategory = () => {
    if (categoryToRemove && reassignCategory) {
      onRemoveCategory(categoryToRemove, reassignCategory);
      setCategoryToRemove(null);
    }
  };

  const itemsInCategory = categoryToRemove ? menu.filter(item => item.category === categoryToRemove).length : 0;

  const handleImageFile = (file: File) => {
    if (file.size > 750 * 1024) {
      alert('Image size should be less than 750KB to ensure storage space.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setNewItem(prev => ({ ...prev, image: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleImageFile(file);
  };

  return (
    <div className="flex flex-col h-full gap-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-4">
          <h3 className="font-display font-bold text-xl">Menu Catalog</h3>
          <button
            onClick={() => setIsManagingCategories(!isManagingCategories)}
            className={`p-2 rounded-xl transition-all ${isManagingCategories ? 'bg-orange-100 text-orange-600' : 'text-gray-400 hover:bg-gray-100'}`}
            title="Manage Categories"
          >
            <Settings2 size={20} />
          </button>
        </div>
        {!isAdding && (
          <button 
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-xl font-bold text-sm hover:bg-orange-600 transition-all shadow-lg shadow-orange-100"
          >
            <Plus size={18} />
            Add New Item
          </button>
        )}
      </div>

      <AnimatePresence>
        {isManagingCategories && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-gray-50 rounded-3xl p-6 overflow-hidden border border-gray-100"
          >
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Category Management</h4>
              <div className="flex items-center gap-2">
                <input 
                  type="text"
                  placeholder="New Category..."
                  className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-orange-500"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const val = (e.target as HTMLInputElement).value;
                      if (val) {
                        onAddCategory(val);
                        (e.target as HTMLInputElement).value = '';
                      }
                    }
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {categories.map((cat, idx) => (
                <div key={`mgr-cat-${cat}-${idx}`} className="bg-white p-3 rounded-2xl border border-gray-100 flex items-center justify-between group shadow-sm">
                  {editingCategoryId === cat ? (
                    <div className="flex items-center gap-2 flex-grow mr-2">
                      <input 
                        autoFocus
                        className="flex-grow text-xs font-bold text-orange-600 bg-orange-50 px-2 py-1 rounded outline-none border border-orange-200"
                        value={newCategoryName}
                        onChange={e => setNewCategoryName(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleUpdateCategory(cat)}
                      />
                      <button 
                        onClick={() => handleUpdateCategory(cat)}
                        className="p-1 text-green-600 hover:bg-green-50 rounded"
                      >
                        <Save size={14} />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs font-bold text-gray-700">{cat}</span>
                  )}

                  <div className="flex items-center gap-1">
                    <button 
                      onClick={() => {
                        setEditingCategoryId(cat);
                        setNewCategoryName(cat);
                      }}
                      className="p-1.5 text-gray-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                    >
                      <Edit3 size={14} />
                    </button>
                    {categories.length > 1 && (
                      <button 
                        onClick={() => {
                          setCategoryToRemove(cat);
                          setReassignCategory(categories.find(c => c !== cat) || '');
                        }}
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {categoryToRemove && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-sm rounded-[2.5rem] overflow-hidden shadow-2xl p-8 border border-gray-100"
            >
              <div className="flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-red-50 rounded-[1.5rem] flex items-center justify-center text-red-500 mb-6 shadow-inner">
                  <AlertTriangle size={40} />
                </div>
                <h3 className="text-2xl font-display font-black text-[#1A1A1A] mb-2 italic">Delete Category?</h3>
                
                {itemsInCategory > 0 ? (
                  <>
                    <p className="text-sm text-gray-500 mb-6">
                      There are <span className="font-bold text-red-600">{itemsInCategory}</span> items in this category. Reassign them to:
                    </p>
                    
                    <div className="w-full relative mb-8">
                      <select
                        className="w-full px-4 py-4 bg-gray-50 border border-gray-100 rounded-2xl outline-none focus:border-red-200 transition-all text-sm appearance-none font-bold text-[#1A1A1A]"
                        value={reassignCategory}
                        onChange={e => setReassignCategory(e.target.value)}
                      >
                        {categories.filter(c => c !== categoryToRemove).map((cat, idx) => (
                          <option key={`reassign-cat-${cat}-${idx}`} value={cat}>{cat}</option>
                        ))}
                      </select>
                      <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                        <Plus className="rotate-45" size={16} />
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-gray-500 mb-8 leading-relaxed">
                    Are you sure you want to delete <span className="font-bold text-[#1A1A1A]">"{categoryToRemove}"</span>? This category is empty.
                  </p>
                )}

                <div className="flex gap-3 w-full">
                  <button
                    onClick={() => setCategoryToRemove(null)}
                    className="flex-1 py-4 bg-gray-50 text-gray-400 rounded-2xl font-black text-[10px] tracking-[0.2em] uppercase hover:bg-gray-100 hover:text-gray-600 transition-all active:scale-95"
                  >
                    Keep It
                  </button>
                  <button
                    onClick={handleRemoveCategory}
                    className="flex-1 py-4 bg-red-500 text-white rounded-2xl font-black text-[10px] tracking-[0.2em] uppercase shadow-lg shadow-red-200 active:scale-95 transition-all"
                  >
                    Delete Category
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isAdding && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-white p-6 rounded-3xl shadow-xl border border-orange-100 relative"
          >
            <button 
              onClick={handleCancel}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
            >
              <X size={20} />
            </button>

            <div className="mb-6">
              <h4 className="font-display font-bold text-orange-600">
                {editingId ? 'Edit Menu Item' : 'New Menu Item'}
              </h4>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2 flex flex-col items-center mb-4">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">Item Image</label>
                <div 
                  className={`
                    relative group w-full max-w-sm aspect-video bg-gray-50 border-2 border-dashed rounded-[2rem] overflow-hidden flex items-center justify-center transition-all
                    ${newItem.image ? 'border-orange-200 shadow-inner' : 'border-gray-200 hover:border-orange-300 hover:bg-orange-50/10'}
                  `}
                  onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('border-orange-500'); }}
                  onDragLeave={(e) => { e.preventDefault(); e.currentTarget.classList.remove('border-orange-500'); }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.currentTarget.classList.remove('border-orange-500');
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleImageFile(file);
                  }}
                >
                  {newItem.image ? (
                    <div className="relative w-full h-full">
                      <img src={newItem.image} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
                        <label className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-orange-600 cursor-pointer shadow-xl hover:scale-110 transition-transform">
                          <Camera size={20} />
                          <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                        </label>
                        <button
                          type="button"
                          onClick={() => setNewItem(prev => ({ ...prev, image: '' }))}
                          className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-red-500 shadow-xl hover:scale-110 transition-transform"
                        >
                          <Trash2 size={20} />
                        </button>
                      </div>
                      <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-sm px-2 py-1 rounded-lg border border-orange-100 text-[8px] font-black uppercase tracking-widest text-orange-600">
                        Preview
                      </div>
                    </div>
                  ) : (
                    <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer transition-transform group-hover:scale-105">
                      <div className="w-16 h-16 bg-white rounded-3xl flex items-center justify-center text-gray-300 shadow-sm border border-gray-100 mb-4 group-hover:text-orange-500 group-hover:border-orange-100 transition-colors">
                        <Upload size={32} />
                      </div>
                      <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest group-hover:text-orange-600 transition-colors">Click or Drag to Upload</span>
                      <span className="text-[8px] text-gray-300 uppercase tracking-tighter mt-1">PNG, JPG up to 750KB</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                    </label>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Item Name</label>
                <div className="relative">
                  <Tag className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300" size={16} />
                  <input
                    required
                    className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-xl outline-none focus:border-orange-200 transition-all text-sm"
                    placeholder="e.g. Wagyu Burger"
                    value={newItem.name}
                    onChange={e => setNewItem({ ...newItem, name: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Category</label>
                <select
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl outline-none focus:border-orange-200 transition-all text-sm appearance-none"
                  value={newItem.category}
                  onChange={e => setNewItem({ ...newItem, category: e.target.value })}
                >
              {categories.map((cat, idx) => (
                <option key={`sel-cat-${cat}-${idx}`} value={cat}>{cat}</option>
              ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Price ({CURRENCY_SYMBOL})</label>
                <div className="relative">
                  <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300" size={16} />
                  <input
                    required
                    type="number"
                    step="0.01"
                    className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-xl outline-none focus:border-orange-200 transition-all text-sm"
                    placeholder="0.00"
                    value={newItem.price}
                    onChange={e => setNewItem({ ...newItem, price: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between items-center ml-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Discount</label>
                  <div className="flex bg-gray-100 p-0.5 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setNewItem({ ...newItem, discountType: 'percentage' })}
                      className={`px-1.5 py-0.5 text-[8px] font-bold rounded ${newItem.discountType === 'percentage' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-400'}`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewItem({ ...newItem, discountType: 'fixed' })}
                      className={`px-1.5 py-0.5 text-[8px] font-bold rounded ${newItem.discountType === 'fixed' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-400'}`}
                    >
                      {CURRENCY_SYMBOL}
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <Tag className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300" size={16} />
                  <input
                    type="number"
                    step="0.01"
                    className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-xl outline-none focus:border-orange-200 transition-all text-sm"
                    placeholder={newItem.discountType === 'percentage' ? "0%" : `0.00`}
                    value={newItem.discount}
                    onChange={e => setNewItem({ ...newItem, discount: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Description</label>
                <div className="relative">
                  <TextQuote className="absolute left-3 top-4 text-gray-300" size={16} />
                  <textarea
                    className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-xl outline-none focus:border-orange-200 transition-all text-sm h-[46px] resize-none"
                    placeholder="Brief description..."
                    value={newItem.description}
                    onChange={e => setNewItem({ ...newItem, description: e.target.value })}
                  />
                </div>
              </div>

              <div className="md:col-span-2 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Customizations</label>
                  <button 
                    type="button" 
                    onClick={addCustomizationRow}
                    className="flex items-center gap-1.5 text-[10px] font-bold text-orange-600 uppercase tracking-widest hover:text-orange-700"
                  >
                    <ListPlus size={14} />
                    Add Option
                  </button>
                </div>
                
                <div className="space-y-2">
                  {customizations.map((cust, idx) => (
                    <div key={`cust-row-${idx}`} className="grid grid-cols-[1fr,100px,40px] items-center gap-2 p-2 bg-gray-50/50 rounded-2xl border border-gray-100 group">
                      <div className="relative">
                        <input 
                          className="w-full px-3 py-2 bg-white border border-gray-100 rounded-xl outline-none focus:border-orange-200 text-xs font-bold text-[#1A1A1A] placeholder:text-gray-300 transition-all"
                          placeholder="Option Name (e.g. Extra Cheese)"
                          value={cust.name}
                          onChange={e => updateCustomization(idx, { name: e.target.value })}
                        />
                      </div>
                      <div className="relative">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-gray-400 font-bold">{CURRENCY_SYMBOL}</span>
                        <input 
                          type="number"
                          step="0.01"
                          className="w-full pl-5 pr-2 py-2 bg-white border border-gray-100 rounded-xl outline-none focus:border-orange-200 text-xs font-mono font-black text-right text-orange-600 transition-all"
                          placeholder="0.00"
                          value={cust.price === 0 ? '' : cust.price}
                          onChange={e => updateCustomization(idx, { price: parseFloat(e.target.value) || 0 })}
                        />
                      </div>
                      <button 
                        type="button"
                        onClick={() => removeCustomization(idx)}
                        className="w-10 h-10 flex items-center justify-center text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                        title="Remove Option"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {customizations.length === 0 && (
                    <p className="text-[10px] text-gray-400 italic py-2 text-center border-2 border-dashed border-gray-50 rounded-xl">
                      No customizations defined.
                    </p>
                  )}
                </div>
              </div>

              <div className="md:col-span-2 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Custom Attributes</label>
                  <div className="flex gap-2">
                    <button 
                      type="button" 
                      onClick={() => setMetadataEntries([...metadataEntries, { key: 'Spice Level', value: '' }])}
                      className="text-[8px] font-black uppercase tracking-widest px-2 py-1 bg-orange-50 text-orange-600 rounded-md hover:bg-orange-100 transition-colors"
                    >
                      + Spice
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setMetadataEntries([...metadataEntries, { key: 'Allergens', value: '' }])}
                      className="text-[8px] font-black uppercase tracking-widest px-2 py-1 bg-orange-50 text-orange-600 rounded-md hover:bg-orange-100 transition-colors"
                    >
                      + Allergens
                    </button>
                    <button 
                      type="button" 
                      onClick={addMetadataRow}
                      className="flex items-center gap-1.5 text-[10px] font-bold text-orange-600 uppercase tracking-widest hover:text-orange-700 ml-auto"
                    >
                      <Plus size={14} />
                      Add Attribute
                    </button>
                  </div>
                </div>
                
                <div className="space-y-2">
                  {metadataEntries.map((entry, idx) => (
                    <div key={`meta-row-${idx}`} className="grid grid-cols-[1fr,1.5fr,40px] items-center gap-2 p-2 bg-gray-50/50 rounded-2xl border border-gray-100 group">
                      <div className="relative">
                        <input 
                          className="w-full px-3 py-2 bg-white border border-gray-100 rounded-xl outline-none focus:border-orange-200 text-xs font-black text-orange-600 placeholder:text-gray-300 transition-all uppercase tracking-tighter"
                          placeholder="Key (e.g. Spice)"
                          value={entry.key}
                          onChange={e => updateMetadata(idx, { key: e.target.value })}
                        />
                      </div>
                      <div className="relative">
                        <input 
                          className="w-full px-3 py-2 bg-white border border-gray-100 rounded-xl outline-none focus:border-orange-200 text-xs font-bold text-[#1A1A1A] placeholder:text-gray-300 transition-all"
                          placeholder="Value (e.g. Extra Hot)"
                          value={entry.value}
                          onChange={e => updateMetadata(idx, { value: e.target.value })}
                        />
                      </div>
                      <button 
                        type="button"
                        onClick={() => removeMetadata(idx)}
                        className="w-10 h-10 flex items-center justify-center text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                        title="Remove Attribute"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {metadataEntries.length === 0 && (
                    <p className="text-[10px] text-gray-400 italic py-2 text-center border-2 border-dashed border-gray-50 rounded-xl">
                      No custom attributes (e.g. Spice Level, Allergens).
                    </p>
                  )}
                </div>
              </div>

              <div className="md:col-span-2 flex justify-between pt-2">
                {editingId && (
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="px-8 py-3 bg-gray-100 text-gray-600 rounded-xl font-bold text-sm hover:bg-gray-200 transition-all active:scale-95"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className={`px-8 py-3 bg-[#1A1A1A] text-white rounded-xl font-bold text-sm hover:bg-black transition-all shadow-lg active:scale-95 ${!editingId ? 'ml-auto' : ''}`}
                >
                  {editingId ? 'Update Item' : 'Save Item'}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {itemToDelete && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-sm rounded-[2.5rem] overflow-hidden shadow-2xl p-8 border border-gray-100"
            >
              <div className="flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-red-50 rounded-[1.5rem] flex items-center justify-center text-red-500 mb-6 shadow-inner">
                  <Trash2 size={40} />
                </div>
                <h3 className="text-2xl font-display font-black text-[#1A1A1A] mb-2 italic">Remove Item?</h3>
                <p className="text-sm text-gray-500 mb-8 leading-relaxed">
                  Are you sure you want to permanently delete <span className="font-bold text-[#1A1A1A]">"{itemToDelete.name}"</span>? This action cannot be undone.
                </p>
                <div className="flex gap-3 w-full">
                  <button
                    onClick={() => setItemToDelete(null)}
                    className="flex-1 py-4 bg-gray-50 text-gray-400 rounded-2xl font-black text-[10px] tracking-[0.2em] uppercase hover:bg-gray-100 hover:text-gray-600 transition-all active:scale-95"
                  >
                    Keep It
                  </button>
                  <button
                    onClick={confirmDelete}
                    className="flex-1 py-4 bg-red-500 text-white rounded-2xl font-black text-[10px] tracking-[0.2em] uppercase shadow-lg shadow-red-200 active:scale-95 transition-all"
                  >
                    Remove Item
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="bg-white lg:rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden">
        {/* Desktop Table View */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-50">
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Item</th>
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Category</th>
                <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Price</th>
                <th className="px-6 py-4 text-right"></th>
              </tr>
            </thead>
            <tbody>
              {menu.map((item) => (
                <tr 
                  key={`desktop-menu-${item.id}`} 
                  onClick={() => handleEdit(item)}
                  className={`border-b border-gray-50 group hover:bg-orange-50/30 transition-colors cursor-pointer ${editingId === item.id ? 'bg-orange-50/50' : ''}`}
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-gray-50 rounded-xl overflow-hidden flex-shrink-0 border border-gray-100">
                        {item.image ? (
                          <img src={item.image} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-200">
                            <ImageIcon size={20} />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col">
                        <span className={`font-semibold transition-colors ${editingId === item.id ? 'text-orange-600' : 'text-[#1A1A1A]'}`}>{item.name}</span>
                        <span className="text-[10px] text-gray-400 line-clamp-1">{item.description}</span>
                        {item.metadata && Object.entries(item.metadata).length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {Object.entries(item.metadata).map(([k, v]) => (
                              <span key={k} className="text-[8px] font-black uppercase tracking-tighter bg-gray-100 text-gray-500 px-1 py-0.5 rounded">
                                {k}: {v}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs font-bold text-orange-500 bg-orange-50 px-2 py-1 rounded-full whitespace-nowrap">
                      {item.category}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="font-mono font-bold text-[#1A1A1A]">
                        {CURRENCY_SYMBOL}{item.price.toFixed(2)}
                      </span>
                      {item.discount && item.discount > 0 && (
                        <span className="text-[9px] font-bold text-green-600 uppercase tracking-tighter">
                          OFF: {item.discountType === 'percentage' ? `${item.discount}%` : `${CURRENCY_SYMBOL}${item.discount}`}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        setItemToDelete(item);
                      }}
                      className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Functional Card View */}
        <div className="lg:hidden divide-y divide-gray-50">
          {menu.map((item) => (
            <div 
              key={`mobile-menu-${item.id}`}
              onClick={() => handleEdit(item)}
              className={`p-4 flex items-center justify-between active:bg-gray-50 transition-colors ${editingId === item.id ? 'bg-orange-50' : ''}`}
            >
              <div className="flex items-center gap-4 flex-grow">
                <div className="w-12 h-12 bg-gray-50 rounded-xl overflow-hidden flex-shrink-0 border border-gray-100">
                  {item.image ? (
                    <img src={item.image} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-200">
                      <ImageIcon size={20} />
                    </div>
                  )}
                </div>
                <div className="flex-grow pr-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`font-bold text-sm ${editingId === item.id ? 'text-orange-600' : 'text-[#1A1A1A]'}`}>
                      {item.name}
                    </span>
                    <span className="text-[8px] font-bold text-orange-500 bg-orange-50 px-1.5 py-0.5 rounded tracking-tighter uppercase">
                      {item.category.slice(0, 3)}
                    </span>
                  </div>
                  <p className="text-[10px] text-gray-400 line-clamp-1">{item.description}</p>
                  {item.metadata && Object.entries(item.metadata).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {Object.entries(item.metadata).map(([k, v]) => (
                        <span key={k} className="text-[7px] font-black uppercase tracking-tighter bg-gray-100 text-gray-500 px-1 py-0.5 rounded">
                          {k}: {v}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-2 mt-1">
                    <div className="text-xs font-mono font-bold text-gray-700">{CURRENCY_SYMBOL}{item.price.toFixed(2)}</div>
                    {item.discount && item.discount > 0 && (
                      <div className="text-[9px] font-bold text-green-600 bg-green-50 px-1.5 py-0.5 rounded tracking-tighter uppercase">
                        -{item.discountType === 'percentage' ? `${item.discount}%` : `${CURRENCY_SYMBOL}${item.discount}`}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  setItemToDelete(item);
                }}
                className="p-3 text-gray-300 active:text-red-500 active:bg-red-50 rounded-xl transition-all"
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
