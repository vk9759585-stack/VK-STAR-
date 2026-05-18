import { MenuItem } from './types';

export const INITIAL_MENU: MenuItem[] = [
  { 
    id: '1', 
    name: 'Truffle Fries', 
    price: 12, 
    category: 'Appetizers', 
    image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=400&h=300&fit=crop',
    description: 'Crispy fries with truffle oil and parmesan',
    customizations: [
      { id: 'opt-1-1', name: 'Extra Parmesan', price: 2 },
      { id: 'opt-1-2', name: 'Spicy Dip', price: 1.5 }
    ]
  },
  { 
    id: '2', 
    name: 'Bruschetta', 
    price: 10, 
    category: 'Appetizers', 
    image: 'https://images.unsplash.com/photo-1572656631137-7935297eff55?w=400&h=300&fit=crop',
    description: 'Toasted bread with tomatoes, garlic, and basil' 
  },
  { 
    id: '3', 
    name: 'Calamari', 
    price: 15, 
    category: 'Appetizers', 
    image: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=400&h=300&fit=crop',
    description: 'Lightly battered squid with aioli' 
  },
  { 
    id: '4', 
    name: 'Ribeye Steak', 
    price: 38, 
    category: 'Main Course', 
    image: 'https://images.unsplash.com/photo-1600891964599-f61ba0e24092?w=400&h=300&fit=crop',
    description: '12oz steak with garlic butter and grilled asparagus',
    customizations: [
      { id: 'opt-4-1', name: 'Rare', price: 0 },
      { id: 'opt-4-2', name: 'Medium Rare', price: 0 },
      { id: 'opt-4-3', name: 'Medium', price: 0 },
      { id: 'opt-4-4', name: 'Well Done', price: 0 },
      { id: 'opt-4-5', name: 'Add Garlic Butter', price: 3 }
    ]
  },
  { 
    id: '5', 
    name: 'Grilled Salmon', 
    price: 28, 
    category: 'Main Course', 
    image: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=400&h=300&fit=crop',
    description: 'Salmon fillet with lemon herb butter and quinoa' 
  },
  { 
    id: '6', 
    name: 'Mushroom Risotto', 
    price: 24, 
    category: 'Main Course', 
    image: 'https://images.unsplash.com/photo-1476124369491-e7addf5db371?w=400&h=300&fit=crop',
    description: 'Creamy Arborio rice with wild mushrooms' 
  },
  { 
    id: '7', 
    name: 'Tiramisu', 
    price: 9, 
    category: 'Desserts', 
    image: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=400&h=300&fit=crop',
    description: 'Classic Italian dessert with coffee and mascarpone',
    customizations: [
      { id: 'opt-7-1', name: 'Double Espresso Shot', price: 4 }
    ]
  },
  { 
    id: '8', 
    name: 'Chocolate Lava Cake', 
    price: 10, 
    category: 'Desserts', 
    image: 'https://images.unsplash.com/photo-1624353365286-3f8d62daad51?w=400&h=300&fit=crop',
    description: 'Warm cake with a molten chocolate center' 
  },
  { 
    id: '9', 
    name: 'Old Fashioned', 
    price: 14, 
    category: 'Drinks', 
    image: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=400&h=300&fit=crop',
    description: 'Bourbon, bitters, and orange peel',
    customizations: [
      { id: 'opt-9-1', name: 'Premium Bourbon', price: 5 },
      { id: 'opt-9-2', name: 'Extra Bitter', price: 0 }
    ]
  },
  { 
    id: '10', 
    name: 'Draft Beer', 
    price: 7, 
    category: 'Drinks', 
    image: 'https://images.unsplash.com/photo-1550341917-8a6714fd93b9?w=400&h=300&fit=crop',
    description: 'Local craft IPA' 
  },
  { 
    id: '11', 
    name: 'Sparkling Water', 
    price: 4, 
    category: 'Drinks', 
    image: 'https://images.unsplash.com/photo-1559839914-17aae19cea9e?w=400&h=300&fit=crop',
    description: '750ml Perrier' 
  },
];

export const TABLES_COUNT = 4;
export const CURRENCY_SYMBOL = '₹';
export const UPI_ID = 'Q892750370@ybl';
