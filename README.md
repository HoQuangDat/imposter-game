# 🎮 Real-time Multiplayer Game - Gián Điệp (Từ Khóa)

Ứng dụng game multiplayer real-time với Socket.IO, ReactJS, MUI và Tailwind CSS.

---

## ⚡ KHỞI ĐỘNG NHANH

### Bước 1: Cài đặt
```bash
npm install
```

### Bước 2: Chạy
```bash
npm run dev
```

### Bước 3: Truy cập
- **Admin (Máy tính)**: `http://192.168.1.X:5173` (dùng IP WiFi, KHÔNG phải localhost!)
- **Mobile**: Quét QR code hoặc vào link

> ⚠️ **QUAN TRỌNG**: Tất cả thiết bị phải cùng WiFi

---

## 🎯 CÁCH CHƠI

### 🎲 **Luật chơi:**

**Vai trò:**
- 👤 **Dân làng**: Nhận 1 từ khóa (vd: "Mì Tôm")
- 🕵️ **Gián điệp**: Nhận từ khóa tương tự nhưng khác (vd: "Phở Ăn Liền")

**Số lượng gián điệp:**
- **2 người**: 1 gián điệp
- **3-5 người**: 1-2 gián điệp (random)
- **6-8+ người**: 2 gián điệp

**Mục tiêu:**
- **Dân làng**: Mô tả từ khóa để nhận diện nhau, tìm ra gián điệp
- **Gián điệp**: Nghe và đoán từ khóa dân làng, giả vờ biết

---

### 📋 **Flow chơi (Offline Mode):**

#### **1. Setup (Admin):**
```
1. Admin: Chọn "Offline Mode"
2. Chọn game "Gián Điệp"
3. Players quét QR code để join
4. Admin nhấn "Bắt đầu game"
5. → Chuyển sang Admin Control Panel
```

#### **2. Chọn vai trò & từ khóa (Admin):**
```
1. Chọn "Tự động" (random) hoặc "Chọn thủ công"
2. Click "Gợi ý 💡" → Chọn cặp từ khóa (vd: Sữa Tươi vs Sữa Chua)
   Hoặc tự nhập 2 từ khóa
3. Nhấn "Gửi vai trò cho người chơi"
4. → Players nhận vai trò + từ khóa
```

#### **3. Waiting Phase (Quản trò điều khiển):**
```
Admin thấy:
- God View: Vai trò + từ khóa của mọi người
- Nút "Bắt đầu thảo luận"

Quản trò (offline):
- Cho từng người lần lượt mô tả từ khóa
- Không được nói trực tiếp từ khóa
- Sau người cuối → Admin nhấn "Bắt đầu thảo luận"
```

#### **4. Discussion Phase (2 phút):**
```
Admin:
- Timer đếm ngược từ 2:00
- Có thể nhấn "Bỏ qua" để vote sớm
- Xem God View

Players:
- Thấy timer trên màn hình
- Chat thảo luận
- Vote button DISABLED
```

#### **5. Voting Phase:**
```
Admin:
- Xem ai đã vote
- Counter real-time

Players:
- Vote button ENABLED
- Click → Chọn người nghi ngờ (không phải bản thân, không phải người đã loại)
- Hiển thị: "Đã vote: X/Y người"
```

#### **6. Result:**
```
Người bị vote nhiều nhất → Loại

Nếu chưa thắng:
- Round mới (về Discussion Phase)
- Người bị loại → Spectator mode (chỉ xem)

Nếu thắng:
- Hiển thị kết quả cuối cùng
- Team thắng
```

---

### 🏆 **Điều kiện thắng:**

**Với 2-5 người:**
- **Dân làng thắng**: Loại hết gián điệp
- **Gián điệp thắng**: Loại được 3 dân làng

**Với 6-8+ người:**
- **Dân làng thắng**: Loại hết 2 gián điệp
- **Gián điệp thắng**: Số gián điệp ≥ số dân làng

---

### 💡 **Mẹo chơi:**

**Dân làng:**
- Mô tả từ khóa gián tiếp (vd: "Mì Tôm" → "Món ăn liền phổ biến màu vàng")
- Quan sát ai mô tả khác biệt
- Đặt câu hỏi bẫy

**Gián điệp:**
- Lắng nghe kỹ mô tả của người khác
- Mô tả chung chung, an toàn
- Tìm điểm chung giữa 2 từ khóa

---

### 📝 **Ví dụ cặp từ khóa:**

