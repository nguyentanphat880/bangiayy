import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as FileSystem from 'expo-file-system/legacy';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { styles, getCarouselImageStyle } from './shopStyles';

const SCREEN_WIDTH = Dimensions.get('window').width;

// Đặt EXPO_PUBLIC_API_URL trong phat/.env (ví dụ http://192.168.1.17:3000) khi đổi mạng/IP
const SERVER_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.79.81.153:3000';
const API_URL = `${SERVER_BASE_URL}/api/products`;
const ORDERS_URL = `${SERVER_BASE_URL}/api/orders`;
const UPLOAD_URL = `${SERVER_BASE_URL}/api/upload`;
const LOGIN_URL = `${SERVER_BASE_URL}/api/auth/login`;
const REGISTER_URL = `${SERVER_BASE_URL}/api/auth/register`;
const USERS_URL = `${SERVER_BASE_URL}/api/users`;

const SHOP_BANNER_IMAGE =
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=80';

const SHOE_CATEGORIES = ['Tất cả', 'Sneaker', 'Chạy bộ', 'Giày da', 'Sandal'];

const PRICE_RANGES = [
  { id: 'all', label: 'Tất cả giá', min: 0, max: Infinity },
  { id: 'under_700', label: '< 700k', min: 0, max: 700000 },
  { id: '700_1500', label: '700k–1.5tr', min: 700000, max: 1500000 },
  { id: 'above_1500', label: '> 1.5tr', min: 1500000, max: Infinity },
];

const SHOE_SIZES = ['36', '37', '38', '39', '40', '41', '42', '43', '44'];

const SIZE_CHART_ROWS = [
  { size: '36–37', footCm: '22.5–23.5 cm', note: 'Nữ / gọn' },
  { size: '38–39', footCm: '24.0–24.5 cm', note: 'Phổ thông' },
  { size: '40–41', footCm: '25.0–26.0 cm', note: 'Nam / Unisex' },
  { size: '42–44', footCm: '26.5–28.0 cm', note: 'Chân bè +0.5' },
];

const AVAILABLE_VOUCHERS = [
  {
    code: 'FREESHIP30',
    title: 'Giảm 30.000đ',
    minOrder: 300000,
    minCompletedOrders: 0,
    type: 'fixed',
    amount: 30000,
    maxDiscount: 30000,
    conditionText: 'Từ 300k · Mọi đơn',
  },
  {
    code: 'GIAY50K',
    title: 'Giảm 50.000đ',
    minOrder: 500000,
    minCompletedOrders: 0,
    type: 'fixed',
    amount: 50000,
    maxDiscount: 50000,
    conditionText: 'Từ 500k · Mọi đơn',
  },
  {
    code: 'SNEAKER10',
    title: 'Giảm 10%',
    minOrder: 800000,
    minCompletedOrders: 0,
    type: 'percent',
    percent: 10,
    maxDiscount: 200000,
    conditionText: 'Từ 800k · Tối đa 200k',
  },
  {
    code: 'VIP150K',
    title: 'Giảm 150.000đ',
    minOrder: 1200000,
    minCompletedOrders: 2,
    type: 'fixed',
    amount: 150000,
    maxDiscount: 150000,
    conditionText: 'Từ 1.2tr · ≥ 2 đơn',
  },
  {
    code: 'DON3GIAM200',
    title: 'Giảm 200.000đ',
    minOrder: 1500000,
    minCompletedOrders: 3,
    type: 'fixed',
    amount: 200000,
    maxDiscount: 200000,
    conditionText: 'Từ 1.5tr · ≥ 3 đơn',
  },
];

const REPORT_REASONS = [
  'Sai sự thật / giả mạo',
  'Spam / quảng cáo',
  'Xúc phạm / thô tục',
  'Không đúng thực tế',
];

const CANCEL_ORDER_REASONS = [
  'Đổi size khác',
  'Đổi voucher / địa chỉ',
  'Đặt nhầm / trùng đơn',
  'Đổi ý không mua',
];

const FALLBACK_SHOES = [
  {
    _id: 'fallback-1',
    name: 'Nike Air Force 1 07 Triple White',
    category: 'Sneaker',
    price: 1450000,
    image:
      'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=900&q=80',
    images: [],
    note: 'Bán chạy',
    description: 'Sneaker cổ thấp trắng, đệm Air êm.',
    reviews: [],
  },
  {
    _id: 'fallback-2',
    name: 'Adidas Ultraboost Light Running',
    category: 'Chạy bộ',
    price: 2190000,
    image:
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80',
    images: [],
    note: 'Hàng mới',
    description: 'Đế Boost đàn hồi, thân dệt thoáng khí.',
    reviews: [],
  },
  {
    _id: 'fallback-3',
    name: 'Nike Dunk Low Retro Panda',
    category: 'Sneaker',
    price: 1650000,
    image:
      'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=900&q=80',
    images: [],
    note: 'Hot trend',
    description: 'Phối màu đen trắng cổ điển.',
    reviews: [],
  },
  {
    _id: 'fallback-4',
    name: 'Classic Leather Chelsea Boots',
    category: 'Giày da',
    price: 1380000,
    image:
      'https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=900&q=80',
    images: [],
    note: 'Da thật',
    description: 'Chelsea boots cổ chun, đế chống trượt.',
    reviews: [],
  },
  {
    _id: 'fallback-5',
    name: 'Jordan Zion 3 Basketball',
    category: 'Sneaker',
    price: 2350000,
    image:
      'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=900&q=80',
    images: [],
    note: 'Bật nhảy',
    description: 'Giày bóng rổ ôm chân, bám sân tốt.',
    reviews: [],
  },
  {
    _id: 'fallback-6',
    name: 'Nike Calm Slide Black',
    category: 'Sandal',
    price: 690000,
    image:
      'https://images.unsplash.com/photo-1603487742131-4160ec999306?auto=format&fit=crop&w=900&q=80',
    images: [],
    note: 'Êm chân',
    description: 'Dép đúc nguyên khối nhẹ, chống trơn.',
    reviews: [],
  },
];

const formatMoney = (value) => {
  const num = Number(value);
  if (Number.isNaN(num)) return '0đ';
  return `${num.toLocaleString('vi-VN')}đ`;
};

const ORDER_FLOW = ['Chờ xác nhận', 'Đã xác nhận', 'Đang giao', 'Đã giao'];
const CANCELABLE_STATUSES = ['Chờ xác nhận', 'Đã xác nhận'];

const formatOrderTime = (value) => {
  if (!value) return '';
  const raw = String(value);
  const d = new Date(raw);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(raw) || Number.isNaN(d.getTime())) return raw;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
};

const resolveImageUrl = (uri) => {
  if (!uri || typeof uri !== 'string') return '';
  const trimmed = uri.trim();
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('file://') ||
    trimmed.startsWith('content://') ||
    trimmed.startsWith('data:image')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) return `${SERVER_BASE_URL}${trimmed}`;
  return `${SERVER_BASE_URL}/${trimmed}`;
};

const getImageSource = (uri) => ({
  uri:
    resolveImageUrl(uri) ||
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80',
});

const getProductId = (item) => String(item?._id || item?.id || item?.name || '');
const buildCartEntryKey = (product, size = '40') => `${getProductId(product)}__size_${size}`;
const countActiveOrders = (orderList = []) =>
  orderList.filter((o) => o && o.status !== 'Đã hủy').length;

const getMembershipTier = (activeOrderCount) => {
  if (activeOrderCount >= 5) return { name: 'Kim Cương', discountHint: 'Mở full mã' };
  if (activeOrderCount >= 3) return { name: 'Vàng', discountHint: 'Mở DON3GIAM200' };
  if (activeOrderCount >= 2) return { name: 'Bạc', discountHint: 'Mở VIP150K' };
  return { name: 'Mới', discountHint: 'Mua thêm mở mã VIP' };
};

const evaluateVoucher = (voucher, subtotal, activeOrderCount = 0) => {
  if (!voucher) {
    return { valid: false, unlocked: true, discount: 0, reason: 'Chưa chọn mã' };
  }

  const requiredOrders = Number(voucher.minCompletedOrders || 0);
  if (requiredOrders > 0 && activeOrderCount < requiredOrders) {
    return {
      valid: false,
      unlocked: false,
      discount: 0,
      reason: `Cần thêm ${requiredOrders - activeOrderCount} đơn (${activeOrderCount}/${requiredOrders})`,
    };
  }

  if (subtotal < voucher.minOrder) {
    return {
      valid: false,
      unlocked: true,
      discount: 0,
      reason: `Thiếu ${formatMoney(voucher.minOrder - subtotal)}`,
    };
  }

  const rawDiscount =
    voucher.type === 'percent'
      ? Math.round((subtotal * (voucher.percent || 0)) / 100)
      : Number(voucher.amount || 0);

  const discount = Math.min(
    subtotal,
    Math.min(rawDiscount, voucher.maxDiscount || rawDiscount)
  );

  return {
    valid: true,
    unlocked: true,
    discount,
    reason: `-${formatMoney(discount)}`,
  };
};

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };
const HIT_SLOP_CART_DETAIL = { top: 14, bottom: 14, left: 12, right: 14 };
const PRESS_RETENTION_16 = { top: 16, bottom: 16, left: 16, right: 16 };

