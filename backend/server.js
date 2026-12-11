// ==========================================
// 1. NẠP THƯ VIỆN & KHỞI TẠO SERVER EXPRESS
// ==========================================
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000; // Cổng chạy của server backend


// ==========================================
// 2. CẤU HÌNH THƯ MỤC UPLOAD ẢNH (MULTER)
// ==========================================

// Tạo thư mục "uploads" nếu chưa tồn tại
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Cấu hình lưu file ảnh vào thư mục uploads và đặt tên không bị trùng
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    cb(null, uniqueName);
  },
});

// Giới hạn dung lượng file ảnh tối đa 15MB
const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 },
});


// ==========================================
// 3. MIDDLEWARE & KẾT NỐI MONGODB ATLAS
// ==========================================

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Cho phép truy cập trực tiếp ảnh trong thư mục /uploads qua URL
app.use('/uploads', express.static(uploadDir));

// Chuỗi kết nối MongoDB Atlas
const MONGO_URI =
  'mongodb+srv://hheeheha_db_user:BbKIBRWIRjTEMTiN@cluster0.j3rremb.mongodb.net/shop_db?retryWrites=true&w=majority';

// Kết nối tới MongoDB
mongoose
  .connect(MONGO_URI)
  .then(() => console.log('Đã kết nối MongoDB thành công!'))
  .catch((err) => console.error('Lỗi kết nối MongoDB:', err));


// ==========================================
// 4. SCHEMA & API NGƯỜI DÙNG (USER AUTH)
// ==========================================

// Schema người dùng: họ tên, email, mật khẩu đã băm, quyền admin/customer, avatar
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

// API đăng ký tài khoản mới
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role, avatar } = req.body || {};

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Mật khẩu phải ít nhất 6 ký tự' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: 'Email này đã được đăng ký' });
    }

    const safeRole = role === 'admin' ? 'admin' : 'customer';
    const hashedPassword = await bcrypt.hash(String(password), 10);

    const createdUser = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: safeRole,
      avatar: typeof avatar === 'string' ? avatar.trim() : '',
    });

    return res.status(201).json({
      _id: createdUser._id,
      name: createdUser.name,
      email: createdUser.email,
      role: createdUser.role,
      avatar: createdUser.avatar || '',
    });
  } catch (err) {
    console.error('Lỗi đăng ký:', err);
    return res.status(500).json({ error: 'Lỗi server khi đăng ký tài khoản' });
  }
});

// API đăng nhập tài khoản
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Vui lòng nhập email và mật khẩu' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' });
    }

    const isMatch = await bcrypt.compare(String(password), user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' });
    }

    const normalizedRole = user.role === 'admin' ? 'admin' : 'customer';

    return res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: normalizedRole,
      avatar: user.avatar || '',
    });
  } catch (err) {
    console.error('Lỗi đăng nhập:', err);
    return res.status(500).json({ error: 'Lỗi server khi đăng nhập' });
  }
});

// API cập nhật ảnh đại diện (avatar) theo ID người dùng
app.put('/api/users/:id/avatar', async (req, res) => {
  try {
    const { avatar } = req.body || {};

    if (!avatar || typeof avatar !== 'string') {
      return res.status(400).json({ error: 'Thiếu đường dẫn ảnh avatar' });
    }

    const updated = await User.findByIdAndUpdate(
      req.params.id,
      { avatar: avatar.trim() },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ error: 'Không tìm thấy tài khoản' });
    }

    return res.json({
      _id: updated._id,
      name: updated.name,
      email: updated.email,
      role: updated.role === 'admin' ? 'admin' : 'customer',
      avatar: updated.avatar || '',
    });
  } catch (err) {
    console.error('Lỗi cập nhật avatar:', err);
    return res.status(500).json({ error: 'Lỗi server khi cập nhật avatar' });
  }
});


// ==========================================
// 5. SCHEMA SẢN PHẨM, ĐÁNH GIÁ & BÁO CÁO
// ==========================================

// Schema lưu lượt báo cáo bình luận sai sự thật
const ReportSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  userName: { type: String, default: 'Người dùng' },
  reason: { type: String, default: 'Thông tin sai sự thật' },
  createdAt: { type: Date, default: Date.now },
});

// Schema đánh giá sao (1-5) và bình luận của sản phẩm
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

// Schema sản phẩm giày
const ProductSchema = new mongoose.Schema(
  {
    name: String,
    price: Number,
    category: String,
    note: String,
    description: String,
    image: String,
    gallery: [{ uri: String }],
    reviews: { type: [ReviewSchema], default: [] },
  },
  { collection: 'products' }
);

const Product = mongoose.model('Product', ProductSchema);


// ==========================================
// 6. DỮ LIỆU MẪU ĐỂ SEED SẢN PHẨM GIÀY
// ==========================================

