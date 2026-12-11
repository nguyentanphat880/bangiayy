import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Platform,
  StatusBar,
  Image,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
  Dimensions,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';

// Chiều rộng màn hình để tính kích thước slide ảnh chi tiết sản phẩm
const SCREEN_WIDTH = Dimensions.get('window').width;

// Địa chỉ API backend (sửa IP cho khớp máy chạy server Node.js/MongoDB)
const SERVER_BASE_URL = 'http://192.168.1.17:3000';
const API_URL = `${SERVER_BASE_URL}/api/products`;
const UPLOAD_URL = `${SERVER_BASE_URL}/api/upload`;
const LOGIN_URL = `${SERVER_BASE_URL}/api/auth/login`;
const REGISTER_URL = `${SERVER_BASE_URL}/api/auth/register`;
const USERS_URL = `${SERVER_BASE_URL}/api/users`;

// Ảnh dự phòng và danh mục giày
const DEFAULT_SHOE_IMAGE =
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80';
const SHOP_BANNER_IMAGE =
  'https://images.unsplash.com/photo-1460353581641-37baddab0fa2?auto=format&fit=crop&w=1200&q=80';

const SHOE_SIZES = ['36', '37', '38', '39', '40', '41', '42', '43', '44'];
const SHOE_CATEGORIES = ['Tất cả', 'Sneaker', 'Chạy bộ', 'Sandal', 'Giày da'];

// Các lý do báo cáo bình luận sai sự thật
const REPORT_REASONS = [
  'Thông tin sai sự thật / bịa đặt',
  'Đánh giá ảo / dìm hàng không đúng thực tế',
  'Spam / quảng cáo rác',
  'Ngôn từ xúc phạm / phản cảm',
];

// Định dạng tiền tệ VNĐ
function formatMoney(price) {
  const num = Number(price) || 0;
  return `${num.toLocaleString('vi-VN')}đ`;
}

// Chuẩn hóa nguồn ảnh cho thẻ <Image />
function getImageSource(img) {
  if (!img) return { uri: DEFAULT_SHOE_IMAGE };
  if (typeof img === 'string') return { uri: img };
  if (typeof img === 'object' && img.uri) return { uri: img.uri };
  return img;
}

// Tính điểm sao trung bình và tổng số lượt đánh giá
function getRatingStats(reviews = []) {
  const list = Array.isArray(reviews) ? reviews : [];
  if (list.length === 0) {
    return { avg: '5.0', count: 0 };
  }
  const sum = list.reduce((acc, item) => acc + (Number(item.rating) || 0), 0);
  return {
    avg: (sum / list.length).toFixed(1),
    count: list.length,
  };
}

// Hiển thị chuỗi sao ★ / ☆ theo số sao từ 1 đến 5
function renderStarsText(rating) {
  const r = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
  return '★'.repeat(r) + '☆'.repeat(5 - r);
}

// Gộp ảnh chính và danh sách ảnh phụ thành mảng URI duy nhất
function buildGalleryList(shoe) {
  const list = [];
  if (shoe?.image) list.push(shoe.image);
  if (Array.isArray(shoe?.gallery)) {
    shoe.gallery.forEach((g) => {
      const uri = typeof g === 'string' ? g : g?.uri;
      if (uri && !list.includes(uri)) list.push(uri);
    });
  }
  if (list.length === 0) list.push(DEFAULT_SHOE_IMAGE);
  return list;
}