| Dân làng | Gián điệp |
|----------|-----------|
| Sữa Tươi | Sữa Chua |
| Mì Tôm | Phở Ăn Liền |
| Bàn Chải Đánh Răng | Bàn Chải Quần Áo |
| Cây Tre | Cây Trúc |
| Xe Máy | Xe Đạp |
| Cà Phê | Trà Sữa |
| Gà | Vịt |
| Táo | Lê |

*(35 cặp có sẵn trong hệ thống)*

---

## 🛠️ Tech Stack

- **Frontend**: React 18, Material-UI 5, Tailwind CSS 3, React Router 6
- **Backend**: Node.js, Express, Socket.IO 4
- **Build Tool**: Vite 5
- **QR Code**: qrcode.react

---

## 📂 Cấu trúc

```
Minigame/
├── server/
│   ├── index.js          # Socket.IO server
│   └── keywords.js       # Danh sách từ khóa
├── src/
│   ├── components/
│   │   ├── Admin.jsx         # Trang chọn mode + game
│   │   ├── AdminControl.jsx  # Admin điều khiển game
│   │   ├── Host.jsx          # Join page (QR + tên)
│   │   ├── Game.jsx          # Game page (chat + vote)
│   │   └── ErrorBoundary.jsx
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── package.json
└── README.md
```

---

## 🌐 Network Setup

### Tìm địa chỉ IP:

**Windows:**
```bash
ipconfig
# Tìm "IPv4 Address": 192.168.x.x
```

**Mac/Linux:**
```bash
ifconfig | grep "inet "
```

### Quan trọng:

1. **Admin PHẢI mở bằng IP**, không phải localhost:
   - ❌ `http://localhost:5173`
   - ✅ `http://192.168.1.7:5173`

2. **Lý do**: QR code sẽ dùng IP đó, điện thoại mới join được

3. **Tất cả thiết bị cùng WiFi**

---

## 🐛 Troubleshooting

### ❌ Server không kết nối

```bash
# Kiểm tra port
netstat -ano | findstr :3001  # Windows
lsof -i :3001                 # Mac/Linux

# Restart server
Ctrl+C
npm run dev
```

### ❌ Mobile không vào được

1. Kiểm tra cùng WiFi
2. Tắt VPN/Firewall
3. Dùng IP thay vì localhost
4. Thử copy link thủ công

### ❌ QR Code không quét được

1. Tăng độ sáng màn hình
2. Copy link thủ công
3. Gửi link qua chat

### ❌ Không thấy vai trò/từ khóa

1. Restart server (`Ctrl+C` → `npm run dev`)
2. Clear localStorage (F12 → Application → Clear)
3. Tạo phòng mới
4. Check Console (F12) xem lỗi

### ❌ "Không có quyền" khi admin gửi vai trò

1. Đảm bảo admin không refresh trang sau khi tạo phòng
2. Dùng 1 tab duy nhất cho admin
3. Restart server và tạo phòng mới

---

## 🎮 Tính năng

### ✅ **Offline Mode** (Hiện tại)
- Quản trò điều khiển từng bước
- Admin chọn từ khóa
- Admin bắt đầu thảo luận
- Phù hợp chơi cùng phòng

### 🚧 **Online Mode** (Coming Soon)
- Tự động hoàn toàn
- Không cần quản trò
- Chơi từ xa được

---

## 📝 Scripts

```bash
npm run dev      # Chạy cả client và server
npm run client   # Chạy Vite dev server (port 5173)
npm run server   # Chạy Socket.IO server (port 3001)
npm run build    # Build production
```

---

## 🎨 Customization

### Thêm cặp từ khóa:

Edit `server/keywords.js`:
```javascript
export const keywordPairs = [
  { citizen: 'Từ 1', spy: 'Từ 2' },
  // Thêm cặp mới...
];
```

### Thay đổi thời gian:

Edit `server/index.js`:
```javascript
discussionEndsAt: Date.now() + (2 * 60 * 1000), // 2 phút
```

---

## 📊 Game Stats

| Số người | Số spy | Độ hay |
|----------|--------|---------|
| 2        | 1      | ⭐ Tạm |
| 3-4      | 1-2    | ⭐⭐ Hay |
| 5-8      | 2      | ⭐⭐⭐ Cực hay |
| 9-12     | 2-3    | ⭐⭐⭐ Xuất sắc |
| 13-20    | 3-4    | ⭐⭐⭐ Siêu hay |

---

## 📄 License

MIT

---

## 🙏 Credits

Made with ❤️ using AI Assistant

---

**Chúc bạn chơi game vui vẻ! 🎉**

---

## 📞 Support

Nếu gặp vấn đề:
1. Check Console (F12)
2. Check Server terminal
3. Đọc phần Troubleshooting
4. Restart server và thử lại
