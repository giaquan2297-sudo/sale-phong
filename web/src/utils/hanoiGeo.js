export const HANOI_CENTER = [21.0285, 105.8342];

export const DISTRICT_CENTROIDS = {
  'Cầu Giấy': [21.0333, 105.7945],
  'Nam Từ Liêm': [21.0169, 105.7647],
  'Bắc Từ Liêm': [21.0649, 105.7623],
  'Thanh Xuân': [20.9942, 105.8112],
  'Hà Đông': [20.9647, 105.7654],
  'Đống Đa': [21.0155, 105.8266],
  'Ba Đình': [21.0341, 105.8225],
  'Tây Hồ': [21.0681, 105.8211],
  'Hoàng Mai': [20.9776, 105.8548],
  'Thanh Trì': [20.9585, 105.8124],
  'Hoài Đức': [21.0453, 105.7102],
  'Hai Bà Trưng': [21.0056, 105.8576],
  'Long Biên': [21.0455, 105.8938],
  'Hoàn Kiếm': [21.0288, 105.8525],
  'Gia Lâm': [21.0158, 105.9482],
  'Đông Anh': [21.1369, 105.8473],
  'Chưa xác định': [21.0245, 105.8185],
};

export const HANOI_LANDMARKS = [
  // Trường Đại học & Học viện trọng điểm Hà Nội
  { id: 'dh-bach-khoa', name: 'ĐH Bách Khoa Hà Nội (HUST)', shortName: 'ĐH Bách Khoa', category: 'university', district: 'Hai Bà Trưng', lat: 21.0049, lng: 105.8431 },
  { id: 'dh-xay-dung', name: 'ĐH Xây Dựng Hà Nội (HUCE)', shortName: 'ĐH Xây Dựng', category: 'university', district: 'Hai Bà Trưng', lat: 21.0033, lng: 105.8432 },
  { id: 'dh-ktqd', name: 'ĐH Kinh Tế Quốc Dân (NEU)', shortName: 'ĐH Kinh Tế Quốc Dân', category: 'university', district: 'Hai Bà Trưng', lat: 21.0001, lng: 105.8424 },
  { id: 'dh-quoc-gia', name: 'ĐH Quốc Gia / ĐH Sư Phạm (VNU)', shortName: 'ĐH Quốc Gia HN', category: 'university', district: 'Cầu Giấy', lat: 21.0379, lng: 105.7824 },
  { id: 'dh-thuong-mai', name: 'ĐH Thương Mại (TMU)', shortName: 'ĐH Thương Mại', category: 'university', district: 'Cầu Giấy', lat: 21.0369, lng: 105.7746 },
  { id: 'hv-bao-chi', name: 'HV Báo Chí & Tuyên Truyền (AJC)', shortName: 'HV Báo Chí', category: 'university', district: 'Cầu Giấy', lat: 21.0365, lng: 105.7897 },
  { id: 'hv-buu-chinh', name: 'HV Công Nghệ Bưu Chính Viễn Thông (PTIT)', shortName: 'HV Bưu Chính (PTIT)', category: 'university', district: 'Hà Đông', lat: 20.9806, lng: 105.7876 },
  { id: 'dh-kien-truc', name: 'ĐH Kiến Trúc Hà Nội (HAU)', shortName: 'ĐH Kiến Trúc', category: 'university', district: 'Hà Đông', lat: 20.9799, lng: 105.7867 },
  { id: 'dh-ha-noi', name: 'ĐH Hà Nội (HANU)', shortName: 'ĐH Hà Nội', category: 'university', district: 'Nam Từ Liêm', lat: 20.9892, lng: 105.7949 },
  { id: 'dh-cong-nghe-gtvt', name: 'ĐH Công Nghệ GTVT (Triều Khúc)', shortName: 'ĐH CN GTVT', category: 'university', district: 'Thanh Xuân', lat: 20.9866, lng: 105.7985 },
  { id: 'hv-an-ninh', name: 'HV An Ninh Nhân Dân', shortName: 'HV An Ninh', category: 'university', district: 'Hà Đông', lat: 20.9817, lng: 105.7916 },
  { id: 'dh-khxh-nv', name: 'ĐH KHXH&NV / ĐH Tự Nhiên (Nguyễn Trãi)', shortName: 'ĐH Nhân Văn / Tự Nhiên', category: 'university', district: 'Thanh Xuân', lat: 20.9949, lng: 105.8077 },
  { id: 'dh-cong-nghiep', name: 'ĐH Công Nghiệp Hà Nội (HaUI)', shortName: 'ĐH Công Nghiệp', category: 'university', district: 'Bắc Từ Liêm', lat: 21.0537, lng: 105.7351 },
  { id: 'dh-tai-nguyen', name: 'ĐH Tài Nguyên & Môi Trường (HUNRE)', shortName: 'ĐH TN&MT', category: 'university', district: 'Bắc Từ Liêm', lat: 21.0472, lng: 105.7623 },
  { id: 'dh-dong-a-fpt', name: 'ĐH Đông Á / CĐ FPT Polytechnic (Trịnh Văn Bô)', shortName: 'FPT Poly / Đông Á', category: 'university', district: 'Nam Từ Liêm', lat: 21.0384, lng: 105.7468 },
  { id: 'dh-gtvt', name: 'ĐH Giao Thông Vận Tải (UTC)', shortName: 'ĐH GTVT', category: 'university', district: 'Cầu Giấy', lat: 21.0283, lng: 105.8035 },
  { id: 'dh-ngoai-thuong', name: 'ĐH Ngoại Thương / HV Ngoại Giao (FTU)', shortName: 'ĐH Ngoại Thương', category: 'university', district: 'Đống Đa', lat: 21.0231, lng: 105.8054 },
  { id: 'dh-luat', name: 'ĐH Luật / HV Hành Chính Quốc Gia', shortName: 'ĐH Luật HN', category: 'university', district: 'Đống Đa', lat: 21.0235, lng: 105.8104 },
  { id: 'dh-thuy-loi', name: 'ĐH Thủy Lợi / ĐH Công Đoàn', shortName: 'ĐH Thủy Lợi / Công Đoàn', category: 'university', district: 'Đống Đa', lat: 21.0074, lng: 105.8245 },
  { id: 'hv-ngan-hang', name: 'Học Viện Ngân Hàng (HVNH)', shortName: 'HV Ngân Hàng', category: 'university', district: 'Đống Đa', lat: 21.0086, lng: 105.8287 },
  { id: 'dh-y-ha-noi', name: 'ĐH Y Hà Nội (HMU)', shortName: 'ĐH Y Hà Nội', category: 'university', district: 'Đống Đa', lat: 21.0029, lng: 105.8313 },
  { id: 'hv-tai-chinh', name: 'Học Viện Tài Chính (AOF)', shortName: 'HV Tài Chính', category: 'university', district: 'Bắc Từ Liêm', lat: 21.0762, lng: 105.7745 },
  { id: 'dh-mo-dia-chat', name: 'ĐH Mỏ - Địa Chất (HUMG)', shortName: 'ĐH Mỏ Địa Chất', category: 'university', district: 'Bắc Từ Liêm', lat: 21.0725, lng: 105.7742 },
  { id: 'dh-dien-luc', name: 'ĐH Điện Lực / HV Kỹ Thuật Quân Sự', shortName: 'ĐH Điện Lực', category: 'university', district: 'Cầu Giấy', lat: 21.0468, lng: 105.7867 },
  { id: 'dh-kinh-doanh-cn', name: 'ĐH Kinh Doanh & Công Nghệ (HUBT)', shortName: 'ĐH Kinh Doanh CN', category: 'university', district: 'Hai Bà Trưng', lat: 20.9999, lng: 105.8759 },
  { id: 'dh-phenikaa', name: 'Đại Học Phenikaa (Yên Nghĩa)', shortName: 'ĐH Phenikaa', category: 'university', district: 'Hà Đông', lat: 20.9619, lng: 105.7478 },
  { id: 'dh-fpt-ton-that-thuyet', name: 'Cụm VP Duy Tân / Tôn Thất Thuyết', shortName: 'Cụm Duy Tân - Cầu Giấy', category: 'hub', district: 'Cầu Giấy', lat: 21.0307, lng: 105.7832 },
  // Trung tâm & Khu vực nổi bật
  { id: 'keangnam-my-dinh', name: 'Keangnam Landmark 72 / Phạm Hùng', shortName: 'Keangnam / Mỹ Đình', category: 'hub', district: 'Nam Từ Liêm', lat: 21.0169, lng: 105.7839 },
  { id: 'ben-xe-my-dinh', name: 'Bến Xe Mỹ Đình / SVĐ Mỹ Đình', shortName: 'Mỹ Đình', category: 'hub', district: 'Nam Từ Liêm', lat: 21.0288, lng: 105.7785 },
  { id: 'royal-city', name: 'Royal City / Ngã Tư Sở', shortName: 'Royal City / Ngã Tư Sở', category: 'hub', district: 'Thanh Xuân', lat: 21.0031, lng: 105.8153 },
  { id: 'times-city', name: 'Times City / Minh Khai', shortName: 'Times City', category: 'hub', district: 'Hai Bà Trưng', lat: 20.9951, lng: 105.8685 },
  { id: 'ho-hoan-kiem', name: 'Hồ Hoàn Kiếm / Phố Cổ', shortName: 'Hồ Hoàn Kiếm', category: 'hub', district: 'Hoàn Kiếm', lat: 21.0287, lng: 105.8523 },
  { id: 'aeon-ha-dong', name: 'Aeon Mall Hà Đông / Dương Nội', shortName: 'Aeon Mall Hà Đông', category: 'hub', district: 'Hà Đông', lat: 20.9901, lng: 105.7519 },
  { id: 'aeon-long-bien', name: 'Aeon Mall Long Biên / Cổ Linh', shortName: 'Aeon Mall Long Biên', category: 'hub', district: 'Long Biên', lat: 21.0273, lng: 105.8989 },
  { id: 'lotte-lieu-giai', name: 'Lotte Center / Đào Tấn / Liễu Giai', shortName: 'Lotte Center Liễu Giai', category: 'building', district: 'Ba Đình', lat: 21.0322, lng: 105.8124 },
  { id: 'vincom-nct', name: 'Vincom Center Nguyễn Chí Thanh', shortName: 'Vincom Nguyễn Chí Thanh', category: 'building', district: 'Đống Đa', lat: 21.0232, lng: 105.8091 },
  { id: 'vincom-ba-trieu', name: 'Vincom Center Bà Triệu', shortName: 'Vincom Bà Triệu', category: 'building', district: 'Hai Bà Trưng', lat: 21.0114, lng: 105.8492 },
  { id: 'vincom-tdh', name: 'Vincom Center Trần Duy Hưng / BigC Thăng Long', shortName: 'BigC / Vincom Trần Duy Hưng', category: 'building', district: 'Cầu Giấy', lat: 21.0067, lng: 105.7949 },
  { id: 'discovery-cau-giay', name: 'Discovery Complex / 302 Cầu Giấy', shortName: 'Discovery Cầu Giấy', category: 'building', district: 'Cầu Giấy', lat: 21.0352, lng: 105.7945 },
  { id: 'iph-xuan-thuy', name: 'Indochina Plaza (IPH) / Ngã tư Xuân Thủy', shortName: 'Indochina Plaza (IPH)', category: 'building', district: 'Cầu Giấy', lat: 21.0368, lng: 105.7824 },
  { id: 'handico-pham-hung', name: 'Tòa nhà Handico Tower / Phạm Hùng', shortName: 'Tòa nhà Handico', category: 'building', district: 'Nam Từ Liêm', lat: 21.0178, lng: 105.7834 },
  { id: 'bv-bach-mai', name: 'Bệnh viện Bạch Mai / Phương Mai', shortName: 'BV Bạch Mai', category: 'building', district: 'Đống Đa', lat: 21.0014, lng: 105.8406 },
  { id: 'bv-viet-duc', name: 'Bệnh viện Việt Đức / Phủ Doãn', shortName: 'BV Việt Đức', category: 'building', district: 'Hoàn Kiếm', lat: 21.0285, lng: 105.8469 },
  { id: 'bv-108', name: 'Bệnh viện Quân y 108 / Trần Hưng Đạo', shortName: 'BV Quân y 108', category: 'building', district: 'Hai Bà Trưng', lat: 21.0191, lng: 105.8599 },
  { id: 'cho-nha-xanh', name: 'Chợ Nhà Xanh / Phan Văn Trường', shortName: 'Chợ Nhà Xanh', category: 'shop', district: 'Cầu Giấy', lat: 21.0389, lng: 105.7848 },
  { id: 'cong-vien-cau-giay', name: 'Công viên Cầu Giấy / Thành Thái', shortName: 'Công viên Cầu Giấy', category: 'hub', district: 'Cầu Giấy', lat: 21.0268, lng: 105.7909 },
  { id: 'vinhomes-smart-city', name: 'Vinhomes Smart City / Tây Mỗ', shortName: 'Vinhomes Smart City', category: 'building', district: 'Nam Từ Liêm', lat: 21.0063, lng: 105.7438 },
  { id: 'kdt-ciputra', name: 'KĐT Ciputra / Ngoại Giao Đoàn', shortName: 'KĐT Ciputra / Ngoại Giao Đoàn', category: 'hub', district: 'Tây Hồ', lat: 21.0736, lng: 105.7989 },
  { id: 'kdt-linh-dam', name: 'KĐT Bán đảo Linh Đàm', shortName: 'KĐT Linh Đàm', category: 'hub', district: 'Hoàng Mai', lat: 20.9665, lng: 105.8295 },
  { id: 'ho-tay', name: 'Hồ Tây / Phủ Tây Hồ', shortName: 'Hồ Tây', category: 'hub', district: 'Tây Hồ', lat: 21.0566, lng: 105.8235 },
];