const SHOE_SEED_LIST = [
  {
    name: 'Giày Thể Thao Vải Thoáng Khí Basic',
    category: 'Chạy bộ',
    price: 165000,
    note: 'Giá rẻ sinh viên',
    description: 'Thân giày lưới thoáng khí, đế phylon nhẹ chân, phù hợp đi bộ, tập thể dục và đi học hằng ngày.',
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80',
    gallery: [
      { uri: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80' },
    ],
    reviews: [],
  },
  {
    name: 'Sneaker Cổ Thấp Trắng Đen Streetwear',
    category: 'Sneaker',
    price: 245000,
    note: 'Bán chạy',
    description: 'Form sneaker trẻ trung dễ phối quần jean, jogger hoặc short; đế cao su bám đường ổn định.',
    image: 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=800&q=80',
    gallery: [
      { uri: 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?auto=format&fit=crop&w=800&q=80' },
    ],
    reviews: [],
  },
  {
    name: 'Sandal Quai Ngang Đế Dày Chống Trượt',
    category: 'Sandal',
    price: 135000,
    note: 'Siêu nhẹ',
    description: 'Quai bản to êm chân không gây cọ rát, đế chống trơn trượt tốt khi đi mưa hoặc dạo phố.',
    image: 'https://images.unsplash.com/photo-1603487742131-4160ec999306?auto=format&fit=crop&w=800&q=80',
    gallery: [
      { uri: 'https://images.unsplash.com/photo-1603487742131-4160ec999306?auto=format&fit=crop&w=800&q=80' },
    ],
    reviews: [],
  },
  {
    name: 'Sneaker Canvas Cổ Thấp Năng Động',
    category: 'Sneaker',
    price: 195000,
    note: 'Giá tốt',
    description: 'Chất vải canvas dày dặn, mũi giày bọc cao su chắc chắn, dễ vệ sinh và bền bỉ theo thời gian.',
    image: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80',
    gallery: [
      { uri: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=800&q=80' },
    ],
    reviews: [],
  },
  {
    name: 'Giày Lười Da PU Mềm Đi Làm',
    category: 'Giày da',
    price: 320000,
    note: 'Lịch sự',
    description: 'Kiểu dáng slip-on xỏ chân nhanh, lót trong êm ái, hợp mặc đi làm, đi họp hoặc dự tiệc nhẹ.',
    image: 'https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?auto=format&fit=crop&w=800&q=80',
    gallery: [
      { uri: 'https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?auto=format&fit=crop&w=800&q=80' },
    ],
    reviews: [],
  },
  {
    name: 'Nike Air Force 1 07 Triple White Auth',
    category: 'Sneaker',
    price: 2890000,
    note: 'Hàng hiệu Auth',
    description: 'Phiên bản Nike Air Force 1 kinh điển toàn trắng, da mịn cao cấp, đệm Air êm ái chuẩn auth fullbox.',
    image: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80',
    gallery: [
      { uri: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80' },
    ],
    reviews: [],
  },
  {
    name: 'Adidas Ultraboost Light Running Auth',
    category: 'Chạy bộ',
    price: 4250000,
    note: 'Hàng hiệu Auth',
    description: 'Đế Boost thế hệ nhẹ đàn hồi cao, upper Primeknit ôm chân, tối ưu cho chạy bộ đường dài và tập luyện.',
    image: 'https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=800&q=80',
    gallery: [
      { uri: 'https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=800&q=80' },
    ],
    reviews: [],
  },
  {
    name: 'New Balance 530 White Silver Auth',
    category: 'Sneaker',
    price: 2650000,
    note: 'Hàng hiệu Auth',
    description: 'Thiết kế retro running phối lưới bạc sang trọng, đệm ABZORB êm chân, cực hot cho cả nam và nữ.',
    image: 'https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=800&q=80',
    gallery: [
      { uri: 'https://images.unsplash.com/photo-1539185441755-769473a23570?auto=format&fit=crop&w=800&q=80' },
    ],
    reviews: [],
  },
  {
    name: 'Nike Dunk Low Retro Panda Auth',
    category: 'Sneaker',
    price: 3150000,
    note: 'Hàng hiệu Auth',
    description: 'Phối màu trắng đen biểu tượng dễ phối mọi outfit, cổ giày thấp linh hoạt, hàng chính hãng nguyên hộp.',
    image: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80',
    gallery: [
      { uri: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=80' },
    ],
    reviews: [],
  },
  {
    name: 'Giày Tây Oxford Da Bò Cao Cấp',
    category: 'Giày da',
    price: 2150000,
    note: 'Cao cấp',
    description: 'Chế tác từ da bò thật bóng đẹp, đường may tỉ mỉ, đế cao su chống trượt sang trọng cho công sở và sự kiện.',
    image: 'https://images.unsplash.com/photo-1449505278894-297fdb3edbc1?auto=format&fit=crop&w=800&q=80',
    gallery: [
      { uri: 'https://images.unsplash.com/photo-1449505278894-297fdb3edbc1?auto=format&fit=crop&w=800&q=80' },
    ],
    reviews: [],
  },
];


// ==========================================
// 7. API UPLOAD ẢNH & QUẢN LÝ SẢN PHẨM
// ==========================================

// API upload ảnh từ file hoặc chuỗi base64, trả về đường dẫn URL ảnh
app.post('/api/upload', upload.single('image'), (req, res) => {
  try {
    if (req.file) {
      const imageUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
      return res.json({ url: imageUrl });
    }

    const { base64, ext = 'jpg' } = req.body || {};
    if (!base64 || typeof base64 !== 'string') {
      return res.status(400).json({ error: 'Không nhận được dữ liệu ảnh' });
    }

    const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, '');
    const safeExt = String(ext).replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'jpg';
    const fileName = `${Date.now()}-${Math.round(Math.random() * 1e6)}.${safeExt}`;
    const filePath = path.join(uploadDir, fileName);

    fs.writeFileSync(filePath, Buffer.from(cleanBase64, 'base64'));

    const imageUrl = `${req.protocol}://${req.get('host')}/uploads/${fileName}`;
    return res.json({ url: imageUrl });
  } catch (err) {
    console.error('Lỗi upload ảnh:', err);
    return res.status(500).json({ error: 'Lỗi server khi upload ảnh' });
  }
});

// API xóa toàn bộ sản phẩm
app.delete('/api/products/all', async (req, res) => {
  try {
    const result = await Product.deleteMany({});
    res.json({ message: 'Đã xóa sạch sản phẩm cũ', deletedCount: result.deletedCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// API xóa dữ liệu cũ và nạp lại 10 mẫu giày
app.post('/api/products/seed-shoes', async (req, res) => {
  try {
    await Product.deleteMany({});
    const inserted = await Product.insertMany(SHOE_SEED_LIST);
    res.status(201).json({
      message: 'Đã xóa dữ liệu cũ và nạp danh sách giày thành công',
      count: inserted.length,
      products: inserted,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// API lấy danh sách tất cả sản phẩm giày
app.get('/api/products', async (req, res) => {
  try {
    const items = await Product.find();
    res.json(items);
  } catch (err) {
    console.error('Lỗi lấy dữ liệu:', err);
    res.status(500).json({ error: 'Lỗi server khi lấy danh sách sản phẩm' });
  }
});

// API thêm một sản phẩm giày mới
app.post('/api/products', async (req, res) => {
  try {
    const created = await Product.create(req.body);
    res.status(201).json(created);
  } catch (err) {
    console.error('Lỗi thêm sản phẩm:', err);
    res.status(400).json({ error: err.message || 'Không thêm được sản phẩm' });
  }
});


// ==========================================
// 8. API ĐÁNH GIÁ, SỬA, LIKE & BÁO CÁO BÌNH LUẬN
// ==========================================

// API gửi đánh giá sao và bình luận cho sản phẩm
app.post('/api/products/:id/reviews', async (req, res) => {
  try {
    const { userId, userName, userAvatar, rating, comment } = req.body || {};
    const numRating = Number(rating);

    if (!numRating || numRating < 1 || numRating > 5) {
      return res.status(400).json({ error: 'Vui lòng chọn số sao từ 1 đến 5' });
    }

    if (!comment || !String(comment).trim()) {
      return res.status(400).json({ error: 'Vui lòng nhập nội dung bình luận' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
    }

    product.reviews.unshift({
      userId: String(userId || ''),
      userName: String(userName || 'Khách hàng').trim(),
      userAvatar: typeof userAvatar === 'string' ? userAvatar.trim() : '',
      rating: numRating,
      comment: String(comment).trim(),
      likedBy: [],
      reports: [],
      createdAt: new Date(),
    });

    await product.save();
    return res.status(201).json(product);
  } catch (err) {
    console.error('Lỗi gửi đánh giá:', err);
    return res.status(500).json({ error: 'Lỗi server khi lưu đánh giá' });
  }
});

// API sửa bình luận (chỉ chính chủ có userId trùng mới sửa được)
app.put('/api/products/:id/reviews/:reviewId', async (req, res) => {
  try {
    const { userId, comment, rating } = req.body || {};

    if (!userId) {
      return res.status(401).json({ error: 'Thiếu thông tin tài khoản' });
    }

    if (!comment || !String(comment).trim()) {
      return res.status(400).json({ error: 'Nội dung bình luận không được để trống' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
    }

    const review = product.reviews.id(req.params.reviewId);
    if (!review) {
      return res.status(404).json({ error: 'Không tìm thấy bình luận' });
    }

    if (!review.userId || String(review.userId) !== String(userId)) {
      return res.status(403).json({
        error: 'Bạn chỉ có thể sửa bình luận của chính mình',
      });
    }

    review.comment = String(comment).trim();
    if (rating !== undefined) {
      const r = Number(rating);
      if (r >= 1 && r <= 5) {
        review.rating = r;
      }
    }
    review.updatedAt = new Date();

    await product.save();
    return res.json(product);
  } catch (err) {
    console.error('Lỗi sửa bình luận:', err);
    return res.status(500).json({ error: 'Lỗi server khi sửa bình luận' });
  }
});

// API thích hoặc bỏ thích bình luận
app.post('/api/products/:id/reviews/:reviewId/like', async (req, res) => {
  try {
    const { userId } = req.body || {};

    if (!userId) {
      return res.status(401).json({ error: 'Vui lòng đăng nhập để thích bình luận' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
    }

    const review = product.reviews.id(req.params.reviewId);
    if (!review) {
      return res.status(404).json({ error: 'Không tìm thấy bình luận' });
    }

    const uid = String(userId);
    const list = Array.isArray(review.likedBy) ? review.likedBy : [];
    const idx = list.indexOf(uid);
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.push(uid);
    }
    review.likedBy = list;

    await product.save();
    return res.json(product);
  } catch (err) {
    console.error('Lỗi thích bình luận:', err);
    return res.status(500).json({ error: 'Lỗi server khi thích bình luận' });
  }
});

// API báo cáo bình luận sai sự thật
app.post('/api/products/:id/reviews/:reviewId/report', async (req, res) => {
  try {
    const { userId, userName, reason } = req.body || {};

    if (!userId) {
      return res.status(401).json({ error: 'Vui lòng đăng nhập để báo cáo bình luận' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
    }

    const review = product.reviews.id(req.params.reviewId);
    if (!review) {
      return res.status(404).json({ error: 'Không tìm thấy bình luận' });
    }

    if (review.userId && String(review.userId) === String(userId)) {
      return res.status(400).json({ error: 'Bạn không thể tự báo cáo bình luận của chính mình' });
    }

    const reports = Array.isArray(review.reports) ? review.reports : [];
    const alreadyReported = reports.some((rp) => String(rp.userId) === String(userId));
    if (alreadyReported) {
      return res.status(409).json({ error: 'Bạn đã báo cáo bình luận này trước đó rồi' });
    }

    reports.push({
      userId: String(userId),
      userName: String(userName || 'Người dùng').trim(),
      reason: String(reason || 'Thông tin sai sự thật').trim(),
      createdAt: new Date(),
    });
    review.reports = reports;

    await product.save();
    return res.json(product);
  } catch (err) {
    console.error('Lỗi báo cáo bình luận:', err);
    return res.status(500).json({ error: 'Lỗi server khi gửi báo cáo' });
  }
});

// API xóa bình luận vi phạm (chỉ tài khoản role === 'admin' mới được xóa)
app.delete('/api/products/:id/reviews/:reviewId', async (req, res) => {
  try {
    const { userId } = req.body || {};

    if (!userId) {
      return res.status(401).json({ error: 'Thiếu thông tin tài khoản' });
    }

    const adminUser = await User.findById(userId);
    if (!adminUser || adminUser.role !== 'admin') {
      return res.status(403).json({ error: 'Chỉ Admin mới có quyền xóa bình luận vi phạm' });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
    }

    const review = product.reviews.id(req.params.reviewId);
    if (!review) {
      return res.status(404).json({ error: 'Không tìm thấy bình luận' });
    }

    review.deleteOne();
    await product.save();
    return res.json(product);
  } catch (err) {
    console.error('Lỗi xóa bình luận:', err);
    return res.status(500).json({ error: 'Lỗi server khi xóa bình luận' });
  }
});


// ==========================================
// 9. API SỬA / XÓA SẢN PHẨM & KHỞI ĐỘNG SERVER
// ==========================================

// API cập nhật thông tin sản phẩm theo ID
app.put('/api/products/:id', async (req, res) => {
  try {
    const updated = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
    }

    res.json(updated);
  } catch (err) {
    console.error('Lỗi cập nhật sản phẩm:', err);
    res.status(400).json({ error: err.message || 'Không cập nhật được sản phẩm' });
  }
});

// API xóa sản phẩm theo ID
app.delete('/api/products/:id', async (req, res) => {
  try {
    const deleted = await Product.findByIdAndDelete(req.params.id);

    if (!deleted) {
      return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
    }

    res.json({ message: 'Đã xóa thành công', id: deleted._id });
  } catch (err) {
    console.error('Lỗi xóa sản phẩm:', err);
    res.status(500).json({ error: 'Lỗi server khi xóa sản phẩm' });
  }
});

// Khởi động server lắng nghe ở cổng PORT
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server đang chạy tại http://localhost:${PORT}`);
});