export default function App() {
  const [shoes, setShoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Tất cả');
  const [priceFilter, setPriceFilter] = useState('all');
  const [sortMode, setSortMode] = useState('default');
  const [selectedShoe, setSelectedShoe] = useState(null);

  const [activeTab, setActiveTab] = useState('home');

  const [cartItems, setCartItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [wishlistIds, setWishlistIds] = useState([]);
  const [shippingAddress, setShippingAddress] = useState('');
  const [addressDraft, setAddressDraft] = useState('');

  const [cartModalVisible, setCartModalVisible] = useState(false);
  const [voucherModalVisible, setVoucherModalVisible] = useState(false);
  const [addressModalVisible, setAddressModalVisible] = useState(false);
  const [reopenCartAfterAddress, setReopenCartAfterAddress] = useState(false);

  const [cancelingOrder, setCancelingOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState(CANCEL_ORDER_REASONS[0]);
  const [cancelNote, setCancelNote] = useState('');

  const [selectedVoucherCode, setSelectedVoucherCode] = useState('GIAY50K');
  const [voucherInput, setVoucherInput] = useState('GIAY50K');

  const [selectedSize, setSelectedSize] = useState('40');
  const [quantity, setQuantity] = useState(1);
  const [quantityText, setQuantityText] = useState('1');
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const galleryRef = useRef(null);
  const profileScrollRef = useRef(null);

  const [starFilter, setStarFilter] = useState('all');
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [editingRating, setEditingRating] = useState(5);
  const [reportedReviewIds, setReportedReviewIds] = useState([]);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [reportingReview, setReportingReview] = useState(null);
  const [selectedReportReason, setSelectedReportReason] = useState(REPORT_REASONS[0]);
  const [customReportNote, setCustomReportNote] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const [currentUser, setCurrentUser] = useState(null);
  const [authToken, setAuthToken] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [authVisible, setAuthVisible] = useState(false);
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authAvatar, setAuthAvatar] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [addVisible, setAddVisible] = useState(false);
  const [newCategory, setNewCategory] = useState('Sneaker');
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newImage, setNewImage] = useState('');
  const [newExtraImages, setNewExtraImages] = useState([]);
  const [newExtraInput, setNewExtraInput] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const [editVisible, setEditVisible] = useState(false);
  const [editingShoe, setEditingShoe] = useState(null);
  const [editCategory, setEditCategory] = useState('Sneaker');
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editImage, setEditImage] = useState('');
  const [editExtraImages, setEditExtraImages] = useState([]);
  const [editExtraInput, setEditExtraInput] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const isAdmin = currentUser?.role === 'admin';
  const activeOrderCount = useMemo(
    () =>
      countActiveOrders(
        orders.filter(
          (o) => !isAdmin || String(o.userId || '') === String(currentUser?._id || '')
        )
      ),
    [orders, isAdmin, currentUser]
  );

  const authHeaders = (token = authToken) => ({
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  });

  const handleAuthExpired = () => {
    handleLogout();
    Alert.alert('Phiên đăng nhập đã hết hạn', 'Vui lòng đăng nhập lại');
  };
  const membership = useMemo(() => getMembershipTier(activeOrderCount), [activeOrderCount]);

  const fetchShoes = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await fetch(API_URL);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const list = Array.isArray(data) ? data : data.products || [];
      setShoes(list.length > 0 ? list : FALLBACK_SHOES);
    } catch {
      setShoes(FALLBACK_SHOES);
      setError('Dữ liệu mẫu');
    } finally {
      setLoading(false);
    }
  };

  const fetchOrdersFromServer = async (token = authToken) => {
    if (!token) {
      setOrders([]);
      return;
    }
    try {
      const res = await fetch(ORDERS_URL, { headers: authHeaders(token) });
      if (res.status === 401) {
        setOrders([]);
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) setOrders(data);
    } catch {
      // Mất kết nối: giữ nguyên danh sách hiện có
    }
  };

  useEffect(() => {
    fetchShoes();
  }, []);

  useEffect(() => {
    fetchOrdersFromServer(authToken);
  }, [authToken]);

  const selectedShoeId = getProductId(selectedShoe);
  useEffect(() => {
    if (!selectedShoeId) return;
    setQuantity(1);
    setQuantityText('1');
    setSelectedSize('40');
    setActiveSlideIndex(0);
    setStarFilter('all');
    setEditingReviewId(null);
    setEditingCommentText('');
  }, [selectedShoeId]);

  useEffect(() => {
    setQuantityText(String(quantity));
  }, [quantity]);

  const totalCartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
    [cartItems]
  );

  const totalCartPrice = useMemo(
    () =>
      cartItems.reduce(
        (sum, item) =>
          sum + (Number(item.product?.price) || 0) * (Number(item.quantity) || 0),
        0
      ),
    [cartItems]
  );

  const activeVoucher = useMemo(
    () =>
      AVAILABLE_VOUCHERS.find(
        (v) => v.code.toUpperCase() === (selectedVoucherCode || '').trim().toUpperCase()
      ) || null,
    [selectedVoucherCode]
  );

  const cartVoucherResult = useMemo(
    () => evaluateVoucher(activeVoucher, totalCartPrice, activeOrderCount),
    [activeVoucher, totalCartPrice, activeOrderCount]
  );

  const finalCartPrice = Math.max(0, totalCartPrice - cartVoucherResult.discount);

  const handleSelectVoucher = (rawCode) => {
    const clean = (rawCode || '').trim().toUpperCase();
    if (!clean) {
      setSelectedVoucherCode('');
      setVoucherInput('');
      return;
    }
    const found = AVAILABLE_VOUCHERS.find((v) => v.code === clean);
    if (!found) {
      Alert.alert('Mã không hợp lệ');
      return;
    }
    if (found.minCompletedOrders > 0 && activeOrderCount < found.minCompletedOrders) {
      Alert.alert(
        'Chưa mở khóa',
        `Cần ${found.minCompletedOrders} đơn (${activeOrderCount}/${found.minCompletedOrders})`
      );
    }
    setSelectedVoucherCode(found.code);
    setVoucherInput(found.code);
  };

  const displayedShoes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const rangeObj =
      PRICE_RANGES.find((r) => r.id === priceFilter) || PRICE_RANGES[0];

    const filtered = shoes.filter((item) => {
      const catMatch =
        categoryFilter === 'Tất cả' ||
        (item.category || '').toLowerCase() === categoryFilter.toLowerCase();
      if (!catMatch) return false;

      const priceVal = Number(item.price) || 0;
      if (priceVal < rangeObj.min || priceVal > rangeObj.max) return false;

      if (!q) return true;
      const name = (item.name || '').toLowerCase();
      const note = (item.note || '').toLowerCase();
      const desc = (item.description || '').toLowerCase();
      const cat = (item.category || '').toLowerCase();
      return name.includes(q) || note.includes(q) || desc.includes(q) || cat.includes(q);
    });

    if (sortMode === 'asc') {
      return [...filtered].sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
    }
    if (sortMode === 'desc') {
      return [...filtered].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    }
    return filtered;
  }, [shoes, searchQuery, categoryFilter, priceFilter, sortMode]);

  const similarShoes = useMemo(() => {
    if (!selectedShoe) return [];
    const currentId = getProductId(selectedShoe);
    const others = shoes.filter((item) => getProductId(item) !== currentId);
    const sameCategory = others.filter(
      (item) =>
        item.category &&
        selectedShoe.category &&
        item.category.toLowerCase() === selectedShoe.category.toLowerCase()
    );
    const diffCategory = others.filter(
      (item) =>
        !item.category ||
        !selectedShoe.category ||
        item.category.toLowerCase() !== selectedShoe.category.toLowerCase()
    );
    return [...sameCategory, ...diffCategory].slice(0, 6);
  }, [shoes, selectedShoe]);

  const toggleWishlist = (shoe) => {
    const id = getProductId(shoe);
    if (!id) return;
    setWishlistIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAddToCart = (shoe, qty = 1, size = '40', openModalAfter = false) => {
    const safeQty = Math.max(1, parseInt(qty, 10) || 1);
    const key = buildCartEntryKey(shoe, size);

    setCartItems((prev) => {
      const idx = prev.findIndex((entry) => buildCartEntryKey(entry.product, entry.size) === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: (Number(next[idx].quantity) || 0) + safeQty,
        };
        return next;
      }
      return [...prev, { product: shoe, size, quantity: safeQty }];
    });

    if (openModalAfter) {
      setCartModalVisible(true);
    } else {
      Alert.alert('Đã thêm', `${shoe.name} · ${size} x${safeQty}`);
    }
  };

  const handleUpdateCartQty = (itemKey, delta) => {
    setCartItems((prev) =>
      prev
        .map((entry) => {
          if (buildCartEntryKey(entry.product, entry.size) !== itemKey) return entry;
          const nextQty = (Number(entry.quantity) || 0) + delta;
          return nextQty > 0 ? { ...entry, quantity: nextQty } : null;
        })
        .filter(Boolean)
    );
  };

  const handleRemoveCartItem = (itemKey) => {
    setCartItems((prev) =>
      prev.filter((entry) => buildCartEntryKey(entry.product, entry.size) !== itemKey)
    );
  };

  const handleCheckoutCart = async () => {
    if (placingOrder) return;
    if (cartItems.length === 0) {
      Alert.alert('Giỏ trống');
      return;
    }
    if (!currentUser || !authToken) {
      Alert.alert('Cần đăng nhập', 'Vui lòng đăng nhập để đặt hàng');
      setCartModalVisible(false);
      openAuthModal(false);
      return;
    }
    if (!shippingAddress.trim()) {
      Alert.alert('Thiếu địa chỉ', 'Vui lòng thêm địa chỉ nhận hàng trước khi đặt');
      setAddressDraft(shippingAddress);
      setReopenCartAfterAddress(true);
      setCartModalVisible(false);
      setAddressModalVisible(true);
      return;
    }
    if (cartItems.some((c) => String(getProductId(c.product)).startsWith('fallback-'))) {
      Alert.alert(
        'Chưa kết nối máy chủ',
        'Đang hiển thị dữ liệu mẫu nên chưa thể đặt hàng. Hãy kiểm tra kết nối rồi tải lại ứng dụng.'
      );
      return;
    }

    const evalRes = evaluateVoucher(activeVoucher, totalCartPrice, activeOrderCount);

    try {
      setPlacingOrder(true);
      const res = await fetch(ORDERS_URL, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          items: cartItems.map((c) => ({
            productId: getProductId(c.product),
            size: c.size,
            quantity: Number(c.quantity) || 1,
          })),
          address: shippingAddress.trim(),
          voucherCode: evalRes.valid && activeVoucher ? activeVoucher.code : '',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        handleAuthExpired();
        return;
      }
      if (!res.ok) {
        Alert.alert('Không đặt được đơn', data.error || `Lỗi ${res.status}`);
        return;
      }

      setOrders((prev) => [data, ...prev]);
      setCartItems([]);
      setCartModalVisible(false);
      setActiveTab('me');
      Alert.alert(
  'Đã đặt',
  `#${data.id} · ${formatMoney(data.totalAmt ?? data.totalPrice ?? 0)}`
);
    } catch {
      Alert.alert('Không kết nối được máy chủ', 'Đơn chưa được gửi. Vui lòng kiểm tra mạng và thử lại.');
    } finally {
      setPlacingOrder(false);
    }
  };

  const openCancelOrderModal = (order) => {
    setCancelingOrder(order);
    setCancelReason(CANCEL_ORDER_REASONS[0]);
    setCancelNote('');
  };

  const handleConfirmCancelOrder = async () => {
    if (!cancelingOrder) return;
    const fullReason = cancelNote.trim()
      ? `${cancelReason} · ${cancelNote.trim()}`
      : cancelReason;

    try {
      const res = await fetch(`${ORDERS_URL}/${cancelingOrder._id}/cancel`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ cancelReason: fullReason }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        handleAuthExpired();
        return;
      }
      if (!res.ok) {
        Alert.alert('Không hủy được đơn', data.error || `Lỗi ${res.status}`);
        return;
      }
      setOrders((prev) => prev.map((o) => (o._id === data._id ? data : o)));
      const codeShown = cancelingOrder.id || cancelingOrder._id;
      setCancelingOrder(null);
      Alert.alert('Đã hủy', `#${codeShown}`);
    } catch {
      Alert.alert('Không kết nối được máy chủ', 'Đơn chưa được hủy, vui lòng thử lại.');
    }
  };

  const handleAdminSetOrderStatus = async (order, status) => {
    try {
      const res = await fetch(`${ORDERS_URL}/${order._id}/status`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        handleAuthExpired();
        return;
      }
      if (!res.ok) {
        Alert.alert('Không cập nhật được', data.error || `Lỗi ${res.status}`);
        return;
      }
      setOrders((prev) => prev.map((o) => (o._id === data._id ? data : o)));
    } catch {
      Alert.alert('Không kết nối được máy chủ');
    }
  };

