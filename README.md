# Öğretmen Ajandası

Öğretmenlerin sınıflarını, öğrencilerini, etkinliklerini ve takvim notlarını tek bir yerden yönetmesi için hazırlanmış Türkçe web uygulaması. Uygulama ayrıca faydalı bağlantılar, yaklaşan etkinlikler, hızlı ders önerileri ve aylık öğretmen puan tablosu sunar.

## Özellikler

- E-posta ve şifreyle öğretmen kaydı ve giriş
- Girişte “Ben robot değilim” kutusu ve sunucuda doğrulanan kısa toplama sorusu
- Yönetici onayından sonra öğretmen hesabına erişim
- Sınıf, öğrenci, etkinlik ve takvim notlarını yönetme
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
   ```

4. Sunucuyu başlatın:

   ```powershell
   py server.py
   ```

5. Uygulamayı `http://localhost:8080` adresinde açın. Yerel çalıştırmada ilk veritabanı kurulumunda demo yönetici hesabı oluşturulur: `admin@ogretmenajandasi.local` / `Admin123!`. Yönetici girişi `/admin-giris` adresindedir. Bu demo parolasını gerçek ortamlarda kullanmayın.

Tablolar ilk başlatmada oluşturulur. Yerel veritabanı kayıtlarını sıfırlamak için veritabanı yöneticinizin araçlarını kullanın.

## Kullanım

Öğretmen kayıt formundan e-posta ve parola ile başvurun. Yönetici onayından sonra giriş yapıp sınıf, öğrenci, etkinlik ve not kayıtlarınızı oluşturabilirsiniz. Girişte “Ben robot değilim” kutusunu işaretleyip sunucuda doğrulanan basit toplama sorusunu yanıtlayın. Her öğretmene ayda 1000 uygulama tokeni tanımlanır; her hızlı analiz 450 token düşürür. Kullanılmayan tokenler sonraki aya aktarılmaz. Analiz metni uygulama içinde basit konu eşleştirmeleriyle anında öneriye dönüştürülür; harici AI servisine gönderilmez ve yönetici paneline kaydedilmez. Yeni etkinlik eklemek token harcatmaz ve o ayın öğretmen puanına 5 puan ekler; etkinliği düzenlemek veya silmek puanı değiştirmez.

## Vercel dağıtımı

Proje, `api/index.py` Python sunucu işlevi ve `vercel.json` yönlendirmeleriyle Vercel üzerinde çalışacak şekilde düzenlenmiştir. Vercel proje ayarlarında PostgreSQL bağlantısını `DATABASE_URL` adıyla tanımlayın. Üretim veritabanı şeması ilk API isteğinde oluşturulur; üretimde demo yönetici hesabı otomatik eklenmez.

## Proje yapısı

- `server.py`: API, oturum, veritabanı ve iş kuralları
- `api/index.py`: Vercel Python işlevi ve ilk veritabanı kurulumu
- `public/`: Türkçe arayüz, stiller ve tarayıcı kodu
- `requirements.txt`: Python bağımlılıkları
- `vercel.json`: Vercel yönlendirme ayarları
