export const products = [
  { id: '1', name: 'Heirloom tomatoes', category: 'Fresh produce', price: 4.5, unit: '1 lb', image: 'photo-1546094096-0df4bcaaa337', tag: 'Just picked' },
  { id: '2', name: 'Sourdough loaf', category: 'Bakery', price: 6.0, unit: '1 loaf', image: 'photo-1509440159596-0249088772ff', tag: 'Baked today' },
  { id: '3', name: 'Market strawberries', category: 'Fresh produce', price: 5.25, unit: '1 basket', image: 'photo-1464965911861-746a04b4bca6', tag: 'Local favorite' },
  { id: '4', name: 'Farm eggs', category: 'Dairy & eggs', price: 7.0, unit: '12 count', image: 'photo-1518569656558-1f25e69d93d7', tag: 'Pasture raised' },
  { id: '5', name: 'Green goddess greens', category: 'Fresh produce', price: 3.75, unit: '1 bunch', image: 'photo-1540420773420-3366772f4999', tag: 'Organic' },
  { id: '6', name: 'Creamy oat milk', category: 'Pantry', price: 4.25, unit: '32 oz', image: 'photo-1550583724-b2692b85b150', tag: 'Plant based' },
  { id: '7', name: 'Sweet baby carrots', category: 'Fresh produce', price: 2.8, unit: '1 bag', image: 'photo-1445282768818-728615cc910a', tag: 'Farm fresh' },
  { id: '8', name: 'Wildflower honey', category: 'Pantry', price: 9.5, unit: '12 oz', image: 'photo-1587049352851-8d4e89133924', tag: 'Small batch' },
];

export const categories = [
  { name: 'Fresh produce', count: '38 items', image: 'photo-1540420773420-3366772f4999', color: 'sage' },
  { name: 'Bakery', count: '16 items', image: 'photo-1509440159596-0249088772ff', color: 'peach' },
  { name: 'Dairy & eggs', count: '21 items', image: 'photo-1628088062854-d1870b4553da', color: 'yellow' },
  { name: 'Pantry', count: '54 items', image: 'photo-1490645935967-10de6ba17061', color: 'blue' },
];

export const imageUrl = (photo, width = 720) => `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=${width}&q=85`;
