// ==========================================
// 1. KHỞI TẠO SERVER, CẤU HÌNH & MONGODB
// ==========================================
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const fs = require('fs');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const MONGO_URI = process.env.MONGO_URI;
const JWT_SECRET = process.env.JWT_SECRET;

if (!MONGO_URI || !JWT_SECRET) {
  console.error('Thiếu MONGO_URI hoặc JWT_SECRET trong file .env');
  process.exit(1);
}

const SHOE_SIZES = ['36', '37', '38', '39', '40', '41', '42', '43', '44'];
const ORDER_STATUSES = ['Chờ xác nhận', 'Đã xác nhận', 'Đang giao', 'Đã giao', 'Đã hủy'];
const CANCELABLE_BY_USER = ['Chờ xác nhận', 'Đã xác nhận'];
const FINAL_STATUSES = ['Đã giao', 'Đã hủy'];

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = MIME_TO_EXT[file.mimetype] || '.jpg';
    cb(null, `${Date.now()}-${crypto.randomInt(1e6)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (MIME_TO_EXT[file.mimetype]) return cb(null, true);
    cb(new Error('Chỉ chấp nhận ảnh JPG, PNG, WEBP hoặc GIF'));
  },
});

app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ limit: '20mb', extended: true }));
app.use('/uploads', express.static(uploadDir));

const isId = (v) => mongoose.isValidObjectId(v);
const validId = (...names) => (req, res, next) => {
  for (const n of names) {
    if (!isId(req.params[n])) return res.status(400).json({ error: 'Mã không hợp lệ' });
  }
  next();
};

// ==========================================
// 2. SCHEMA
// ==========================================
const ReportSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  userName: { type: String, default: 'Người dùng' },
  reason: { type: String, default: 'Thông tin sai sự thật' },
  createdAt: { type: Date, default: Date.now },
});

const ReviewSchema = new mongoose.Schema({
  userId: { type: String, default: '' },
  userName: { type: String, default: 'Khách hàng' },
  userAvatar: { type: String, default: '' },
  rating: { type: Number, min: 1, max: 5, required: true },
  comment: { type: String, default: '' },
  likedBy: { type: [String], default: [] },
  reports: { type: [ReportSchema], default: [] },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date },
});

ReviewSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.likes = Array.isArray(ret.likedBy) ? ret.likedBy.length : 0;
    ret.reports = Array.isArray(ret.reports) ? ret.reports.length : 0;
    delete ret.likedBy;
    return ret;
  },
});

const ProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    category: { type: String, default: 'Sneaker' },
    note: { type: String, default: '' },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    images: { type: [String], default: [] },
    gallery: [{ uri: String }],
    reviews: { type: [ReviewSchema], default: [] },
  },
  { collection: 'products' }
);
const Product = mongoose.model('Product', ProductSchema);

const OrderSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    userName: { type: String, default: 'Khách hàng' },
    customerName: { type: String, default: 'Khách hàng' },
    address: { type: String, default: '' },
    items: [
      {
        _id: false,
        productId: String,
        name: String,
        size: String,
        price: Number,
        quantity: Number,
      },
    ],
    summary: { type: String, default: '' },
    totalQty: { type: Number, default: 1 },
    subtotalAmt: { type: Number, default: 0 },
    discountAmt: { type: Number, default: 0 },
    totalAmt: { type: Number, default: 0 },
    voucherCode: { type: String, default: '' },
    status: { type: String, enum: ORDER_STATUSES, default: 'Chờ xác nhận' },
    cancelReason: { type: String, default: '' },
  },
  { collection: 'orders', timestamps: true }
);
const Order = mongoose.model('Order', OrderSchema);

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['admin', 'customer'], default: 'customer' },
    avatar: { type: String, default: '' },
  },
  { collection: 'users', timestamps: true }
);
const User = mongoose.model('User', UserSchema);

// ==========================================
// 3. VOUCHER
// ==========================================
const VOUCHERS = [
  { code: 'FREESHIP30', minOrder: 300000, minOrders: 0, type: 'fixed', amount: 30000, maxDiscount: 30000 },
  { code: 'GIAY50K', minOrder: 500000, minOrders: 0, type: 'fixed', amount: 50000, maxDiscount: 50000 },
  { code: 'SNEAKER10', minOrder: 800000, minOrders: 0, type: 'percent', percent: 10, maxDiscount: 200000 },
  { code: 'VIP150K', minOrder: 1200000, minOrders: 2, type: 'fixed', amount: 150000, maxDiscount: 150000 },
  { code: 'DON3GIAM200', minOrder: 1500000, minOrders: 3, type: 'fixed', amount: 200000, maxDiscount: 200000 },
];

function evaluateVoucher(voucher, subtotal, activeOrderCount) {
  if (!voucher) return { valid: false, discount: 0, reason: 'Mã không tồn tại' };
  if (voucher.minOrders > 0 && activeOrderCount < voucher.minOrders) {
    return { valid: false, discount: 0, reason: `Cần thêm ${voucher.minOrders - activeOrderCount} đơn` };
  }
  if (subtotal < voucher.minOrder) {
    return { valid: false, discount: 0, reason: `Đơn tối thiểu ${voucher.minOrder.toLocaleString('vi-VN')}đ` };
  }
  const raw = voucher.type === 'percent' ? Math.round((subtotal * voucher.percent) / 100) : voucher.amount;
  const discount = Math.min(subtotal, Math.min(raw, voucher.maxDiscount || raw));
  return { valid: true, discount, reason: '' };
}

// ==========================================
// 4. AUTH & RBAC
// ==========================================
const signToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '7d' });

const publicUser = (u) => ({
  _id: u._id,
  name: u.name,
  email: u.email,
  role: u.role === 'admin' ? 'admin' : 'customer',
  avatar: u.avatar || '',
});

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  try {
    req.auth = jwt.verify(token, JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: 'Vui lòng đăng nhập' });
  }
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, async () => {
    if (req.auth.role !== 'admin') {
      return res.status(403).json({ error: 'Chỉ Admin mới có quyền thực hiện' });
    }
    const u = await User.findById(req.auth.sub).select('role');
    if (!u || u.role !== 'admin') {
      return res.status(403).json({ error: 'Chỉ Admin mới có quyền thực hiện' });
    }
    return next();
  });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isSafeAvatar = (v) => v === '' || /^https?:\/\//i.test(v) || v.startsWith('/uploads/');

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, avatar } = req.body || {};
    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ error: 'Thiếu họ tên, email hoặc mật khẩu' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    if (!EMAIL_RE.test(normalizedEmail)) return res.status(400).json({ error: 'Email không hợp lệ' });
    if (String(password).length < 6) return res.status(400).json({ error: 'Mật khẩu tối thiểu 6 ký tự' });

    const cleanAvatar = typeof avatar === 'string' ? avatar.trim() : '';
    if (!isSafeAvatar(cleanAvatar)) return res.status(400).json({ error: 'Avatar không hợp lệ' });

    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ error: 'Email đã được đăng ký' });
    }

    const created = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: await bcrypt.hash(String(password), 10),
      role: 'customer',
      avatar: cleanAvatar,
    });

    return res.status(201).json({ token: signToken(created), user: publicUser(created) });
  } catch (err) {
    console.error('Lỗi đăng ký:', err);
    return res.status(500).json({ error: 'Lỗi server khi đăng ký' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email?.trim() || !password) return res.status(400).json({ error: 'Thiếu email hoặc mật khẩu' });

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user || !(await bcrypt.compare(String(password), user.password))) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' });
    }
    return res.json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error('Lỗi đăng nhập:', err);
    return res.status(500).json({ error: 'Lỗi server khi đăng nhập' });
  }
});

async function updateAvatar(req, res) {
  try {
    const avatar = String(req.body?.avatar || '').trim();
    if (!avatar || !isSafeAvatar(avatar)) return res.status(400).json({ error: 'Avatar không hợp lệ' });
    if (req.params.id !== req.auth.sub && req.auth.role !== 'admin') {
      return res.status(403).json({ error: 'Không có quyền đổi avatar tài khoản này' });
    }
    const updated = await User.findByIdAndUpdate(req.params.id, { avatar }, { new: true });
    if (!updated) return res.status(404).json({ error: 'Không tìm thấy tài khoản' });
    return res.json(publicUser(updated));
  } catch (err) {
    console.error('Lỗi cập nhật avatar:', err);
    return res.status(500).json({ error: 'Lỗi server khi cập nhật avatar' });
  }
}
app.put('/api/users/:id/avatar', requireAuth, validId('id'), updateAvatar);
app.patch('/api/users/:id/avatar', requireAuth, validId('id'), updateAvatar);

// ==========================================
// 5. UPLOAD ẢNH
// ==========================================
app.post('/api/upload', requireAuth, upload.single('image'), async (req, res) => {
  try {
    if (req.file) {
      const url = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
      return res.json({ url, imageUrl: url });
    }
    const { base64, ext = 'jpg' } = req.body || {};
    if (!base64 || typeof base64 !== 'string') return res.status(400).json({ error: 'Thiếu dữ liệu ảnh' });

    const safeExt = String(ext).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    if (!MIME_TO_EXT[`image/${safeExt === 'jpg' ? 'jpeg' : safeExt}`]) {
      return res.status(400).json({ error: 'Định dạng ảnh không hợp lệ' });
    }

    const buffer = Buffer.from(base64.replace(/^data:image\/\w+;base64,/, ''), 'base64');
    if (!buffer.length || buffer.length > 15 * 1024 * 1024) {
      return res.status(400).json({ error: 'Ảnh rỗng hoặc vượt quá 15MB' });
    }

    const fileName = `${Date.now()}-${crypto.randomInt(1e6)}.${safeExt}`;
    await fs.promises.writeFile(path.join(uploadDir, fileName), buffer);
    const url = `${req.protocol}://${req.get('host')}/uploads/${fileName}`;
    return res.json({ url, imageUrl: url });
  } catch (err) {
    console.error('Lỗi upload ảnh:', err);
    return res.status(500).json({ error: 'Lỗi server khi upload ảnh' });
  }
});

