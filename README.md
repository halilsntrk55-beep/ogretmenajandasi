# Öğretmen Ajandası

Öğretmenlerin sınıflarını, öğrencilerini, etkinliklerini ve takvim notlarını tek bir yerden yönetmesi için hazırlanmış Türkçe web uygulaması. Uygulama ayrıca faydalı bağlantılar, yaklaşan etkinlikler, hızlı ders önerileri ve aylık öğretmen puan tablosu sunar.

## Özellikler

- E-posta ve şifreyle öğretmen kaydı ve giriş
- Giriş ekranından e-posta bağlantısıyla şifre yenileme (30 dakika geçerli, tek kullanımlık bağlantı)
- Girişte “Ben robot değilim” kutusu ve sunucuda doğrulanan kısa toplama sorusu
- Yönetici onayından sonra öğretmen hesabına erişim
- Sınıf, öğrenci, etkinlik ve takvim notlarını yönetme
- Eğitim öğretim yılı, sınıf/grup, program, ders saatleri, haftalık ve yıllık toplamları içeren haftalık ders programı; Excel şablonu ile içe aktarma
- Sınıf bazlı günlük yoklama ve ödev/performans tamamlama takibi
- Token bakiyesiyle ders planı, rubrik ve 5 soruluk mini quiz şablonları
- Öğrenci/veli görüşme notlarını kullanıcıya özel şifreli saklama
- Açık paneli yazdırma veya tarayıcıdan PDF olarak kaydetme
- Yedi gün içindeki etkinlikler için öğretmen paneli uyarı bandı
- Karanlık tema ve kiremit, zeytin, gül kurusu renk seçenekleri
- Aranabilir ve öğretmen hesabına özel favorilenebilir özgün öğretmen rehberleri
- MEB öğretim programları ve taslak yıllık planlarına resmî kaynak bağlantıları
- Faydalı bağlantıları ekleme ve düzenleme
- Aylık 1000 token bakiyesiyle anında ders önerisi (analiz başına 450 uygulama tokeni)
- Her yeni etkinlikte kazanılan 5 öğretmen puanı ve aylık öğretmen sıralaması
- Yönetici panelinden kullanıcıları ve kullanım kayıtlarını yönetme

## Yerel çalıştırma

Gereksinimler: Python 3.10 veya üzeri ve PostgreSQL.

1. Depoyu klonlayın ve proje klasörüne girin.
2. Bağımlılıkları yükleyin:

   ```powershell
   py -m pip install -r requirements.txt
   ```

3. Proje kökünde `.env` dosyası oluşturup veritabanı bağlantısını ekleyin:

   ```dotenv
   DATABASE_URL=postgresql://kullanici:sifre@localhost:5432/ogretmenajandasi
   PARENT_NOTES_ENCRYPTION_KEY=Fernet-anahtarı
   SMTP_EMAIL=uygulama-gonderici-adresi
   SMTP_APP_PASSWORD=posta-uygulama-sifresi
   APP_BASE_URL=https://ogretmenajanda.vercel.app
   ```

   Fernet anahtarını `py -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"` komutuyla üretin. Aynı anahtarı Vercel'de Production ve Preview ortamlarına gizli değişken olarak ekleyin. Anahtar olmadan veli görüşme notları açılamaz; anahtarı güvenli yedekleyin ve değiştirmeyin.

4. Sunucuyu başlatın:

   ```powershell
   py server.py
   ```

5. Uygulamayı `http://localhost:8080` adresinde açın. Yerel çalıştırmada ilk veritabanı kurulumunda demo yönetici hesabı oluşturulur: `admin@ogretmenajandasi.local` / `Admin123!`. Yönetici girişi `/admin-giris` adresindedir. Bu demo parolasını gerçek ortamlarda kullanmayın.

Tablolar ilk başlatmada oluşturulur. Yerel veritabanı kayıtlarını sıfırlamak için veritabanı yöneticinizin araçlarını kullanın.