/**
 * Từ điển tuyến phố / phường / khu đô thị Hà Nội.
 * Trường `districts` dùng để phân biệt các tuyến phố trùng tên ở nhiều quận.
 */
const RAW_STREETS = [
  // === Cầu Giấy ===
  { name: 'Quan Hoa', lat: 21.0351, lng: 105.8012, districts: ['Cầu Giấy'] },
  { name: 'Nguyễn Ngọc Vũ', lat: 21.0117, lng: 105.8091, districts: ['Cầu Giấy'] },
  { name: 'Nguyễn Khang', lat: 21.0235, lng: 105.8009, districts: ['Cầu Giấy'] },
  { name: 'Trần Duy Hưng', lat: 21.0109, lng: 105.7989, districts: ['Cầu Giấy'] },
  { name: 'Nguyễn Khánh Toàn', lat: 21.0371, lng: 105.7977, districts: ['Cầu Giấy'] },
  { name: 'Xuân Thủy', lat: 21.0366, lng: 105.7834, districts: ['Cầu Giấy'] },
  { name: 'Cầu Giấy', lat: 21.0329, lng: 105.7972, districts: ['Cầu Giấy'] },
  { name: 'Hồ Tùng Mậu', lat: 21.0381, lng: 105.7704, districts: ['Cầu Giấy', 'Nam Từ Liêm', 'Bắc Từ Liêm'] },
  { name: 'Duy Tân', lat: 21.0309, lng: 105.7838, districts: ['Cầu Giấy'] },
  { name: 'Trung Kính', lat: 21.0188, lng: 105.7927, districts: ['Cầu Giấy'] },
  { name: 'Yên Hòa', lat: 21.0229, lng: 105.7945, districts: ['Cầu Giấy'] },
  { name: 'Dịch Vọng Hậu', lat: 21.0345, lng: 105.7862, districts: ['Cầu Giấy'] },
  { name: 'Dịch Vọng', lat: 21.0334, lng: 105.7923, districts: ['Cầu Giấy'] },
  { name: 'Mai Dịch', lat: 21.0402, lng: 105.7755, districts: ['Cầu Giấy'] },
  { name: 'Doãn Kế Thiện', lat: 21.0419, lng: 105.7768, districts: ['Cầu Giấy'] },
  { name: 'Phạm Văn Đồng', lat: 21.0488, lng: 105.7812, districts: ['Cầu Giấy', 'Bắc Từ Liêm'] },
  { name: 'Hoàng Quốc Việt', lat: 21.0462, lng: 105.7931, districts: ['Cầu Giấy', 'Bắc Từ Liêm'] },
  { name: 'Nghĩa Tân', lat: 21.0439, lng: 105.7916, districts: ['Cầu Giấy'] },
  { name: 'Tô Hiệu', lat: 21.0415, lng: 105.7934, districts: ['Cầu Giấy', 'Hà Đông'] },
  { name: 'Chùa Hà', lat: 21.0365, lng: 105.7955, districts: ['Cầu Giấy'] },
  { name: 'Trần Đăng Ninh', lat: 21.0372, lng: 105.7925, districts: ['Cầu Giấy'] },
  { name: 'Dương Quảng Hàm', lat: 21.0352, lng: 105.7975, districts: ['Cầu Giấy'] },
  { name: 'Nguyễn Văn Huyên', lat: 21.0398, lng: 105.7985, districts: ['Cầu Giấy'] },
  { name: 'Trần Quốc Hoàn', lat: 21.0412, lng: 105.7879, districts: ['Cầu Giấy'] },
  { name: 'Phan Văn Trường', lat: 21.0395, lng: 105.7848, districts: ['Cầu Giấy'] },
  { name: 'Phạm Tuấn Tài', lat: 21.0445, lng: 105.7851, districts: ['Cầu Giấy'] },
  { name: 'Nguyễn Phong Sắc', lat: 21.0397, lng: 105.7903, districts: ['Cầu Giấy'] },
  { name: 'Thành Thái', lat: 21.0265, lng: 105.7905, districts: ['Cầu Giấy'] },
  { name: 'Trần Thái Tông', lat: 21.0322, lng: 105.7889, districts: ['Cầu Giấy'] },
  { name: 'Tôn Thất Thuyết', lat: 21.0285, lng: 105.7834, districts: ['Cầu Giấy', 'Nam Từ Liêm'] },
  { name: 'Trương Công Giai', lat: 21.0315, lng: 105.7915, districts: ['Cầu Giấy'] },
  { name: 'Trung Hòa', lat: 21.0156, lng: 105.8012, districts: ['Cầu Giấy'] },
  { name: 'Hoàng Ngân', lat: 21.0085, lng: 105.8058, districts: ['Cầu Giấy', 'Thanh Xuân'] },
  { name: 'Hoàng Đạo Thúy', lat: 21.0079, lng: 105.8025, districts: ['Cầu Giấy', 'Thanh Xuân'] },
  { name: 'Nguyễn Thị Định', lat: 21.0102, lng: 105.8035, districts: ['Cầu Giấy', 'Thanh Xuân'] },
  { name: 'Nguyễn Chánh', lat: 21.0124, lng: 105.7912, districts: ['Cầu Giấy'] },
  { name: 'Mạc Thái Tông', lat: 21.0172, lng: 105.7896, districts: ['Cầu Giấy'] },
  { name: 'Tú Mỡ', lat: 21.0125, lng: 105.7939, districts: ['Cầu Giấy'] },
  { name: 'Phạm Hùng', lat: 21.0221, lng: 105.7805, districts: ['Cầu Giấy', 'Nam Từ Liêm'] },
  { name: 'Hoa Bằng', lat: 21.0249, lng: 105.7975, districts: ['Cầu Giấy'] },
  { name: 'Hạ Yên Quyết', lat: 21.0218, lng: 105.7945, districts: ['Cầu Giấy'] },
  { name: 'Đông Quan', lat: 21.0398, lng: 105.8022, districts: ['Cầu Giấy'] },

  // === Nam Từ Liêm ===
  { name: 'Đỗ Đức Dục', lat: 21.0082, lng: 105.7819, districts: ['Nam Từ Liêm'] },
  { name: 'Quang Tiến', lat: 21.0031, lng: 105.7512, districts: ['Nam Từ Liêm'] },
  { name: 'Miêu Nha', lat: 21.0167, lng: 105.7445, districts: ['Nam Từ Liêm'] },
  { name: 'Thiên Hiền', lat: 21.0287, lng: 105.7745, districts: ['Nam Từ Liêm'] },
  { name: 'Đình Thôn', lat: 21.0229, lng: 105.7764, districts: ['Nam Từ Liêm'] },
  { name: 'Mỹ Đình', lat: 21.0265, lng: 105.7712, districts: ['Nam Từ Liêm'] },
  { name: 'Nhân Mỹ', lat: 21.0258, lng: 105.7689, districts: ['Nam Từ Liêm'] },
  { name: 'Phú Mỹ', lat: 21.0294, lng: 105.7728, districts: ['Nam Từ Liêm'] },
  { name: 'Mễ Trì Thượng', lat: 21.0088, lng: 105.7735, districts: ['Nam Từ Liêm'] },
  { name: 'Mễ Trì Hạ', lat: 21.0148, lng: 105.7815, districts: ['Nam Từ Liêm'] },
  { name: 'Mễ Trì', lat: 21.0119, lng: 105.7775, districts: ['Nam Từ Liêm'] },
  { name: 'Phú Đô', lat: 21.0124, lng: 105.7662, districts: ['Nam Từ Liêm'] },
  { name: 'Lê Quang Đạo', lat: 21.0146, lng: 105.7682, districts: ['Nam Từ Liêm'] },
  { name: 'Lê Đức Thọ', lat: 21.0268, lng: 105.7681, districts: ['Nam Từ Liêm'] },
  { name: 'Nguyễn Hoàng', lat: 21.0315, lng: 105.7732, districts: ['Nam Từ Liêm'] },
  { name: 'Hàm Nghi', lat: 21.0339, lng: 105.7675, districts: ['Nam Từ Liêm'] },
  { name: 'Trần Bình', lat: 21.0338, lng: 105.7774, districts: ['Nam Từ Liêm', 'Cầu Giấy'] },
  { name: 'Nguyễn Cơ Thạch', lat: 21.0351, lng: 105.7652, districts: ['Nam Từ Liêm'] },
  { name: 'Trịnh Văn Bô', lat: 21.0384, lng: 105.7475, districts: ['Nam Từ Liêm'] },
  { name: 'Xuân Phương', lat: 21.0369, lng: 105.7362, districts: ['Nam Từ Liêm'] },
  { name: 'Phương Canh', lat: 21.0389, lng: 105.7405, districts: ['Nam Từ Liêm'] },
  { name: 'Hòe Thị', lat: 21.0399, lng: 105.7429, districts: ['Nam Từ Liêm'] },
  { name: 'Cầu Diễn', lat: 21.0442, lng: 105.7629, districts: ['Nam Từ Liêm', 'Bắc Từ Liêm'] },
  { name: 'Phùng Khoang', lat: 20.9889, lng: 105.7924, districts: ['Nam Từ Liêm', 'Thanh Xuân'] },
  { name: 'Trung Văn', lat: 20.9935, lng: 105.7875, districts: ['Nam Từ Liêm'] },
  { name: 'Lương Thế Vinh', lat: 20.9924, lng: 105.7918, districts: ['Nam Từ Liêm', 'Thanh Xuân'] },
  { name: 'Cương Kiên', lat: 20.9995, lng: 105.7815, districts: ['Nam Từ Liêm'] },
  { name: 'Đại Mỗ', lat: 20.9964, lng: 105.7568, districts: ['Nam Từ Liêm'] },
  { name: 'Tây Mỗ', lat: 21.0061, lng: 105.7425, districts: ['Nam Từ Liêm'] },
  { name: 'Smart City', lat: 21.0065, lng: 105.7438, districts: ['Nam Từ Liêm'] },
  { name: 'Sa Đôi', lat: 21.0012, lng: 105.7618, districts: ['Nam Từ Liêm'] },
  { name: 'Ngọc Trục', lat: 20.9902, lng: 105.7618, districts: ['Nam Từ Liêm'] },
  { name: 'Tố Hữu', lat: 20.9935, lng: 105.7812, districts: ['Nam Từ Liêm', 'Hà Đông', 'Thanh Xuân'] },
  { name: 'Châu Văn Liêm', lat: 21.0129, lng: 105.7744, districts: ['Nam Từ Liêm'] },
  { name: 'Trần Hữu Dực', lat: 21.0338, lng: 105.7575, districts: ['Nam Từ Liêm'] },
  { name: 'Vườn Cam', lat: 21.0185, lng: 105.7662, districts: ['Nam Từ Liêm'] },

  // === Bắc Từ Liêm ===
  { name: 'Trần Cung', lat: 21.0539, lng: 105.7852, districts: ['Bắc Từ Liêm', 'Cầu Giấy'] },
  { name: 'Cổ Nhuế', lat: 21.0642, lng: 105.7785, districts: ['Bắc Từ Liêm'] },
  { name: 'Xuân Đỉnh', lat: 21.0695, lng: 105.7928, districts: ['Bắc Từ Liêm'] },
  { name: 'Ngoại Giao Đoàn', lat: 21.0645, lng: 105.7995, districts: ['Bắc Từ Liêm'] },
  { name: 'Đông Ngạc', lat: 21.0802, lng: 105.7812, districts: ['Bắc Từ Liêm'] },
  { name: 'Đức Thắng', lat: 21.0748, lng: 105.7764, districts: ['Bắc Từ Liêm'] },
  { name: 'Thụy Phương', lat: 21.0772, lng: 105.7678, districts: ['Bắc Từ Liêm'] },
  { name: 'Phú Diễn', lat: 21.0452, lng: 105.7612, districts: ['Bắc Từ Liêm'] },
  { name: 'Đức Diễn', lat: 21.0479, lng: 105.7525, districts: ['Bắc Từ Liêm'] },
  { name: 'Kiều Mai', lat: 21.0448, lng: 105.7532, districts: ['Bắc Từ Liêm'] },
  { name: 'Phúc Diễn', lat: 21.0428, lng: 105.7568, districts: ['Bắc Từ Liêm'] },
  { name: 'Nguyên Xá', lat: 21.0528, lng: 105.7369, districts: ['Bắc Từ Liêm'] },
  { name: 'Nhổn', lat: 21.0558, lng: 105.7322, districts: ['Bắc Từ Liêm', 'Hoài Đức', 'Nam Từ Liêm'] },
  { name: 'Tây Tựu', lat: 21.0635, lng: 105.7295, districts: ['Bắc Từ Liêm'] },
  { name: 'Minh Khai', lat: 21.0529, lng: 105.7412, districts: ['Bắc Từ Liêm'] },
  { name: 'Văn Trì', lat: 21.0531, lng: 105.7438, districts: ['Bắc Từ Liêm'] },
  { name: 'Tân Nhuệ', lat: 21.0792, lng: 105.7785, districts: ['Bắc Từ Liêm'] },
  { name: 'Hoàng Tăng Bí', lat: 21.0762, lng: 105.7795, districts: ['Bắc Từ Liêm'] },
  { name: 'Tăng Thiết Giáp', lat: 21.0612, lng: 105.7788, districts: ['Bắc Từ Liêm'] },
  { name: 'Phạm Văn Nghị', lat: 21.0559, lng: 105.7819, districts: ['Bắc Từ Liêm'] },

  // === Thanh Xuân ===
  { name: 'Lê Trọng Tấn', lat: 20.9965, lng: 105.8285, districts: ['Thanh Xuân'] },
  { name: 'Bùi Xương Trạch', lat: 20.9862, lng: 105.8154, districts: ['Thanh Xuân'] },
  { name: 'Khương Đình', lat: 20.9901, lng: 105.8099, districts: ['Thanh Xuân'] },
  { name: 'Khương Trung', lat: 20.9958, lng: 105.8178, districts: ['Thanh Xuân'] },
  { name: 'Khương Hạ', lat: 20.9898, lng: 105.8142, districts: ['Thanh Xuân'] },
  { name: 'Hoàng Văn Thái', lat: 20.9968, lng: 105.8235, districts: ['Thanh Xuân'] },
  { name: 'Nguyễn Xiển', lat: 20.9841, lng: 105.8065, districts: ['Thanh Xuân', 'Thanh Trì', 'Hoàng Mai'] },
  { name: 'Vũ Tông Phan', lat: 20.9891, lng: 105.8152, districts: ['Thanh Xuân'] },
  { name: 'Nguyễn Trãi', lat: 20.9945, lng: 105.8068, districts: ['Thanh Xuân', 'Hà Đông', 'Nam Từ Liêm'] },
  { name: 'Khuất Duy Tiến', lat: 20.9978, lng: 105.7995, districts: ['Thanh Xuân'] },
  { name: 'Nguyễn Tuân', lat: 20.9985, lng: 105.8034, districts: ['Thanh Xuân'] },
  { name: 'Nguyễn Huy Tưởng', lat: 20.9968, lng: 105.8045, districts: ['Thanh Xuân'] },
  { name: 'Vũ Trọng Phụng', lat: 20.9998, lng: 105.8062, districts: ['Thanh Xuân'] },
  { name: 'Quan Nhân', lat: 21.0038, lng: 105.8098, districts: ['Thanh Xuân'] },
  { name: 'Nhân Chính', lat: 21.0035, lng: 105.8068, districts: ['Thanh Xuân'] },
  { name: 'Ngụy Như Kon Tum', lat: 20.9994, lng: 105.8022, districts: ['Thanh Xuân'] },
  { name: 'Lê Văn Lương', lat: 21.0046, lng: 105.8036, districts: ['Thanh Xuân', 'Cầu Giấy'] },
  { name: 'Chính Kinh', lat: 20.9959, lng: 105.8105, districts: ['Thanh Xuân'] },
  { name: 'Cự Lộc', lat: 20.9989, lng: 105.8112, districts: ['Thanh Xuân'] },
  { name: 'Giáp Nhất', lat: 21.0029, lng: 105.8132, districts: ['Thanh Xuân'] },
  { name: 'Vương Thừa Vũ', lat: 20.9992, lng: 105.8221, districts: ['Thanh Xuân'] },
  { name: 'Cù Chính Lan', lat: 20.9997, lng: 105.8235, districts: ['Thanh Xuân'] },
  { name: 'Nguyễn Ngọc Nại', lat: 20.9981, lng: 105.8245, districts: ['Thanh Xuân'] },
  { name: 'Tô Vĩnh Diện', lat: 20.9975, lng: 105.8211, districts: ['Thanh Xuân'] },
  { name: 'Hạ Đình', lat: 20.9896, lng: 105.8058, districts: ['Thanh Xuân'] },
  { name: 'Trường Chinh', lat: 21.0012, lng: 105.8304, districts: ['Thanh Xuân', 'Đống Đa'] },
  { name: 'Giải Phóng', lat: 20.9859, lng: 105.8415, districts: ['Hoàng Mai', 'Hai Bà Trưng', 'Thanh Xuân', 'Thanh Trì'] },

  // === Hà Đông ===
  { name: 'Trần Phú', lat: 20.9781, lng: 105.7845, districts: ['Hà Đông'] },
  { name: 'Quang Trung', lat: 20.9675, lng: 105.7712, districts: ['Hà Đông'] },
  { name: 'Mộ Lao', lat: 20.9802, lng: 105.7824, districts: ['Hà Đông'] },
  { name: 'Văn Quán', lat: 20.9752, lng: 105.7875, districts: ['Hà Đông'] },
  { name: 'Ao Sen', lat: 20.9818, lng: 105.7862, districts: ['Hà Đông'] },
  { name: 'Chiến Thắng', lat: 20.9742, lng: 105.7924, districts: ['Hà Đông'] },
  { name: 'Văn Phú', lat: 20.9592, lng: 105.7642, districts: ['Hà Đông'] },
  { name: 'Văn Khê', lat: 20.9718, lng: 105.7605, districts: ['Hà Đông'] },
  { name: 'La Khê', lat: 20.9698, lng: 105.7628, districts: ['Hà Đông'] },
  { name: 'Vạn Phúc', lat: 20.9792, lng: 105.7745, districts: ['Hà Đông'] },
  { name: 'Dương Nội', lat: 20.9822, lng: 105.7475, districts: ['Hà Đông'] },
  { name: 'Đô Nghĩa', lat: 20.9748, lng: 105.7368, districts: ['Hà Đông'] },
  { name: 'Yên Nghĩa', lat: 20.9554, lng: 105.7435, districts: ['Hà Đông'] },
  { name: 'Xa La', lat: 20.9642, lng: 105.7915, districts: ['Hà Đông'] },
  { name: 'Kiến Hưng', lat: 20.9565, lng: 105.7872, districts: ['Hà Đông'] },
  { name: 'Phúc La', lat: 20.9665, lng: 105.7878, districts: ['Hà Đông'] },
  { name: 'Hà Cầu', lat: 20.9665, lng: 105.7745, districts: ['Hà Đông'] },
  { name: 'Yết Kiêu', lat: 20.9719, lng: 105.7748, districts: ['Hà Đông'] },
  { name: 'Lê Trọng Tấn', lat: 20.9722, lng: 105.7524, districts: ['Hà Đông', 'Hoài Đức'] },
  { name: 'Nguyễn Khuyến', lat: 20.9752, lng: 105.7888, districts: ['Hà Đông'] },
  { name: 'Lê Lợi', lat: 20.9671, lng: 105.7755, districts: ['Hà Đông'] },
  { name: 'Thanh Bình', lat: 20.9805, lng: 105.7802, districts: ['Hà Đông'] },
  { name: 'Phú Lãm', lat: 20.9502, lng: 105.7582, districts: ['Hà Đông'] },
  { name: 'Phú Lương', lat: 20.9468, lng: 105.7648, districts: ['Hà Đông'] },
  { name: 'Ba La', lat: 20.9552, lng: 105.7568, districts: ['Hà Đông'] },

  // === Đống Đa ===
  { name: 'Pháo Đài Láng', lat: 21.0218, lng: 105.8065, districts: ['Đống Đa'] },
  { name: 'Chùa Láng', lat: 21.0235, lng: 105.8045, districts: ['Đống Đa'] },
  { name: 'Đường Láng', lat: 21.0138, lng: 105.8098, districts: ['Đống Đa', 'Cầu Giấy'] },
  { name: 'Xã Đàn', lat: 21.0124, lng: 105.8335, districts: ['Đống Đa'] },
  { name: 'Tây Sơn', lat: 21.0079, lng: 105.8229, districts: ['Đống Đa'] },
  { name: 'Thái Hà', lat: 21.0128, lng: 105.8212, districts: ['Đống Đa'] },
  { name: 'Thái Thịnh', lat: 21.0112, lng: 105.8189, districts: ['Đống Đa'] },
  { name: 'Chùa Bộc', lat: 21.0081, lng: 105.8285, districts: ['Đống Đa'] },
  { name: 'Nguyễn Lương Bằng', lat: 21.0145, lng: 105.8279, districts: ['Đống Đa'] },
  { name: 'Tôn Đức Thắng', lat: 21.0232, lng: 105.8332, districts: ['Đống Đa'] },
  { name: 'Khâm Thiên', lat: 21.0185, lng: 105.8375, districts: ['Đống Đa'] },
  { name: 'Ô Chợ Dừa', lat: 21.0178, lng: 105.8278, districts: ['Đống Đa'] },
  { name: 'Hào Nam', lat: 21.0218, lng: 105.8265, districts: ['Đống Đa'] },
  { name: 'Hoàng Cầu', lat: 21.0195, lng: 105.8235, districts: ['Đống Đa'] },
  { name: 'Giảng Võ', lat: 21.0272, lng: 105.8232, districts: ['Đống Đa', 'Ba Đình'] },
  { name: 'Nguyễn Chí Thanh', lat: 21.0212, lng: 105.8089, districts: ['Đống Đa', 'Ba Đình'] },
  { name: 'Huỳnh Thúc Kháng', lat: 21.0178, lng: 105.8105, districts: ['Đống Đa'] },
  { name: 'Láng Hạ', lat: 21.0155, lng: 105.8148, districts: ['Đống Đa', 'Ba Đình'] },
  { name: 'Đê La Thành', lat: 21.0232, lng: 105.8198, districts: ['Đống Đa', 'Ba Đình'] },
  { name: 'La Thành', lat: 21.0219, lng: 105.8225, districts: ['Đống Đa', 'Ba Đình'] },
  { name: 'Tôn Thất Tùng', lat: 21.0042, lng: 105.8315, districts: ['Đống Đa'] },
  { name: 'Phạm Ngọc Thạch', lat: 21.0085, lng: 105.8332, districts: ['Đống Đa'] },
  { name: 'Phương Mai', lat: 21.0021, lng: 105.8389, districts: ['Đống Đa'] },
  { name: 'Lương Định Của', lat: 21.0038, lng: 105.8369, districts: ['Đống Đa'] },
  { name: 'Đặng Văn Ngữ', lat: 21.0102, lng: 105.8312, districts: ['Đống Đa'] },
  { name: 'Yên Lãng', lat: 21.0102, lng: 105.8165, districts: ['Đống Đa'] },
  { name: 'Vũ Ngọc Phan', lat: 21.0159, lng: 105.8115, districts: ['Đống Đa'] },
  { name: 'Nguyên Hồng', lat: 21.0185, lng: 105.8129, districts: ['Đống Đa'] },
  { name: 'Nam Đồng', lat: 21.0128, lng: 105.8305, districts: ['Đống Đa'] },
  { name: 'Trung Phụng', lat: 21.0152, lng: 105.8378, districts: ['Đống Đa'] },
  { name: 'Thổ Quan', lat: 21.0195, lng: 105.8365, districts: ['Đống Đa'] },
  { name: 'Khương Thượng', lat: 21.0035, lng: 105.8245, districts: ['Đống Đa'] },

  // === Ba Đình ===
  { name: 'Hoàng Hoa Thám', lat: 21.0422, lng: 105.8215, districts: ['Ba Đình', 'Tây Hồ'] },
  { name: 'Đường Bưởi', lat: 21.0402, lng: 105.8058, districts: ['Ba Đình', 'Tây Hồ', 'Cầu Giấy'] },
  { name: 'Đội Cấn', lat: 21.0365, lng: 105.8215, districts: ['Ba Đình'] },
  { name: 'Liễu Giai', lat: 21.0342, lng: 105.8138, districts: ['Ba Đình'] },
  { name: 'Văn Cao', lat: 21.0389, lng: 105.8142, districts: ['Ba Đình'] },
  { name: 'Kim Mã', lat: 21.0315, lng: 105.8218, districts: ['Ba Đình'] },
  { name: 'Ngọc Khánh', lat: 21.0285, lng: 105.8178, districts: ['Ba Đình'] },
  { name: 'Đào Tấn', lat: 21.0335, lng: 105.8095, districts: ['Ba Đình'] },
  { name: 'Linh Lang', lat: 21.0348, lng: 105.8092, districts: ['Ba Đình'] },
  { name: 'Phan Kế Bính', lat: 21.0338, lng: 105.8105, districts: ['Ba Đình'] },
  { name: 'Nguyễn Công Hoan', lat: 21.0288, lng: 105.8142, districts: ['Ba Đình'] },
  { name: 'Ngọc Hà', lat: 21.0382, lng: 105.8289, districts: ['Ba Đình'] },
  { name: 'Thành Công', lat: 21.0218, lng: 105.8165, districts: ['Ba Đình'] },
  { name: 'Vĩnh Phúc', lat: 21.0419, lng: 105.8112, districts: ['Ba Đình'] },
  { name: 'Cống Vị', lat: 21.0365, lng: 105.8118, districts: ['Ba Đình'] },
  { name: 'Phúc Xá', lat: 21.0462, lng: 105.8478, districts: ['Ba Đình'] },
  { name: 'An Xá', lat: 21.0468, lng: 105.8458, districts: ['Ba Đình'] },
  { name: 'Nghĩa Dũng', lat: 21.0445, lng: 105.8482, districts: ['Ba Đình'] },
  { name: 'Núi Trúc', lat: 21.0288, lng: 105.8235, districts: ['Ba Đình'] },

  // === Tây Hồ ===
  { name: 'Thụy Khuê', lat: 21.0439, lng: 105.8195, districts: ['Tây Hồ', 'Ba Đình'] },
  { name: 'Tứ Liên', lat: 21.0638, lng: 105.8348, districts: ['Tây Hồ'] },
  { name: 'An Dương Vương', lat: 21.0842, lng: 105.8088, districts: ['Tây Hồ'] },
  { name: 'An Dương', lat: 21.0545, lng: 105.8412, districts: ['Tây Hồ'] },
  { name: 'Âu Cơ', lat: 21.0685, lng: 105.8285, districts: ['Tây Hồ'] },
  { name: 'Lạc Long Quân', lat: 21.0662, lng: 105.8095, districts: ['Tây Hồ', 'Cầu Giấy'] },
  { name: 'Võ Chí Công', lat: 21.0628, lng: 105.8045, districts: ['Tây Hồ', 'Cầu Giấy'] },
  { name: 'Xuân La', lat: 21.0668, lng: 105.8065, districts: ['Tây Hồ'] },
  { name: 'Xuân Diệu', lat: 21.0618, lng: 105.8258, districts: ['Tây Hồ'] },
  { name: 'Tô Ngọc Vân', lat: 21.0652, lng: 105.8252, districts: ['Tây Hồ'] },
  { name: 'Quảng An', lat: 21.0648, lng: 105.8268, districts: ['Tây Hồ'] },
  { name: 'Nghi Tàm', lat: 21.0558, lng: 105.8385, districts: ['Tây Hồ'] },
  { name: 'Trích Sài', lat: 21.0488, lng: 105.8128, districts: ['Tây Hồ'] },
  { name: 'Nguyễn Đình Thi', lat: 21.0445, lng: 105.8185, districts: ['Tây Hồ'] },
  { name: 'Phú Thượng', lat: 21.0815, lng: 105.8025, districts: ['Tây Hồ'] },
  { name: 'Nhật Tân', lat: 21.0785, lng: 105.8205, districts: ['Tây Hồ'] },
  { name: 'Vệ Hồ', lat: 21.0615, lng: 105.8125, districts: ['Tây Hồ'] },
  { name: 'Yên Phụ', lat: 21.0512, lng: 105.8405, districts: ['Tây Hồ', 'Ba Đình'] },

  // === Hoàng Mai ===
  { name: 'Định Công Hạ', lat: 20.9792, lng: 105.8305, districts: ['Hoàng Mai'] },
  { name: 'Định Công Thượng', lat: 20.9852, lng: 105.8302, districts: ['Hoàng Mai'] },
  { name: 'Định Công', lat: 20.9822, lng: 105.8315, districts: ['Hoàng Mai'] },
  { name: 'Lĩnh Nam', lat: 20.9855, lng: 105.8758, districts: ['Hoàng Mai'] },
  { name: 'Tam Trinh', lat: 20.9835, lng: 105.8628, districts: ['Hoàng Mai', 'Hai Bà Trưng'] },
  { name: 'Gốc Đề', lat: 20.9922, lng: 105.8592, districts: ['Hoàng Mai', 'Hai Bà Trưng'] },
  { name: 'Tân Mai', lat: 20.9862, lng: 105.8485, districts: ['Hoàng Mai'] },
  { name: 'Trương Định', lat: 20.9868, lng: 105.8468, districts: ['Hoàng Mai', 'Hai Bà Trưng'] },
  { name: 'Hoàng Mai', lat: 20.9898, lng: 105.8548, districts: ['Hoàng Mai'] },
  { name: 'Mai Động', lat: 20.9925, lng: 105.8622, districts: ['Hoàng Mai'] },
  { name: 'Vĩnh Hưng', lat: 20.9895, lng: 105.8775, districts: ['Hoàng Mai'] },
  { name: 'Giáp Bát', lat: 20.9815, lng: 105.8425, districts: ['Hoàng Mai'] },
  { name: 'Kim Đồng', lat: 20.9828, lng: 105.8435, districts: ['Hoàng Mai'] },
  { name: 'Linh Đàm', lat: 20.9665, lng: 105.8295, districts: ['Hoàng Mai'] },
  { name: 'Bằng Liệt', lat: 20.9612, lng: 105.8295, districts: ['Hoàng Mai'] },
  { name: 'Đại Từ', lat: 20.9718, lng: 105.8335, districts: ['Hoàng Mai'] },
  { name: 'Đại Kim', lat: 20.9728, lng: 105.8225, districts: ['Hoàng Mai'] },
  { name: 'Nguyễn Cảnh Dị', lat: 20.9742, lng: 105.8318, districts: ['Hoàng Mai'] },
  { name: 'Nguyễn Đức Cảnh', lat: 20.9878, lng: 105.8495, districts: ['Hoàng Mai'] },
  { name: 'Thúy Lĩnh', lat: 20.9842, lng: 105.8915, districts: ['Hoàng Mai'] },
  { name: 'Nam Dư', lat: 20.9865, lng: 105.8842, districts: ['Hoàng Mai'] },
  { name: 'Yên Sở', lat: 20.9652, lng: 105.8658, districts: ['Hoàng Mai'] },
  { name: 'Thịnh Liệt', lat: 20.9742, lng: 105.8482, districts: ['Hoàng Mai'] },
  { name: 'Ngọc Hồi', lat: 20.9535, lng: 105.8415, districts: ['Hoàng Mai', 'Thanh Trì'] },

  // === Thanh Trì ===
  { name: 'Triều Khúc', lat: 20.9835, lng: 105.7985, districts: ['Thanh Trì', 'Thanh Xuân'] },
  { name: 'Tân Triều Mới', lat: 20.9788, lng: 105.7965, districts: ['Thanh Trì'] },
  { name: 'Tân Triều', lat: 20.9772, lng: 105.7968, districts: ['Thanh Trì'] },
  { name: 'Yên Xá', lat: 20.9735, lng: 105.7928, districts: ['Thanh Trì', 'Hà Đông'] },
  { name: 'Kim Giang', lat: 20.9772, lng: 105.8168, districts: ['Thanh Trì', 'Thanh Xuân', 'Hoàng Mai'] },
  { name: 'Thanh Liệt', lat: 20.9695, lng: 105.8152, districts: ['Thanh Trì'] },
  { name: 'Cầu Bươu', lat: 20.9628, lng: 105.7995, districts: ['Thanh Trì', 'Hà Đông'] },
  { name: 'Đại Thanh', lat: 20.9585, lng: 105.8035, districts: ['Thanh Trì'] },
  { name: 'Phan Trọng Tuệ', lat: 20.9535, lng: 105.8185, districts: ['Thanh Trì'] },
  { name: 'Văn Điển', lat: 20.9462, lng: 105.8425, districts: ['Thanh Trì'] },
  { name: 'Tứ Hiệp', lat: 20.9495, lng: 105.8505, districts: ['Thanh Trì'] },
  { name: 'Ngũ Hiệp', lat: 20.9385, lng: 105.8485, districts: ['Thanh Trì'] },
  { name: 'Vĩnh Quỳnh', lat: 20.9395, lng: 105.8295, districts: ['Thanh Trì'] },
  { name: 'Tả Thanh Oai', lat: 20.9455, lng: 105.7985, districts: ['Thanh Trì'] },
  { name: 'Hữu Hòa', lat: 20.9538, lng: 105.7885, districts: ['Thanh Trì'] },

  // === Hoài Đức ===
  { name: 'Lai Xá', lat: 21.0592, lng: 105.7195, districts: ['Hoài Đức'] },
  { name: 'Kim Chung', lat: 21.0585, lng: 105.7145, districts: ['Hoài Đức'] },
  { name: 'Vân Canh', lat: 21.0285, lng: 105.7298, districts: ['Hoài Đức', 'Nam Từ Liêm', 'Bắc Từ Liêm'] },
  { name: 'Di Trạch', lat: 21.0468, lng: 105.7235, districts: ['Hoài Đức'] },
  { name: 'Cao Trung', lat: 21.0642, lng: 105.7025, districts: ['Hoài Đức'] },
  { name: 'TT Trôi', lat: 21.0655, lng: 105.7052, districts: ['Hoài Đức'] },
  { name: 'Thị Trấn Trôi', lat: 21.0655, lng: 105.7052, districts: ['Hoài Đức'] },
  { name: 'Đức Giang', lat: 21.0635, lng: 105.7088, districts: ['Hoài Đức', 'Long Biên'] },
  { name: 'An Khánh', lat: 21.0035, lng: 105.7235, districts: ['Hoài Đức'] },
  { name: 'An Thượng', lat: 20.9965, lng: 105.7135, districts: ['Hoài Đức'] },
  { name: 'Geleximco', lat: 20.9945, lng: 105.7365, districts: ['Hoài Đức', 'Hà Đông'] },
  { name: 'Nam An Khánh', lat: 21.0025, lng: 105.7215, districts: ['Hoài Đức'] },
  { name: 'Sơn Đồng', lat: 21.0425, lng: 105.7025, districts: ['Hoài Đức'] },
  { name: 'Đức Thượng', lat: 21.0732, lng: 105.6915, districts: ['Hoài Đức'] },

  // === Hai Bà Trưng ===
  { name: 'Vĩnh Tuy', lat: 20.9998, lng: 105.8705, districts: ['Hai Bà Trưng'] },
  { name: 'Minh Khai', lat: 20.9958, lng: 105.8625, districts: ['Hai Bà Trưng'] },
  { name: 'Lạc Trung', lat: 21.0012, lng: 105.8645, districts: ['Hai Bà Trưng'] },
  { name: 'Thanh Nhàn', lat: 21.0038, lng: 105.8548, districts: ['Hai Bà Trưng'] },
  { name: 'Bạch Mai', lat: 21.0032, lng: 105.8512, districts: ['Hai Bà Trưng'] },
  { name: 'Đại La', lat: 20.9975, lng: 105.8468, districts: ['Hai Bà Trưng'] },
  { name: 'Trần Đại Nghĩa', lat: 21.0018, lng: 105.8452, districts: ['Hai Bà Trưng'] },
  { name: 'Lê Thanh Nghị', lat: 21.0035, lng: 105.8455, districts: ['Hai Bà Trưng'] },
  { name: 'Tạ Quang Bửu', lat: 21.0052, lng: 105.8475, districts: ['Hai Bà Trưng'] },
  { name: 'Đại Cồ Việt', lat: 21.0078, lng: 105.8465, districts: ['Hai Bà Trưng'] },
  { name: 'Phố Huế', lat: 21.0128, lng: 105.8518, districts: ['Hai Bà Trưng'] },
  { name: 'Bà Triệu', lat: 21.0135, lng: 105.8495, districts: ['Hai Bà Trưng', 'Hoàn Kiếm'] },
  { name: 'Kim Ngưu', lat: 21.0018, lng: 105.8615, districts: ['Hai Bà Trưng'] },
  { name: 'Trần Khát Chân', lat: 21.0085, lng: 105.8575, districts: ['Hai Bà Trưng'] },
  { name: 'Lò Đúc', lat: 21.0145, lng: 105.8592, districts: ['Hai Bà Trưng'] },
  { name: 'Nguyễn Khoái', lat: 21.0068, lng: 105.8695, districts: ['Hai Bà Trưng', 'Hoàng Mai'] },
  { name: 'Bạch Đằng', lat: 21.0155, lng: 105.8635, districts: ['Hai Bà Trưng'] },
  { name: 'Mạc Thị Bưởi', lat: 20.9985, lng: 105.8678, districts: ['Hai Bà Trưng'] },
  { name: 'Dương Văn Bé', lat: 20.9922, lng: 105.8708, districts: ['Hai Bà Trưng', 'Hoàng Mai'] },
  { name: 'Trương Định', lat: 20.9942, lng: 105.8495, districts: ['Hai Bà Trưng'] },

  // === Long Biên ===
  { name: 'Ngọc Thụy', lat: 21.0575, lng: 105.8725, districts: ['Long Biên'] },
  { name: 'Nguyễn Văn Cừ', lat: 21.0468, lng: 105.8788, districts: ['Long Biên'] },
  { name: 'Nguyễn Văn Linh', lat: 21.0338, lng: 105.9085, districts: ['Long Biên'] },
  { name: 'Ngọc Lâm', lat: 21.0472, lng: 105.8738, districts: ['Long Biên'] },
  { name: 'Bồ Đề', lat: 21.0398, lng: 105.8768, districts: ['Long Biên'] },
  { name: 'Ái Mộ', lat: 21.0415, lng: 105.8752, districts: ['Long Biên'] },
  { name: 'Gia Thụy', lat: 21.0488, lng: 105.8878, districts: ['Long Biên'] },
  { name: 'Việt Hưng', lat: 21.0615, lng: 105.9035, districts: ['Long Biên'] },
  { name: 'Sài Đồng', lat: 21.0368, lng: 105.9125, districts: ['Long Biên'] },
  { name: 'Thạch Bàn', lat: 21.0195, lng: 105.9088, districts: ['Long Biên'] },
  { name: 'Cổ Linh', lat: 21.0245, lng: 105.8995, districts: ['Long Biên'] },
  { name: 'Phúc Lợi', lat: 21.0465, lng: 105.9265, districts: ['Long Biên'] },
  { name: 'Thượng Thanh', lat: 21.0668, lng: 105.8855, districts: ['Long Biên'] },
  { name: 'Cự Khối', lat: 21.0068, lng: 105.9012, districts: ['Long Biên'] },

  // === Hoàn Kiếm ===
  { name: 'Hồng Hà', lat: 21.0295, lng: 105.8602, districts: ['Hoàn Kiếm', 'Ba Đình'] },
  { name: 'Chương Dương', lat: 21.0272, lng: 105.8595, districts: ['Hoàn Kiếm'] },
  { name: 'Bạch Đằng', lat: 21.0218, lng: 105.8625, districts: ['Hoàn Kiếm'] },
  { name: 'Phan Chu Trinh', lat: 21.0222, lng: 105.8562, districts: ['Hoàn Kiếm'] },
  { name: 'Phúc Tân', lat: 21.0355, lng: 105.8562, districts: ['Hoàn Kiếm'] },
  { name: 'Trần Hưng Đạo', lat: 21.0225, lng: 105.8505, districts: ['Hoàn Kiếm'] },
  { name: 'Lý Thường Kiệt', lat: 21.0242, lng: 105.8515, districts: ['Hoàn Kiếm'] },
  { name: 'Hai Bà Trưng', lat: 21.0258, lng: 105.8512, districts: ['Hoàn Kiếm'] },
  { name: 'Hàng Bông', lat: 21.0308, lng: 105.8475, districts: ['Hoàn Kiếm'] },
  { name: 'Cửa Nam', lat: 21.0282, lng: 105.8445, districts: ['Hoàn Kiếm'] },
];