// Card hiển thị từng mẫu giày trên lưới 2 cột
function ShoeCard({ shoe, onPress }) {
  const stats = getRatingStats(shoe.reviews);
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={styles.cardImgWrap}>
        <Image source={getImageSource(shoe.image)} style={styles.image} />
        <View style={styles.mallBadge}>
          <Text style={styles.mallBadgeText}>
            {(shoe.category || 'SNEAKER').toUpperCase()}
          </Text>
        </View>
        {!!shoe.note && (
          <View style={styles.promoTag}>
            <Text style={styles.promoTagText} numberOfLines={1}>
              {shoe.note}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={2}>
          {shoe.name || 'Giày thể thao'}
        </Text>

        <View style={styles.shipRow}>
          <Text style={styles.shipTag}>Size 36–44</Text>
          <Text style={styles.cardStarBadge}>
            ★ {stats.avg} ({stats.count})
          </Text>
        </View>

        <View style={styles.priceRow}>
          <Text style={styles.price}>{formatMoney(shoe.price)}</Text>
          <Text style={styles.soldText}>Đã bán 99+</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function Home() {
  const detailScrollRef = useRef(null);
  const galleryListRef = useRef(null);

  // Danh sách giày, trạng thái tải & sản phẩm đang xem chi tiết
  const [shoes, setShoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedShoe, setSelectedShoe] = useState(null);
  const [activeGalleryIndex, setActiveGalleryIndex] = useState(0);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Size giày, giỏ hàng và lịch sử đơn mua
  const [selectedSize, setSelectedSize] = useState('40');
  const [cartItems, setCartItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [quantity, setQuantity] = useState(1);

  // Đánh giá sao, bình luận, sửa bình luận, like và báo cáo vi phạm
  const [starFilter, setStarFilter] = useState(0);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const [editingReviewId, setEditingReviewId] = useState(null);
  const [editingReviewText, setEditingReviewText] = useState('');
  const [editingReviewRating, setEditingReviewRating] = useState(5);
  const [savingReviewEdit, setSavingReviewEdit] = useState(false);

  // Modal báo cáo bình luận sai sự thật
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [reportingReview, setReportingReview] = useState(null);
  const [selectedReportReason, setSelectedReportReason] = useState(REPORT_REASONS[0]);
  const [customReportNote, setCustomReportNote] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  // Tab điều hướng chính: 'home' | 'cart' | 'me'
  const [activeTab, setActiveTab] = useState('home');

  // Tìm kiếm, lọc theo loại và sắp xếp theo giá
  const [searchText, setSearchText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Tất cả');
  const [sortMode, setSortMode] = useState('default'); // 'default' | 'asc' | 'desc'

  // Tài khoản người dùng & phân quyền ('admin' | 'customer')
  const [currentUser, setCurrentUser] = useState(null);
  const isAdmin = currentUser?.role === 'admin';

  const [authVisible, setAuthVisible] = useState(false);
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authRole, setAuthRole] = useState('customer');
  const [authAvatar, setAuthAvatar] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // State Modal THÊM giày mới (chỉ Admin)
  const [addVisible, setAddVisible] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Sneaker');
  const [newPrice, setNewPrice] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newImage, setNewImage] = useState('');
  const [newExtraImages, setNewExtraImages] = useState([]);
  const [newExtraInput, setNewExtraInput] = useState('');
  const [newDescription, setNewDescription] = useState('');

  // State Modal SỬA giày (chỉ Admin)
  const [editVisible, setEditVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('Sneaker');
  const [editPrice, setEditPrice] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editImage, setEditImage] = useState('');
  const [editExtraImages, setEditExtraImages] = useState([]);
  const [editExtraInput, setEditExtraInput] = useState('');

  // State XÓA giày (chỉ Admin)
  const [deleting, setDeleting] = useState(false);

  // Lấy danh sách giày từ backend API
  const loadShoes = async () => {
    try {
      setErrorMsg('');
      const res = await fetch(API_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setShoes(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Lỗi tải dữ liệu:', err);
      setErrorMsg('Không tải được dữ liệu từ server. Kiểm tra IP, Wi-Fi và server.js.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShoes();
  }, []);

  // Lọc và sắp xếp danh sách giày hiển thị trên trang chủ
  const displayedShoes = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    let list = shoes.filter((item) => {
      const catMatch =
        categoryFilter === 'Tất cả' ||
        (item.category || '').toLowerCase() === categoryFilter.toLowerCase();
      if (!catMatch) return false;

      if (!q) return true;
      const nameMatch = (item.name || '').toLowerCase().includes(q);
      const noteMatch = (item.note || '').toLowerCase().includes(q);
      const catTextMatch = (item.category || '').toLowerCase().includes(q);
      return nameMatch || noteMatch || catTextMatch;
    });

    if (sortMode === 'asc') {
      list = [...list].sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
    } else if (sortMode === 'desc') {
      list = [...list].sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    }
    return list;
  }, [shoes, searchText, categoryFilter, sortMode]);

  // Gợi ý tối đa 6 sản phẩm tương tự theo loại và chênh lệch giá
  const similarShoes = useMemo(() => {
    if (!selectedShoe) return [];
    const currentId = String(selectedShoe._id || selectedShoe.id || '');
    const currentName = String(selectedShoe.name || '');
    const currentCat = String(selectedShoe.category || '').toLowerCase();
    const currentPrice = Number(selectedShoe.price) || 0;

    const others = shoes.filter((item, idx) => {
      const itemId = String(item._id || item.id || `idx_${idx}`);
      if (currentId && itemId === currentId) return false;
      if (!currentId && item.name === currentName) return false;
      return true;
    });

    const sameCategory = others.filter(
      (item) => currentCat && String(item.category || '').toLowerCase() === currentCat
    );
    const otherCategory = others.filter(
      (item) => !currentCat || String(item.category || '').toLowerCase() !== currentCat
    );

    const byPriceDiff = (a, b) =>
      Math.abs((Number(a.price) || 0) - currentPrice) -
      Math.abs((Number(b.price) || 0) - currentPrice);

    return [...sameCategory.sort(byPriceDiff), ...otherCategory.sort(byPriceDiff)].slice(0, 6);
  }, [shoes, selectedShoe]);

  // Tổng số đôi và tổng tiền trong giỏ hàng
  const totalCartCount = useMemo(
    () => cartItems.reduce((sum, entry) => sum + entry.quantity, 0),
    [cartItems]
  );

  const totalCartPrice = useMemo(
    () =>
      cartItems.reduce(
        (sum, entry) => sum + (Number(entry.product.price) || 0) * entry.quantity,
        0
      ),
    [cartItems]
  );

  const buildCartEntryKey = (shoe, size) =>
    `${String(shoe._id || shoe.name)}__size_${size || '40'}`;

  // Thêm giày theo size và số lượng vào giỏ hàng
  const handleAddToCart = (shoe, size, qtyToAdd) => {
    if (!shoe) return;
    const key = buildCartEntryKey(shoe, size);
    setCartItems((prev) => {
      const idx = prev.findIndex(
        (item) => buildCartEntryKey(item.product, item.size) === key
      );
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          product: shoe,
          size,
          quantity: updated[idx].quantity + qtyToAdd,
        };
        return updated;
      }
      return [...prev, { product: shoe, size, quantity: qtyToAdd }];
    });

    Alert.alert(
      'Đã thêm vào giỏ hàng',
      `${shoe.name} · Size ${size} (x${qtyToAdd} đôi)`,
      [
        { text: 'Tiếp tục xem', style: 'cancel' },
        {
          text: 'Xem giỏ hàng',
          onPress: () => {
            setSelectedShoe(null);
            setActiveTab('cart');
          },
        },
      ]
    );
  };

  // Tăng/giảm số lượng sản phẩm trong giỏ hàng
  const handleUpdateCartQty = (entryKey, delta) => {
    setCartItems((prev) =>
      prev
        .map((entry) => {
          if (buildCartEntryKey(entry.product, entry.size) !== entryKey) return entry;
          return { ...entry, quantity: entry.quantity + delta };
        })
        .filter((entry) => entry.quantity > 0)
    );
  };

  // Xóa một dòng sản phẩm khỏi giỏ hàng
  const handleRemoveCartItem = (entryKey) => {
    setCartItems((prev) =>
      prev.filter((entry) => buildCartEntryKey(entry.product, entry.size) !== entryKey)
    );
  };

  // Lưu bản ghi đơn hàng mới vào lịch sử
  const createOrderRecord = (itemsList, totalQty, totalAmt) => {
    const newOrder = {
      id: `DH${Date.now().toString().slice(-6)}`,
      createdAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      totalQty,
      totalAmt,
      summary: itemsList
        .map((i) => `${i.product.name} (Size ${i.size} x${i.quantity})`)
        .join(', '),
    };
    setOrders((prev) => [newOrder, ...prev]);
  };

  // Đặt hàng toàn bộ giỏ hàng
  const handleCheckoutCart = () => {
    if (cartItems.length === 0) return;
    Alert.alert(
      'Xác nhận đặt đơn',
      `Tổng số lượng: ${totalCartCount} đôi giày\nTổng thanh toán: ${formatMoney(totalCartPrice)}`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đặt hàng ngay',
          onPress: () => {
            createOrderRecord(cartItems, totalCartCount, totalCartPrice);
            setCartItems([]);
            Alert.alert('Đặt hàng thành công!', 'Đơn hàng đã lưu vào mục Đơn mua của bạn.');
          },
        },
      ]
    );
  };

  // Mua ngay trực tiếp một sản phẩm đang chọn
  const handleBuyNowSingle = (shoe, size, qty, totalAmt) => {
    Alert.alert(
      'Xác nhận mua ngay',
      `${shoe.name}\nSize: ${size} · Số lượng: ${qty} đôi\nTổng tiền: ${formatMoney(totalAmt)}`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xác nhận',
          onPress: () => {
            createOrderRecord([{ product: shoe, size, quantity: qty }], qty, totalAmt);
            Alert.alert('Đặt hàng thành công!', 'Bạn có thể xem lại đơn tại tab Tôi.');
          },
        },
      ]
    );
  };

  // Mở màn hình chi tiết và reset các state tạm của sản phẩm trước đó
  const openDetail = (shoe) => {
    setSelectedShoe(shoe);
    setSelectedSize('40');
    setQuantity(1);
    setStarFilter(0);
    setReviewRating(5);
    setReviewComment('');
    setEditingReviewId(null);
    setEditingReviewText('');
    setActiveGalleryIndex(0);
    setTimeout(() => {
      galleryListRef.current?.scrollToOffset({ offset: 0, animated: false });
      detailScrollRef.current?.scrollTo({ y: 0, animated: true });
    }, 50);
  };

  // Chọn ảnh thumbnail để cuộn slide ảnh lớn
  const handleSelectGalleryIndex = (idx) => {
    setActiveGalleryIndex(idx);
    galleryListRef.current?.scrollToIndex({
      index: idx,
      animated: true,
      viewPosition: 0,
    });
  };

  // Cập nhật chỉ số ảnh hiện tại khi vuốt ngang slide
  const handleGalleryMomentumEnd = (event) => {
    const offsetX = event?.nativeEvent?.contentOffset?.x || 0;
    const nextIdx = Math.round(offsetX / SCREEN_WIDTH);
    if (nextIdx >= 0) {
      setActiveGalleryIndex(nextIdx);
    }
  };

  // Điều chỉnh số lượng đặt mua
  const handleDecreaseQty = () => {
    setQuantity((prev) => (prev > 1 ? prev - 1 : 1));
  };

  const handleIncreaseQty = () => {
    setQuantity((prev) => prev + 1);
  };

  const handleChangeQtyText = (text) => {
    const cleaned = text.replace(/[^0-9]/g, '');
    if (!cleaned) {
      setQuantity(1);
      return;
    }
    const parsed = parseInt(cleaned, 10);
    setQuantity(parsed > 0 ? parsed : 1);
  };

  // Mở modal đăng nhập hoặc đăng ký
  const openAuthModal = (register = false) => {
    setIsRegisterMode(register);
    setAuthName('');
    setAuthEmail('');
    setAuthPassword('');
    setAuthRole('customer');
    setAuthAvatar('');
    setAuthVisible(true);
  };

  // Gửi đánh giá sao và bình luận mới lên MongoDB
  const handleSubmitReview = async () => {
    if (!currentUser) {
      Alert.alert(
        'Yêu cầu đăng nhập',
        'Bạn cần đăng nhập tài khoản để đánh giá sao và bình luận sản phẩm.',
        [
          { text: 'Hủy', style: 'cancel' },
          { text: 'Đăng nhập', onPress: () => openAuthModal(false) },
        ]
      );
      return;
    }

    if (!selectedShoe?._id) {
      Alert.alert('Lỗi', 'Sản phẩm chưa có _id trên MongoDB.');
      return;
    }

    if (!reviewComment.trim()) {
      Alert.alert('Thiếu bình luận', 'Bạn hãy viết vài dòng nhận xét về đôi giày này nhé.');
      return;
    }

    try {
      setSubmittingReview(true);
      const res = await fetch(`${API_URL}/${selectedShoe._id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser._id,
          userName: currentUser.name,
          userAvatar: currentUser.avatar || '',
          rating: reviewRating,
          comment: reviewComment.trim(),
        }),
      });

      const updatedProduct = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(updatedProduct.error || `HTTP ${res.status}`);
      }

      setShoes((prev) =>
        prev.map((item) => (item._id === updatedProduct._id ? updatedProduct : item))
      );
      setSelectedShoe(updatedProduct);
      setReviewComment('');
      setStarFilter(0);
      Alert.alert('Cảm ơn bạn!', `Đã gửi đánh giá ${reviewRating} sao lên MongoDB.`);
    } catch (err) {
      console.error('Lỗi gửi đánh giá:', err);
      Alert.alert('Lỗi đánh giá', err?.message || 'Không gửi được đánh giá.');
    } finally {
      setSubmittingReview(false);
    }
  };

  // Bắt đầu sửa bình luận của chính người dùng đang đăng nhập
  const startEditReview = (rev) => {
    if (!currentUser?._id || String(rev.userId) !== String(currentUser._id)) {
      Alert.alert('Không được phép', 'Bạn chỉ có thể sửa bình luận do chính tài khoản của bạn viết.');
      return;
    }
    setEditingReviewId(rev._id);
    setEditingReviewText(rev.comment || '');
    setEditingReviewRating(Number(rev.rating) || 5);
  };

  // Lưu nội dung bình luận đã chỉnh sửa lên MongoDB
  const handleSaveReviewEdit = async (reviewId) => {
    if (!currentUser?._id || !selectedShoe?._id) return;
    if (!editingReviewText.trim()) {
      Alert.alert('Thiếu nội dung', 'Bình luận không được để trống.');
      return;
    }

    try {
      setSavingReviewEdit(true);
      const res = await fetch(`${API_URL}/${selectedShoe._id}/reviews/${reviewId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser._id,
          comment: editingReviewText.trim(),
          rating: editingReviewRating,
        }),
      });

      const updatedProduct = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(updatedProduct.error || `HTTP ${res.status}`);
      }

      setShoes((prev) =>
        prev.map((item) => (item._id === updatedProduct._id ? updatedProduct : item))
      );
      setSelectedShoe(updatedProduct);
      setEditingReviewId(null);
      setEditingReviewText('');
      Alert.alert('Đã cập nhật', 'Bình luận của bạn đã được lưu lên MongoDB.');
    } catch (err) {
      console.error('Lỗi sửa bình luận:', err);
      Alert.alert('Lỗi sửa bình luận', err?.message || 'Không sửa được bình luận.');
    } finally {
      setSavingReviewEdit(false);
    }
  };

  // Bật/tắt lượt thích cho bình luận
  const handleToggleLikeReview = async (reviewId) => {
    if (!currentUser?._id) {
      Alert.alert(
        'Yêu cầu đăng nhập',
        'Bạn cần đăng nhập để thích bình luận.',
        [
          { text: 'Hủy', style: 'cancel' },
          { text: 'Đăng nhập', onPress: () => openAuthModal(false) },
        ]
      );
      return;
    }

    if (!selectedShoe?._id) return;

    try {
      const res = await fetch(`${API_URL}/${selectedShoe._id}/reviews/${reviewId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser._id }),
      });

      const updatedProduct = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(updatedProduct.error || `HTTP ${res.status}`);
      }

      setShoes((prev) =>
        prev.map((item) => (item._id === updatedProduct._id ? updatedProduct : item))
      );
      setSelectedShoe(updatedProduct);
    } catch (err) {
      console.error('Lỗi thích bình luận:', err);
      Alert.alert('Lỗi', err?.message || 'Không thích được bình luận.');
    }
  };

  // Mở modal báo cáo bình luận vi phạm / sai sự thật
  const openReportModal = (rev) => {
    if (!currentUser?._id) {
      Alert.alert(
        'Yêu cầu đăng nhập',
        'Bạn cần đăng nhập tài khoản để báo cáo bình luận sai sự thật.',
        [
          { text: 'Hủy', style: 'cancel' },
          { text: 'Đăng nhập', onPress: () => openAuthModal(false) },
        ]
      );
      return;
    }
    setReportingReview(rev);
    setSelectedReportReason(REPORT_REASONS[0]);
    setCustomReportNote('');
    setReportModalVisible(true);
  };

  // Gửi báo cáo bình luận lên server
  const handleSubmitReport = async () => {
    if (!currentUser?._id || !selectedShoe?._id || !reportingReview?._id) return;
    const finalReason = customReportNote.trim()
      ? `${selectedReportReason}: ${customReportNote.trim()}`
      : selectedReportReason;

    try {
      setSubmittingReport(true);
      const res = await fetch(
        `${API_URL}/${selectedShoe._id}/reviews/${reportingReview._id}/report`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: currentUser._id,
            userName: currentUser.name,
            reason: finalReason,
          }),
        }
      );

      const updatedProduct = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(updatedProduct.error || `HTTP ${res.status}`);
      }

      setShoes((prev) =>
        prev.map((item) => (item._id === updatedProduct._id ? updatedProduct : item))
      );
      setSelectedShoe(updatedProduct);
      setReportModalVisible(false);
      setReportingReview(null);
      Alert.alert('Đã gửi báo cáo', 'Bình luận đã được gắn cờ cảnh báo sai sự thật trên hệ thống.');
    } catch (err) {
      console.error('Lỗi gửi báo cáo:', err);
      Alert.alert('Thông báo', err?.message || 'Không gửi được báo cáo.');
    } finally {
      setSubmittingReport(false);
    }
  };

  // Admin xóa bình luận vi phạm khỏi MongoDB
  const handleAdminDeleteReview = (rev) => {
    if (!isAdmin || !selectedShoe?._id || !rev?._id) return;

    Alert.alert(
      'Xóa bình luận vi phạm',
      `Xóa bình luận của "${rev.userName}" khỏi MongoDB?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa comment',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await fetch(
                `${API_URL}/${selectedShoe._id}/reviews/${rev._id}`,
                {
                  method: 'DELETE',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ userId: currentUser._id }),
                }
              );

              const updatedProduct = await res.json().catch(() => ({}));
              if (!res.ok) {
                throw new Error(updatedProduct.error || `HTTP ${res.status}`);
              }

              setShoes((prev) =>
                prev.map((item) => (item._id === updatedProduct._id ? updatedProduct : item))
              );
              setSelectedShoe(updatedProduct);
              Alert.alert('Đã xóa', 'Bình luận vi phạm đã được gỡ bỏ.');
            } catch (err) {
              console.error('Lỗi xóa bình luận:', err);
              Alert.alert('Lỗi', err?.message || 'Không xóa được bình luận.');
            }
          },
        },
      ]
    );
  };

  // Kiểm tra quyền Admin trước khi thêm, sửa hoặc xóa sản phẩm
  const requireAdmin = (actionCallback) => {
    if (!currentUser) {
      Alert.alert(
        'Yêu cầu đăng nhập Admin',
        'Bạn cần đăng nhập bằng tài khoản Admin để thêm, sửa hoặc xóa giày.',
        [
          { text: 'Hủy', style: 'cancel' },
          { text: 'Đăng nhập', onPress: () => openAuthModal(false) },
        ]
      );
      return;
    }

    if (currentUser.role !== 'admin') {
      Alert.alert(
        'Không có quyền truy cập',
        'Tài khoản Khách hàng chỉ được xem và mua giày. Chỉ tài khoản Admin mới được thêm, sửa, xóa sản phẩm.'
      );
      return;
    }

    actionCallback();
  };

  // Xử lý đăng nhập / đăng ký tài khoản
  const handleAuthSubmit = async () => {
    if (!authEmail.trim() || !authPassword || (isRegisterMode && !authName.trim())) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập đủ thông tin tài khoản nhé.');
      return;
    }

    try {
      setAuthSubmitting(true);
      const url = isRegisterMode ? REGISTER_URL : LOGIN_URL;
      const payload = isRegisterMode
        ? {
            name: authName.trim(),
            email: authEmail.trim(),
            password: authPassword,
            role: authRole,
            avatar: authAvatar.trim(),
          }
        : {
            email: authEmail.trim(),
            password: authPassword,
          };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      setCurrentUser(data);
      setAuthVisible(false);
      const roleLabel = data.role === 'admin' ? 'Admin' : 'Khách hàng';
      Alert.alert(
        'Thành công',
        isRegisterMode
          ? `Đăng ký thành công (${roleLabel})! Xin chào ${data.name}.`
          : `Đăng nhập thành công (${roleLabel})! Xin chào ${data.name}.`
      );
    } catch (err) {
      console.error('Lỗi xác thực:', err);
      Alert.alert(
        isRegisterMode ? 'Lỗi đăng ký' : 'Lỗi đăng nhập',
        err?.message || 'Không thể xử lý tài khoản.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  // Đăng xuất tài khoản hiện tại
  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn muốn đăng xuất khỏi tài khoản hiện tại?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: () => setCurrentUser(null),
      },
    ]);
  };

  // Upload ảnh (base64) lên backend để nhận URL ảnh lưu trữ
  const uploadAssetToServer = async (asset) => {
    if (!asset?.base64) {
      throw new Error('Không lấy được dữ liệu ảnh từ thiết bị');
    }
    setUploadingImage(true);
    try {
      const uriParts = (asset.uri || '').split('.');
      const rawExt = uriParts[uriParts.length - 1]?.split('?')[0]?.toLowerCase();
      const ext = rawExt && rawExt.length <= 4 ? rawExt : 'jpg';

      const res = await fetch(UPLOAD_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          base64: asset.base64,
          ext,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      const data = await res.json();
      if (!data?.url) throw new Error('Server không trả về link ảnh');
      return data.url;
    } finally {
      setUploadingImage(false);
    }
  };

  // Chụp ảnh từ camera và upload lên server
  const handleTakePhoto = async (onCaptured, squareCrop = false) => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Thiếu quyền camera',
          'Vào Cài đặt > Ứng dụng > Expo Go > Quyền > bật Camera lên nhé.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: squareCrop,
        aspect: squareCrop ? [1, 1] : undefined,
        quality: 0.4,
        base64: true,
      });

      if (!result.canceled && result.assets?.[0]) {
        const url = await uploadAssetToServer(result.assets[0]);
        if (url) onCaptured(url);
      }
    } catch (err) {
      console.error('Lỗi chụp / upload camera:', err);
      Alert.alert('Lỗi camera', err?.message || 'Không chụp hoặc upload ảnh được.');
    }
  };

  // Chọn ảnh từ thư viện thiết bị và upload lên server
  const handlePickFromLibrary = async (onCaptured, squareCrop = false) => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Thiếu quyền thư viện', 'Bạn hãy cấp quyền truy cập ảnh để chọn ảnh nhé.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: squareCrop ? [1, 1] : [4, 3],
        quality: 0.4,
        base64: true,
      });

      if (!result.canceled && result.assets?.[0]) {
        const url = await uploadAssetToServer(result.assets[0]);
        if (url) onCaptured(url);
      }
    } catch (err) {
      console.error('Lỗi chọn / upload thư viện:', err);
      Alert.alert('Lỗi thư viện', err?.message || 'Không chọn hoặc upload ảnh được.');
    }
  };

  // Lưu avatar mới của người dùng lên MongoDB
  const saveAvatarToUser = async (avatarUrl) => {
    if (!currentUser?._id) return;
    try {
      const res = await fetch(`${USERS_URL}/${currentUser._id}/avatar`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar: avatarUrl }),
      });

      const updatedUser = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(updatedUser.error || `HTTP ${res.status}`);
      }

      setCurrentUser(updatedUser);
      Alert.alert('Thành công', 'Đã cập nhật ảnh đại diện lên MongoDB!');
    } catch (err) {
      console.error('Lỗi lưu avatar:', err);
      Alert.alert('Lỗi avatar', err?.message || 'Không cập nhật được ảnh đại diện.');
    }
  };

  // Chọn nguồn ảnh đổi avatar (camera hoặc thư viện)
  const handleChangeAvatar = () => {
    if (!currentUser) {
      openAuthModal(false);
      return;
    }

    Alert.alert('Đặt ảnh đại diện', 'Chọn nguồn ảnh cho Avatar của bạn:', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Chụp camera',
        onPress: () => handleTakePhoto((url) => saveAvatarToUser(url), true),
      },
      {
        text: 'Chọn từ thư viện',
        onPress: () => handlePickFromLibrary((url) => saveAvatarToUser(url), true),
      },
    ]);
  };

  // Mở modal thêm sản phẩm giày mới (quyền Admin)
  const openAddModal = () => {
    requireAdmin(() => {
      setNewName('');
      setNewCategory('Sneaker');
      setNewPrice('');
      setNewNote('');
      setNewImage('');
      setNewExtraImages([]);
      setNewExtraInput('');
      setNewDescription('');
      setAddVisible(true);
    });
  };

  // Thêm link ảnh phụ vào danh sách khi tạo mới
  const handleAppendNewExtraUrl = () => {
    const trimmed = newExtraInput.trim();
    if (!trimmed) return;
    setNewExtraImages((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setNewExtraInput('');
  };

  // Gửi yêu cầu tạo sản phẩm giày mới lên MongoDB
  const handleCreateShoe = async () => {
    if (!isAdmin) {
      setAddVisible(false);
      Alert.alert('Không có quyền', 'Chỉ Admin mới được thêm sản phẩm.');
      return;
    }
    if (!newName.trim()) {
      Alert.alert('Thiếu thông tin', 'Bạn nhập tên giày trước nhé.');
      return;
    }

    const finalImage = newImage.trim() || DEFAULT_SHOE_IMAGE;
    const mergedGallery = [
      finalImage,
      ...newExtraImages.filter((u) => u && u !== finalImage),
    ].map((uri) => ({ uri }));

    try {
      setCreating(true);
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          category: newCategory,
          price: Number(newPrice) || 0,
          note: newNote.trim(),
          description: newDescription.trim(),
          image: finalImage,
          gallery: mergedGallery,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      const createdItem = await res.json();
      setShoes((prev) => [...prev, createdItem]);
      setAddVisible(false);
      Alert.alert('Thành công', 'Đã thêm giày mới lên MongoDB!');
    } catch (err) {
      console.error('Lỗi thêm giày:', err);
      Alert.alert('Lỗi thêm giày', err.message || 'Không thêm được giày mới.');
    } finally {
      setCreating(false);
    }
  };

  // Mở modal sửa thông tin giày (quyền Admin)
  const openEditModal = (shoe) => {
    requireAdmin(() => {
      const mainImg = typeof shoe.image === 'string' ? shoe.image : '';
      const existingGallery = buildGalleryList(shoe).filter((u) => u && u !== mainImg);
      setEditName(shoe.name || '');
      setEditCategory(shoe.category || 'Sneaker');
      setEditPrice(shoe.price !== undefined ? String(shoe.price) : '');
      setEditNote(shoe.note || '');
      setEditDescription(shoe.description || '');
      setEditImage(mainImg);
      setEditExtraImages(existingGallery);
      setEditExtraInput('');
      setEditVisible(true);
    });
  };

  // Thêm link ảnh phụ vào danh sách khi chỉnh sửa
  const handleAppendEditExtraUrl = () => {
    const trimmed = editExtraInput.trim();
    if (!trimmed) return;
    setEditExtraImages((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setEditExtraInput('');
  };

  // Lưu thay đổi thông tin giày lên MongoDB
  const handleUpdateShoe = async () => {
    if (!isAdmin) {
      setEditVisible(false);
      Alert.alert('Không có quyền', 'Chỉ Admin mới được sửa sản phẩm.');
      return;
    }
    if (!selectedShoe?._id) {
      Alert.alert('Lỗi', 'Sản phẩm không có _id từ MongoDB.');
      return;
    }
    if (!editName.trim()) {
      Alert.alert('Thiếu thông tin', 'Tên giày không được để trống.');
      return;
    }

    const finalImage = editImage.trim() || DEFAULT_SHOE_IMAGE;
    const mergedGallery = [
      finalImage,
      ...editExtraImages.filter((u) => u && u !== finalImage),
    ].map((uri) => ({ uri }));

    try {
      setSaving(true);
      const res = await fetch(`${API_URL}/${selectedShoe._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName.trim(),
          category: editCategory,
          price: Number(editPrice) || 0,
          note: editNote.trim(),
          description: editDescription.trim(),
          image: finalImage,
          gallery: mergedGallery,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      const updatedItem = await res.json();
      setShoes((prev) =>
        prev.map((item) => (item._id === updatedItem._id ? updatedItem : item))
      );
      setSelectedShoe(updatedItem);
      setActiveGalleryIndex(0);
      setEditVisible(false);
      Alert.alert('Thành công', 'Đã cập nhật lên MongoDB!');
    } catch (err) {
      console.error('Lỗi cập nhật:', err);
      Alert.alert('Lỗi cập nhật', err.message || 'Không lưu được thay đổi.');
    } finally {
      setSaving(false);
    }
  };

  // Xóa sản phẩm giày khỏi MongoDB (quyền Admin)
  const handleDeleteShoe = (shoe) => {
    requireAdmin(() => {
      if (!shoe?._id) {
        Alert.alert('Lỗi', 'Sản phẩm không có _id từ MongoDB.');
        return;
      }

      Alert.alert(
        'Xác nhận xóa',
        `Bạn có chắc muốn xóa "${shoe.name}" khỏi MongoDB không?`,
        [
          { text: 'Hủy', style: 'cancel' },
          {
            text: 'Xóa',
            style: 'destructive',
            onPress: async () => {
              try {
                setDeleting(true);
                const res = await fetch(`${API_URL}/${shoe._id}`, {
                  method: 'DELETE',
                });

                if (!res.ok) {
                  const errData = await res.json().catch(() => ({}));
                  throw new Error(errData.error || `HTTP ${res.status}`);
                }

                setShoes((prev) => prev.filter((item) => item._id !== shoe._id));
                setSelectedShoe(null);
                Alert.alert('Đã xóa', `Đã xóa "${shoe.name}" khỏi MongoDB.`);
              } catch (err) {
                console.error('Lỗi xóa giày:', err);
                Alert.alert('Lỗi xóa giày', err.message || 'Không xóa được sản phẩm.');
              } finally {
                setDeleting(false);
              }
            },
          },
        ]
      );
    });
  };

  // =================== TRANG CHI TIẾT SẢN PHẨM ===================
  if (selectedShoe) {
    const galleryItems = buildGalleryList(selectedShoe);
    const safeGalleryIndex = Math.min(activeGalleryIndex, galleryItems.length - 1);

    const allReviews = Array.isArray(selectedShoe.reviews) ? selectedShoe.reviews : [];
    const ratingStats = getRatingStats(allReviews);
    const filteredReviews =
      starFilter === 0
        ? allReviews
        : allReviews.filter((r) => Number(r.rating) === starFilter);

    const starCounts = {
      5: allReviews.filter((r) => Number(r.rating) === 5).length,
      4: allReviews.filter((r) => Number(r.rating) === 4).length,
      3: allReviews.filter((r) => Number(r.rating) === 3).length,
      2: allReviews.filter((r) => Number(r.rating) === 2).length,
      1: allReviews.filter((r) => Number(r.rating) === 1).length,
    };

    const totalAmount = (Number(selectedShoe.price) || 0) * quantity;

    return (
      <View style={styles.detailWrapper}>
        <ScrollView
          ref={detailScrollRef}
          style={styles.detailContainer}
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity
            style={styles.floatingBackButton}
            onPress={() => setSelectedShoe(null)}
          >
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>

          <View style={styles.topRightActions}>
            <TouchableOpacity
              style={styles.floatingCartShortcut}
              onPress={() => {
                setSelectedShoe(null);
                setActiveTab('cart');
              }}
            >
              <Text style={styles.floatingCartShortcutText}>🛒 {totalCartCount}</Text>
            </TouchableOpacity>

            {isAdmin && (
              <>
                <TouchableOpacity
                  style={styles.floatingEditButton}
                  onPress={() => openEditModal(selectedShoe)}
                >
                  <Text style={styles.editBtnTopText}>Sửa</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.floatingDeleteButton}
                  onPress={() => handleDeleteShoe(selectedShoe)}
                  disabled={deleting}
                >
                  <Text style={styles.editBtnTopText}>
                    {deleting ? 'Đang xóa...' : 'Xóa'}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Slide ảnh vuốt ngang và bộ đếm ảnh */}
          <View style={styles.carouselWrapper}>
            <FlatList
              ref={galleryListRef}
              data={galleryItems}
              keyExtractor={(uri, idx) => `${uri}-${idx}`}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handleGalleryMomentumEnd}
              getItemLayout={(_, index) => ({
                length: SCREEN_WIDTH,
                offset: SCREEN_WIDTH * index,
                index,
              })}
              renderItem={({ item }) => (
                <Image
                  source={{ uri: item || DEFAULT_SHOE_IMAGE }}
                  style={styles.detailMainImage}
                />
              )}
            />

            <View style={styles.tiktokCounterBadge}>
              <Text style={styles.tiktokCounterText}>
                {safeGalleryIndex + 1}/{galleryItems.length}
              </Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.thumbStrip}
            contentContainerStyle={styles.thumbStripContent}
          >
            {galleryItems.map((uri, idx) => {
              const isSelected = safeGalleryIndex === idx;
              return (
                <TouchableOpacity
                  key={`${uri}-${idx}`}
                  onPress={() => handleSelectGalleryIndex(idx)}
                  style={[styles.thumbBox, isSelected && styles.thumbBoxActive]}
                >
                  <Image source={{ uri }} style={styles.thumbImg} />
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.detailPriceBlock}>
            <View style={styles.limeHighlightBar}>
              <Text style={styles.limeHighlightText}>
                {(selectedShoe.category || 'SNEAKER').toUpperCase()} · FULLBOX
              </Text>
              <Text style={styles.limeHighlightSub}>Đổi size 7 ngày</Text>
            </View>

            <Text style={styles.detailPrice}>{formatMoney(selectedShoe.price)}</Text>
            <Text style={styles.detailName}>{selectedShoe.name}</Text>

            <View style={styles.metaRow}>
              {!!selectedShoe.note && (
                <Text style={styles.detailNoteBadge}>{selectedShoe.note}</Text>
              )}
              <Text style={styles.ratingText}>
                ★ {ratingStats.avg} ({ratingStats.count} đánh giá) | Đã bán 120+
              </Text>
            </View>
          </View>

          {/* Chọn size giày (36 - 44) */}
          <View style={styles.sizeCard}>
            <View style={styles.qtyTopRow}>
              <Text style={styles.qtyTitle}>Chọn size giày</Text>
              <Text style={styles.sizeSelectedBadge}>Đang chọn: Size {selectedSize}</Text>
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
            <Text style={styles.sizeGuideHint}>
              Gợi ý: Form giày chuẩn, bàn chân bè ngang nên tăng thêm 0.5–1 size.
            </Text>
          </View>

          {/* Chọn số lượng đặt mua */}
          <View style={styles.qtyCard}>
            <View style={styles.qtyTopRow}>
              <Text style={styles.qtyTitle}>Số lượng đặt mua (đôi)</Text>
              <Text style={styles.qtyTotalText}>Tạm tính: {formatMoney(totalAmount)}</Text>
            </View>

            <View style={styles.qtyControlsRow}>
              <TouchableOpacity
                style={styles.qtyStepBtn}
                onPress={handleDecreaseQty}
                activeOpacity={0.75}
              >
                <Text style={styles.qtyStepText}>−</Text>
              </TouchableOpacity>

              <TextInput
                style={styles.qtyInput}
                value={String(quantity)}
                onChangeText={handleChangeQtyText}
                keyboardType="numeric"
                maxLength={5}
              />

              <TouchableOpacity
                style={styles.qtyStepBtn}
                onPress={handleIncreaseQty}
                activeOpacity={0.75}
              >
                <Text style={styles.qtyStepText}>+</Text>
              </TouchableOpacity>

              <View style={styles.quickQtyRow}>
                {[10, 50, 100].map((preset) => (
                  <TouchableOpacity
                    key={preset}
                    style={[
                      styles.presetChip,
                      quantity === preset && styles.presetChipActive,
                    ]}
                    onPress={() => setQuantity(preset)}
                  >
                    <Text
                      style={[
                        styles.presetChipText,
                        quantity === preset && styles.presetChipTextActive,
                      ]}
                    >
                      {preset}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.shopInfoBox}>
            <Text style={styles.shopTitle}>Shop Bán Giày Chính Hãng</Text>
            <Text style={styles.shopSub}>
              ✓ Hộp giày cứng cáp + giấy gói   ✓ Kiểm tra hàng trước khi thanh toán
            </Text>
          </View>

          <View style={styles.detailContent}>
            <Text style={styles.sectionTitle}>Chi tiết sản phẩm</Text>
            <Text style={styles.detailDescription}>
              {selectedShoe.description || 'Chưa có mô tả chi tiết.'}
            </Text>
          </View>

          {/* Đánh giá sao, bình luận, like & báo cáo vi phạm */}
          <View style={styles.reviewSection}>
            <View style={styles.reviewHeaderRow}>
              <Text style={styles.sectionTitle}>Đánh giá sản phẩm</Text>
              <Text style={styles.reviewAvgHighlight}>
                ★ {ratingStats.avg}/5 ({ratingStats.count})
              </Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.starFilterScroll}
              contentContainerStyle={styles.starFilterContent}
            >
              <TouchableOpacity
                style={[styles.starFilterChip, starFilter === 0 && styles.starFilterChipActive]}
                onPress={() => setStarFilter(0)}
              >
                <Text
                  style={[
                    styles.starFilterText,
                    starFilter === 0 && styles.starFilterTextActive,
                  ]}
                >
                  Tất cả ({allReviews.length})
                </Text>
              </TouchableOpacity>

              {[5, 4, 3, 2, 1].map((star) => (
                <TouchableOpacity
                  key={star}
                  style={[
                    styles.starFilterChip,
                    starFilter === star && styles.starFilterChipActive,
                  ]}
                  onPress={() => setStarFilter(star)}
                >
                  <Text
                    style={[
                      styles.starFilterText,
                      starFilter === star && styles.starFilterTextActive,
                    ]}
                  >
                    {star} ★ ({starCounts[star]})
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.writeReviewBox}>
              <Text style={styles.writeReviewLabel}>
                {currentUser
                  ? `Đánh giá với tên: ${currentUser.name}`
                  : 'Đăng nhập để viết đánh giá của bạn'}
              </Text>

              <View style={styles.starPickerRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity
                    key={star}
                    onPress={() => setReviewRating(star)}
                    style={styles.starTouch}
                  >
                    <Text
                      style={[
                        styles.starPickIcon,
                        star <= reviewRating && styles.starPickIconActive,
                      ]}
                    >
                      ★
                    </Text>
                  </TouchableOpacity>
                ))}
                <Text style={styles.selectedStarLabel}>{reviewRating} sao</Text>
              </View>

              <TextInput
                style={styles.reviewInput}
                value={reviewComment}
                onChangeText={setReviewComment}
                placeholder="Chia sẻ cảm nhận về form giày, độ êm chân, size..."
                placeholderTextColor="#64748b"
                multiline
              />

              <TouchableOpacity
                style={styles.submitReviewBtn}
                onPress={handleSubmitReview}
                disabled={submittingReview}
              >
                <Text style={styles.submitReviewBtnText}>
                  {submittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}
                </Text>
              </TouchableOpacity>
            </View>

            {filteredReviews.length === 0 ? (
              <Text style={styles.emptyReviewText}>
                {starFilter === 0
                  ? 'Chưa có đánh giá nào cho sản phẩm này.'
                  : `Chưa có đánh giá ${starFilter} sao nào.`}
              </Text>
            ) : (
              filteredReviews.map((rev, index) => {
                const reviewId = String(rev._id || index);
                const isOwnReview =
                  !!currentUser?._id &&
                  !!rev.userId &&
                  String(rev.userId) === String(currentUser._id);
                const isEditingThis = editingReviewId === rev._id;
                const likedList = Array.isArray(rev.likedBy) ? rev.likedBy : [];
                const isLikedByMe =
                  !!currentUser?._id && likedList.includes(String(currentUser._id));
                const reportsList = Array.isArray(rev.reports) ? rev.reports : [];
                const reportCount = reportsList.length;
                const isReportedByMe =
                  !!currentUser?._id &&
                  reportsList.some((rp) => String(rp.userId) === String(currentUser._id));

                return (
                  <View key={reviewId} style={styles.reviewItem}>
                    <View style={styles.reviewUserRow}>
                      {rev.userAvatar ? (
                        <Image source={{ uri: rev.userAvatar }} style={styles.reviewAvatar} />
                      ) : (
                        <View style={styles.reviewAvatarPlaceholder}>
                          <Text style={styles.reviewAvatarLetter}>
                            {(rev.userName || 'K').slice(0, 1).toUpperCase()}
                          </Text>
                        </View>
                      )}

                      <View style={{ flex: 1 }}>
                        <View style={styles.reviewNameLine}>
                          <Text style={styles.reviewUserName}>
                            {rev.userName || 'Khách hàng'}
                          </Text>
                          {isOwnReview && <Text style={styles.ownBadge}>Của bạn</Text>}
                          {!!rev.updatedAt && <Text style={styles.editedTag}>(đã sửa)</Text>}
                        </View>
                        <Text style={styles.reviewStarsRow}>{renderStarsText(rev.rating)}</Text>
                      </View>

                      <View style={styles.reviewActionGroup}>
                        <TouchableOpacity
                          style={[
                            styles.likeCommentBtn,
                            isLikedByMe && styles.likeCommentBtnActive,
                          ]}
                          onPress={() => handleToggleLikeReview(rev._id)}
                        >
                          <Text
                            style={[
                              styles.likeCommentText,
                              isLikedByMe && styles.likeCommentTextActive,
                            ]}
                          >
                            {isLikedByMe ? '♥' : '♡'} {likedList.length}
                          </Text>
                        </TouchableOpacity>

                        {isOwnReview ? (
                          <TouchableOpacity
                            style={styles.editCommentBtn}
                            onPress={() => startEditReview(rev)}
                          >
                            <Text style={styles.editCommentText}>Sửa</Text>
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            style={[
                              styles.reportCommentBtn,
                              isReportedByMe && styles.reportCommentBtnActive,
                            ]}
                            onPress={() => openReportModal(rev)}
                          >
                            <Text
                              style={[
                                styles.reportCommentText,
                                isReportedByMe && styles.reportCommentTextActive,
                              ]}
                            >
                              ⚑ {isReportedByMe ? 'Đã báo cáo' : 'Báo cáo'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>

                    {reportCount > 0 && (
                      <View style={styles.reportedWarningBox}>
                        <Text style={styles.reportedWarningText}>
                          ⚠ Bình luận này đã bị báo cáo sai sự thật ({reportCount} lượt)
                        </Text>
                        {isAdmin && (
                          <TouchableOpacity
                            style={styles.adminRemoveReviewBtn}
                            onPress={() => handleAdminDeleteReview(rev)}
                          >
                            <Text style={styles.adminRemoveReviewText}>Xóa comment vi phạm</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}

                    {isEditingThis ? (
                      <View style={styles.editReviewBox}>
                        <View style={styles.starPickerRow}>
                          {[1, 2, 3, 4, 5].map((st) => (
                            <TouchableOpacity
                              key={st}
                              onPress={() => setEditingReviewRating(st)}
                              style={styles.starTouch}
                            >
                              <Text
                                style={[
                                  styles.starPickIcon,
                                  st <= editingReviewRating && styles.starPickIconActive,
                                ]}
                              >
                                ★
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>

                        <TextInput
                          style={styles.reviewInput}
                          value={editingReviewText}
                          onChangeText={setEditingReviewText}
                          multiline
                        />

                        <View style={styles.editReviewActions}>
                          <TouchableOpacity
                            style={styles.cancelSmallBtn}
                            onPress={() => setEditingReviewId(null)}
                            disabled={savingReviewEdit}
                          >
                            <Text style={styles.cancelSmallText}>Hủy</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.saveSmallBtn}
                            onPress={() => handleSaveReviewEdit(rev._id)}
                            disabled={savingReviewEdit}
                          >
                            <Text style={styles.saveSmallText}>
                              {savingReviewEdit ? 'Đang lưu...' : 'Lưu sửa'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : (
                      <Text style={styles.reviewCommentText}>{rev.comment}</Text>
                    )}
                  </View>
                );
              })
            )}
          </View>

          {/* Danh sách sản phẩm tương tự */}
          {similarShoes.length > 0 && (
            <View style={styles.similarSection}>
              <View style={styles.similarHeaderRow}>
                <Text style={styles.similarTitle}>SẢN PHẨM TƯƠNG TỰ</Text>
                <Text style={styles.similarSubtitle}>Bấm để xem nhanh</Text>
              </View>

              <View style={styles.similarGrid}>
                {similarShoes.map((item, idx) => (
                  <ShoeCard
                    key={String(item._id || item.id || `sim_${idx}`)}
                    shoe={item}
                    onPress={() => openDetail(item)}
                  />
                ))}
              </View>
            </View>
          )}

          <View style={{ height: 86 }} />
        </ScrollView>

        {/* Thanh thao tác thêm vào giỏ / mua ngay ở đáy trang chi tiết */}
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={styles.cartBtn}
            onPress={() => handleAddToCart(selectedShoe, selectedSize, quantity)}
          >
            <Text style={styles.cartBtnText}>
              + Giỏ ({selectedSize} · {quantity})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.buyNowBtn}
            onPress={() =>
              handleBuyNowSingle(selectedShoe, selectedSize, quantity, totalAmount)
            }
          >
            <Text style={styles.buyNowBtnText}>Mua Ngay · {formatMoney(totalAmount)}</Text>
          </TouchableOpacity>
        </View>

        {/* Modal báo cáo bình luận sai sự thật */}
        <Modal visible={reportModalVisible} animationType="fade" transparent>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalBox, { marginHorizontal: 16 }]}>
              <Text style={styles.modalTitle}>Báo cáo bình luận sai sự thật</Text>
              <Text style={styles.reportTargetText} numberOfLines={2}>
                Bình luận của "{reportingReview?.userName}": "{reportingReview?.comment}"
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

              <Text style={styles.inputLabel}>Chi tiết thêm (không bắt buộc)</Text>
              <TextInput
                style={styles.input}
                value={customReportNote}
                onChangeText={setCustomReportNote}
                placeholder="Ví dụ: Người này chưa mua hàng, nói sai chất liệu..."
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
                    {submittingReport ? 'Đang gửi...' : 'Gửi báo cáo'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Modal sửa thông tin giày (Admin) */}
        <Modal visible={editVisible} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <ScrollView contentContainerStyle={styles.modalScrollContent}>
              <View style={styles.modalBox}>
                <Text style={styles.modalTitle}>Sửa thông tin giày</Text>

                <Text style={styles.inputLabel}>Loại giày</Text>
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

                <Text style={styles.inputLabel}>Tên giày</Text>
                <TextInput
                  style={styles.input}
                  value={editName}
                  onChangeText={setEditName}
                  placeholder="Nhập tên giày"
                />

                <Text style={styles.inputLabel}>Giá (đ)</Text>
                <TextInput
                  style={styles.input}
                  value={editPrice}
                  onChangeText={setEditPrice}
                  keyboardType="numeric"
                  placeholder="Nhập giá"
                />

                <Text style={styles.inputLabel}>Ghi chú / Tag</Text>
                <TextInput
                  style={styles.input}
                  value={editNote}
                  onChangeText={setEditNote}
                  placeholder="Ví dụ: Bán chạy"
                />

                <Text style={styles.inputLabel}>Ảnh chính (tự điền khi chụp/chọn hoặc dán link)</Text>
                <TextInput
                  style={styles.input}
                  value={editImage}
                  onChangeText={setEditImage}
                  placeholder="http://..."
                />

                <View style={styles.mediaRow}>
                  <TouchableOpacity
                    style={[styles.cameraBtn, styles.halfBtn]}
                    onPress={() => handleTakePhoto((uri) => setEditImage(uri))}
                    disabled={uploadingImage}
                  >
                    <Text style={styles.cameraBtnText}>
                      {uploadingImage ? 'Đang tải...' : 'Chụp ảnh chính'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.libraryBtn, styles.halfBtn]}
                    onPress={() => handlePickFromLibrary((uri) => setEditImage(uri))}
                    disabled={uploadingImage}
                  >
                    <Text style={styles.cameraBtnText}>
                      {uploadingImage ? 'Đang tải...' : 'Chọn thư viện'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {!!editImage && (
                  <Image source={{ uri: editImage }} style={styles.previewImg} />
                )}

                <Text style={styles.inputLabel}>
                  Ảnh phụ vuốt qua lại ({editExtraImages.length} ảnh)
                </Text>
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
                    <Text style={styles.cameraBtnText}>+ Chụp ảnh phụ</Text>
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
                    <Text style={styles.cameraBtnText}>+ Thư viện phụ</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.extraUrlRow}>
                  <TextInput
                    style={[styles.input, { flex: 1, marginBottom: 0 }]}
                    value={editExtraInput}
                    onChangeText={setEditExtraInput}
                    placeholder="Dán thêm link ảnh phụ..."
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
                  placeholder="Nhập mô tả sản phẩm"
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
                      {saving ? 'Đang lưu...' : 'Lưu lên DB'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>
        </Modal>
      </View>
    );
  }

  // =================== TRANG GIỎ HÀNG ===================
  const renderCartScreen = () => (
    <View style={{ flex: 1, backgroundColor: '#eef2f6' }}>
      <View style={styles.mainHeader}>
        <View style={styles.topBarRow}>
          <Text style={styles.headerTitle}>GIỎ HÀNG ({totalCartCount})</Text>
          {cartItems.length > 0 && (
            <TouchableOpacity
              style={styles.authHeaderBtn}
              onPress={() =>
                Alert.alert('Xóa giỏ hàng', 'Xóa toàn bộ sản phẩm trong giỏ?', [
                  { text: 'Hủy', style: 'cancel' },
                  { text: 'Xóa hết', style: 'destructive', onPress: () => setCartItems([]) },
                ])
              }
            >
              <Text style={styles.authHeaderBtnText}>Xóa hết</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
      <View style={styles.limeStripe} />

      {cartItems.length === 0 ? (
        <View style={styles.centerBox}>
          <Text style={{ fontSize: 40, marginBottom: 10 }}>🛒</Text>
          <Text style={styles.emptyCartTitle}>Giỏ hàng của bạn đang trống</Text>
          <Text style={styles.emptyCartSub}>
            Chọn một mẫu giày ở Trang chủ, chọn size và bấm "+ Giỏ" để lưu vào đây.
          </Text>
          <TouchableOpacity
            style={styles.goShopBtn}
            onPress={() => setActiveTab('home')}
          >
            <Text style={styles.goShopBtnText}>Đi chọn giày ngay</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <ScrollView style={{ flex: 1, padding: 8 }} showsVerticalScrollIndicator={false}>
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
                    <Text style={styles.cartItemSizeTag}>Size: {entry.size}</Text>
                    <Text style={styles.cartItemUnitPrice}>
                      Đơn giá: {formatMoney(entry.product.price)} / đôi
                    </Text>
                    <Text style={styles.cartItemLineTotal}>
                      Thành tiền: {formatMoney(lineTotal)}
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
            <View style={{ height: 16 }} />
          </ScrollView>

          <View style={styles.cartCheckoutBar}>
            <View>
              <Text style={styles.checkoutTotalLabel}>
                Tổng cộng ({totalCartCount} đôi):
              </Text>
              <Text style={styles.checkoutTotalPrice}>{formatMoney(totalCartPrice)}</Text>
            </View>

            <TouchableOpacity style={styles.checkoutBtn} onPress={handleCheckoutCart}>
              <Text style={styles.checkoutBtnText}>Đặt hàng</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );

  // =================== TRANG "TÔI" ===================
  const renderProfileScreen = () => (
    <ScrollView style={styles.profileScroll} showsVerticalScrollIndicator={false}>
      <View style={styles.profileHeader}>
        <View style={styles.profileTopRow}>
          <TouchableOpacity
            style={styles.avatarCircle}
            onPress={handleChangeAvatar}
            disabled={uploadingImage}
            activeOpacity={0.8}
          >
            {currentUser?.avatar ? (
              <Image source={{ uri: currentUser.avatar }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>
                {currentUser ? (currentUser.name || 'U').slice(0, 1).toUpperCase() : '👤'}
              </Text>
            )}
            <View style={styles.avatarCamBadge}>
              <Text style={styles.avatarCamText}>{uploadingImage ? '...' : '📷'}</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.profileUserInfo}>
            {currentUser ? (
              <>
                <View style={styles.nameBadgeRow}>
                  <Text style={styles.profileName} numberOfLines={1}>
                    {currentUser.name}
                  </Text>
                  <View style={[styles.memberPill, isAdmin && styles.adminPill]}>
                    <Text style={[styles.memberPillText, isAdmin && styles.adminPillText]}>
                      {isAdmin ? 'ADMIN' : 'Khách hàng'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.profileEmail} numberOfLines={1}>
                  {currentUser.email}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.profileName}>Khách tham quan</Text>
                <Text style={styles.profileEmail}>
                  Đăng nhập Admin để quản lý kho giày, hoặc Khách hàng để đặt mua
                </Text>
              </>
            )}

            <View style={styles.profileAuthActions}>
              {currentUser ? (
                <>
                  <TouchableOpacity
                    style={styles.primaryAuthChip}
                    onPress={handleChangeAvatar}
                    disabled={uploadingImage}
                  >
                    <Text style={styles.primaryAuthChipText}>
                      {uploadingImage ? 'Đang tải...' : 'Đổi Avatar'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.logoutChip} onPress={handleLogout}>
                    <Text style={styles.logoutChipText}>Đăng xuất</Text>
                  </TouchableOpacity>
                </>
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

        <View style={styles.vipBannerCard}>
          <Text style={styles.vipBadge}>{isAdmin ? 'QUYỀN ADMIN' : 'KHÁCH HÀNG'}</Text>
          <Text style={styles.vipBannerText} numberOfLines={1}>
            {isAdmin
              ? 'Bạn có toàn quyền Thêm, Sửa, Xóa sản phẩm giày trên MongoDB'
              : currentUser
              ? 'Tài khoản Khách hàng · Chọn size, đánh giá sao & đặt hàng'
              : 'Đăng nhập ngay để đặt ảnh Avatar, đánh giá & mua giày'}
          </Text>
        </View>
      </View>

      <View style={styles.limeStripe} />

      <View style={styles.sectionCard}>
        <View style={styles.sectionCardHeader}>
          <Text style={styles.sectionCardTitle}>Đơn mua & Giỏ hàng</Text>
          <TouchableOpacity onPress={() => setActiveTab('cart')}>
            <Text style={styles.sectionCardLink}>Giỏ hàng ({totalCartCount}) &gt;</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.orderIconsRow}>
          <TouchableOpacity style={styles.orderIconItem} onPress={() => setActiveTab('cart')}>
            <Text style={styles.orderEmoji}>🛒</Text>
            <Text style={styles.orderLabel}>Giỏ ({totalCartCount})</Text>
          </TouchableOpacity>
          <View style={styles.orderIconItem}>
            <Text style={styles.orderEmoji}>🧾</Text>
            <Text style={styles.orderLabel}>Đã đặt ({orders.length})</Text>
          </View>
          <View style={styles.orderIconItem}>
            <Text style={styles.orderEmoji}>🚚</Text>
            <Text style={styles.orderLabel}>Đang giao</Text>
          </View>
          <View style={styles.orderIconItem}>
            <Text style={styles.orderEmoji}>👟</Text>
            <Text style={styles.orderLabel}>Đổi size</Text>
          </View>
        </View>

        {orders.length > 0 && (
          <View style={styles.recentOrdersBox}>
            <Text style={styles.recentOrdersTitle}>Đơn hàng gần đây</Text>
            {orders.slice(0, 3).map((ord) => (
              <View key={ord.id} style={styles.recentOrderRow}>
                <Text style={styles.recentOrderText} numberOfLines={1}>
                  #{ord.id} ({ord.createdAt}) · {ord.summary}
                </Text>
                <Text style={styles.recentOrderPrice}>{formatMoney(ord.totalAmt)}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      <View style={styles.sectionCard}>
        <Text style={styles.sectionCardTitle}>Tiện ích tài khoản</Text>

        <View style={styles.utilityGrid}>
          {isAdmin && (
            <TouchableOpacity style={styles.utilityItem} onPress={openAddModal}>
              <Text style={styles.utilityTitle}>+ Đăng giày mới</Text>
              <Text style={styles.utilitySub}>Quyền Admin</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.utilityItem} onPress={handleChangeAvatar}>
            <Text style={styles.utilityTitle}>Đặt ảnh Avatar</Text>
            <Text style={styles.utilitySub}>Camera / Thư viện</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.utilityItem}
            onPress={() => openAuthModal(false)}
          >
            <Text style={styles.utilityTitle}>Đổi tài khoản</Text>
            <Text style={styles.utilitySub}>Admin / Khách hàng</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.utilityItem}
            onPress={() => setActiveTab('cart')}
          >
            <Text style={styles.utilityTitle}>Giỏ hàng ({totalCartCount})</Text>
            <Text style={styles.utilitySub}>{formatMoney(totalCartPrice)}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={{ height: 24 }} />
    </ScrollView>
  );

  // =================== TRANG CHỦ ===================
  return (
    <View style={styles.container}>
      {activeTab === 'home' ? (
        <>
          <View style={styles.mainHeader}>
            <View style={styles.topBarRow}>
              <Text style={styles.headerTitle}>BÁN GIÀY</Text>

              <View style={styles.headerRight}>
                {currentUser ? (
                  <TouchableOpacity
                    style={styles.userBadgeBtn}
                    onPress={() => setActiveTab('me')}
                  >
                    {currentUser.avatar ? (
                      <Image
                        source={{ uri: currentUser.avatar }}
                        style={styles.headerMiniAvatar}
                      />
                    ) : null}
                    <Text style={styles.userBadgeText} numberOfLines={1}>
                      {isAdmin ? `Admin · ${currentUser.name}` : currentUser.name}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.authHeaderBtn}
                    onPress={() => openAuthModal(false)}
                  >
                    <Text style={styles.authHeaderBtnText}>Đăng nhập</Text>
                  </TouchableOpacity>
                )}

                {isAdmin && (
                  <TouchableOpacity style={styles.addHeaderBtn} onPress={openAddModal}>
                    <Text style={styles.addHeaderBtnText}>+ Đăng giày</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <View style={styles.searchBar}>
              <Text style={styles.searchIcon}>🔍</Text>
              <TextInput
                style={styles.searchInput}
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Tìm sneaker, chạy bộ, sandal, giày da..."
                placeholderTextColor="#64748b"
              />
              {!!searchText && (
                <TouchableOpacity onPress={() => setSearchText('')}>
                  <Text style={styles.clearSearch}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.limeStripe} />

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#0284c7" />
              <Text style={styles.statusText}>Đang tải dữ liệu từ MongoDB...</Text>
            </View>
          ) : errorMsg ? (
            <View style={styles.centerBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : (
            <FlatList
              data={displayedShoes}
              keyExtractor={(item, index) => String(item._id || item.id || index)}
              renderItem={({ item }) => (
                <ShoeCard shoe={item} onPress={() => openDetail(item)} />
              )}
              numColumns={2}
              columnWrapperStyle={styles.row}
              showsVerticalScrollIndicator={false}
              ListHeaderComponent={
                <View>
                  <View style={styles.bannerWrap}>
                    <Image source={{ uri: SHOP_BANNER_IMAGE }} style={styles.bannerImg} />
                    <View style={styles.bannerOverlay}>
                      <Text style={styles.bannerTag}>BỘ SƯU TẬP GIÀY MỚI</Text>
                      <Text style={styles.bannerHeading}>Êm chân mỗi bước · Đủ size 36–44</Text>
                    </View>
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
                        Liên quan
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
                    GỢI Ý HÔM NAY ({displayedShoes.length})
                  </Text>
                </View>
              }
              ListFooterComponent={<View style={{ height: 16 }} />}
            />
          )}
        </>
      ) : activeTab === 'cart' ? (
        renderCartScreen()
      ) : (
        renderProfileScreen()
      )}

      {/* Thanh điều hướng dưới cùng */}
      <View style={styles.tabBar}>
        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('home')}>
          <Text style={[styles.tabLabel, activeTab === 'home' && styles.tabLabelActive]}>
            🏠 Trang chủ
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('cart')}>
          <Text style={[styles.tabLabel, activeTab === 'cart' && styles.tabLabelActive]}>
            🛒 Giỏ hàng ({totalCartCount})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.tabItem} onPress={() => setActiveTab('me')}>
          <Text style={[styles.tabLabel, activeTab === 'me' && styles.tabLabelActive]}>
            👤 Tôi
          </Text>
        </TouchableOpacity>
      </View>

      {/* Modal đăng nhập / đăng ký */}
      <Modal visible={authVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalScrollContent}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>
                {isRegisterMode ? 'Đăng ký tài khoản' : 'Đăng nhập tài khoản'}
              </Text>

              {isRegisterMode && (
                <>
                  <Text style={styles.inputLabel}>Loại tài khoản *</Text>
                  <View style={styles.roleRow}>
                    <TouchableOpacity
                      style={[
                        styles.roleChoiceBtn,
                        authRole === 'customer' && styles.roleChoiceBtnActive,
                      ]}
                      onPress={() => setAuthRole('customer')}
                    >
                      <Text
                        style={[
                          styles.roleChoiceText,
                          authRole === 'customer' && styles.roleChoiceTextActive,
                        ]}
                      >
                        Khách hàng
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.roleChoiceBtn,
                        authRole === 'admin' && styles.roleChoiceBtnActive,
                      ]}
                      onPress={() => setAuthRole('admin')}
                    >
                      <Text
                        style={[
                          styles.roleChoiceText,
                          authRole === 'admin' && styles.roleChoiceTextActive,
                        ]}
                      >
                        Admin (Quản lý)
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.inputLabel}>Ảnh đại diện (Avatar - không bắt buộc)</Text>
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
                        onPress={() => handleTakePhoto((url) => setAuthAvatar(url), true)}
                        disabled={uploadingImage}
                      >
                        <Text style={styles.cameraBtnText}>
                          {uploadingImage ? 'Đang tải...' : 'Chụp Avatar'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.libraryBtn}
                        onPress={() => handlePickFromLibrary((url) => setAuthAvatar(url), true)}
                        disabled={uploadingImage}
                      >
                        <Text style={styles.cameraBtnText}>
                          {uploadingImage ? 'Đang tải...' : 'Chọn thư viện'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <Text style={styles.inputLabel}>Họ và tên *</Text>
                  <TextInput
                    style={styles.input}
                    value={authName}
                    onChangeText={setAuthName}
                    placeholder="Ví dụ: Tấn Phát"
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
                placeholder="name@example.com"
              />

              <Text style={styles.inputLabel}>Mật khẩu (tối thiểu 6 ký tự) *</Text>
              <TextInput
                style={styles.input}
                value={authPassword}
                onChangeText={setAuthPassword}
                secureTextEntry
                placeholder="••••••"
              />

              <TouchableOpacity
                style={styles.switchAuthLink}
                onPress={() => setIsRegisterMode((prev) => !prev)}
                disabled={authSubmitting}
              >
                <Text style={styles.switchAuthText}>
                  {isRegisterMode
                    ? 'Đã có tài khoản? Đăng nhập ngay'
                    : 'Chưa có tài khoản? Đăng ký mới'}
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
                    {authSubmitting
                      ? 'Đang xử lý...'
                      : isRegisterMode
                      ? 'Đăng ký'
                      : 'Đăng nhập'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Modal thêm giày mới (chỉ Admin) */}
      <Modal visible={addVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalScrollContent}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>Đăng giày mới (Admin)</Text>

              <Text style={styles.inputLabel}>Loại giày</Text>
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

              <Text style={styles.inputLabel}>Tên giày *</Text>
              <TextInput
                style={styles.input}
                value={newName}
                onChangeText={setNewName}
                placeholder="Ví dụ: Sneaker Cổ Thấp Trắng Đen"
              />

              <Text style={styles.inputLabel}>Giá (đ)</Text>
              <TextInput
                style={styles.input}
                value={newPrice}
                onChangeText={setNewPrice}
                keyboardType="numeric"
                placeholder="Ví dụ: 550000"
              />

              <Text style={styles.inputLabel}>Ghi chú / Tag</Text>
              <TextInput
                style={styles.input}
                value={newNote}
                onChangeText={setNewNote}
                placeholder="Ví dụ: Bán chạy"
              />

              <Text style={styles.inputLabel}>Ảnh chính (tự điền khi chụp/chọn hoặc dán link)</Text>
              <TextInput
                style={styles.input}
                value={newImage}
                onChangeText={setNewImage}
                placeholder="http://..."
              />

              <View style={styles.mediaRow}>
                <TouchableOpacity
                  style={[styles.cameraBtn, styles.halfBtn]}
                  onPress={() => handleTakePhoto((uri) => setNewImage(uri))}
                  disabled={uploadingImage}
                >
                  <Text style={styles.cameraBtnText}>
                    {uploadingImage ? 'Đang tải...' : 'Chụp ảnh chính'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.libraryBtn, styles.halfBtn]}
                  onPress={() => handlePickFromLibrary((uri) => setNewImage(uri))}
                  disabled={uploadingImage}
                >
                  <Text style={styles.cameraBtnText}>
                    {uploadingImage ? 'Đang tải...' : 'Chọn thư viện'}
                  </Text>
                </TouchableOpacity>
              </View>

              {!!newImage && (
                <Image source={{ uri: newImage }} style={styles.previewImg} />
              )}

              <Text style={styles.inputLabel}>
                Ảnh phụ vuốt qua lại ({newExtraImages.length} ảnh)
              </Text>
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
                  <Text style={styles.cameraBtnText}>+ Chụp ảnh phụ</Text>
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
                  <Text style={styles.cameraBtnText}>+ Thư viện phụ</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.extraUrlRow}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  value={newExtraInput}
                  onChangeText={setNewExtraInput}
                  placeholder="Dán thêm link ảnh phụ..."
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
                placeholder="Nhập mô tả ngắn (không bắt buộc)"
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
                    {creating ? 'Đang thêm...' : 'Thêm vào DB'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#eef2f6',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  mainHeader: {
    backgroundColor: '#0284c7',
    paddingTop: 10,
    paddingBottom: 12,
    paddingHorizontal: 12,
  },
  limeStripe: {
    height: 4,
    backgroundColor: '#84cc16',
  },
  topBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 0.6,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  authHeaderBtn: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#84cc16',
  },
  authHeaderBtnText: {
    color: '#84cc16',
    fontWeight: '700',
    fontSize: 12,
  },
  userBadgeBtn: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#84cc16',
    maxWidth: 135,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  headerMiniAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  userBadgeText: {
    color: '#84cc16',
    fontWeight: '700',
    fontSize: 11,
    flexShrink: 1,
  },
  addHeaderBtn: {
    backgroundColor: '#84cc16',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  addHeaderBtnText: {
    color: '#0f172a',
    fontWeight: '800',
    fontSize: 12,
  },
  searchBar: {
    backgroundColor: '#ffffff',
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    height: 36,
    borderWidth: 1,
    borderColor: '#0f172a',
  },
  searchIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    paddingVertical: 0,
  },
  clearSearch: {
    fontSize: 14,
    color: '#64748b',
    paddingLeft: 6,
  },
  bannerWrap: {
    marginHorizontal: 8,
    marginTop: 8,
    borderRadius: 8,
    overflow: 'hidden',
    height: 118,
    backgroundColor: '#0f172a',
    borderWidth: 1.5,
    borderColor: '#0284c7',
  },
  bannerImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
    opacity: 0.72,
  },
  bannerOverlay: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
  },
  bannerTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#0284c7',
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    borderLeftWidth: 3,
    borderLeftColor: '#84cc16',
    marginBottom: 4,
  },
  bannerHeading: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  catFilterScroll: {
    marginTop: 8,
  },
  catFilterContent: {
    paddingHorizontal: 8,
    gap: 6,
  },
  catFilterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  catFilterChipActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  catFilterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  catFilterTextActive: {
    color: '#ffffff',
  },
  categoryPickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  catChoiceChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
  },
  catChoiceChipActive: {
    backgroundColor: '#0f172a',
    borderColor: '#84cc16',
  },
  catChoiceText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  catChoiceTextActive: {
    color: '#84cc16',
  },
  sortBar: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    marginTop: 8,
    borderBottomWidth: 2,
    borderBottomColor: '#84cc16',
  },
  sortTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  sortTabActive: {
    borderBottomColor: '#84cc16',
  },
  sortTabText: {
    fontSize: 13,
    color: '#cbd5e1',
    fontWeight: '600',
  },
  sortTabTextActive: {
    color: '#84cc16',
    fontWeight: '800',
  },
  suggestTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a',
    borderLeftWidth: 4,
    borderLeftColor: '#84cc16',
    marginHorizontal: 8,
    marginTop: 10,
    marginBottom: 6,
    paddingLeft: 8,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  statusText: {
    marginTop: 10,
    color: '#334155',
    fontSize: 14,
  },
  errorText: {
    color: '#dc2626',
    textAlign: 'center',
    fontSize: 14,
  },
  row: {
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 6,
    width: '48.8%',
    marginBottom: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    elevation: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
  },
  cardImgWrap: {
    position: 'relative',
  },
  image: {
    width: '100%',
    height: 155,
    resizeMode: 'cover',
  },
  mallBadge: {
    position: 'absolute',
    top: 6,
    left: 0,
    backgroundColor: '#0f172a',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    borderLeftWidth: 3,
    borderLeftColor: '#84cc16',
  },
  mallBadgeText: {
    color: '#84cc16',
    fontSize: 9,
    fontWeight: '800',
  },
  promoTag: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(2, 132, 199, 0.92)',
    borderTopWidth: 2,
    borderTopColor: '#84cc16',
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  promoTagText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  info: {
    padding: 8,
  },
  name: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
    minHeight: 36,
    lineHeight: 18,
  },
  shipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 6,
  },
  shipTag: {
    fontSize: 10,
    color: '#0284c7',
    borderWidth: 1,
    borderColor: '#0284c7',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 2,
    fontWeight: '700',
  },
  cardStarBadge: {
    fontSize: 10,
    color: '#eab308',
    fontWeight: '800',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  price: {
    fontSize: 14,
    color: '#0284c7',
    fontWeight: '800',
  },
  soldText: {
    fontSize: 10,
    color: '#64748b',
  },
  emptyCartTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  emptyCartSub: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 14,
  },
  goShopBtn: {
    backgroundColor: '#0284c7',
    borderBottomWidth: 2,
    borderBottomColor: '#84cc16',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  goShopBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },
  cartCard: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    flexDirection: 'row',
    gap: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderLeftWidth: 4,
    borderLeftColor: '#0284c7',
  },
  cartItemImg: {
    width: 82,
    height: 82,
    borderRadius: 6,
    resizeMode: 'cover',
  },
  cartItemBody: {
    flex: 1,
  },
  cartItemName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 2,
  },
  cartItemSizeTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#0f172a',
    color: '#84cc16',
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 3,
  },
  cartItemUnitPrice: {
    fontSize: 12,
    color: '#64748b',
  },
  cartItemLineTotal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0284c7',
    marginTop: 2,
    marginBottom: 6,
  },
  cartItemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cartQtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 5,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#84cc16',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartQtyBtnText: {
    color: '#84cc16',
    fontSize: 16,
    fontWeight: '900',
    lineHeight: 18,
  },
  cartQtyValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    minWidth: 28,
    textAlign: 'center',
  },
  cartRemoveBtn: {
    marginLeft: 'auto',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
    backgroundColor: '#fee2e2',
  },
  cartRemoveText: {
    color: '#dc2626',
    fontSize: 12,
    fontWeight: '700',
  },
  cartCheckoutBar: {
    backgroundColor: '#0f172a',
    borderTopWidth: 2,
    borderTopColor: '#84cc16',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkoutTotalLabel: {
    color: '#cbd5e1',
    fontSize: 11,
  },
  checkoutTotalPrice: {
    color: '#84cc16',
    fontSize: 17,
    fontWeight: '900',
  },
  checkoutBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#84cc16',
  },
  checkoutBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
  profileScroll: {
    flex: 1,
    backgroundColor: '#eef2f6',
  },
  profileHeader: {
    backgroundColor: '#0284c7',
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#0f172a',
    borderWidth: 2,
    borderColor: '#84cc16',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  avatarImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    resizeMode: 'cover',
  },
  avatarText: {
    color: '#84cc16',
    fontSize: 24,
    fontWeight: '900',
  },
  avatarCamBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#84cc16',
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#0f172a',
  },
  avatarCamText: {
    fontSize: 10,
  },
  profileUserInfo: {
    flex: 1,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  profileName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
    flexShrink: 1,
  },
  memberPill: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#38bdf8',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  memberPillText: {
    color: '#38bdf8',
    fontSize: 10,
    fontWeight: '800',
  },
  adminPill: {
    borderColor: '#84cc16',
  },
  adminPillText: {
    color: '#84cc16',
  },
  profileEmail: {
    color: '#e0f2fe',
    fontSize: 12,
    marginBottom: 8,
  },
  profileAuthActions: {
    flexDirection: 'row',
    gap: 8,
  },
  primaryAuthChip: {
    backgroundColor: '#0f172a',
    borderWidth: 1.5,
    borderColor: '#84cc16',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  primaryAuthChipText: {
    color: '#84cc16',
    fontSize: 12,
    fontWeight: '800',
  },
  secondaryAuthChip: {
    backgroundColor: '#84cc16',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  secondaryAuthChipText: {
    color: '#0f172a',
    fontSize: 12,
    fontWeight: '800',
  },
  logoutChip: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#f87171',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  logoutChipText: {
    color: '#fca5a5',
    fontSize: 12,
    fontWeight: '700',
  },
  vipBannerCard: {
    backgroundColor: '#0f172a',
    borderLeftWidth: 4,
    borderLeftColor: '#84cc16',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  vipBadge: {
    backgroundColor: '#84cc16',
    color: '#0f172a',
    fontSize: 10,
    fontWeight: '900',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  vipBannerText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    marginTop: 8,
    marginHorizontal: 8,
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  sectionCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    borderLeftWidth: 3,
    borderLeftColor: '#84cc16',
    paddingLeft: 8,
  },
  sectionCardLink: {
    fontSize: 12,
    color: '#0284c7',
    fontWeight: '700',
  },
  orderIconsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  orderIconItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
  },
  orderEmoji: {
    fontSize: 20,
    marginBottom: 4,
  },
  orderLabel: {
    fontSize: 11,
    color: '#334155',
    fontWeight: '600',
    textAlign: 'center',
  },
  recentOrdersBox: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 5,
  },
  recentOrdersTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
  },
  recentOrderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  recentOrderText: {
    fontSize: 11,
    color: '#475569',
    flex: 1,
  },
  recentOrderPrice: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0284c7',
  },
  utilityGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
  },
  utilityItem: {
    width: '48.5%',
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderLeftWidth: 3,
    borderLeftColor: '#0284c7',
  },
  utilityTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 2,
  },
  utilitySub: {
    fontSize: 11,
    color: '#64748b',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderTopWidth: 2,
    borderTopColor: '#84cc16',
    height: 50,
  },
  tabItem: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabLabel: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
  },
  tabLabelActive: {
    color: '#84cc16',
    fontWeight: '900',
  },
  roleRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  roleChoiceBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    alignItems: 'center',
  },
  roleChoiceBtnActive: {
    backgroundColor: '#0f172a',
    borderColor: '#84cc16',
  },
  roleChoiceText: {
    color: '#334155',
    fontWeight: '700',
    fontSize: 13,
  },
  roleChoiceTextActive: {
    color: '#84cc16',
    fontWeight: '800',
  },
  avatarPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  registerAvatarPreview: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    borderColor: '#84cc16',
  },
  registerAvatarPlaceholder: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#0f172a',
    borderWidth: 1.5,
    borderColor: '#84cc16',
    justifyContent: 'center',
    alignItems: 'center',
  },
  registerAvatarBtns: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
  detailWrapper: {
    flex: 1,
    backgroundColor: '#eef2f6',
  },
  detailContainer: {
    flex: 1,
  },
  floatingBackButton: {
    position: 'absolute',
    top: Platform.OS === 'android' ? StatusBar.currentHeight + 10 : 40,
    left: 14,
    zIndex: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topRightActions: {
    position: 'absolute',
    top: Platform.OS === 'android' ? StatusBar.currentHeight + 10 : 40,
    right: 14,
    zIndex: 10,
    flexDirection: 'row',
    gap: 6,
  },
  floatingCartShortcut: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 10,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#84cc16',
  },
  floatingCartShortcutText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  floatingEditButton: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#84cc16',
  },
  floatingDeleteButton: {
    backgroundColor: 'rgba(220, 38, 38, 0.9)',
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  editBtnTopText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  backIcon: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  carouselWrapper: {
    position: 'relative',
    width: SCREEN_WIDTH,
    height: 330,
    backgroundColor: '#ffffff',
  },
  detailMainImage: {
    width: SCREEN_WIDTH,
    height: 330,
    resizeMode: 'cover',
    backgroundColor: '#ffffff',
  },
  tiktokCounterBadge: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderWidth: 1,
    borderColor: '#84cc16',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  tiktokCounterText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  thumbStrip: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 2,
    borderBottomColor: '#84cc16',
  },
  thumbStripContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  thumbBox: {
    width: 56,
    height: 56,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    overflow: 'hidden',
  },
  thumbBoxActive: {
    borderColor: '#0284c7',
    borderWidth: 2,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  detailPriceBlock: {
    backgroundColor: '#ffffff',
    padding: 14,
    marginBottom: 8,
  },
  limeHighlightBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderLeftWidth: 4,
    borderLeftColor: '#84cc16',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
    marginBottom: 10,
  },
  limeHighlightText: {
    color: '#84cc16',
    fontSize: 12,
    fontWeight: '800',
  },
  limeHighlightSub: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '700',
  },
  detailPrice: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0284c7',
    marginBottom: 6,
  },
  detailName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
    lineHeight: 23,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  detailNoteBadge: {
    fontSize: 12,
    color: '#0f172a',
    backgroundColor: '#ecfccb',
    borderWidth: 1,
    borderColor: '#84cc16',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    fontWeight: '700',
  },
  ratingText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  sizeCard: {
    backgroundColor: '#ffffff',
    padding: 14,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#0284c7',
  },
  sizeSelectedBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
    backgroundColor: '#ecfccb',
    borderWidth: 1,
    borderColor: '#84cc16',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  sizeGridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  sizeChip: {
    minWidth: 40,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
  },
  sizeChipActive: {
    backgroundColor: '#0f172a',
    borderColor: '#84cc16',
  },
  sizeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  sizeChipTextActive: {
    color: '#84cc16',
    fontWeight: '900',
  },
  sizeGuideHint: {
    fontSize: 11,
    color: '#64748b',
  },
  qtyCard: {
    backgroundColor: '#ffffff',
    padding: 14,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#84cc16',
  },
  qtyTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  qtyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  qtyTotalText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0284c7',
  },
  qtyControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyStepBtn: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: '#0f172a',
    borderWidth: 1.5,
    borderColor: '#84cc16',
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyStepText: {
    color: '#84cc16',
    fontSize: 20,
    fontWeight: '900',
    lineHeight: 22,
  },
  qtyInput: {
    width: 66,
    height: 36,
    borderWidth: 1.5,
    borderColor: '#0284c7',
    borderRadius: 6,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    paddingVertical: 0,
    backgroundColor: '#f8fafc',
  },
  quickQtyRow: {
    flexDirection: 'row',
    gap: 6,
    marginLeft: 'auto',
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  presetChipActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  presetChipTextActive: {
    color: '#ffffff',
  },
  shopInfoBox: {
    backgroundColor: '#ffffff',
    padding: 14,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#0284c7',
  },
  shopTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  shopSub: {
    fontSize: 12,
    color: '#475569',
  },
  detailContent: {
    backgroundColor: '#ffffff',
    padding: 14,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8,
  },
  detailDescription: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 21,
  },
  reviewSection: {
    backgroundColor: '#ffffff',
    padding: 14,
    marginBottom: 8,
  },
  reviewHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewAvgHighlight: {
    fontSize: 14,
    fontWeight: '800',
    color: '#eab308',
    marginBottom: 8,
  },
  starFilterScroll: {
    marginBottom: 12,
  },
  starFilterContent: {
    gap: 6,
  },
  starFilterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  starFilterChipActive: {
    backgroundColor: '#0f172a',
    borderColor: '#84cc16',
  },
  starFilterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  starFilterTextActive: {
    color: '#84cc16',
  },
  writeReviewBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderLeftWidth: 3,
    borderLeftColor: '#0284c7',
    marginBottom: 14,
  },
  writeReviewLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
  },
  starPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  starTouch: {
    paddingRight: 6,
  },
  starPickIcon: {
    fontSize: 24,
    color: '#cbd5e1',
  },
  starPickIconActive: {
    color: '#eab308',
  },
  selectedStarLabel: {
    marginLeft: 6,
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  reviewInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0f172a',
    minHeight: 62,
    textAlignVertical: 'top',
    marginBottom: 8,
  },
  submitReviewBtn: {
    backgroundColor: '#0284c7',
    borderBottomWidth: 2,
    borderBottomColor: '#84cc16',
    paddingVertical: 9,
    borderRadius: 6,
    alignItems: 'center',
  },
  submitReviewBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },
  emptyReviewText: {
    textAlign: 'center',
    color: '#64748b',
    fontSize: 13,
    paddingVertical: 14,
  },
  reviewItem: {
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingVertical: 10,
  },
  reviewUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  reviewAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  reviewAvatarPlaceholder: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reviewAvatarLetter: {
    color: '#84cc16',
    fontWeight: '800',
    fontSize: 12,
  },
  reviewNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  reviewUserName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  ownBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0284c7',
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  editedTag: {
    fontSize: 10,
    color: '#64748b',
    fontStyle: 'italic',
  },
  reviewStarsRow: {
    fontSize: 12,
    color: '#eab308',
    fontWeight: '700',
  },
  reviewActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  likeCommentBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  likeCommentBtnActive: {
    backgroundColor: '#0f172a',
    borderColor: '#84cc16',
  },
  likeCommentText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  likeCommentTextActive: {
    color: '#84cc16',
  },
  editCommentBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#0284c7',
  },
  editCommentText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  reportCommentBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  reportCommentBtnActive: {
    backgroundColor: '#dc2626',
    borderColor: '#dc2626',
  },
  reportCommentText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#dc2626',
  },
  reportCommentTextActive: {
    color: '#ffffff',
  },
  reportedWarningBox: {
    marginLeft: 38,
    marginBottom: 6,
    backgroundColor: '#fef2f2',
    borderLeftWidth: 3,
    borderLeftColor: '#dc2626',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  reportedWarningText: {
    fontSize: 11,
    color: '#b91c1c',
    fontWeight: '700',
  },
  adminRemoveReviewBtn: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  adminRemoveReviewText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  reportTargetText: {
    fontSize: 12,
    color: '#475569',
    fontStyle: 'italic',
    marginBottom: 10,
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 6,
  },
  reasonOption: {
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginBottom: 6,
    backgroundColor: '#f8fafc',
  },
  reasonOptionActive: {
    borderColor: '#dc2626',
    backgroundColor: '#fef2f2',
  },
  reasonText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
  },
  reasonTextActive: {
    color: '#b91c1c',
    fontWeight: '800',
  },
  reportConfirmBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 6,
    backgroundColor: '#dc2626',
  },
  editReviewBox: {
    marginTop: 6,
    paddingLeft: 38,
  },
  editReviewActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  cancelSmallBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#e2e8f0',
  },
  cancelSmallText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  saveSmallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#0284c7',
  },
  saveSmallText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  reviewCommentText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
    paddingLeft: 38,
  },
  similarSection: {
    paddingTop: 6,
    paddingHorizontal: 8,
  },
  similarHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  similarTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0f172a',
    borderLeftWidth: 4,
    borderLeftColor: '#84cc16',
    paddingLeft: 8,
  },
  similarSubtitle: {
    fontSize: 11,
    color: '#0284c7',
    fontWeight: '700',
  },
  similarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 54,
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderTopWidth: 2,
    borderTopColor: '#84cc16',
    elevation: 10,
  },
  cartBtn: {
    flex: 1,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartBtnText: {
    color: '#84cc16',
    fontSize: 12,
    fontWeight: '800',
  },
  buyNowBtn: {
    flex: 1.3,
    backgroundColor: '#0284c7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  buyNowBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
  },
  modalScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
  },
  modalBox: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 16,
    borderTopWidth: 4,
    borderTopColor: '#0284c7',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    marginBottom: 10,
    color: '#0f172a',
  },
  mediaRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  halfBtn: {
    flex: 1,
    marginBottom: 0,
    paddingHorizontal: 6,
  },
  cameraBtn: {
    flex: 1,
    backgroundColor: '#0284c7',
    paddingVertical: 10,
    borderRadius: 6,
    alignItems: 'center',
    marginBottom: 8,
  },
  libraryBtn: {
    flex: 1,
    backgroundColor: '#0f172a',
    paddingVertical: 10,
    borderRadius: 6,
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#84cc16',
  },
  cameraBtnText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  previewImg: {
    width: '100%',
    height: 150,
    borderRadius: 6,
    marginBottom: 10,
    resizeMode: 'cover',
  },
  extraUrlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  addExtraUrlBtn: {
    backgroundColor: '#84cc16',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 6,
  },
  addExtraUrlText: {
    color: '#0f172a',
    fontWeight: '800',
    fontSize: 12,
  },
  extraThumbWrap: {
    position: 'relative',
    width: 64,
    height: 64,
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#0284c7',
  },
  extraThumbImg: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  removeExtraBtn: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeExtraText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
  },
  textArea: {
    height: 76,
    textAlignVertical: 'top',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  cancelModalBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 6,
    backgroundColor: '#e2e8f0',
  },
  cancelModalText: {
    color: '#0f172a',
    fontWeight: '600',
  },
  saveModalBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 6,
    backgroundColor: '#0284c7',
    borderBottomWidth: 2,
    borderBottomColor: '#84cc16',
  },
  saveModalText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  switchAuthLink: {
    marginBottom: 8,
    paddingVertical: 4,
  },
  switchAuthText: {
    color: '#0284c7',
    fontSize: 13,
    fontWeight: '700',
  },
});
