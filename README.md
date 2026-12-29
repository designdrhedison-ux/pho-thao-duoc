# Phố Thảo Dược

Game 3D sinh sống trong một khu phố: làm nhiệm vụ, hái thảo dược, chăm nông trại, trang trí nhà riêng, câu cá và chơi trò giải trí. Không có bạo lực.

## Chơi

Tải bản cài trong thư mục [tai-ve](tai-ve/):

- Windows 10, 11: [PhoThaoDuoc-CaiDat.exe](https://github.com/designdrhedison-ux/pho-thao-duoc/raw/main/tai-ve/PhoThaoDuoc-CaiDat.exe) (game mở bằng Microsoft Edge). Nếu Windows chặn, chọn **More info** rồi **Run anyway**.
- Android 7 trở lên: [PhoThaoDuoc.apk](https://github.com/designdrhedison-ux/pho-thao-duoc/raw/main/tai-ve/PhoThaoDuoc.apk). Điện thoại sẽ hỏi cho phép cài ứng dụng từ nguồn này.

Hai bản đều chơi không cần mạng. Bạn cũng có thể mở thẳng `index.html` bằng trình duyệt (cần mạng để tải Three.js).

**Máy tính:** bấm chuột xuống đất để đi tới đó, giữ chuột kéo để nhìn quanh, bấm dòng chữ dưới màn hình để làm việc. Phím W A S D để đi, Esc để tạm dừng.

**Điện thoại:** dùng cần điều khiển và nút trên màn hình, vuốt để nhìn.

## Đóng gói lại

```
python phone.py                 # bản điện thoại, vào ban-dien-thoai/
python cai-dat/build_exe.py     # bản cài Windows
python cai-dat/build_apk.py     # bản cài Android: cần JDK 17 và Android SDK
```

## Nguồn và bản quyền

- Mã nguồn: giấy phép MIT, xem [LICENSE](LICENSE).
- Mô hình, chất liệu và bầu trời: [Poly Haven](https://polyhaven.com), CC0.
- [Three.js](https://threejs.org): giấy phép MIT.
- Ảnh, tên và nhãn hiệu sản phẩm mỹ phẩm thuộc về chủ thương hiệu. Giấy phép MIT **không** áp dụng cho chúng, không được dùng lại vào việc khác.
