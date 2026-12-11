

export const AVAILABLE_COLORS = [
  '#4C4CFF', '#00C27A', '#FFA000', '#FF3D3D',
  '#9B4DFF', '#FF3D9A', '#00B8E6', '#2F7BFF',
  '#6CC21A', '#00B3A1', '#FF6A00', '#F5B800',
];

export const OLD_COLORS = [
  '#4F46E5', '#10B981', '#F59E0B', '#EF4444',
  '#8B5CF6', '#EC4899', '#06B6D4', '#3B82F6',
  '#84CC16', '#14B8A6', '#6366F1', '#D97706',
];
export const REPLACED_COLORS_V4: Record<string, string> = {
  '#FFD000': '#F5B800',
};
export const COLOR_ROWS = [AVAILABLE_COLORS.slice(0, 6), AVAILABLE_COLORS.slice(6)];

export const ICON_CATEGORIES = {
  All: [
    'fitness-outline', 'book-outline', 'water-outline', 'walk-outline', 'barbell-outline',
    'code-slash-outline', 'restaurant-outline', 'bed-outline', 'heart-outline',
    'bicycle-outline', 'musical-notes-outline', 'cafe-outline', 'pizza-outline', 'fast-food-outline',
    'nutrition-outline', 'game-controller-outline', 'camera-outline', 'brush-outline', 'laptop-outline',
    'beer-outline', 'wine-outline', 'ice-cream-outline', 'egg-outline',
    'fish-outline', 'pint-outline', 'basket-outline', 'cart-outline', 'cafe',
    'medkit-outline', 'sunny-outline', 'alarm-outline', 'airplane-outline',
    'bag-outline', 'balloon-outline', 'boat-outline', 'body-outline', 'briefcase-outline',
    'build-outline', 'bulb-outline', 'bus-outline', 'car-outline', 'cash-outline',
    'hourglass', 'cloud-outline', 'compass-outline', 'earth-outline',
    'flask-outline', 'glasses-outline', 'globe-outline',
    'hammer-outline', 'home-outline', 'key-outline', 'library-outline', 'map-outline',
    'moon-outline', 'partly-sunny-outline', 'paw-outline', 'planet-outline', 'rainy-outline',
    'rose-outline', 'school-outline', 'shirt-outline', 'stopwatch-outline',
    'time-outline', 'train-outline', 'trophy-outline',
    'umbrella-outline', 'wallet-outline', 'watch-outline', 'headset-outline', 'tv-outline',
    'american-football-outline', 'baseball-outline', 'basketball-outline', 'desktop-outline', 'dice-outline',
    'easel-outline', 'film-outline', 'golf-outline', 'hardware-chip-outline', 'images-outline',
    'journal-outline', 'mic-outline', 'color-palette-outline', 'radio-outline', 'reader-outline',
    'ticket-outline', 'videocam-outline', 'tennisball-outline', 'football-outline', 'chatbubbles-outline',
    'people-outline', 'person-outline', 'star-outline', 'happy-outline', 'leaf-outline',
    'flame-outline', 'thermometer-outline', 'timer-outline', 'cut-outline', 'snow-outline',
    'storefront-outline', 'bag-check-outline', 'beaker-outline', 'color-fill-outline', 'cube-outline',
    'trash-bin-outline', 'flower-outline', 'receipt-outline', 'bonfire-outline'
  ],
  Food: [
    'restaurant-outline', 'cafe-outline', 'pizza-outline', 'fast-food-outline',
    'nutrition-outline', 'beer-outline', 'wine-outline', 'ice-cream-outline',
    'egg-outline', 'fish-outline', 'pint-outline',
    'basket-outline', 'cart-outline', 'water-outline', 'leaf-outline',
    'flame-outline', 'thermometer-outline', 'timer-outline', 'snow-outline',
    'storefront-outline', 'bag-check-outline', 'beaker-outline', 'color-fill-outline', 'cube-outline',
    'trash-bin-outline', 'flower-outline', 'receipt-outline', 'bonfire-outline'
  ],
  Lifestyle: [
    'fitness-outline', 'walk-outline', 'barbell-outline', 'bed-outline',
    'leaf-outline', 'heart-outline', 'bicycle-outline', 'medkit-outline',
    'sunny-outline', 'alarm-outline', 'airplane-outline', 'bag-outline',
    'balloon-outline', 'boat-outline', 'body-outline', 'briefcase-outline',
    'build-outline', 'bulb-outline', 'bus-outline', 'car-outline',
    'cash-outline', 'hourglass', 'cloud-outline', 'compass-outline',
    'cut-outline', 'earth-outline', 'flame-outline', 'flask-outline',
    'flower-outline', 'glasses-outline', 'globe-outline', 'hammer-outline',
    'home-outline', 'key-outline', 'library-outline', 'map-outline',
    'moon-outline', 'partly-sunny-outline', 'paw-outline', 'planet-outline',
    'rainy-outline', 'rose-outline', 'school-outline', 'shirt-outline',
    'snow-outline', 'stopwatch-outline', 'thermometer-outline', 'time-outline',
    'train-outline', 'trophy-outline', 'umbrella-outline',
    'wallet-outline', 'watch-outline'
  ],
  Hobby: [
    'book-outline', 'code-slash-outline', 'musical-notes-outline',
    'game-controller-outline', 'camera-outline', 'brush-outline', 'laptop-outline',
    'headset-outline', 'tv-outline', 'american-football-outline', 'baseball-outline',
    'basketball-outline', 'desktop-outline', 'dice-outline', 'easel-outline',
    'film-outline', 'golf-outline', 'hardware-chip-outline', 'images-outline',
    'journal-outline', 'mic-outline', 'color-palette-outline', 'radio-outline',
    'reader-outline', 'ticket-outline', 'videocam-outline', 'tennisball-outline',
    'football-outline', 'chatbubbles-outline', 'people-outline', 'person-outline',
    'star-outline', 'happy-outline'
  ],
};

export const ICON_CATEGORY_LABEL_KEYS: Record<keyof typeof ICON_CATEGORIES, string> = {
  All: 'iconCategoryAll',
  Food: 'iconCategoryFood',
  Lifestyle: 'iconCategoryLifestyle',
  Hobby: 'iconCategoryHobby',
};
