// Keyword pairs for Spy game
// Each pair has 2 similar words where citizens get one, spy gets the other

export const keywordPairs = [
  { citizen: 'Sữa Tươi', spy: 'Sữa Chua' },
  { citizen: 'Bàn Chải Đánh Răng', spy: 'Bàn Chải Quần Áo' },
  { citizen: 'Mì Tôm', spy: 'Phở Ăn Liền' },
  { citizen: 'Cây Tre', spy: 'Cây Trúc' },
  { citizen: 'Trái Đất', spy: 'Mặt Trăng' },
  { citizen: 'Thịt Bò', spy: 'Thịt Trâu' },
  { citizen: 'Cà Phê', spy: 'Trà Sữa' },
  { citizen: 'Xe Máy', spy: 'Xe Đạp' },
  { citizen: 'Bơi', spy: 'Lặn' },
  { citizen: 'Tủ Lạnh', spy: 'Tủ Đông' },
  { citizen: 'Chuột', spy: 'Hamster' },
  { citizen: 'Kính Mắt', spy: 'Kính Râm' },
  { citizen: 'Máy Bay', spy: 'Trực Thăng' },
  { citizen: 'Sông', spy: 'Hồ' },
  { citizen: 'Bánh Mì', spy: 'Bánh Bao' },
  { citizen: 'Áo Khoác', spy: 'Áo Gió' },
  { citizen: 'Gà', spy: 'Vịt' },
  { citizen: 'Giáo Viên', spy: 'Giảng Viên' },
  { citizen: 'Phim Chiếu Rạp', spy: 'Phim Truyền Hình' },
  { citizen: 'Táo', spy: 'Lê' },
  { citizen: 'Sư Tử', spy: 'Hổ' },
  { citizen: 'Bút Chì', spy: 'Bút Máy' },
  { citizen: 'Cầu Lông', spy: 'Cầu Mây' },
  { citizen: 'Bánh Pizza', spy: 'Bánh Tráng Nướng' },
  { citizen: 'Nhà Hàng', spy: 'Quán Ăn' },
  { citizen: 'Hồ Bơi', spy: 'Bể Bơi' },
  { citizen: 'Đàn Piano', spy: 'Đàn Organ' },
  { citizen: 'Nước Ngọt', spy: 'Nước Tăng Lực' },
  { citizen: 'Mèo', spy: 'Chó' },
  { citizen: 'Bóng Đá', spy: 'Bóng Rổ' },
  { citizen: 'Truyện Tranh', spy: 'Tiểu Thuyết' },
  { citizen: 'Siêu Thị', spy: 'Chợ Truyền Thống' },
  { citizen: 'Điện Thoại', spy: 'Máy Tính Bảng' },
  { citizen: 'Mùa Hè', spy: 'Mùa Thu' },
  { citizen: 'Sao Hỏa', spy: 'Sao Kim' },
];

export function getRandomKeywordPair() {
  return keywordPairs[Math.floor(Math.random() * keywordPairs.length)];
}

