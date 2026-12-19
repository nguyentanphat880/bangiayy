# KICKLAB – Ứng dụng bán giày

Đồ án xây dựng ứng dụng bán giày trên điện thoại. Khách xem giày, chọn size, thêm vào giỏ, dùng mã giảm giá và đặt hàng. Admin quản lý giày và cập nhật trạng thái đơn.

**Nhóm thực hiện:** Nguyễn Trung Tiến, Nguyễn Tấn Phát, Âu Nguyên Khang

## Công nghệ

- Giao diện: React Native (Expo)
- Máy chủ: Node.js, Express
- Cơ sở dữ liệu: MongoDB (Mongoose)
- Đăng nhập: JWT, mật khẩu mã hóa bằng bcrypt

## Chức năng

**Khách hàng**
- Xem, tìm kiếm, lọc theo nhóm và khoảng giá, sắp xếp theo giá
- Chọn size (36–44) và số lượng, xem bảng size
- Giỏ hàng, mã giảm giá, nhập địa chỉ nhận hàng
- Đăng ký, đăng nhập, xem đơn hàng, hủy đơn
- Đánh giá, thích và báo cáo bình luận

**Admin**
- Thêm, sửa, xóa giày (có tải ảnh)
- Xem đơn của mọi khách, đổi trạng thái đơn, hủy đơn
- Xóa bình luận vi phạm

## Cấu trúc thư mục

```
backend/   máy chủ Node.js + Express (server.js)
phat/      ứng dụng Expo (src/app/index.jsx)
```

## Cách chạy

### 1. Máy chủ

Tạo file `backend/.env`:

```
MONGO_URI=chuoi_ket_noi_mongodb
JWT_SECRET=chuoi_bi_mat_bat_ky
PORT=3000
```

Cài thư viện và chạy:

```bash
npm install
node backend/server.js
```

Lần chạy đầu, nếu chưa có sản phẩm nào, máy chủ tự thêm danh sách giày mẫu.

### 2. Ứng dụng

Tạo file `phat/.env` (đổi địa chỉ IP thành IP máy đang chạy máy chủ):

```
EXPO_PUBLIC_API_URL=http://192.168.1.17:3000
```

Cài thư viện và chạy:

```bash
cd phat
npm install
npx expo start
```

Mở bằng Expo Go trên điện thoại (điện thoại và máy tính dùng chung một mạng).

## Tài khoản admin

Tài khoản đăng ký trong ứng dụng luôn là khách. Để tạo admin, đăng ký một tài khoản rồi đổi trường `role` của tài khoản đó thành `admin` trong collection `users` của MongoDB.

## Mã giảm giá

| Mã | Giảm | Điều kiện |
|---|---|---|
| FREESHIP30 | 30.000đ | Đơn từ 300.000đ |
| GIAY50K | 50.000đ | Đơn từ 500.000đ |
| SNEAKER10 | 10% (tối đa 200.000đ) | Đơn từ 800.000đ |
| VIP150K | 150.000đ | Đơn từ 1.200.000đ, đã có 2 đơn |
| DON3GIAM200 | 200.000đ | Đơn từ 1.500.000đ, đã có 3 đơn |

## Giới hạn hiện tại

- Chưa có thanh toán online và chưa quản lý tồn kho theo size
- Danh sách đơn chỉ tải khi đăng nhập
- Giỏ hàng chỉ lưu trong ứng dụng
