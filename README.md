# Öğretmen Ajandası

Öğretmenlerin sınıflarını, öğrencilerini, etkinliklerini ve takvim notlarını tek bir yerden yönetmesi için hazırlanmış Türkçe web uygulaması. Uygulama ayrıca faydalı bağlantılar, yaklaşan etkinlikler ve Gemini destekli ders/sınıf analizi sunar.

## Özellikler

- E-posta ve şifreyle öğretmen kaydı ve giriş
- Yönetici onayından sonra öğretmen hesabına erişim
- Sınıf, öğrenci, etkinlik ve takvim notlarını yönetme
- Faydalı bağlantıları ekleme ve düzenleme
- Aylık 1000 token bakiyesiyle Gemini destekli AI analizi (analiz başına 450 token)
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
   GEMINI_API_KEY=Google_AI_Studio_API_anahtariniz
   ```

   `Gemini_API_Key` ve `GOOGLE_API_KEY` adları da Gemini anahtarı için desteklenir. İsteğe bağlı `GEMINI_MODEL` değişkeni model adını seçer; varsayılan `gemini-3.8-flash`.

4. Sunucuyu başlatın:

   ```powershell
   py server.py
   ```

5. Uygulamayı `http://localhost:8080` adresinde açın. Yerel çalıştırmada ilk veritabanı kurulumunda demo yönetici hesabı oluşturulur: `admin@ogretmenajandasi.local` / `Admin123!`. Yönetici girişi `/admin-giris` adresindedir. Bu demo parolasını gerçek ortamlarda kullanmayın.

Tablolar ilk başlatmada oluşturulur. Yerel veritabanı kayıtlarını sıfırlamak için veritabanı yöneticinizin araçlarını kullanın.

## Kullanım

Öğretmen kayıt formundan e-posta ve parola ile başvurun. Yönetici onayından sonra giriş yapıp sınıf, öğrenci, etkinlik ve not kayıtlarınızı oluşturabilirsiniz. Her öğretmene ayda 1000 AI tokeni tanımlanır; her başarılı analiz 450 token düşürür. Kullanılmayan tokenler sonraki aya aktarılmaz. Yeni bir etkinlik eklemek token harcatmaz ve o ayın öğretmen puanına 5 puan ekler; etkinliği düzenlemek veya silmek puan kazandırmaz ya da puan düşürmez. AI analizinde yazdığınız metin Google Gemini'ye gönderilir; analiz sonucu öğretmene gösterilir ve uygulamada AI prompt/yanıt kaydı tutulmaz. Öğrenci adı veya kişisel bilgi girmeyin. Gemini anahtarı sunucu tarafında ortam değişkeni olarak tutulmalıdır.

## Vercel dağıtımı

Proje, `api/index.py` Python sunucu işlevi ve `vercel.json` yönlendirmeleriyle Vercel üzerinde çalışacak şekilde düzenlenmiştir. Vercel proje ayarlarında PostgreSQL bağlantısını `DATABASE_URL` adıyla; Gemini anahtarını `GEMINI_API_KEY` adıyla ekleyin. İsterseniz `GEMINI_MODEL` ile modeli belirleyebilirsiniz. Bu değişkenleri depoya veya istemci koduna koymayın. Üretim veritabanı şeması ilk API isteğinde oluşturulur; üretimde demo yönetici hesabı otomatik eklenmez.

## Proje yapısı

- `server.py`: API, oturum, veritabanı ve iş kuralları
- `api/index.py`: Vercel Python işlevi ve ilk veritabanı kurulumu
- `public/`: Türkçe arayüz, stiller ve tarayıcı kodu
- `requirements.txt`: Python bağımlılıkları
- `vercel.json`: Vercel yönlendirme ayarları
