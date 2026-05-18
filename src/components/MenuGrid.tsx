import { MenuItem, Category, CustomizationOption } from '../types';
import { Plus, X, Check, Search, Image as ImageIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useState, useMemo } from 'react';
import { CURRENCY_SYMBOL } from '../constants';

interface MenuGridProps {
  menu: MenuItem[];
  categories: Category[];
  isZenMode?: boolean;
  onAddItem: (item: MenuItem, customizations?: CustomizationOption[]) => void;
  onAddCategory: (name: string) => void;
}

export function MenuGrid({ menu, categories, isZenMode, onAddItem, onAddCategory }: MenuGridProps) {
  const [activeCategory, setActiveCategory] = useState<string | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [selectedItemForOptions, setSelectedItemForOptions] = useState<MenuItem | null>(null);
  const [activeCustomizations, setActiveCustomizations] = useState<CustomizationOption[]>([]);
  
  const allCategories = ['All', ...categories];
  
  const [prevCategoryIndex, setPrevCategoryIndex] = useState(0);
  const slideDirection = useMemo(() => {
    const currentIndex = allCategories.indexOf(activeCategory);
    const dir = currentIndex >= prevCategoryIndex ? 1 : -1;
    return dir;
  }, [activeCategory, prevCategoryIndex]);

  const handleCategoryChange = (cat: string) => {
    setPrevCategoryIndex(allCategories.indexOf(activeCategory));
    setActiveCategory(cat);
  };

  const variants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 30 : -30,
      opacity: 0,
      scale: 0.98
    }),
    center: {
      x: 0,
      opacity: 1,
      scale: 1
    },
    exit: (direction: number) => ({
      x: direction > 0 ? -30 : 30,
      opacity: 0,
      scale: 0.98
    })
  };

  const filteredMenu = useMemo(() => {
    let items = activeCategory === 'All' 
      ? menu 
      : menu.filter(item => item.category === activeCategory);
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      items = items.filter(item => 
        item.name.toLowerCase().includes(query) || 
        item.description.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query)
      );
    }
    
    return items;
  }, [menu, activeCategory, searchQuery]);

  const handleAddCategory = () => {
    if (newCatName.trim()) {
      onAddCategory(newCatName.trim());
      setNewCatName('');
      setIsAdding(false);
    }
  };

  const handleItemClick = (item: MenuItem) => {
    if (item.customizations && item.customizations.length > 0) {
      setSelectedItemForOptions(item);
      setActiveCustomizations([]);
    } else {
      onAddItem(item);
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
      onAddItem(selectedItemForOptions, activeCustomizations);
      setSelectedItemForOptions(null);
      setActiveCustomizations([]);
    }
  };

  return (
    <div className="flex flex-col h-full gap-6">
      <div className="flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
        <div className="flex gap-2 overflow-x-auto pb-4 scrollbar-none items-center flex-grow -mb-2">
          {allCategories.map((cat, idx) => (
            <button
              key={`nav-cat-${cat}-${idx}`}
              onClick={() => handleCategoryChange(cat)}
              className={`
                px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest whitespace-nowrap transition-all
                ${activeCategory === cat 
                  ? 'bg-[#1A1A1A] text-white shadow-lg shadow-gray-200' 
                  : 'bg-white text-[#8E8E8E] hover:bg-gray-50 border border-transparent hover:border-gray-100'
                }
              `}
            >
              {cat}
            </button>
          ))}
          
          {isAdding ? (
            <div className="flex items-center gap-2 bg-white p-1 rounded-full shadow-sm border border-orange-100">
              <input 
                autoFocus
                className="px-3 py-1 text-xs outline-none w-24"
                placeholder="Name..."
                value={newCatName}
                onChange={e => setNewCatName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAddCategory()}
              />
              <button 
                onClick={handleAddCategory}
                className="bg-orange-500 text-white rounded-full p-1 hover:bg-orange-600"
              >
                <Plus size={14} />
              </button>
            </div>
          ) : (
            <button 
              onClick={() => setIsAdding(true)}
              className="p-2 border-2 border-dashed border-gray-200 rounded-full text-gray-400 hover:border-orange-500 hover:text-orange-500 transition-all"
            >
              <Plus size={14} />
            </button>
          )}
        </div>

        <div className="relative group min-w-[200px]">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-orange-500 transition-colors" size={16} />
          <input 
            type="text"
            placeholder="Search menu..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-white pl-10 pr-4 py-2 rounded-full text-xs font-medium border border-transparent shadow-sm focus:border-orange-200 focus:ring-4 focus:ring-orange-500/5 outline-none transition-all"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500 transition-colors"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait" custom={slideDirection}>
        <motion.div 
          key={activeCategory + searchQuery}
          custom={slideDirection}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ 
            x: { type: "spring", stiffness: 300, damping: 30 },
            opacity: { duration: 0.2 }
          }}
          className={`grid grid-cols-1 md:grid-cols-2 ${isZenMode ? 'lg:grid-cols-4 xl:grid-cols-5' : 'lg:grid-cols-3'} gap-6 overflow-y-auto pr-2 flex-grow scrollbar-none`}
        >
          {filteredMenu.map((item) => (
            <motion.button
              key={item.id}
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ y: -4 }}
              onClick={() => handleItemClick(item)}
              className="group flex flex-col p-4 bg-white rounded-2xl shadow-sm text-left transition-all hover:shadow-md border border-transparent hover:border-orange-100"
            >
              <div className="relative aspect-video mb-4 rounded-xl overflow-hidden bg-gray-50 border border-gray-100">
                {item.image ? (
                  <img src={item.image} alt={item.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-200">
                    <ImageIcon size={32} />
                  </div>
                )}
                <div className="absolute top-2 left-2">
                  <span className="text-[10px] font-bold text-orange-500 uppercase tracking-widest bg-white/90 backdrop-blur-sm px-2 py-0.5 rounded shadow-sm">
                    {item.category}
                  </span>
                </div>
                <div className="absolute top-2 right-2 p-1.5 rounded-full bg-white/90 backdrop-blur-sm text-orange-500 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm">
                  <Plus size={16} />
                </div>
              </div>
              
              <h4 className="font-display font-semibold text-[#1A1A1A] mb-1 group-hover:text-orange-600 transition-colors uppercase tracking-tight">
                {item.name}
              </h4>
              
              {item.metadata && Object.entries(item.metadata).length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {Object.entries(item.metadata).map(([k, v]) => (
                    <span key={k} className="text-[7px] font-black uppercase tracking-tighter bg-orange-50 text-orange-600/70 px-1 py-0.5 rounded border border-orange-100/30">
                      {k}: {v}
                    </span>
                  ))}
                </div>
              )}
              
              <p className="text-xs text-[#8E8E8E] mb-4 line-clamp-2 leading-relaxed flex-grow">
                {item.description}
              </p>
              
              <div className="flex justify-between items-end pt-2 border-t border-gray-50 mt-auto">
                <div className="flex flex-col">
                  {item.discount && item.discount > 0 && (
                    <span className="text-[10px] text-gray-400 line-through font-medium">
                      {CURRENCY_SYMBOL}{item.price.toFixed(2)}
                    </span>
                  )}
                  <span className="font-display font-bold text-lg">
                    {CURRENCY_SYMBOL}{(item.discount && item.discount > 0 
                      ? (item.discountType === 'percentage' ? (item.price * (1 - item.discount / 100)) : Math.max(0, item.price - item.discount))
                      : item.price
                    ).toFixed(2)}
                  </span>
                </div>
                {item.discount && item.discount > 0 && (
                  <span className="text-[10px] font-bold text-green-600 bg-green-50 px-2 py-1 rounded-lg uppercase tracking-tighter shadow-sm animate-pulse">
                    Saved {item.discountType === 'percentage' ? `${item.discount}%` : `${CURRENCY_SYMBOL}${item.discount}`}
                  </span>
                )}
              </div>
            </motion.button>
          ))}
          {filteredMenu.length === 0 && (
            <div className="col-span-full h-64 flex flex-col items-center justify-center text-gray-400">
              <p className="text-sm font-bold uppercase tracking-widest opacity-50">No items found</p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {selectedItemForOptions && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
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
                <div className="relative aspect-video w-full bg-gray-50 border-b border-gray-100 flex items-center justify-center overflow-hidden">
                   {selectedItemForOptions.image ? (
                     <img src={selectedItemForOptions.image} alt={selectedItemForOptions.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                   ) : (
                     <div className="text-gray-200">
                       <ImageIcon size={48} />
                     </div>
                   )}
                </div>

                <div className="p-8 pb-4">
                  <div className="mb-6">
                    <h4 className="text-[10px] font-bold text-orange-500 uppercase tracking-widest mb-1">{selectedItemForOptions.category}</h4>
                    <h3 className="text-2xl font-display font-bold text-[#1A1A1A]">{selectedItemForOptions.name}</h3>
                    <p className="text-sm text-gray-400 mt-2">{selectedItemForOptions.description}</p>
                    {selectedItemForOptions.metadata && Object.entries(selectedItemForOptions.metadata).length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-4">
                        {Object.entries(selectedItemForOptions.metadata).map(([k, v]) => (
                          <div key={k} className="flex flex-col">
                            <span className="text-[8px] font-bold text-gray-400 uppercase tracking-widest">{k}</span>
                            <span className="text-xs font-bold text-[#1A1A1A]">{v}</span>
                          </div>
                        ))}
                      </div>
                    )}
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
                    <span>Add to Bill</span>
                    <div className="w-1.5 h-1.5 rounded-full bg-white/30" />
                    <span>{CURRENCY_SYMBOL}{(() => {
                      let price = selectedItemForOptions.price;
                      if (selectedItemForOptions.discount && selectedItemForOptions.discount > 0) {
                        if (selectedItemForOptions.discountType === 'percentage') {
                          price = selectedItemForOptions.price * (1 - selectedItemForOptions.discount / 100);
                        } else {
                          price = Math.max(0, selectedItemForOptions.price - selectedItemForOptions.discount);
                        }
                      }
                      return (price + activeCustomizations.reduce((s, c) => s + c.price, 0)).toFixed(2);
                    })()}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