## Kullanım

Öğretmen kayıt formundan e-posta ve parola ile başvurun. Yönetici onayından sonra giriş yapıp sınıf, öğrenci, etkinlik ve not kayıtlarınızı oluşturabilirsiniz. Girişte “Ben robot değilim” kutusunu işaretleyip sunucuda doğrulanan basit toplama sorusunu yanıtlayın. Her öğretmene ayda 1000 uygulama tokeni tanımlanır; hızlı analiz ve ders içerik üretimi başına 450 token düşürülür. Kullanılmayan tokenler sonraki aya aktarılmaz. Analiz ve içerik şablonları uygulama içinde hazırlanır; harici AI servisine gönderilmez. Yeni etkinlik eklemek token harcatmaz ve o ayın öğretmen puanına 5 puan ekler; etkinliği düzenlemek veya silmek puanı değiştirmez. Veli görüşme notlarının şifresi `PARENT_NOTES_ENCRYPTION_KEY` ile korunur; bu anahtar veritabanı yedeğinden ayrı saklanmalıdır.

## Vercel dağıtımı

Proje, `api/index.py` Python sunucu işlevi ve `vercel.json` yönlendirmeleriyle Vercel üzerinde çalışacak şekilde düzenlenmiştir. Vercel proje ayarlarında PostgreSQL bağlantısını `DATABASE_URL`, e-posta göndericisini `SMTP_EMAIL` ve uygulama posta parolasını `SMTP_APP_PASSWORD` adıyla tanımlayın. `APP_BASE_URL` sıfırlama bağlantısının alan adını belirler; belirtilmezse canlı site adresi kullanılır. SMTP için varsayılan sunucu Gmail (`smtp.gmail.com:587`) olarak ayarlıdır; farklı bir sağlayıcı kullanılıyorsa `SMTP_HOST` ve `SMTP_PORT` değerlerini de tanımlayın. Üretim veritabanı şeması ilk API isteğinde oluşturulur; üretimde demo yönetici hesabı otomatik eklenmez.

## Proje yapısı

- `server.py`: API, oturum, veritabanı ve iş kuralları
- `api/index.py`: Vercel Python işlevi ve ilk veritabanı kurulumu
- `public/`: Türkçe arayüz, stiller ve tarayıcı kodu
- `requirements.txt`: Python bağımlılıkları
- `vercel.json`: Vercel yönlendirme ayarları

## Arayüz şablonu

Panel arayüzü Tabler Core 1.8.1 bileşenlerini ve sol menü düzenini kullanır. Tabler, MIT lisanslı açık kaynak bir Bootstrap arayüz kitidir: https://github.com/tabler/tabler. Stiller CDN üzerinden yüklenir; CDN erişilemezse uygulamanın yerel stilleri çalışmaya devam eder. Projeye özel renk ve panel ayarları `public/css/tabler-app.css` içindedir.

## Excel ile sınıf ve öğrenci aktarımı

Öğretmen panelinde **Sınıflarım → Excel’den sınıf ve öğrenci aktar** bölümünden `.xlsx`, `.xls` veya `.csv` dosyası seçilebilir. İlk çalışma sayfasında `Sınıf Adı`, `Kademe / Şube`, `Öğrenci Adı Soyadı` ve `Okul Numarası` sütunları kullanılır; indirilebilir şablon bu başlıklarla gelir. Her öğrenci ayrı satırda olmalıdır. Aynı sınıfın sonraki satırlarında sınıf hücresi boş bırakılabilir. Aktarım ön izlemesi sorunlu satırları ve eklenecek kayıtları gösterir. Aynı öğretmende sınıf adı ve kademesi eşleşirse mevcut sınıf kullanılır; okul numarası eşleşen öğrenci yeniden eklenmez. Okul numarası olmayan satırlarda aynı isimli öğrenci sınıf içinde yinelenmez.