// ==========================================
// 6. SẢN PHẨM GIÀY
// ==========================================
const SHOE_SEED_LIST = [
  {
    name: 'Nike Air Force 1 07 Triple White Auth',
    category: 'Sneaker',
    price: 2890000,
    note: 'Hàng hiệu Auth',
    description: 'Sneaker cổ thấp trắng, đệm Air êm ái.',
    image: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80',
    images: ['https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80'],
  },
  {
    name: 'Adidas Ultraboost Light Running Auth',
    category: 'Chạy bộ',
    price: 4250000,
    note: 'Chạy êm 10km',
    description: 'Đế Boost đàn hồi cao, upper thoáng khí.',
    image: 'https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=800&q=80',
    images: ['https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=800&q=80'],
  },
  {
    name: 'Jordan Zion 3 Basketball',
    category: 'Bóng rổ',
    price: 2350000,
    note: 'Bật nhảy',
    description: 'Giày bóng rổ ôm chân, bám sân tốt.',
    image: 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=800&q=80',
    images: ['https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=800&q=80'],
  },
  {
    name: 'Classic Leather Chelsea Boots',
    category: 'Boots / Da',
    price: 1380000,
    note: 'Da thật',
    description: 'Chelsea boots cổ chun, đế chống trượt.',
    image: 'https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=800&q=80',
    images: ['https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=800&q=80'],
  },
  {
    name: 'Nike Calm Slide Black',
    category: 'Dép / Slide',
    price: 690000,
    note: 'Êm chân',
    description: 'Dép đúc nguyên khối nhẹ, chống trơn.',
    image: 'https://images.unsplash.com/photo-1603487742131-4160ec999306?auto=format&fit=crop&w=800&q=80',
    images: ['https://images.unsplash.com/photo-1603487742131-4160ec999306?auto=format&fit=crop&w=800&q=80'],
  },
];

