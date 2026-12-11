// ==========================================
// 1. DANH SÁCH DỮ LIỆU MẪU CÁC LOẠI HOA
// ==========================================

const flowers = [
  // Sản phẩm 1: Hoa hồng
  {
    id: '1', // Mã định danh sản phẩm
    name: 'Hoa hồng', // Tên sản phẩm
    price: '120000', // Giá bán (VNĐ)
    note: 'Hoa tươi, màu đẹp', // Nhãn ghi chú nổi bật
    image: {
      uri: 'https://cafefcdn.com/203337114487263232/2022/8/17/photo-4-16607064322951925648792.jpg',
    }, // Ảnh đại diện chính
    description:
      'Hoa hồng nổi bật với vẻ đẹp quyến rũ và hương thơm dịu nhẹ. Đây là lựa chọn phù hợp để bày trí hoặc làm quà tặng vào các dịp lễ đặc biệt.', // Mô tả chi tiết
    gallery: [
      // Danh sách các ảnh phụ xem thêm trong gallery
      {
        uri: 'https://img2.thuthuatphanmem.vn/uploads/2019/03/09/bo-hoa-hong_114633772.jpg',
      },
      {
        uri: 'https://cdn.tgdd.vn/Files/2022/08/12/1455652/hoa-hong-phan-y-nghia-cach-trong-va-cach-cham-soc-chi-tiet-202208120828249307.jpg',
      },
      {
        uri: 'https://i.pinimg.com/736x/01/37/06/0137063af184e827b25660950f5514da.jpg',
      },
    ],
  },

  // Sản phẩm 2: Hoa hướng dương
  {
    id: '2',
    name: 'Hoa hướng dương',
    price: '100000',
    note: 'Tươi sáng, năng lượng',
    image: {
      uri: 'https://images.unsplash.com/photo-1597848212624-a19eb35e2651?w=900',
    },
    description:
      'Hoa hướng dương mang lại nguồn năng lượng tích cực, luôn hướng về phía mặt trời. Biểu tượng của niềm tin và sự hy vọng.',
    gallery: [
      {
        uri: 'https://tse1.mm.bing.net/th/id/OIP.jDrDbYuliLcnYc3lugwbZwHaFX?r=0&rs=1&pid=ImgDetMain&o=7&rm=3',
      },
      {
        uri: 'https://png.pngtree.com/thumb_back/fh260/background/20231221/pngtree-photography-of-the-open-sunflower-meadow-in-the-park-on-a-photo-image_15556098.png',
      },
      {
        uri: 'https://tse3.mm.bing.net/th/id/OIP.Ko9uc7jbyQt0R2RFbI5b8QHaEo?r=0&rs=1&pid=ImgDetMain&o=7&rm=3',
      },
      {
        uri: 'https://i.pinimg.com/736x/36/b6/11/36b6117713281b366d9e5cad34f6cd24.jpg',
      },
    ],
  },

  // Sản phẩm 3: Hoa Tulip
  {
    id: '3',
    name: 'Hoa Tulip',
    price: '150000',
    note: 'Thanh lịch, sang trọng',
    image: {
      uri: 'https://images.unsplash.com/photo-1520763185298-1b434c919102?w=900',
    },
    description:
      'Hoa tulip mang vẻ đẹp kiêu sa, thanh lịch và tràn đầy sức sống mùa xuân, rất thích hợp để trang trí bàn làm việc.',
    gallery: [
      {
        uri: 'https://tse2.mm.bing.net/th/id/OIP.yF3fBbb0igsigd07u_I5aAHaEo?r=0&rs=1&pid=ImgDetMain&o=7&rm=3',
      },
      {
        uri: 'https://images.unsplash.com/photo-1525310072745-f49212b5ac6d?w=900',
      },
      {
        uri: 'https://tse3.mm.bing.net/th/id/OIP.fFKgJNr_7R706wItjV4QBgHaEw?r=0&rs=1&pid=ImgDetMain&o=7&rm=3 ',
      },
    ],
  },

  // Sản phẩm 4: Hoa Cẩm Tú Cầu
  {
    id: '4',
    name: 'Hoa Cẩm Tú Cầu',
    price: '130000',
    note: 'Ngọt ngào, tinh tế',
    image: {
      uri: 'https://th.bing.com/th/id/OIP.fJqQuDI0TJdmiDhI9fSjgwHaEP?r=0&o=7rm=3&rs=1&pid=ImgDetMain&o=7&rm=3',
    },
    description:
      'Hoa cẩm tú cầu đại diện cho lòng biết ơn và cảm xúc chân thành từ đáy lòng.',
    gallery: [
      {
        uri: 'https://thuthuatnhanh.com/wp-content/uploads/2020/05/hoa-cam-tu-cau.jpg',
      },
      {
        uri: 'https://tse4.mm.bing.net/th/id/OIP.H0GumqF7q8jjrKxbfM372wHaE8?r=0&w=1170&h=780&rs=1&pid=ImgDetMain&o=7&rm=3',
      },
    ],
  },

  // Sản phẩm 5: Hoa Lan
  {
    id: '5',
    name: 'Hoa Lan',
    price: '250000',
    note: 'Quý phái, đài cát',
    image: {
      uri: 'https://images.unsplash.com/photo-1527061011665-3652c757a4d4?w=900',
    },
    description:
      'Hoa lan mang vẻ đẹp sang trọng, quý phái, tượng trưng cho sự giàu có và thịnh vượng.',
    gallery: [
      {
        uri: 'https://images.unsplash.com/photo-1527061011665-3652c757a4d4?w=900',
      },
      {
        uri: 'https://images.unsplash.com/photo-1520763185298-1b434c919102?w=900',
      },
    ],
  },

  // Sản phẩm 6: Hoa Baby
  {
    id: '6',
    name: 'Hoa Baby',
    price: '90000',
    note: 'Nhỏ nhắn, dễ thương',
    image: {
      uri: 'https://images.unsplash.com/photo-1516205651411-aef33a44f7c2?w=900',
    },
    description:
      'Những bông hoa baby nhỏ tinh khôi như những vì sao nhỏ, tượng trưng cho tình yêu thuần khiết và trong sáng.',
    gallery: [
      {
        uri: 'https://images.unsplash.com/photo-1516205651411-aef33a44f7c2?w=900',
      },
      {
        uri: 'https://images.unsplash.com/photo-1526047932273-341f2a7631f9?w=900',
      },
      {
        uri: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=900',
      },
    ],
  },
];


// ==========================================
// 2. XUẤT DỮ LIỆU ĐỂ CÁC FILE KHÁC SỬ DỤNG
// ==========================================

export default flowers;