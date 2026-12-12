FarTopia: website + panel admin (pesanan masuk otomatis)

Isi paket:



index.html website utama (pembeli mengisi form, bayar, upload bukti)

admin/index.html panel admin (alamat: domainmu.com/admin/)

_worker.js backend kecil yang menyimpan pesanan


Cara pasang (Cloudflare Pages, gratis)


Daftar/login di dash.cloudflare.com.

Buat tempat penyimpanan: Workers & Pages -> KV -> Create namespace, beri nama fartopia-orders.

Workers & Pages -> Create -> Pages -> Upload assets. Ekstrak zip ini, lalu unggah isi foldernya (index.html, folder admin, dan _worker.js harus ada di level paling atas). Beri nama project, lalu Deploy.

Buka project -> Settings -> Bindings -> Add -> KV namespace:
Variable name: ORDERS
KV namespace: fartopia-orders

Settings -> Variables and Secrets -> Add:
ADMIN_KEY = kunci admin buatanmu (panjang dan acak, jangan dibagikan sembarangan)
DISCORD_WEBHOOK = (opsional) URL webhook channel Discord admin, supaya tiap pesanan baru juga muncul notifikasi

Deploy ulang (Deployments -> Retry deployment, atau unggah ulang) supaya binding aktif.

Pasang domain sendiri: Custom domains -> Set up a custom domain.


Cara pakai


Pembeli: pilih produk -> isi data -> bayar (QRIS/DANA/GoPay) -> upload bukti -> pesanan masuk ke panel admin.

Admin: buka /admin/, masukkan ADMIN_KEY. Pesanan baru muncul otomatis (diperbarui tiap 15 detik), lengkap dengan bukti bayar. Ubah status Baru -> Diproses -> Selesai, atau Ditolak.


Catatan


Cocokkan nominal di bukti bayar dengan harga pesanan sebelum memproses.

Kunci admin tidak disimpan di file. Kalau lupa, ganti ADMIN_KEY di Settings.

Batas gratis KV cukup untuk toko kecil. Pesanan lama bisa dihapus dari panel.