function pickProductFields(body = {}, { partial = false } = {}) {
  const out = {};
  if (body.name !== undefined || !partial) {
    const name = String(body.name || '').trim();
    if (!name) throw new Error('Vui lòng nhập tên giày');
    out.name = name.slice(0, 200);
  }
  if (body.price !== undefined || !partial) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0) throw new Error('Giá không hợp lệ');
    out.price = price;
  }
  for (const key of ['category', 'note', 'description', 'image']) {
    if (body[key] !== undefined) out[key] = String(body[key]).trim().slice(0, 2000);
  }
  if (Array.isArray(body.images)) {
    out.images = body.images.filter((u) => typeof u === 'string' && u.trim()).slice(0, 10);
  }
  return out;
}

app.get('/api/products', async (req, res) => {
  try {
    res.json(await Product.find());
  } catch (err) {
    console.error('Lỗi lấy sản phẩm:', err);
    res.status(500).json({ error: 'Lỗi server' });
  }
});

app.post('/api/products', requireAdmin, async (req, res) => {
  try {
    const created = await Product.create(pickProductFields(req.body));
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Không thêm được sản phẩm' });
  }
});

app.delete('/api/products/all', requireAdmin, async (req, res) => {
  try {
    const result = await Product.deleteMany({});
    res.json({ message: 'Đã xóa toàn bộ sản phẩm', deletedCount: result.deletedCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/products/seed-shoes', requireAdmin, async (req, res) => {
  try {
    await Product.deleteMany({});
    const inserted = await Product.insertMany(SHOE_SEED_LIST);
    res.status(201).json({ count: inserted.length, products: inserted });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/products/:id', requireAdmin, validId('id'), async (req, res) => {
  try {
    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      pickProductFields(req.body, { partial: true }),
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Không cập nhật được sản phẩm' });
  }
});

app.delete('/api/products/:id', requireAdmin, validId('id'), async (req, res) => {
  try {
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
    res.json({ message: 'Đã xóa thành công', id: deleted._id });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi server khi xóa sản phẩm' });
  }
});

// ==========================================
// 7. ĐƠN HÀNG
// ==========================================
app.get('/api/orders', requireAuth, async (req, res) => {
  try {
    const filter = req.auth.role === 'admin'
      ? (req.query.userId ? { userId: String(req.query.userId) } : {})
      : { userId: req.auth.sub };
    res.json(await Order.find(filter).sort({ createdAt: -1 }).limit(100));
  } catch (err) {
    res.status(500).json({ error: 'Lỗi server khi lấy đơn hàng' });
  }
});

app.post('/api/orders', requireAuth, async (req, res) => {
  try {
    const { items, address, voucherCode } = req.body || {};
    const cleanAddress = String(address || '').trim();
    if (!cleanAddress) return res.status(400).json({ error: 'Vui lòng nhập địa chỉ nhận hàng' });
    if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: 'Giỏ hàng trống' });

    for (const it of items) {
      if (!isId(it?.productId)) return res.status(400).json({ error: 'Sản phẩm không hợp lệ' });
      if (!SHOE_SIZES.includes(String(it.size))) return res.status(400).json({ error: `Size ${it.size} không hợp lệ` });
      const q = Number(it.quantity);
      if (!Number.isInteger(q) || q < 1 || q > 20) return res.status(400).json({ error: 'Số lượng không hợp lệ' });
    }

    const ids = [...new Set(items.map((it) => String(it.productId)))];
    const products = await Product.find({ _id: { $in: ids } }).select('name price');
    const byId = new Map(products.map((p) => [String(p._id), p]));

    const lines = items.map((it) => {
      const p = byId.get(String(it.productId));
      if (!p) throw new Error('Có sản phẩm không tồn tại');
     return {
  productId: String(p._id),
  name: p.name,
  size: String(it.size),
  price: Number(p.price) || 0,
  quantity: Number(it.quantity),
};
    });

    const subtotalAmt = lines.reduce((s, l) => s + l.price * l.quantity, 0);
    const totalQty = lines.reduce((s, l) => s + l.quantity, 0);

    let discountAmt = 0;
    let appliedCode = '';
    const code = String(voucherCode || '').trim().toUpperCase();
    if (code) {
      const activeOrderCount = await Order.countDocuments({ userId: req.auth.sub, status: { $ne: 'Đã hủy' } });
      const evalRes = evaluateVoucher(VOUCHERS.find((v) => v.code === code), subtotalAmt, activeOrderCount);
      if (!evalRes.valid) return res.status(400).json({ error: evalRes.reason });
      discountAmt = evalRes.discount;
      appliedCode = code;
    }

    const user = await User.findById(req.auth.sub).select('name');
    const summary = lines.map((l) => `${l.name} (${l.size} x${l.quantity})`).join(', ');

    const created = await Order.create({
      id: `DH${crypto.randomInt(100000, 1000000)}`,
      userId: req.auth.sub,
      userName: user?.name || req.auth.name || 'Khách hàng',
      customerName: user?.name || req.auth.name || 'Khách hàng',
      address: cleanAddress,
      items: lines,
      summary,
      totalQty,
      subtotalAmt,
      discountAmt,
      totalAmt: Math.max(0, subtotalAmt - discountAmt),
      voucherCode: appliedCode,
      status: 'Chờ xác nhận',
    });

    return res.status(201).json(created);
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Không lưu được đơn hàng' });
  }
});

app.patch('/api/orders/:id/cancel', requireAuth, validId('id'), async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng' });
    const isOwner = order.userId === req.auth.sub;
    const isAdmin = req.auth.role === 'admin';
    if (!isOwner && !isAdmin) return res.status(403).json({ error: 'Không có quyền hủy đơn' });
    if (FINAL_STATUSES.includes(order.status)) return res.status(409).json({ error: 'Đơn đã kết thúc' });
    if (!isAdmin && !CANCELABLE_BY_USER.includes(order.status)) {
      return res.status(409).json({ error: 'Không thể hủy đơn đang giao' });
    }

    order.status = 'Đã hủy';
    order.cancelReason = String(req.body?.cancelReason || 'Khách hủy đơn').trim().slice(0, 300);
    await order.save();
    return res.json(order);
  } catch (err) {
    return res.status(500).json({ error: 'Lỗi server khi hủy đơn' });
  }
});
app.patch('/api/orders/:id/status', requireAdmin, validId('id'), async (req, res) => {
  try {
    const status = String(req.body?.status || '');
    if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ error: 'Trạng thái không hợp lệ' });
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng' });
    if (FINAL_STATUSES.includes(order.status)) return res.status(409).json({ error: 'Đơn đã kết thúc' });
    order.status = status;
    await order.save();
    return res.json(order);
  } catch (err) {
    return res.status(500).json({ error: 'Lỗi server khi cập nhật trạng thái' });
  }
});
// ==========================================
// 8. ĐÁNH GIÁ & BÌNH LUẬN
// ==========================================
async function loadProductAndReview(req, res, needReview = true) {
  const product = await Product.findById(req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
    return {};
  }
  if (!needReview) return { product };
  const review = product.reviews.id(req.params.reviewId);
  if (!review) {
    res.status(404).json({ error: 'Không tìm thấy bình luận' });
    return {};
  }
  return { product, review };
}

