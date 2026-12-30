<p align="center">
  <img src="docs/anh/bia.jpg" alt="Phố Thảo Dược: quảng trường và tiệm thảo dược trong game">
</p>

<p align="center">
  <a href="https://designdrhedison-ux.github.io/pho-thao-duoc/"><img src="https://img.shields.io/badge/Ch%C6%A1i_ngay-tr%C3%AAn_tr%C3%ACnh_duy%E1%BB%87t-437742?style=for-the-badge" alt="Chơi ngay trên trình duyệt"></a>
  <a href="https://github.com/designdrhedison-ux/pho-thao-duoc/raw/main/tai-ve/PhoThaoDuoc.apk"><img src="https://img.shields.io/badge/T%E1%BA%A3i-Android_.apk-A84222?style=for-the-badge" alt="Tải bản Android"></a>
  <a href="https://github.com/designdrhedison-ux/pho-thao-duoc/raw/main/tai-ve/PhoThaoDuoc-CaiDat.exe"><img src="https://img.shields.io/badge/T%E1%BA%A3i-Windows_.exe-2b2a1f?style=for-the-badge" alt="Tải bản Windows"></a>
</p>

Game 3D sinh sống trong một khu phố nhỏ, nơi các nhân vật là những lọ mỹ phẩm. Bạn giao đơn hàng cho bảy người trong phố, hái thảo dược, pha nước, chăm nông trại, trang trí nhà riêng và mở đêm hội. Không có bạo lực.

## Trong game có gì

- **Cốt truyện:** bảy đơn hàng, chiếc hộp đỏ và đêm hội trên đài phun nước.
- **Nhà và nông trại:** bày đồ nội thất, gieo hạt, tưới cây, thu hoạch.
- **Giải trí:** câu cá, đua xe máy, vòng quay, hứng lọ rơi, lật hình, đoán tên.
- **Tiền vô hạn:** muốn bày gì, mở gì cũng được.

| | |
|---|---|
| ![Đêm hội](docs/anh/dem-hoi.jpg) | ![Trong tiệm](docs/anh/tiem.jpg) |
| ![Câu cá](docs/anh/cau-ca.jpg) | ![Đua xe máy](docs/anh/dua-xe.jpg) |
| ![Nông trại](docs/anh/nong-trai.jpg) | ![Nhà riêng](docs/anh/trong-nha.jpg) |

## Cài đặt

| Máy | Cách làm |
|-----|----------|
| Trình duyệt | Mở [bản chơi online](https://designdrhedison-ux.github.io/pho-thao-duoc/). Cần mạng. |
| Android 7 trở lên | Tải [PhoThaoDuoc.apk](https://github.com/designdrhedison-ux/pho-thao-duoc/raw/main/tai-ve/PhoThaoDuoc.apk), cho phép cài từ nguồn này khi điện thoại hỏi. Chơi không cần mạng. |
| Windows 10, 11 | Tải [PhoThaoDuoc-CaiDat.exe](https://github.com/designdrhedison-ux/pho-thao-duoc/raw/main/tai-ve/PhoThaoDuoc-CaiDat.exe). Nếu Windows chặn, chọn **More info** rồi **Run anyway**. Game mở bằng Microsoft Edge, không cần mạng. |

## Điều khiển

| Việc | Máy tính | Điện thoại |
|------|----------|------------|
| Đi | Bấm chuột xuống đất, hoặc W A S D | Cần điều khiển, hoặc nút **Đi đến** |
| Nhìn quanh | Giữ chuột kéo | Vuốt màn hình |
| Làm việc | Bấm dòng chữ cuối màn hình, hoặc E | Chạm dòng chữ |
| Tạm dừng | Esc | Nút **Dừng** |

## Dành cho người lập trình

Viết bằng JavaScript thuần và [Three.js](https://threejs.org), không cần bước biên dịch.

```
python phone.py                 # bản điện thoại, vào ban-dien-thoai/
python cai-dat/build_exe.py     # bản cài Windows
python cai-dat/build_apk.py     # bản cài Android: cần JDK 17 và Android SDK
node test.js                    # máy tự chơi thử (cần Playwright)
node test-phone.js              # thử bản điện thoại
```

## Nguồn và bản quyền

- Mã nguồn: giấy phép MIT, xem [LICENSE](LICENSE).
- Mô hình, chất liệu và bầu trời: [Poly Haven](https://polyhaven.com), CC0.
- [Three.js](https://threejs.org): giấy phép MIT.
- Ảnh, tên và nhãn hiệu sản phẩm mỹ phẩm thuộc về chủ thương hiệu. Giấy phép MIT **không** áp dụng cho chúng, không được dùng lại vào việc khác.
