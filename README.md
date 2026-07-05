# PRO Bosses Tracker
### Công Cụ Theo Dõi & Quản Lý Cooldown Boss - Pokémon Revolution Online

**PRO Bosses Tracker** là ứng dụng máy tính (Desktop App) được thiết kế riêng cho các game thủ **Pokémon Revolution Online (PRO)** để theo dõi thời gian hồi chiêu (cooldown) của toàn bộ Boss trong game một cách trực quan, nhanh chóng và không bỏ lỡ bất kỳ lượt reset nào!

---

## 🚀 Hướng Dẫn Khởi Chạy Nhanh (Dành cho Người chơi)

Bạn không cần biết lập trình hay gõ lệnh gì cả! Chỉ cần mở thư mục dự án và khởi chạy bằng 1 trong 2 cách sau:

1. **Cách nhanh nhất (Khuyên dùng)**: Double-click vào file **`Run-Tracker.bat`** ở ngay thư mục gốc. Ứng dụng sẽ tự khởi động trong tích tắc.
2. **Chạy trực tiếp từ file biên dịch**: Mở thư mục `dist/PRO Bosses Tracker-win32-x64/` và double-click vào file **`PRO Bosses Tracker.exe`** (có biểu tượng quả cầu Pokéball).

*Mẹo: Bạn có thể click chuột phải vào file `Run-Tracker.bat` -> chọn `Send to` -> `Desktop` để tạo icon ngoài màn hình chính cho tiện mở.*

---

## 🎮 Các Tính Năng Hỗ Trợ Người Chơi

### 1. Theo Dõi Trạng Thái Cooldown Thời Gian Thực
- **Sẵn sàng (READY)**: Hiện màu xanh lục neon phát sáng. Bạn có thể đến khiêu chiến ngay lập tức!
- **Sắp hồi (SOON)**: Hiện màu cam. Boss sắp sửa hồi chiêu (bạn có thể tùy chỉnh thời gian báo sớm này trong phần cài đặt).
- **Đang hồi (COOLING)**: Hiện màu hồng đỏ. Boss đang trong thời gian chờ hồi chiêu, đi kèm thanh tiến trình phần trăm chạy và thời gian đếm ngược chính xác tới từng giây.
- **Chưa đặt (NOT SET)**: Trạng thái mặc định khi bạn chưa từng ghi nhận đánh bại Boss đó.

### 2. Ghi Nhận Trận Đấu & Đếm Ngược Tự Động
- Khi bạn đánh bại một Boss trong game, chỉ cần nhấn nút **`⚔ Defeated`** trên thẻ Boss đó. Ứng dụng sẽ tự động ghi lại mốc thời gian đấu và bắt đầu đếm ngược thời gian hồi chiêu chính xác của Boss đó.
- Nếu bạn bấm nhầm hoặc muốn Boss sẵn sàng lại ngay lập tức, hãy nhấn nút **`↺ Reset`**.

### 3. Tra Cứu Yêu Cầu Chiến Boss (Requirements)
- Mỗi Boss trong PRO đều có những yêu cầu nhiệm vụ riêng (ví dụ: cần đạt danh hiệu Champion của vùng Sinnoh, cần đánh bại League, v.v.).
- Hãy **click vào hàng Boss đó** (trong chế độ xem Danh sách) để mở rộng bảng chi tiết và xem toàn bộ điều kiện cần thiết để được đấu với Boss.

### 4. Tìm Kiếm Nhanh & Bộ Lọc Vùng Đất (Region)
- **Tìm kiếm tức thời**: Nhấn tổ hợp phím **`Ctrl + F`** để tự động nhảy vào ô tìm kiếm. Bạn có thể gõ Tên Boss hoặc Địa điểm xuất hiện (ví dụ: *Brock*, *Diglett's Cave*, *Cerulean*...) để tìm ngay lập tức.
- **Lọc theo vùng**: Sử dụng thanh menu bên trái để lọc nhanh các Boss theo vùng: *Kanto, Johto, Hoenn, Sinnoh*.
- **Lọc theo thống kê**: Click trực tiếp vào các thẻ thống kê lớn ở hàng trên cùng (Ready, Soon, Cooling) để lọc nhanh danh sách theo trạng thái tương ứng.

### 5. Sắp Xếp Linh Hoạt
Bạn có thể sắp xếp danh sách Boss theo:
- **Trạng thái (Status)**: Ưu tiên đưa các Boss đang sẵn sàng lên đầu, tiếp theo là sắp xếp các Boss sắp hồi và đang hồi theo thời gian đếm ngược tăng dần.
- **Tên (Name)**: Sắp xếp theo bảng chữ cái A-Z.
- **Thời gian hồi (Cooldown)**: Đưa các Boss sắp hồi xong lên đầu tiên để bạn chuẩn bị.
- **Vùng đất (Region)**: Nhóm các Boss theo vùng địa lý Kanto, Johto, Hoenn, Sinnoh.

### 6. Cài Đặt Thông Báo (Settings)
Nhấn vào biểu tượng bánh răng **`Settings`** ở góc dưới bên trái để:
- Bật/tắt thông báo đẩy của hệ thống.
- Cài đặt thời gian gửi thông báo trước khi Boss hồi (mặc định báo trước 30 phút).
- Tùy chỉnh ngưỡng thời gian chuyển trạng thái **SOON** (mặc định là 60 phút trước khi hồi).

---

## 💻 Dành Cho Lập Trình Viên (Technical Section)

Nếu bạn muốn chỉnh sửa code hoặc tự build lại ứng dụng:

1. **Khởi chạy dev mode**:
   ```bash
   npm install
   npm start
   ```
2. **Build lại file `.exe`**:
   ```bash
   npm run dist
   ```