app.post('/api/products/:id/reviews', requireAuth, validId('id'), async (req, res) => {
  try {
    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || '').trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Số sao 1-5' });
    if (!comment) return res.status(400).json({ error: 'Thiếu bình luận' });

    const { product } = await loadProductAndReview(req, res, false);
    if (!product) return;

    const user = await User.findById(req.auth.sub).select('name avatar');
    product.reviews.unshift({
      userId: req.auth.sub,
      userName: user?.name || req.auth.name || 'Khách hàng',
      userAvatar: user?.avatar || '',
      rating,
      comment: comment.slice(0, 1000),
    });
    await product.save();
    return res.status(201).json(product);
  } catch (err) {
    return res.status(500).json({ error: 'Lỗi server khi lưu đánh giá' });
  }
});

app.put('/api/products/:id/reviews/:reviewId', requireAuth, validId('id', 'reviewId'), async (req, res) => {
  try {
    const comment = String(req.body?.comment || '').trim();
    if (!comment) return res.status(400).json({ error: 'Thiếu bình luận' });
    const { product, review } = await loadProductAndReview(req, res);
    if (!review) return;
    if (review.userId !== req.auth.sub) return res.status(403).json({ error: 'Chỉ sửa được bình luận của bạn' });

    review.comment = comment.slice(0, 1000);
    const r = Number(req.body?.rating);
    if (Number.isInteger(r) && r >= 1 && r <= 5) review.rating = r;
    review.updatedAt = new Date();
    await product.save();
    return res.json(product);
  } catch (err) {
    return res.status(500).json({ error: 'Lỗi server khi sửa bình luận' });
  }
});