const uploadPickedImage = async (assetUri, isAvatar = false, tokenOverride = '') => {
  if (!assetUri) return '';
  const token = tokenOverride || authToken;
  if (!token) {
    Alert.alert('Cần đăng nhập', 'Vui lòng đăng nhập để tải ảnh lên');
    return '';
  }

  try {
    setUploadingImage(true);
    const cleanUri = assetUri.split('?')[0];
    const rawName = cleanUri.split('/').pop() || '';
    const match = /\.([a-zA-Z0-9]+)$/.exec(rawName);
    const ext = (match ? match[1] : 'jpg').toLowerCase();
    const mimeType =
      ext === 'png'
        ? 'image/png'
        : ext === 'webp'
          ? 'image/webp'
          : 'image/jpeg';
    const filename = match ? rawName : `avatar_${Date.now()}.${ext}`;

    const res = await FileSystem.uploadAsync(UPLOAD_URL, assetUri, {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: 'image',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      parameters: isAvatar ? { type: 'avatar' } : {},
    });

    const data = JSON.parse(res.body || '{}');
    if (res.status < 200 || res.status >= 300) {
      console.log('UPLOAD_HTTP_ERR:', res.status, data);
      Alert.alert('Không tải được ảnh', data.message || data.error || `Lỗi ${res.status}`);
      return '';
    }

    return data.url || data.imageUrl || data.path || '';
  } catch (err) {
    console.log('UPLOAD_FS_ERR:', UPLOAD_URL, assetUri, err?.message, err);
    Alert.alert('Không tải được ảnh', err?.message || 'Vui lòng kiểm tra kết nối mạng');
    return '';
  } finally {
    setUploadingImage(false);
  }
};
  const handleTakePhoto = async (onDone, isAvatar = false, skipUpload = false) => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Cần quyền Camera');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: isAvatar ? [1, 1] : [4, 3],
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      const picked = result.assets[0].uri;
      const uploaded = skipUpload ? picked : await uploadPickedImage(picked, isAvatar);
      if (uploaded) onDone(uploaded);
    }
  };

  const handlePickFromLibrary = async (onDone, isAvatar = false, skipUpload = false) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Cần quyền thư viện');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: isAvatar ? [1, 1] : [4, 3],
      quality: 0.5,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      const picked = result.assets[0].uri;
      const uploaded = skipUpload ? picked : await uploadPickedImage(picked, isAvatar);
      if (uploaded) onDone(uploaded);
    }
  };

  const productReviews = useMemo(() => {
    if (!selectedShoe || !Array.isArray(selectedShoe.reviews)) return [];
    return selectedShoe.reviews;
  }, [selectedShoe]);

  const reviewStats = useMemo(() => {
    const total = productReviews.length;
    if (total === 0) {
      return { total: 0, avg: '5.0', counts: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } };
    }
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sum = 0;
    productReviews.forEach((r) => {
      const star = Math.min(5, Math.max(1, Number(r.rating) || 5));
      counts[star] += 1;
      sum += star;
    });
    return { total, avg: (sum / total).toFixed(1), counts };
  }, [productReviews]);

  const filteredReviews = useMemo(() => {
    if (starFilter === 'all') return productReviews;
    return productReviews.filter((r) => Number(r.rating) === Number(starFilter));
  }, [productReviews, starFilter]);

  const syncShoeEverywhere = (updatedShoe) => {
    const targetId = getProductId(updatedShoe);
    setSelectedShoe(updatedShoe);
    setShoes((prev) =>
      prev.map((s) => (getProductId(s) === targetId ? { ...s, ...updatedShoe } : s))
    );
  };

  const isRealProduct = (shoe) => !!shoe?._id && !String(shoe._id).startsWith('fallback-');

  const requireLoginForReview = (message) => {
    if (currentUser && authToken) return true;
    Alert.alert('Cần đăng nhập', message || 'Vui lòng đăng nhập ở tab "Tôi" để tiếp tục');
    return false;
  };

  const callReviewApi = async (url, method, body) => {
    const response = await fetch(url, {
      method,
      headers: authHeaders(),
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      handleAuthExpired();
      throw new Error('Phiên đăng nhập đã hết hạn');
    }
    if (!response.ok) throw new Error(data.error || `Lỗi ${response.status}`);
    return data.product || data;
  };

  const handleAddReview = async () => {
    if (!selectedShoe) return;
    const trimmed = newComment.trim();
    if (!trimmed) {
      Alert.alert('Nhập bình luận');
      return;
    }

    if (!isRealProduct(selectedShoe)) {
      syncShoeEverywhere({
        ...selectedShoe,
        reviews: [
          {
            _id: `rev-${Date.now()}`,
            userName: currentUser?.name || 'Khách',
            userAvatar: currentUser?.avatar || '',
            rating: newRating,
            comment: trimmed,
            likes: 0,
            reports: 0,
            createdAt: new Date().toISOString(),
          },
          ...(selectedShoe.reviews || []),
        ],
      });
      setNewComment('');
      setNewRating(5);
      return;
    }

    if (!requireLoginForReview('Vui lòng đăng nhập ở tab "Tôi" để gửi đánh giá')) return;

    try {
      setSubmittingReview(true);
      const updated = await callReviewApi(`${API_URL}/${selectedShoe._id}/reviews`, 'POST', {
        rating: newRating,
        comment: trimmed,
      });
      syncShoeEverywhere(updated);
      setNewComment('');
      setNewRating(5);
    } catch (err) {
      Alert.alert('Không gửi được đánh giá', err.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  const startEditReview = (review) => {
    setEditingReviewId(review._id);
    setEditingCommentText(review.comment || '');
    setEditingRating(Number(review.rating) || 5);
  };

  const handleSaveEditedReview = async (reviewId) => {
    if (!selectedShoe) return;
    const trimmed = editingCommentText.trim();
    if (!trimmed) {
      Alert.alert('Nhập nội dung');
      return;
    }

    if (!isRealProduct(selectedShoe)) {
      const nextReviews = (selectedShoe.reviews || []).map((r) =>
        r._id === reviewId
          ? { ...r, comment: trimmed, rating: editingRating, updatedAt: new Date().toISOString() }
          : r
      );
      syncShoeEverywhere({ ...selectedShoe, reviews: nextReviews });
      setEditingReviewId(null);
      return;
    }

    try {
      const updated = await callReviewApi(
        `${API_URL}/${selectedShoe._id}/reviews/${reviewId}`,
        'PUT',
        { rating: editingRating, comment: trimmed }
      );
      syncShoeEverywhere(updated);
      setEditingReviewId(null);
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    }
  };

  const handleToggleLikeReview = async (review) => {
    if (!selectedShoe || !review?._id || !isRealProduct(selectedShoe)) return;
    if (!requireLoginForReview('Vui lòng đăng nhập để thích bình luận')) return;
    try {
      const updated = await callReviewApi(
        `${API_URL}/${selectedShoe._id}/reviews/${review._id}/like`,
        'POST',
        {}
      );
      syncShoeEverywhere(updated);
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    }
  };

  const openReportModal = (review) => {
    setReportingReview(review);
    setSelectedReportReason(REPORT_REASONS[0]);
    setCustomReportNote('');
    setReportModalVisible(true);
  };

  const handleSubmitReport = async () => {
    if (!selectedShoe || !reportingReview?._id) return;
    if (!requireLoginForReview('Vui lòng đăng nhập để báo cáo bình luận')) return;
    const revId = String(reportingReview._id);
    const reasonText = customReportNote.trim()
      ? `${selectedReportReason} · ${customReportNote.trim()}`
      : selectedReportReason;

    try {
      setSubmittingReport(true);
      if (isRealProduct(selectedShoe)) {
        const updated = await callReviewApi(
          `${API_URL}/${selectedShoe._id}/reviews/${revId}/report`,
          'POST',
          { reason: reasonText }
        );
        syncShoeEverywhere(updated);
      } else {
        const nextReviews = (selectedShoe.reviews || []).map((r) =>
          String(r._id) === revId ? { ...r, reports: (Number(r.reports) || 0) + 1 } : r
        );
        syncShoeEverywhere({ ...selectedShoe, reviews: nextReviews });
      }

      setReportedReviewIds((prev) => (prev.includes(revId) ? prev : [...prev, revId]));
      setReportModalVisible(false);
      setReportingReview(null);
      Alert.alert('Đã báo cáo');
    } catch (err) {
      Alert.alert('Không gửi được báo cáo', err.message);
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleAdminDeleteReview = async (review) => {
    if (!selectedShoe || !review?._id || !isAdmin) return;
    const revId = String(review._id);

    if (!isRealProduct(selectedShoe)) {
      const nextReviews = (selectedShoe.reviews || []).filter((r) => String(r._id) !== revId);
      syncShoeEverywhere({ ...selectedShoe, reviews: nextReviews });
      return;
    }

    try {
      const updated = await callReviewApi(
        `${API_URL}/${selectedShoe._id}/reviews/${revId}`,
        'DELETE'
      );
      syncShoeEverywhere(updated);
    } catch (err) {
      Alert.alert('Không gỡ được bình luận', err.message);
    }
  };

  const openAuthModal = (registerMode = false) => {
    setIsRegisterMode(registerMode);
    setAuthName('');
    setAuthEmail('');
    setAuthPassword('');
    setAuthAvatar('');
    setAuthVisible(true);
  };

  const handleAuthSubmit = async () => {
    const emailClean = authEmail.trim().toLowerCase();
    const passClean = authPassword.trim();
    const nameClean = authName.trim();

    if (!emailClean || !passClean) {
      Alert.alert('Nhập Email & Mật khẩu');
      return;
    }
    if (isRegisterMode && !nameClean) {
      Alert.alert('Nhập họ tên');
      return;
    }
    if (passClean.length < 6) {
      Alert.alert('Mật khẩu ≥ 6 ký tự');
      return;
    }

    try {
      setAuthSubmitting(true);
      const endpoint = isRegisterMode ? REGISTER_URL : LOGIN_URL;
      const payload = isRegisterMode
        ? { name: nameClean, email: emailClean, password: passClean }
        : { email: emailClean, password: passClean };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Lỗi xác thực');

      const token = data.token || '';
      let userObj = data.user || data;

      if (isRegisterMode && authAvatar && token) {
        const avatarUrl = await uploadPickedImage(authAvatar, true, token);
        if (avatarUrl) {
          try {
            const r = await fetch(`${USERS_URL}/${userObj._id}/avatar`, {
              method: 'PATCH',
              headers: authHeaders(token),
              body: JSON.stringify({ avatar: avatarUrl }),
            });
            if (r.ok) userObj = await r.json();
          } catch {
            // Bỏ qua: người dùng có thể đổi ảnh sau trong phần Hồ sơ
          }
        }
      }

      setAuthToken(token);
      setCurrentUser(userObj);
      setAuthVisible(false);
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setAuthToken('');
    setOrders([]);
  };

  const handleUpdateUserAvatar = async (newAvatarUrl) => {
    if (!newAvatarUrl) return;
    if (!currentUser) {
      Alert.alert('Cần đăng nhập', 'Vui lòng đăng nhập để đổi ảnh đại diện');
      return;
    }

    const userId = currentUser._id || currentUser.id;
    try {
      const res = await fetch(`${USERS_URL}/${userId}/avatar`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ avatar: newAvatarUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        handleAuthExpired();
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Không cập nhật được ảnh');
      setCurrentUser((prev) => ({ ...prev, avatar: data.avatar || newAvatarUrl }));
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    }
  };

  const openAddModal = () => {
    if (!isAdmin) {
      Alert.alert('Chỉ dành cho Admin');
      return;
    }
    setNewCategory('Sneaker');
    setNewName('');
    setNewPrice('');
    setNewNote('');
    setNewImage('');
    setNewExtraImages([]);
    setNewExtraInput('');
    setNewDescription('');
    setAddVisible(true);
  };

  const handleAppendNewExtraUrl = () => {
    const clean = newExtraInput.trim();
    if (!clean) return;
    setNewExtraImages((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setNewExtraInput('');
  };

  const handleCreateShoe = async () => {
    if (!isAdmin) return;
    const trimmedName = newName.trim();
    if (!trimmedName) {
      Alert.alert('Nhập tên giày');
      return;
    }

    const finalPrice = Number(newPrice);
    if (Number.isNaN(finalPrice) || finalPrice <= 0) {
      Alert.alert('Nhập giá hợp lệ (lớn hơn 0)');
      return;
    }
    const finalMainImage =
      newImage.trim() ||
      newExtraImages[0] ||
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80';
    const mergedImages = [finalMainImage, ...newExtraImages].filter(
      (uri, idx, arr) => uri && arr.indexOf(uri) === idx
    );

    try {
      setCreating(true);
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          category: newCategory,
          name: trimmedName,
          price: finalPrice,
          note: newNote.trim() || 'Mới',
          image: finalMainImage,
          images: mergedImages,
          description: newDescription.trim(),
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);

      const createdItem = data.product || data;
      setShoes((prev) => [createdItem, ...prev]);
      setAddVisible(false);
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (shoe) => {
    if (!isAdmin) {
      Alert.alert('Chỉ dành cho Admin');
      return;
    }
    const mainImg = shoe.image || '';
    const extras = Array.isArray(shoe.images)
      ? shoe.images.filter((u) => u && u !== mainImg)
      : [];

    setEditingShoe(shoe);
    setEditCategory(shoe.category || 'Sneaker');
    setEditName(shoe.name || '');
    setEditPrice(String(shoe.price ?? ''));
    setEditNote(shoe.note || '');
    setEditImage(mainImg);
    setEditExtraImages(extras);
    setEditExtraInput('');
    setEditDescription(shoe.description || '');
    setEditVisible(true);
  };

  const handleAppendEditExtraUrl = () => {
    const clean = editExtraInput.trim();
    if (!clean) return;
    setEditExtraImages((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setEditExtraInput('');
  };

  const handleUpdateShoe = async () => {
    if (!isAdmin || !editingShoe) return;
    const trimmedName = editName.trim();
    if (!trimmedName) {
      Alert.alert('Nhập tên giày');
      return;
    }

    const parsedPrice = Number(editPrice);
    const finalPrice =
      !Number.isNaN(parsedPrice) && parsedPrice >= 0
        ? parsedPrice
        : Number(editingShoe.price) || 0;
    const finalMainImage =
      editImage.trim() ||
      editExtraImages[0] ||
      editingShoe.image ||
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80';
    const mergedImages = [finalMainImage, ...editExtraImages].filter(
      (uri, idx, arr) => uri && arr.indexOf(uri) === idx
    );

    const shoeId = editingShoe._id;
    if (!shoeId || String(shoeId).startsWith('fallback-')) {
      syncShoeEverywhere({
        ...editingShoe,
        category: editCategory,
        name: trimmedName,
        price: finalPrice,
        note: editNote.trim(),
        image: finalMainImage,
        images: mergedImages,
        description: editDescription.trim(),
      });
      setEditVisible(false);
      return;
    }

    try {
      setSaving(true);
      const response = await fetch(`${API_URL}/${shoeId}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          category: editCategory,
          name: trimmedName,
          price: finalPrice,
          note: editNote.trim(),
          image: finalMainImage,
          images: mergedImages,
          description: editDescription.trim(),
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `HTTP ${response.status}`);

      syncShoeEverywhere(data.product || data);
      setEditVisible(false);
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteShoe = (shoe) => {
    if (!isAdmin || !shoe) return;
    const shoeId = shoe._id;
    const shoeName = shoe.name || '';

    Alert.alert('Xóa sản phẩm', shoeName, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          try {
            if (shoeId && !String(shoeId).startsWith('fallback-')) {
              const response = await fetch(`${API_URL}/${shoeId}`, {
                method: 'DELETE',
                headers: authHeaders(),
              });
              if (!response.ok) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.error || `HTTP ${response.status}`);
              }
            }
            setShoes((prev) => prev.filter((item) => getProductId(item) !== getProductId(shoe)));
            if (selectedShoe && getProductId(selectedShoe) === getProductId(shoe)) {
              setSelectedShoe(null);
            }
          } catch (err) {
            Alert.alert('Lỗi', err.message);
          }
        },
      },
    ]);
  };

  const renderShoeCard = ({ item }) => {
    const revList = Array.isArray(item.reviews) ? item.reviews : [];
    const avgStar =
      revList.length > 0
        ? (
            revList.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / revList.length
          ).toFixed(1)
        : '5.0';
    const isLiked = wishlistIds.includes(getProductId(item));

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => setSelectedShoe(item)}
        activeOpacity={0.85}
      >
        <View style={styles.cardImgWrap}>
          <Image source={getImageSource(item.image)} style={styles.image} />
          <View style={styles.mallBadge}>
            <Text style={styles.mallBadgeText}>{item.category || 'Sneaker'}</Text>
          </View>
          {isLiked && (
            <View style={styles.cardWishBadge}>
              <Text style={styles.cardWishBadgeText}>♥ Lưu</Text>
            </View>
          )}
          {!!item.note && (
            <View style={styles.promoTag}>
              <Text style={styles.promoTagText} numberOfLines={1}>
                {item.note}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={2}>
            {item.name}
          </Text>

          <View style={styles.shipRow}>
            <Text style={styles.shipTag}>Voucher</Text>
            <Text style={styles.cardStarBadge}>★ {avgStar}</Text>
          </View>

          <View style={styles.priceRow}>
            <Text style={styles.price}>{formatMoney(item.price)}</Text>
            <Text style={styles.soldText}>{revList.length} đánh giá</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderProfileScreen = () => {
    const displayName = currentUser?.name || 'Khách';
    const displaySub = currentUser?.email
      ? `${currentUser.email} · ${membership.name}`
      : `${membership.name} · ${activeOrderCount} đơn`;
    const avatarInitial = displayName.charAt(0).toUpperCase() || 'K';
    const activeOrdersList = orders.filter((o) => o.status !== 'Đã hủy');

    return (
      <ScrollView
        ref={profileScrollRef}
        style={styles.profileScroll}
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profileHeader}>
          <View style={styles.profileTopRow}>
            <View style={styles.avatarCircle}>
              {currentUser?.avatar ? (
                <Image
                  source={{ uri: resolveImageUrl(currentUser.avatar) }}
                  style={styles.avatarImage}
                />
              ) : (
                <Text style={styles.avatarText}>{avatarInitial}</Text>
              )}
            </View>

            <View style={styles.profileUserInfo}>
              <View style={styles.nameBadgeRow}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {displayName}
                </Text>
                <View style={[styles.memberPill, isAdmin && styles.adminPill]}>
                  <Text style={[styles.memberPillText, isAdmin && styles.adminPillText]}>
                    {isAdmin ? 'ADMIN' : membership.name}
                  </Text>
                </View>
              </View>
              <Text style={styles.profileEmail} numberOfLines={1}>
                {displaySub}
              </Text>

              <View style={styles.profileAuthActions}>
                {currentUser ? (
                  <TouchableOpacity style={styles.logoutChip} onPress={handleLogout}>
                    <Text style={styles.logoutChipText}>Đăng xuất</Text>
                  </TouchableOpacity>
                ) : (
                  <>
                    <TouchableOpacity
                      style={styles.primaryAuthChip}
                      onPress={() => openAuthModal(false)}
                    >
                      <Text style={styles.primaryAuthChipText}>Đăng nhập</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.secondaryAuthChip}
                      onPress={() => openAuthModal(true)}
                    >
                      <Text style={styles.secondaryAuthChipText}>Đăng ký</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>
          </View>

          <TouchableOpacity
            style={styles.vipBannerCard}
            onPress={() => setVoucherModalVisible(true)}
            activeOpacity={0.85}
          >
            <Text style={styles.vipBadge}>VOUCHER</Text>
            <Text style={styles.vipBannerText} numberOfLines={1}>
              {activeOrderCount} đơn · {membership.discountHint} ›
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.limeStripe} />

        <View style={styles.sectionCard}>
          <View style={styles.sectionCardHeader}>
            <Text style={styles.sectionCardTitle}>Đơn hàng ({orders.length})</Text>
            <TouchableOpacity onPress={() => setCartModalVisible(true)} hitSlop={HIT_SLOP_10}>
              <Text style={styles.sectionCardLink}>Giỏ ({totalCartCount}) ›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.orderIconsRow}>
            <TouchableOpacity
              style={styles.orderIconItem}
              onPress={() => setCartModalVisible(true)}
              delayPressIn={0}
              hitSlop={HIT_SLOP_10}
            >
              <Text style={styles.orderEmoji}>🛒</Text>
              <Text style={styles.orderLabel}>Giỏ ({totalCartCount})</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.orderIconItem}
              onPress={() => setVoucherModalVisible(true)}
            >
              <Text style={styles.orderEmoji}>🎟</Text>
              <Text style={styles.orderLabel}>Voucher</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.orderIconItem}
              onPress={() => {
                setAddressDraft(shippingAddress);
                setReopenCartAfterAddress(false);
                setAddressModalVisible(true);
              }}
            >
              <Text style={styles.orderEmoji}>📍</Text>
              <Text style={styles.orderLabel}>Địa chỉ</Text>
            </TouchableOpacity>
          </View>

          {orders.length === 0 ? (
            <View style={styles.emptyHistoryBox}>
              <Text style={styles.emptyHistoryText}>Chưa có đơn hàng</Text>
            </View>
          ) : (
            <View style={styles.recentOrdersBox}>
              {orders.map((ord) => {
                const isCanceled = ord.status === 'Đã hủy';
                const canCancel = CANCELABLE_STATUSES.includes(ord.status);

                return (
                  <View
                    key={ord._id || ord.id}
                    style={[
                      styles.orderHistoryCard,
                      isCanceled && styles.orderHistoryCardCanceled,
                    ]}
                  >
                    <View style={styles.orderHistoryTop}>
                      <Text style={styles.orderCodeBadge}>#{ord.id}</Text>
                      <Text style={styles.orderTimeText}>{formatOrderTime(ord.createdAt)}</Text>
                      <Text
                        style={[
                          styles.orderStatusBadge,
                          isCanceled && styles.orderStatusBadgeCanceled,
                        ]}
                      >
                        {ord.status || 'Đã đặt'}
                      </Text>
                    </View>

                    <Text style={styles.orderItemsSummary} numberOfLines={2}>
                      {ord.summary}
                    </Text>

                    {!!ord.address && (
                      <Text style={styles.orderVoucherTag} numberOfLines={1}>
                        📍 {ord.address}
                      </Text>
                    )}

                    {!!ord.cancelReason && (
                      <Text style={styles.orderCancelReasonText}>
                        {ord.cancelReason}
                      </Text>
                    )}

                    {isAdmin && !!ord.customerName && (
                      <Text style={styles.orderVoucherTag}>👤 {ord.customerName}</Text>
                    )}

                    {isAdmin && !isCanceled && ord.status !== 'Đã giao' && (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                        {ORDER_FLOW.filter((st) => st !== ord.status).map((st) => (
                          <TouchableOpacity
                            key={st}
                            style={styles.cancelOrderBtn}
                            onPress={() => handleAdminSetOrderStatus(ord, st)}
                          >
                            <Text style={styles.cancelOrderBtnText}>→ {st}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}

                    <View style={[styles.orderHistoryBottom, { marginTop: 4 }]}>
  <Text style={styles.orderVoucherTag}>
    {ord.voucherCode
      ? `${ord.voucherCode} (-${formatMoney(ord.discountAmt ?? ord.discount ?? 0)})`
      : 'Không mã'}
  </Text>

  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <Text style={styles.recentOrderPrice}>
      {formatMoney(ord.totalAmt ?? ord.totalPrice ?? 0)}
    </Text>
    {canCancel && (
      <TouchableOpacity
        style={styles.cancelOrderBtn}
        onPress={() => openCancelOrderModal(ord)}
      >
        <Text style={styles.cancelOrderBtnText}>Hủy đơn</Text>
      </TouchableOpacity>
    )}
  </View>
</View>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionCardTitle}>Tiện ích</Text>
          <View style={styles.utilityGrid}>
            <TouchableOpacity
              style={styles.utilityItem}
              onPress={() => setVoucherModalVisible(true)}
            >
              <Text style={styles.utilityTitle}>Voucher ({AVAILABLE_VOUCHERS.length})</Text>
              <Text style={styles.utilitySub}>{activeOrdersList.length} đơn</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.utilityItem}
              onPress={() => {
                setAddressDraft(shippingAddress);
                setReopenCartAfterAddress(false);
                setAddressModalVisible(true);
              }}
            >
              <Text style={styles.utilityTitle}>Địa chỉ</Text>
              <Text style={styles.utilitySub} numberOfLines={1}>
                {shippingAddress || 'Chưa đặt'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionCardHeader}>
            <Text style={styles.sectionCardTitle}>Hồ sơ</Text>
            <TouchableOpacity onPress={() => handlePickFromLibrary(handleUpdateUserAvatar, true)}>
              <Text style={styles.sectionCardLink}>Đổi ảnh</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    );
  };

  const modalsNode = (
    <>
      <Modal visible={cartModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.fullSheetModal}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>GIỎ ({totalCartCount})</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {cartItems.length > 0 && (
                  <TouchableOpacity onPress={() => setCartItems([])} hitSlop={HIT_SLOP_10}>
                    <Text style={styles.sheetClearText}>Xóa hết</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => setCartModalVisible(false)} hitSlop={HIT_SLOP_10}>
                  <Text style={styles.sheetCloseText}>✕</Text>
                </TouchableOpacity>
              </View>
            </View>

            {cartItems.length === 0 ? (
              <View style={styles.centerBox}>
                <Text style={{ fontSize: 38, marginBottom: 8 }}>🛒</Text>
                <Text style={styles.emptyCartTitle}>Giỏ trống</Text>
                <TouchableOpacity
                  style={styles.goShopBtn}
                  onPress={() => {
                    setCartModalVisible(false);
                    setActiveTab('home');
                  }}
                >
                  <Text style={styles.goShopBtnText}>Chọn giày</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <ScrollView style={{ flex: 1, padding: 10 }} showsVerticalScrollIndicator={false}>
                  <View style={styles.cartVoucherCard}>
                    <View style={styles.sectionCardHeader}>
                      <Text style={styles.sectionCardTitle}>Địa chỉ</Text>
                      <TouchableOpacity
                        onPress={() => {
                          setAddressDraft(shippingAddress);
                          setReopenCartAfterAddress(true);
                          setCartModalVisible(false);
                          setAddressModalVisible(true);
                        }}
                        hitSlop={HIT_SLOP_10}
                      >
                        <Text style={styles.sectionCardLink}>
                          {shippingAddress ? 'Sửa' : 'Thêm'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    {!!shippingAddress && (
                      <Text style={styles.sizeGuideHint}>{shippingAddress}</Text>
                    )}
                  </View>

                  {cartItems.map((entry) => {
                    const itemKey = buildCartEntryKey(entry.product, entry.size);
                    const lineTotal = (Number(entry.product.price) || 0) * entry.quantity;

                    return (
                      <View key={itemKey} style={styles.cartCard}>
                        <Image
                          source={getImageSource(entry.product.image)}
                          style={styles.cartItemImg}
                        />
                        <View style={styles.cartItemBody}>
                          <Text style={styles.cartItemName} numberOfLines={2}>
                            {entry.product.name}
                          </Text>
                          <Text style={styles.cartItemSizeTag}>Size {entry.size}</Text>
                          <Text style={styles.cartItemUnitPrice}>
                            {formatMoney(entry.product.price)}
                          </Text>
                          <Text style={styles.cartItemLineTotal}>
                            {formatMoney(lineTotal)}
                          </Text>

                          <View style={styles.cartItemActions}>
                            <TouchableOpacity
                              style={styles.cartQtyBtn}
                              onPress={() => handleUpdateCartQty(itemKey, -1)}
                            >
                              <Text style={styles.cartQtyBtnText}>−</Text>
                            </TouchableOpacity>
                            <Text style={styles.cartQtyValue}>{entry.quantity}</Text>
                            <TouchableOpacity
                              style={styles.cartQtyBtn}
                              onPress={() => handleUpdateCartQty(itemKey, 1)}
                            >
                              <Text style={styles.cartQtyBtnText}>+</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.cartRemoveBtn}
                              onPress={() => handleRemoveCartItem(itemKey)}
                            >
                              <Text style={styles.cartRemoveText}>Xóa</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    );
                  })}

                  <View style={styles.cartVoucherCard}>
                    <Text style={styles.sectionCardTitle}>
                      Voucher ({activeOrderCount} đơn)
                    </Text>
                    <View style={styles.voucherApplyRow}>
                      <TextInput
                        style={styles.voucherInput}
                        value={voucherInput}
                        onChangeText={setVoucherInput}
                        autoCapitalize="characters"
                        placeholder="Mã voucher"
                        placeholderTextColor="#71717a"
                      />
                      <TouchableOpacity
                        style={styles.voucherApplyBtn}
                        onPress={() => handleSelectVoucher(voucherInput)}
                      >
                        <Text style={styles.voucherApplyBtnText}>Áp dụng</Text>
                      </TouchableOpacity>
                    </View>

                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
                    >
                      {AVAILABLE_VOUCHERS.map((vc) => {
                        const selected = selectedVoucherCode === vc.code;
                        return (
                          <TouchableOpacity
                            key={vc.code}
                            style={[
                              styles.voucherMiniChip,
                              selected && styles.voucherMiniChipActive,
                            ]}
                            onPress={() => handleSelectVoucher(selected ? '' : vc.code)}
                          >
                            <Text
                              style={[
                                styles.voucherMiniCode,
                                selected && styles.voucherMiniCodeActive,
                              ]}
                            >
                              {vc.code} · {vc.title}
                            </Text>
                            <Text style={styles.voucherMiniSub}>{vc.conditionText}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>

                    <Text style={styles.voucherStatusNote}>
                      {cartVoucherResult.valid
                        ? `${activeVoucher?.code}: -${formatMoney(cartVoucherResult.discount)}`
                        : activeVoucher
                        ? cartVoucherResult.reason
                        : 'Chưa chọn'}
                    </Text>
                  </View>
                </ScrollView>

                <View style={styles.cartCheckoutBar}>
                  <View>
                    <Text style={styles.checkoutTotalLabel}>
                      {cartVoucherResult.valid
                        ? `-${formatMoney(cartVoucherResult.discount)}`
                        : `${totalCartCount} đôi`}
                    </Text>
                    <Text style={styles.checkoutTotalPrice}>{formatMoney(finalCartPrice)}</Text>
                  </View>

                  <TouchableOpacity style={styles.checkoutBtn} onPress={handleCheckoutCart}>
                    <Text style={styles.checkoutBtnText}>Đặt hàng</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={voucherModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.fullSheetModal}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>VOUCHER ({activeOrderCount} đơn)</Text>
              <TouchableOpacity onPress={() => setVoucherModalVisible(false)} hitSlop={HIT_SLOP_10}>
                <Text style={styles.sheetCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ flex: 1, padding: 12 }} showsVerticalScrollIndicator={false}>
              {AVAILABLE_VOUCHERS.map((vc) => {
                const isSelected = selectedVoucherCode === vc.code;
                const check = evaluateVoucher(
                  vc,
                  totalCartPrice > 0 ? totalCartPrice : vc.minOrder,
                  activeOrderCount
                );
                const isOrderUnlocked = (vc.minCompletedOrders || 0) <= activeOrderCount;

                return (
                  <View
                    key={vc.code}
                    style={[
                      styles.cartVoucherCard,
                      isSelected && { borderColor: '#ea580c', borderWidth: 1.5 },
                    ]}
                  >
                    <View style={styles.orderHistoryTop}>
                      <Text style={styles.voucherCodeText}>{vc.code}</Text>
                      <Text style={styles.orderStatusBadge}>
                        {isOrderUnlocked ? 'Mở' : `Cần ${vc.minCompletedOrders} đơn`}
                      </Text>
                    </View>
                    <Text style={styles.voucherDiscountLabel}>{vc.title}</Text>
                    <Text style={styles.sizeGuideHint}>{vc.conditionText}</Text>
                    <Text style={[styles.voucherStatusNote, { marginTop: 4 }]}>
                      {isOrderUnlocked
                        ? check.reason
                        : `Thiếu ${vc.minCompletedOrders - activeOrderCount} đơn`}
                    </Text>

                    <View style={[styles.modalActions, { marginTop: 8 }]}>
                      <TouchableOpacity
                        style={isSelected ? styles.cancelModalBtn : styles.saveModalBtn}
                        onPress={() => {
                          handleSelectVoucher(isSelected ? '' : vc.code);
                          setVoucherModalVisible(false);
                        }}
                      >
                        <Text style={isSelected ? styles.cancelModalText : styles.saveModalText}>
                          {isSelected ? 'Bỏ' : 'Chọn'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={addressModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { marginHorizontal: 16 }]}>
            <Text style={styles.modalTitle}>Địa chỉ</Text>
            <Text style={styles.inputLabel}>Địa chỉ nhận</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={addressDraft}
              onChangeText={setAddressDraft}
              multiline
              placeholder="Địa chỉ"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => {
                  setAddressModalVisible(false);
                  if (reopenCartAfterAddress) {
                    setReopenCartAfterAddress(false);
                    setCartModalVisible(true);
                  }
                }}
              >
                <Text style={styles.cancelModalText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveModalBtn}
                onPress={() => {
                  const clean = addressDraft.trim();
                  if (!clean) {
                    Alert.alert('Nhập địa chỉ');
                    return;
                  }
                  setShippingAddress(clean);
                  setAddressModalVisible(false);
                  if (reopenCartAfterAddress) {
                    setReopenCartAfterAddress(false);
                    setCartModalVisible(true);
                  }
                }}
              >
                <Text style={styles.saveModalText}>Lưu</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!cancelingOrder} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { marginHorizontal: 16 }]}>
            <Text style={styles.modalTitle}>Hủy #{cancelingOrder?.id}</Text>
            <Text style={styles.reportTargetText} numberOfLines={2}>
              {cancelingOrder?.summary}
            </Text>

            {CANCEL_ORDER_REASONS.map((reason) => {
              const active = cancelReason === reason;
              return (
                <TouchableOpacity
                  key={reason}
                  style={[styles.reasonOption, active && styles.reasonOptionActive]}
                  onPress={() => setCancelReason(reason)}
                >
                  <Text style={[styles.reasonText, active && styles.reasonTextActive]}>
                    {active ? '● ' : '○ '}
                    {reason}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <Text style={styles.inputLabel}>Ghi chú</Text>
            <TextInput
              style={styles.input}
              value={cancelNote}
              onChangeText={setCancelNote}
              placeholder="Ghi chú"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setCancelingOrder(null)}
              >
                <Text style={styles.cancelModalText}>Giữ</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.reportConfirmBtn}
                onPress={handleConfirmCancelOrder}
              >
                <Text style={styles.saveModalText}>Hủy đơn</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={reportModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { marginHorizontal: 16 }]}>
            <Text style={styles.modalTitle}>Báo cáo</Text>
            <Text style={styles.reportTargetText} numberOfLines={2}>
              "{reportingReview?.comment}"
            </Text>

            {REPORT_REASONS.map((reason) => {
              const active = selectedReportReason === reason;
              return (
                <TouchableOpacity
                  key={reason}
                  style={[styles.reasonOption, active && styles.reasonOptionActive]}
                  onPress={() => setSelectedReportReason(reason)}
                >
                  <Text style={[styles.reasonText, active && styles.reasonTextActive]}>
                    {active ? '● ' : '○ '}
                    {reason}
                  </Text>
                </TouchableOpacity>
              );
            })}

            <Text style={styles.inputLabel}>Ghi chú</Text>
            <TextInput
              style={styles.input}
              value={customReportNote}
              onChangeText={setCustomReportNote}
              placeholder="Ghi chú"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setReportModalVisible(false)}
                disabled={submittingReport}
              >
                <Text style={styles.cancelModalText}>Hủy</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.reportConfirmBtn}
                onPress={handleSubmitReport}
                disabled={submittingReport}
              >
                <Text style={styles.saveModalText}>
                  {submittingReport ? '...' : 'Gửi'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={editVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalScrollContent}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>Sửa giày</Text>

              <Text style={styles.inputLabel}>Loại</Text>
              <View style={styles.categoryPickerRow}>
                {SHOE_CATEGORIES.filter((c) => c !== 'Tất cả').map((cat) => {
                  const active = editCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.catChoiceChip, active && styles.catChoiceChipActive]}
                      onPress={() => setEditCategory(cat)}
                    >
                      <Text
                        style={[
                          styles.catChoiceText,
                          active && styles.catChoiceTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.inputLabel}>Tên *</Text>
              <TextInput
                style={styles.input}
                value={editName}
                onChangeText={setEditName}
                placeholder="Tên"
              />

              <Text style={styles.inputLabel}>Giá</Text>
              <TextInput
                style={styles.input}
                value={editPrice}
                onChangeText={setEditPrice}
                keyboardType="numeric"
                placeholder="Giá"
              />

              <Text style={styles.inputLabel}>Tag</Text>
              <TextInput
                style={styles.input}
                value={editNote}
                onChangeText={setEditNote}
                placeholder="Tag"
              />

              <Text style={styles.inputLabel}>Ảnh chính</Text>
              <TextInput
                style={styles.input}
                value={editImage}
                onChangeText={setEditImage}
                placeholder="URL ảnh"
              />

              <View style={styles.mediaRow}>
                <TouchableOpacity
                  style={[styles.cameraBtn, styles.halfBtn]}
                  onPress={() => handleTakePhoto((uri) => setEditImage(uri))}
                  disabled={uploadingImage}
                >
                  <Text style={styles.cameraBtnText}>
                    {uploadingImage ? '...' : 'Chụp'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.libraryBtn, styles.halfBtn]}
                  onPress={() => handlePickFromLibrary((uri) => setEditImage(uri))}
                  disabled={uploadingImage}
                >
                  <Text style={styles.cameraBtnText}>
                    {uploadingImage ? '...' : 'Thư viện'}
                  </Text>
                </TouchableOpacity>
              </View>

              {!!editImage && (
                <Image source={{ uri: editImage }} style={styles.previewImg} />
              )}

              <Text style={styles.inputLabel}>Ảnh phụ ({editExtraImages.length})</Text>
              <View style={styles.mediaRow}>
                <TouchableOpacity
                  style={[styles.cameraBtn, styles.halfBtn]}
                  onPress={() =>
                    handleTakePhoto((uri) =>
                      setEditExtraImages((prev) => (prev.includes(uri) ? prev : [...prev, uri]))
                    )
                  }
                  disabled={uploadingImage}
                >
                  <Text style={styles.cameraBtnText}>+ Chụp</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.libraryBtn, styles.halfBtn]}
                  onPress={() =>
                    handlePickFromLibrary((uri) =>
                      setEditExtraImages((prev) => (prev.includes(uri) ? prev : [...prev, uri]))
                    )
                  }
                  disabled={uploadingImage}
                >
                  <Text style={styles.cameraBtnText}>+ Thư viện</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.extraUrlRow}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  value={editExtraInput}
                  onChangeText={setEditExtraInput}
                  placeholder="URL ảnh phụ"
                />
                <TouchableOpacity
                  style={styles.addExtraUrlBtn}
                  onPress={handleAppendEditExtraUrl}
                >
                  <Text style={styles.addExtraUrlText}>+ Thêm</Text>
                </TouchableOpacity>
              </View>

              {editExtraImages.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginBottom: 10 }}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {editExtraImages.map((uri, idx) => (
                    <View key={`${uri}-${idx}`} style={styles.extraThumbWrap}>
                      <Image source={{ uri }} style={styles.extraThumbImg} />
                      <TouchableOpacity
                        style={styles.removeExtraBtn}
                        onPress={() =>
                          setEditExtraImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Text style={styles.removeExtraText}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              )}

              <Text style={styles.inputLabel}>Mô tả</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={editDescription}
                onChangeText={setEditDescription}
                multiline
                placeholder="Mô tả"
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelModalBtn}
                  onPress={() => setEditVisible(false)}
                  disabled={saving || uploadingImage}
                >
                  <Text style={styles.cancelModalText}>Hủy</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.saveModalBtn}
                  onPress={handleUpdateShoe}
                  disabled={saving || uploadingImage}
                >
                  <Text style={styles.saveModalText}>
                    {saving ? '...' : 'Lưu'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={authVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalScrollContent}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>
                {isRegisterMode ? 'Đăng ký' : 'Đăng nhập'}
              </Text>

              {isRegisterMode && (
                <>
                  <Text style={styles.inputLabel}>Avatar</Text>
                  <View style={styles.avatarPickerRow}>
                    {authAvatar ? (
                      <Image source={{ uri: authAvatar }} style={styles.registerAvatarPreview} />
                    ) : (
                      <View style={styles.registerAvatarPlaceholder}>
                        <Text style={{ fontSize: 18 }}>👤</Text>
                      </View>
                    )}

                    <View style={styles.registerAvatarBtns}>
                      <TouchableOpacity
                        style={styles.cameraBtn}
                        onPress={() => handleTakePhoto((url) => setAuthAvatar(url), true, true)}
                        disabled={uploadingImage}
                      >
                        <Text style={styles.cameraBtnText}>
                          {uploadingImage ? '...' : 'Chụp'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.libraryBtn}
                        onPress={() => handlePickFromLibrary((url) => setAuthAvatar(url), true, true)}
                        disabled={uploadingImage}
                      >
                        <Text style={styles.cameraBtnText}>
                          {uploadingImage ? '...' : 'Thư viện'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <Text style={styles.inputLabel}>Họ tên *</Text>
                  <TextInput
                    style={styles.input}
                    value={authName}
                    onChangeText={setAuthName}
                    placeholder="Họ tên"
                  />
                </>
              )}

              <Text style={styles.inputLabel}>Email *</Text>
              <TextInput
                style={styles.input}
                value={authEmail}
                onChangeText={setAuthEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="Email"
              />

              <Text style={styles.inputLabel}>Mật khẩu *</Text>
              <TextInput
                style={styles.input}
                value={authPassword}
                onChangeText={setAuthPassword}
                secureTextEntry
                placeholder="Mật khẩu"
              />

              <TouchableOpacity
                style={styles.switchAuthLink}
                onPress={() => setIsRegisterMode((prev) => !prev)}
                disabled={authSubmitting}
              >
                <Text style={styles.switchAuthText}>
                  {isRegisterMode ? 'Đăng nhập' : 'Đăng ký'}
                </Text>
              </TouchableOpacity>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelModalBtn}
                  onPress={() => setAuthVisible(false)}
                  disabled={authSubmitting || uploadingImage}
                >
                  <Text style={styles.cancelModalText}>Hủy</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.saveModalBtn}
                  onPress={handleAuthSubmit}
                  disabled={authSubmitting || uploadingImage}
                >
                  <Text style={styles.saveModalText}>
                    {authSubmitting ? '...' : isRegisterMode ? 'Đăng ký' : 'Đăng nhập'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={addVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalScrollContent}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>Thêm giày</Text>

              <Text style={styles.inputLabel}>Loại</Text>
              <View style={styles.categoryPickerRow}>
                {SHOE_CATEGORIES.filter((c) => c !== 'Tất cả').map((cat) => {
                  const active = newCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.catChoiceChip, active && styles.catChoiceChipActive]}
                      onPress={() => setNewCategory(cat)}
                    >
                      <Text
                        style={[
                          styles.catChoiceText,
                          active && styles.catChoiceTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.inputLabel}>Tên *</Text>
              <TextInput
                style={styles.input}
                value={newName}
                onChangeText={setNewName}
                placeholder="Tên"
              />

              <Text style={styles.inputLabel}>Giá</Text>
              <TextInput
                style={styles.input}
                value={newPrice}
                onChangeText={setNewPrice}
                keyboardType="numeric"
                placeholder="Giá"
              />

              <Text style={styles.inputLabel}>Tag</Text>
              <TextInput
                style={styles.input}
                value={newNote}
                onChangeText={setNewNote}
                placeholder="Tag"
              />

              <Text style={styles.inputLabel}>Ảnh chính</Text>
              <TextInput
                style={styles.input}
                value={newImage}
                onChangeText={setNewImage}
                placeholder="URL ảnh"
              />

              <View style={styles.mediaRow}>
                <TouchableOpacity
                  style={[styles.cameraBtn, styles.halfBtn]}
                  onPress={() => handleTakePhoto((uri) => setNewImage(uri))}
                  disabled={uploadingImage}
                >
                  <Text style={styles.cameraBtnText}>
                    {uploadingImage ? '...' : 'Chụp'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.libraryBtn, styles.halfBtn]}
                  onPress={() => handlePickFromLibrary((uri) => setNewImage(uri))}
                  disabled={uploadingImage}
                >
                  <Text style={styles.cameraBtnText}>
                    {uploadingImage ? '...' : 'Thư viện'}
                  </Text>
                </TouchableOpacity>
              </View>

              {!!newImage && (
                <Image source={{ uri: newImage }} style={styles.previewImg} />
              )}

              <Text style={styles.inputLabel}>Ảnh phụ ({newExtraImages.length})</Text>
              <View style={styles.mediaRow}>
                <TouchableOpacity
                  style={[styles.cameraBtn, styles.halfBtn]}
                  onPress={() =>
                    handleTakePhoto((uri) =>
                      setNewExtraImages((prev) => (prev.includes(uri) ? prev : [...prev, uri]))
                    )
                  }
                  disabled={uploadingImage}
                >
                  <Text style={styles.cameraBtnText}>+ Chụp</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.libraryBtn, styles.halfBtn]}
                  onPress={() =>
                    handlePickFromLibrary((uri) =>
                      setNewExtraImages((prev) => (prev.includes(uri) ? prev : [...prev, uri]))
                    )
                  }
                  disabled={uploadingImage}
                >
                  <Text style={styles.cameraBtnText}>+ Thư viện</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.extraUrlRow}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  value={newExtraInput}
                  onChangeText={setNewExtraInput}
                  placeholder="URL ảnh phụ"
                />
                <TouchableOpacity
                  style={styles.addExtraUrlBtn}
                  onPress={handleAppendNewExtraUrl}
                >
                  <Text style={styles.addExtraUrlText}>+ Thêm</Text>
                </TouchableOpacity>
              </View>

              {newExtraImages.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginBottom: 10 }}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {newExtraImages.map((uri, idx) => (
                    <View key={`${uri}-${idx}`} style={styles.extraThumbWrap}>
                      <Image source={{ uri }} style={styles.extraThumbImg} />
                      <TouchableOpacity
                        style={styles.removeExtraBtn}
                        onPress={() =>
                          setNewExtraImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Text style={styles.removeExtraText}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              )}

              <Text style={styles.inputLabel}>Mô tả</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={newDescription}
                onChangeText={setNewDescription}
                multiline
                placeholder="Mô tả"
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelModalBtn}
                  onPress={() => setAddVisible(false)}
                  disabled={creating || uploadingImage}
                >
                  <Text style={styles.cancelModalText}>Hủy</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.saveModalBtn}
                  onPress={handleCreateShoe}
                  disabled={creating || uploadingImage}
                >
                  <Text style={styles.saveModalText}>
                    {creating ? '...' : 'Thêm'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </>
  );

  if (selectedShoe) {
    const galleryImages = (() => {
      const list = [];
      if (selectedShoe.image) list.push(selectedShoe.image);
      if (Array.isArray(selectedShoe.images)) {
        selectedShoe.images.forEach((img) => {
          if (img && !list.includes(img)) list.push(img);
        });
      }
      if (list.length === 0) {
        list.push(
          'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80'
        );
      }
      return list;
    })();

    const isLiked = wishlistIds.includes(getProductId(selectedShoe));

    return (
      <View style={styles.detailWrapper}>
        <StatusBar barStyle="light-content" backgroundColor="#09090b" />

        <TouchableOpacity
          style={styles.floatingBackButton}
          onPress={() => setSelectedShoe(null)}
          activeOpacity={0.85}
          delayPressIn={0}
          hitSlop={HIT_SLOP_10}
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>

        <View style={[styles.topRightActions, { zIndex: 50, elevation: 50 }]}>
          <Pressable
            style={({ pressed }) => [
              styles.floatingWishBtn,
              isLiked && styles.floatingWishBtnActive,
              pressed && { opacity: 0.75 },
            ]}
            onPress={() => toggleWishlist(selectedShoe)}
            hitSlop={HIT_SLOP_CART_DETAIL}
            pressRetentionOffset={PRESS_RETENTION_16}
          >
            <Text style={styles.editBtnTopText}>{isLiked ? '♥' : '♡'}</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.floatingCartShortcut,
              { zIndex: 60, elevation: 60 },
              pressed && { opacity: 0.75 },
            ]}
            onPress={() => {
              console.log('OPEN_CART_DETAIL');
              setCartModalVisible(true);
            }}
            hitSlop={HIT_SLOP_CART_DETAIL}
            pressRetentionOffset={PRESS_RETENTION_16}
          >
            <Text style={styles.floatingCartShortcutText}>Giỏ ({totalCartCount})</Text>
          </Pressable>

          {isAdmin && (
            <>
              <TouchableOpacity
                style={styles.floatingEditButton}
                onPress={() => openEditModal(selectedShoe)}
                activeOpacity={0.85}
              >
                <Text style={styles.editBtnTopText}>Sửa</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.floatingDeleteButton}
                onPress={() => handleDeleteShoe(selectedShoe)}
                activeOpacity={0.85}
              >
                <Text style={styles.editBtnTopText}>Xóa</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <ScrollView
          style={styles.detailContainer}
          contentContainerStyle={{ paddingBottom: 92 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.carouselWrapper}>
            <FlatList
              ref={galleryRef}
              data={galleryImages}
              keyExtractor={(uri, idx) => `${uri}-${idx}`}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => {
                const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
                setActiveSlideIndex(Math.max(0, Math.min(idx, galleryImages.length - 1)));
              }}
              renderItem={({ item: uri }) => (
                <Image
                  source={getImageSource(uri)}
                  style={getCarouselImageStyle(SCREEN_WIDTH)}
                />
              )}
            />

            <View style={styles.tiktokCounterBadge}>
              <Text style={styles.tiktokCounterText}>
                {activeSlideIndex + 1}/{galleryImages.length}
              </Text>
            </View>
          </View>

          {galleryImages.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.thumbStrip}
              contentContainerStyle={styles.thumbStripContent}
            >
              {galleryImages.map((uri, idx) => {
                const active = idx === activeSlideIndex;
                return (
                  <TouchableOpacity
                    key={`thumb-${uri}-${idx}`}
                    style={[styles.thumbBox, active && styles.thumbBoxActive]}
                    onPress={() => {
                      setActiveSlideIndex(idx);
                      galleryRef.current?.scrollToOffset({
                        offset: idx * SCREEN_WIDTH,
                        animated: true,
                      });
                    }}
                  >
                    <Image source={getImageSource(uri)} style={styles.thumbImg} />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          <View style={styles.detailPriceBlock}>
            <View style={styles.limeHighlightBar}>
              <Text style={styles.limeHighlightText}>
                {activeVoucher && cartVoucherResult.valid
                  ? `${activeVoucher.code} -${formatMoney(cartVoucherResult.discount)}`
                  : 'Voucher giảm tới 200k'}
              </Text>
              <Text style={styles.limeHighlightSub}>Size 36–44</Text>
            </View>

            <Text style={styles.detailPrice}>{formatMoney(selectedShoe.price)}</Text>
            <Text style={styles.detailName}>{selectedShoe.name}</Text>

            <View style={styles.metaRow}>
              <Text style={styles.detailNoteBadge}>
                {selectedShoe.category || 'Sneaker'}
                {selectedShoe.note ? ` · ${selectedShoe.note}` : ''}
              </Text>
              <Text style={styles.ratingText}>
                ★ {reviewStats.avg} ({reviewStats.total})
              </Text>
            </View>
          </View>

          <View style={styles.sizeCard}>
            <View style={styles.qtyTopRow}>
              <Text style={styles.qtyTitle}>Size</Text>
              <Text style={styles.sizeSelectedBadge}>{selectedSize}</Text>
            </View>

            <View style={styles.sizeGridRow}>
              {SHOE_SIZES.map((sz) => {
                const active = selectedSize === sz;
                return (
                  <TouchableOpacity
                    key={sz}
                    style={[styles.sizeChip, active && styles.sizeChipActive]}
                    onPress={() => setSelectedSize(sz)}
                  >
                    <Text style={[styles.sizeChipText, active && styles.sizeChipTextActive]}>
                      {sz}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ marginTop: 10 }}>
              {SIZE_CHART_ROWS.map((row) => (
                <View key={row.size} style={styles.sizeChartRow}>
                  <Text style={styles.sizeChartSize}>{row.size}</Text>
                  <Text style={styles.sizeChartCm}>{row.footCm}</Text>
                  <Text style={styles.sizeChartNote}>{row.note}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.qtyCard}>
            <View style={styles.qtyTopRow}>
              <Text style={styles.qtyTitle}>Số lượng</Text>
              <Text style={styles.qtyTotalText}>
                {formatMoney((Number(selectedShoe.price) || 0) * quantity)}
              </Text>
            </View>

            <View style={styles.qtyControlsRow}>
              <TouchableOpacity
                style={styles.qtyStepBtn}
                onPress={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                <Text style={styles.qtyStepText}>−</Text>
              </TouchableOpacity>

              <TextInput
                style={styles.qtyInput}
                value={quantityText}
                keyboardType="number-pad"
                onChangeText={(txt) => {
                  const digitsOnly = txt.replace(/[^0-9]/g, '');
                  setQuantityText(digitsOnly);
                  const parsed = parseInt(digitsOnly, 10);
                  if (!Number.isNaN(parsed) && parsed >= 1) {
                    setQuantity(parsed);
                  }
                }}
                onBlur={() => {
                  const parsed = parseInt(quantityText, 10);
                  if (Number.isNaN(parsed) || parsed < 1) {
                    setQuantity(1);
                    setQuantityText('1');
                  } else {
                    setQuantity(parsed);
                    setQuantityText(String(parsed));
                  }
                }}
              />

              <TouchableOpacity
                style={styles.qtyStepBtn}
                onPress={() => setQuantity((q) => q + 1)}
              >
                <Text style={styles.qtyStepText}>+</Text>
              </TouchableOpacity>

              <View style={styles.quickQtyRow}>
                {[1, 2, 5].map((preset) => (
                  <TouchableOpacity
                    key={preset}
                    style={[styles.presetChip, quantity === preset && styles.presetChipActive]}
                    onPress={() => setQuantity(preset)}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        quantity === preset && styles.presetChipTextActive,
                      ]}
                    >
                      x{preset}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.detailContent}>
            <Text style={styles.sectionTitle}>Mô tả</Text>
            <Text style={styles.detailDescription}>
              {selectedShoe.description || '—'}
            </Text>
          </View>

          <View style={styles.reviewSection}>
            <View style={styles.reviewHeaderRow}>
              <Text style={styles.sectionTitle}>Bình luận ({reviewStats.total})</Text>
              <Text style={styles.reviewAvgHighlight}>★ {reviewStats.avg}</Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.starFilterScroll}
              contentContainerStyle={styles.starFilterContent}
            >
              <TouchableOpacity
                style={[styles.starFilterChip, starFilter === 'all' && styles.starFilterChipActive]}
                onPress={() => setStarFilter('all')}
              >
                <Text
                  style={[
                    styles.starFilterText,
                    starFilter === 'all' && styles.starFilterTextActive,
                  ]}
                >
                  Tất cả ({reviewStats.total})
                </Text>
              </TouchableOpacity>

              {[5, 4, 3, 2, 1].map((star) => {
                const active = String(starFilter) === String(star);
                return (
                  <TouchableOpacity
                    key={star}
                    style={[styles.starFilterChip, active && styles.starFilterChipActive]}
                    onPress={() => setStarFilter(String(star))}
                  >
                    <Text
                      style={[styles.starFilterText, active && styles.starFilterTextActive]}
                    >
                      {star}★ ({reviewStats.counts[star] || 0})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.writeReviewBox}>
              <View style={styles.starPickerRow}>
                {[1, 2, 3, 4, 5].map((star) => {
                  const picked = star <= newRating;
                  return (
                    <TouchableOpacity
                      key={star}
                      onPress={() => setNewRating(star)}
                      style={styles.starTouch}
                    >
                      <Text
                        style={[styles.starPickIcon, picked && styles.starPickIconActive]}
                      >
                        ★
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <Text style={styles.selectedStarLabel}>{newRating}★</Text>
              </View>

              <TextInput
                style={styles.reviewInput}
                value={newComment}
                onChangeText={setNewComment}
                multiline
                placeholder="Bình luận"
                placeholderTextColor="#71717a"
              />

              <TouchableOpacity
                style={styles.submitReviewBtn}
                onPress={handleAddReview}
                disabled={submittingReview}
              >
                <Text style={styles.submitReviewBtnText}>
                  {submittingReview ? '...' : 'Gửi'}
                </Text>
              </TouchableOpacity>
            </View>

            {filteredReviews.map((rev, index) => {
              const revId = String(rev._id || index);
              const isEditingThis = editingReviewId === rev._id;
              const isLikedRev =
                !!currentUser &&
                Array.isArray(rev.likedBy) &&
                rev.likedBy.includes(String(currentUser._id));
              const canEditRev =
                !!currentUser &&
                (String(rev.userId || '') === String(currentUser._id) ||
                  String(rev._id).startsWith('rev-'));
              const isReportedRev = reportedReviewIds.includes(revId);
              const likeCount = Number(rev.likes) || 0;
              const reportCount = Number(rev.reports) || 0;

              return (
                <View key={revId} style={styles.reviewItem}>
                  <View style={styles.reviewUserRow}>
                    {rev.userAvatar ? (
                      <Image
                        source={{ uri: resolveImageUrl(rev.userAvatar) }}
                        style={styles.reviewAvatar}
                      />
                    ) : (
                      <View style={styles.reviewAvatarPlaceholder}>
                        <Text style={styles.reviewAvatarLetter}>
                          {(rev.userName || 'K').charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    )}

                    <View style={{ flex: 1 }}>
                      <View style={styles.reviewNameLine}>
                        <Text style={styles.reviewUserName}>
                          {rev.userName || 'Khách'}
                        </Text>
                        {!!rev.updatedAt && <Text style={styles.editedTag}>(sửa)</Text>}
                      </View>
                      <Text style={styles.reviewStarsRow}>
                        {'★'.repeat(Math.min(5, Math.max(1, Number(rev.rating) || 5)))}
                      </Text>
                    </View>

                    <View style={styles.reviewActionGroup}>
                      <TouchableOpacity
                        style={[
                          styles.likeCommentBtn,
                          isLikedRev && styles.likeCommentBtnActive,
                        ]}
                        onPress={() => handleToggleLikeReview(rev)}
                      >
                        <Text
                          style={[
                            styles.likeCommentText,
                            isLikedRev && styles.likeCommentTextActive,
                          ]}
                        >
                          {isLikedRev ? '♥' : '♡'} {likeCount}
                        </Text>
                      </TouchableOpacity>

                      {canEditRev && (
                        <TouchableOpacity
                          style={styles.editCommentBtn}
                          onPress={() => startEditReview(rev)}
                        >
                          <Text style={styles.editCommentText}>Sửa</Text>
                        </TouchableOpacity>
                      )}

                      <TouchableOpacity
                        style={[
                          styles.reportCommentBtn,
                          isReportedRev && styles.reportCommentBtnActive,
                        ]}
                        onPress={() => openReportModal(rev)}
                      >
                        <Text
                          style={[
                            styles.reportCommentText,
                            isReportedRev && styles.reportCommentTextActive,
                          ]}
                        >
                          {isReportedRev || reportCount > 0 ? `Báo (${reportCount || 1})` : 'Báo'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {(isReportedRev || reportCount > 0) && (
                    <View style={styles.reportedWarningBox}>
                      <Text style={styles.reportedWarningText}>
                        Báo cáo: {reportCount || 1}
                      </Text>
                      {isAdmin && (
                        <TouchableOpacity
                          style={styles.adminRemoveReviewBtn}
                          onPress={() => handleAdminDeleteReview(rev)}
                        >
                          <Text style={styles.adminRemoveReviewText}>Gỡ</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  {isEditingThis ? (
                    <View style={styles.editReviewBox}>
                      <View style={styles.starPickerRow}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <TouchableOpacity
                            key={star}
                            onPress={() => setEditingRating(star)}
                            style={styles.starTouch}
                          >
                            <Text
                              style={[
                                styles.starPickIcon,
                                star <= editingRating && styles.starPickIconActive,
                              ]}
                            >
                              ★
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>

                      <TextInput
                        style={styles.reviewInput}
                        value={editingCommentText}
                        onChangeText={setEditingCommentText}
                        multiline
                      />

                      <View style={styles.editReviewActions}>
                        <TouchableOpacity
                          style={styles.cancelSmallBtn}
                          onPress={() => setEditingReviewId(null)}
                        >
                          <Text style={styles.cancelSmallText}>Hủy</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.saveSmallBtn}
                          onPress={() => handleSaveEditedReview(rev._id)}
                        >
                          <Text style={styles.saveSmallText}>Lưu</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <Text style={styles.reviewCommentText}>{rev.comment}</Text>
                  )}
                </View>
              );
            })}
          </View>

          {similarShoes.length > 0 && (
            <View style={styles.similarSection}>
              <View style={styles.similarHeaderRow}>
                <Text style={styles.similarTitle}>TƯƠNG TỰ</Text>
              </View>
              <View style={styles.similarGrid}>
                {similarShoes.map((sim) => (
                  <TouchableOpacity
                    key={getProductId(sim)}
                    style={styles.card}
                    onPress={() => setSelectedShoe(sim)}
                    activeOpacity={0.85}
                  >
                    <View style={styles.cardImgWrap}>
                      <Image source={getImageSource(sim.image)} style={styles.image} />
                      <View style={styles.mallBadge}>
                        <Text style={styles.mallBadgeText}>{sim.category || 'Sneaker'}</Text>
                      </View>
                    </View>
                    <View style={styles.info}>
                      <Text style={styles.name} numberOfLines={2}>
                        {sim.name}
                      </Text>
                      <Text style={styles.price}>{formatMoney(sim.price)}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </ScrollView>

        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={styles.cartBtn}
            onPress={() => handleAddToCart(selectedShoe, quantity, selectedSize, false)}
            activeOpacity={0.85}
            delayPressIn={0}
          >
            <Text style={styles.cartBtnText}>+ Giỏ ({selectedSize})</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.buyNowBtn}
            onPress={() => handleAddToCart(selectedShoe, quantity, selectedSize, true)}
            activeOpacity={0.85}
            delayPressIn={0}
          >
            <Text style={styles.buyNowBtnText}>
              Mua {formatMoney((Number(selectedShoe.price) || 0) * quantity)}
            </Text>
          </TouchableOpacity>
        {modalsNode}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#09090b" />

      {activeTab === 'home' ? (
        <>
          <View style={styles.mainHeader}>
            <View style={styles.topBarRow}>
              <Text style={styles.headerTitle}>KICKLAB</Text>

              <View style={styles.headerRight}>
                <TouchableOpacity
                  style={styles.topCartPillBtn}
                  onPress={() => setCartModalVisible(true)}
                  activeOpacity={0.85}
                  delayPressIn={0}
                  hitSlop={HIT_SLOP_10}
                >
                  <Text style={styles.topCartPillText}>🛒 {totalCartCount}</Text>
                </TouchableOpacity>

                {isAdmin && (
                  <TouchableOpacity
                    style={styles.addHeaderBtn}
                    onPress={openAddModal}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.addHeaderBtnText}>+ Thêm</Text>
                  </TouchableOpacity>
                )}

                {currentUser ? (
                  <TouchableOpacity
                    style={styles.userBadgeBtn}
                    onPress={() => setActiveTab('me')}
                    activeOpacity={0.85}
                  >
                    {currentUser.avatar ? (
                      <Image
                        source={{ uri: resolveImageUrl(currentUser.avatar) }}
                        style={styles.headerMiniAvatar}
                      />
                    ) : null}
                    <Text style={styles.userBadgeText} numberOfLines={1}>
                      {currentUser.name || 'Tài khoản'}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.authHeaderBtn}
                    onPress={() => openAuthModal(false)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.authHeaderBtnText}>Đăng nhập</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <View style={styles.searchBar}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.searchInput}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Tìm giày"
                placeholderTextColor="#71717a"
              />
              {!!searchQuery && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Text style={styles.clearSearch}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.limeStripe} />

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#ea580c" />
            </View>
          ) : (
            <FlatList
              data={displayedShoes}
              keyExtractor={(item, index) => getProductId(item) || String(index)}
              renderItem={renderShoeCard}
              numColumns={2}
              columnWrapperStyle={styles.row}
              showsVerticalScrollIndicator={false}
              ListHeaderComponent={
                <View>
                  {!!error && (
                    <Text style={[styles.errorText, { padding: 6 }]}>{error}</Text>
                  )}

                  <View style={styles.bannerWrap}>
                    <Image source={{ uri: SHOP_BANNER_IMAGE }} style={styles.bannerImg} />
                    <View style={styles.bannerOverlay}>
                      <Text style={styles.bannerTag}>DROP</Text>
                      <Text style={styles.bannerHeading}>Size 36–44</Text>
                    </View>
                  </View>

                  <View style={styles.homeVoucherSection}>
                    <View style={styles.homeVoucherHeader}>
                      <Text style={styles.homeVoucherTitle}>VOUCHER</Text>
                      <TouchableOpacity onPress={() => setVoucherModalVisible(true)}>
                        <Text style={styles.homeVoucherHint}>
                          {activeOrderCount} đơn ›
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.homeVoucherScrollContent}
                    >
                      {AVAILABLE_VOUCHERS.map((vc) => {
                        const isPicked = selectedVoucherCode === vc.code;
                        const unlocked = (vc.minCompletedOrders || 0) <= activeOrderCount;
                        return (
                          <TouchableOpacity
                            key={vc.code}
                            style={[
                              styles.voucherCard,
                              isPicked && styles.voucherCardActive,
                            ]}
                            onPress={() => handleSelectVoucher(isPicked ? '' : vc.code)}
                            activeOpacity={0.85}
                          >
                            <View style={styles.voucherTopRow}>
                              <Text
                                style={[
                                  styles.voucherCodeText,
                                  isPicked && styles.voucherCodeTextActive,
                                ]}
                              >
                                {vc.code}
                              </Text>
                              <Text style={styles.voucherPickBadge}>
                                {isPicked ? 'Đã chọn' : unlocked ? 'Dùng' : 'Khóa'}
                              </Text>
                            </View>
                            <Text style={styles.voucherDiscountLabel}>{vc.title}</Text>
                            <Text style={styles.voucherCondText}>{vc.conditionText}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.catFilterScroll}
                    contentContainerStyle={styles.catFilterContent}
                  >
                    {SHOE_CATEGORIES.map((cat) => {
                      const active = categoryFilter === cat;
                      return (
                        <TouchableOpacity
                          key={cat}
                          style={[styles.catFilterChip, active && styles.catFilterChipActive]}
                          onPress={() => setCategoryFilter(cat)}
                        >
                          <Text
                            style={[
                              styles.catFilterText,
                              active && styles.catFilterTextActive,
                            ]}
                          >
                            {cat}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.priceFilterScroll}
                    contentContainerStyle={styles.catFilterContent}
                  >
                    {PRICE_RANGES.map((pr) => {
                      const active = priceFilter === pr.id;
                      return (
                        <TouchableOpacity
                          key={pr.id}
                          style={[styles.priceFilterChip, active && styles.priceFilterChipActive]}
                          onPress={() => setPriceFilter(pr.id)}
                        >
                          <Text
                            style={[
                              styles.priceFilterText,
                              active && styles.priceFilterTextActive,
                            ]}
                          >
                            {pr.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <View style={styles.sortBar}>
                    <TouchableOpacity
                      style={[styles.sortTab, sortMode === 'default' && styles.sortTabActive]}
                      onPress={() => setSortMode('default')}
                    >
                      <Text
                        style={[
                          styles.sortTabText,
                          sortMode === 'default' && styles.sortTabTextActive,
                        ]}
                      >
                        Mặc định
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.sortTab, sortMode === 'asc' && styles.sortTabActive]}
                      onPress={() => setSortMode('asc')}
                    >
                      <Text
                        style={[
                          styles.sortTabText,
                          sortMode === 'asc' && styles.sortTabTextActive,
                        ]}
                      >
                        Giá ↑
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.sortTab, sortMode === 'desc' && styles.sortTabActive]}
                      onPress={() => setSortMode('desc')}
                    >
                      <Text
                        style={[
                          styles.sortTabText,
                          sortMode === 'desc' && styles.sortTabTextActive,
                        ]}
                      >
                        Giá ↓
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.suggestTitle}>
                    SẢN PHẨM ({displayedShoes.length})
                  </Text>
                </View>
              }
              ListFooterComponent={<View style={{ height: 16 }} />}
            />
          )}
        </>
      ) : (
        renderProfileScreen()
      )}

      <View style={styles.tabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('home')}>
          <Text style={[styles.tabLabel, activeTab === 'home' && styles.tabLabelActive]}>
            🏠 Trang chủ
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('me')}>
          <Text style={[styles.tabLabel, activeTab === 'me' && styles.tabLabelActive]}>
            👤 Tôi ({orders.length})
          </Text>
        </TouchableOpacity>
      </View>


      {modalsNode}
    </View>
  );
}