export function normalizeVi(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const NORMALIZED_STREETS = RAW_STREETS.map((s) => ({
  ...s,
  norm: normalizeVi(s.name),
  normDistricts: (s.districts || []).map(normalizeVi),
})).sort((a, b) => b.norm.length - a.norm.length);

// Build token inverted index so findMatchingStreet inspects ~5-15 candidates instead of all 220+ streets
const STREET_TOKEN_INDEX = new Map();
for (const st of NORMALIZED_STREETS) {
  const tokens = st.norm.split(' ');
  for (const tok of tokens) {
    if (!tok) continue;
    let bucket = STREET_TOKEN_INDEX.get(tok);
    if (!bucket) {
      bucket = [];
      STREET_TOKEN_INDEX.set(tok, bucket);
    }
    bucket.push(st);
  }
}

const NORMALIZED_LANDMARKS = HANOI_LANDMARKS.map((lm) => ({
  ...lm,
  normSearch: normalizeVi(`${lm.name} ${lm.shortName} ${lm.district}`),
}));

const NORMALIZED_DISTRICTS = Object.entries(DISTRICT_CENTROIDS)
  .filter(([d]) => d !== 'Chưa xác định')
  .map(([name, coords]) => ({
    name,
    norm: normalizeVi(name),
    lat: coords[0],
    lng: coords[1],
  }));

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicOffset(key, spread) {
  const h1 = hashString(key + '|lat');
  const h2 = hashString(key + '|lng');
  const angle = ((h1 % 3600) / 3600) * Math.PI * 2;
  const radius = (0.2 + ((h2 % 800) / 800) * 0.8) * spread;
  return {
    dLat: Math.sin(angle) * radius * 0.85,
    dLng: Math.cos(angle) * radius,
  };
}

export function buildBuildingKey(room) {
  const district = String(room?.district || 'Chưa xác định').trim();
  const rawLoc = String(room?.address || room?.street || '').trim();
  const normLoc = normalizeVi(rawLoc);
  if (normLoc && normLoc.length >= 3) {
    return `${normalizeVi(district)}::${normLoc}`;
  }
  return `${normalizeVi(district)}::room-${room?.id || Math.random()}`;
}

function findMatchingStreet(searchText, district) {
  const norm = normalizeVi(searchText);
  if (norm.length < 2) return null;
  const normText = ` ${norm} `;
  const normDistrict = normalizeVi(district);

  // Collect candidate streets via token index (exact candidate superset)
  const candidateSet = new Set();
  for (const tok of norm.split(' ')) {
    const bucket = STREET_TOKEN_INDEX.get(tok);
    if (!bucket) continue;
    for (const st of bucket) candidateSet.add(st);
  }
  if (candidateSet.size === 0) return null;

  const candidates = Array.from(candidateSet).sort((a, b) => b.norm.length - a.norm.length);

  // Pass 1: Match longest street whose district matches
  if (normDistrict) {
    for (const st of candidates) {
      if (st.normDistricts.includes(normDistrict) && normText.includes(` ${st.norm} `)) {
        return st;
      }
    }
  }

  // Pass 2: Fallback match any street across Hanoi
  for (const st of candidates) {
    if (normText.includes(` ${st.norm} `)) {
      return st;
    }
  }

  return null;
}

export function formatDistanceLabel(km) {
  const num = Number(km);
  if (!Number.isFinite(num)) return '';
  if (num < 1) return `${Math.max(10, Math.round(num * 1000))} m`;
  return `${num.toFixed(1)} km`;
}

export function parseCoordinateOrGoogleMapsInput(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;

  const inHanoi = (lat, lng) =>
    Number.isFinite(lat) && Number.isFinite(lng) && lat >= 20.5 && lat <= 21.5 && lng >= 105.2 && lng <= 106.2;

  // Match @lat,lng or !3dlat!4dlng or q=lat,lng or plain "lat, lng"
  const patterns = [
    /@(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/,
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    /[?&](?:q|query|ll)=(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/,
    /^(-?\d{2}\.\d+)\s*[,\s]\s*(-?\d{3}\.\d+)$/,
  ];

  for (const re of patterns) {
    const m = raw.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (inHanoi(lat, lng)) {
        return {
          id: `coord-${lat.toFixed(5)}-${lng.toFixed(5)}`,
          name: `Vị trí đã dán (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          subtitle: 'Tọa độ trực tiếp tại Hà Nội',
          category: 'place',
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          source: 'coords',
        };
      }
    }
  }
  return null;
}

export function searchLocalHanoiPlaces(query, limit = 6) {
  const norm = normalizeVi(query);
  if (norm.length < 2) return [];
  const tokens = norm.split(' ').filter(Boolean);
  const matches = [];

  for (const lm of NORMALIZED_LANDMARKS) {
    if (lm.normSearch.includes(norm) || tokens.every((t) => lm.normSearch.includes(t))) {
      matches.push({
        id: `lm-${lm.id}`,
        name: lm.shortName,
        subtitle: `${lm.name} • ${lm.district}`,
        category: lm.category === 'university' ? 'university' : lm.category === 'shop' ? 'shop' : 'building',
        lat: lm.lat,
        lng: lm.lng,
        source: 'local',
        score: lm.normSearch.startsWith(norm) ? 3 : 2,
      });
    }
  }

  for (const st of NORMALIZED_STREETS) {
    if (st.norm.includes(norm) || tokens.every((t) => st.norm.includes(t))) {
      matches.push({
        id: `st-${st.norm}-${st.normDistricts[0] || ''}`,
        name: `Đường / Phố ${st.name}`,
        subtitle: `${(st.districts || []).join(', ')} • Hà Nội`,
        category: 'street',
        lat: st.lat,
        lng: st.lng,
        source: 'local',
        score: st.norm === norm ? 3 : st.norm.startsWith(norm) ? 2 : 1,
      });
    }
  }

  for (const d of NORMALIZED_DISTRICTS) {
    if (d.norm.includes(norm)) {
      matches.push({
        id: `dist-${d.norm}`,
        name: `Quận / Huyện ${d.name}`,
        subtitle: 'Trung tâm khu vực Hà Nội',
        category: 'place',
        lat: d.lat,
        lng: d.lng,
        source: 'local',
        score: d.norm === norm ? 3 : 1,
      });
    }
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, limit);
}

export function resolveRoomCoordinates(room) {
  const rawLat = room?.lat !== null && room?.lat !== undefined && room?.lat !== '' ? Number(room.lat) : NaN;
  const rawLng = room?.lng !== null && room?.lng !== undefined && room?.lng !== '' ? Number(room.lng) : NaN;
  if (
    Number.isFinite(rawLat) &&
    Number.isFinite(rawLng) &&
    rawLat >= 20.5 &&
    rawLat <= 21.5 &&
    rawLng >= 105.2 &&
    rawLng <= 106.2
  ) {
    return {
      lat: rawLat,
      lng: rawLng,
      precision: 'exact',
      matchedPlace: room.street || room.address || room.district || 'Vị trí đã ghim',
    };
  }

  const buildingKey = buildBuildingKey(room);
  const district = String(room?.district || 'Chưa xác định').trim();
  const streetSearch = `${room?.street || ''} ${room?.address || ''}`;
  const streetMatch = findMatchingStreet(streetSearch, district);

  if (streetMatch) {
    const { dLat, dLng } = deterministicOffset(buildingKey, 0.0014);
    return {
      lat: Number((streetMatch.lat + dLat).toFixed(6)),
      lng: Number((streetMatch.lng + dLng).toFixed(6)),
      precision: 'street',
      matchedPlace: streetMatch.name,
    };
  }

  const centroid = DISTRICT_CENTROIDS[district] || DISTRICT_CENTROIDS['Chưa xác định'];
  const spread = district === 'Chưa xác định' ? 0.016 : 0.011;
  const { dLat, dLng } = deterministicOffset(buildingKey, spread);
  return {
    lat: Number((centroid[0] + dLat).toFixed(6)),
    lng: Number((centroid[1] + dLng).toFixed(6)),
    precision: 'district',
    matchedPlace: district || 'Hà Nội',
  };
}

const STATUS_PRIORITY = {
  trong: 0,
  sap_trong: 1,
  da_coc: 2,
  da_thue: 3,
};

export function groupRoomsIntoBuildings(rooms = []) {
  const map = new Map();

  for (const room of rooms) {
    const key = buildBuildingKey(room);
    let group = map.get(key);
    if (!group) {
      const coords = resolveRoomCoordinates(room);
      const rawStreet = String(room?.street || '').trim();
      const rawAddr = String(room?.address || '').trim();
      const displayLabel =
        (rawAddr && rawAddr.length <= 72 ? rawAddr : rawStreet) ||
        rawAddr ||
        room?.code ||
        room?.district ||
        'Phòng trọ Hà Nội';
      group = {
        key,
        label: displayLabel,
        address: rawAddr,
        street: rawStreet,
        district: String(room?.district || 'Chưa xác định').trim(),
        lat: coords.lat,
        lng: coords.lng,
        precision: coords.precision,
        matchedPlace: coords.matchedPlace,
        rooms: [],
        roomCount: 0,
        availableCount: 0,
        minPrice: 0,
        maxPrice: 0,
        bestStatus: room?.status || 'trong',
        _searchTokens: new Set([rawAddr, rawStreet, room?.district || '']),
      };
      map.set(key, group);
    }

    const price = Number(room?.price) || 0;
    const isAvail = room?.status === 'trong' || room?.status === 'sap_trong';
    group.rooms.push(room);
    group.roomCount += 1;
    if (isAvail) group.availableCount += 1;
    if (price > 0) {
      group.minPrice = group.minPrice > 0 ? Math.min(group.minPrice, price) : price;
      group.maxPrice = Math.max(group.maxPrice, price);
    }
    const curPrio = STATUS_PRIORITY[group.bestStatus] ?? 9;
    const nextPrio = STATUS_PRIORITY[room?.status] ?? 9;
    if (nextPrio < curPrio) group.bestStatus = room.status;
    if (room?.code) group._searchTokens.add(room.code);
    if (room?.landlord_name) group._searchTokens.add(room.landlord_name);

    // Prefer exact coordinate if any room in the building already has one pinned
    if (group.precision !== 'exact' && room?.lat != null && room?.lng != null) {
      const resolved = resolveRoomCoordinates(room);
      if (resolved.precision === 'exact') {
        group.lat = resolved.lat;
        group.lng = resolved.lng;
        group.precision = 'exact';
      }
    }
  }

  return Array.from(map.values(), ({ _searchTokens, ...rest }) => ({
    ...rest,
    searchText: normalizeVi(Array.from(_searchTokens).filter(Boolean).join(' ')),
  }));
}

export function formatShortPrice(price) {
  const num = Number(price) || 0;
  if (num <= 0) return 'Thỏa thuận';
  const millions = num / 1_000_000;
  if (millions >= 1) {
    const rounded = Math.round(millions * 10) / 10;
    return `${rounded % 1 === 0 ? rounded.toFixed(0) : rounded}tr`;
  }
  return `${Math.round(num / 1000)}k`;
}

export function buildGoogleMapsUrl(roomOrBuilding) {
  const rawLat =
    roomOrBuilding?.lat !== null && roomOrBuilding?.lat !== undefined && roomOrBuilding?.lat !== ''
      ? Number(roomOrBuilding.lat)
      : NaN;
  const rawLng =
    roomOrBuilding?.lng !== null && roomOrBuilding?.lng !== undefined && roomOrBuilding?.lng !== ''
      ? Number(roomOrBuilding.lng)
      : NaN;
  const hasExactCoords =
    roomOrBuilding?.precision === 'exact' ||
    (roomOrBuilding?.precision === undefined &&
      Number.isFinite(rawLat) &&
      Number.isFinite(rawLng) &&
      rawLat >= 20.5 &&
      rawLat <= 21.5);

  if (hasExactCoords && Number.isFinite(rawLat) && Number.isFinite(rawLng)) {
    return `https://www.google.com/maps/search/?api=1&query=${rawLat},${rawLng}`;
  }

  const addrPart = String(roomOrBuilding?.address || roomOrBuilding?.street || '').trim();
  const distPart = String(roomOrBuilding?.district || '').trim();
  const queryParts = [addrPart, distPart && distPart !== 'Chưa xác định' ? distPart : '', 'Hà Nội'].filter(Boolean);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryParts.join(', '))}`;
}