app.post('/api/products/:id/reviews/:reviewId/like', requireAuth, validId('id', 'reviewId'), async (req, res) => {
  try {
    const { product, review } = await loadProductAndReview(req, res);
    if (!review) return;
    const idx = review.likedBy.indexOf(req.auth.sub);
    if (idx >= 0) review.likedBy.splice(idx, 1);
    else review.likedBy.push(req.auth.sub);
    await product.save();
    return res.json(product);
  } catch (err) {
    return res.status(500).json({ error: 'Lỗi server khi thích bình luận' });
  }
});

app.post('/api/products/:id/reviews/:reviewId/report', requireAuth, validId('id', 'reviewId'), async (req, res) => {
  try {
    const { product, review } = await loadProductAndReview(req, res);
    if (!review) return;
    if (review.userId === req.auth.sub) return res.status(400).json({ error: 'Không thể tự báo cáo' });
    if (review.reports.some((rp) => rp.userId === req.auth.sub)) return res.status(409).json({ error: 'Đã báo cáo trước đó' });

    review.reports.push({
      userId: req.auth.sub,
      userName: req.auth.name || 'Người dùng',
      reason: String(req.body?.reason || 'Thông tin sai sự thật').trim().slice(0, 300),
    });
    await product.save();
    return res.json(product);
  } catch (err) {
    return res.status(500).json({ error: 'Lỗi server khi báo cáo' });
  }
});

app.delete('/api/products/:id/reviews/:reviewId', requireAdmin, validId('id', 'reviewId'), async (req, res) => {
  try {
    const { product, review } = await loadProductAndReview(req, res);
    if (!review) return;
    review.deleteOne();
    await product.save();
    return res.json(product);
  } catch (err) {
    return res.status(500).json({ error: 'Lỗi server khi xóa bình luận' });
  }
});

// ==========================================
// 9. KHỞI ĐỘNG
// ==========================================
app.use('/api', (req, res) => res.status(404).json({ error: 'Không tìm thấy API' }));

mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log('Đã kết nối MongoDB thành công!');
    if ((await Product.estimatedDocumentCount()) === 0) {
      await Product.insertMany(SHOE_SEED_LIST);
      console.log(`Đã nạp ${SHOE_SEED_LIST.length} mẫu giày`);
    }
  })
  .catch((err) => console.error('Lỗi kết nối MongoDB:', err.message));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server đang chạy tại http://localhost:${PORT}`);
});