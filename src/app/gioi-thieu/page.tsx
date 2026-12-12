import type { Metadata } from 'next';
import ContactForm from '@/components/about/ContactForm';
import StoreMap from '@/components/about/StoreMap';
import PageHero from '@/components/layout/PageHero';
import LocaleText from '@/components/layout/LocaleText';

export const metadata: Metadata = { title: 'Giới thiệu & Liên hệ — Mặt B' };

const h2 = 'border-b border-amber/30 pb-3 font-serif text-xs tracking-[0.3em] text-gold uppercase';
const section = 'scroll-mt-8 mt-14';
const link = 'text-gold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold';

export default function AboutPage() {
  return (
    <>
    <PageHero
      title={<LocaleText vi="GIỚI THIỆU & LIÊN HỆ" en="ABOUT & CONTACT" />}
      subtitle={<LocaleText vi="Mặt B — tiệm đĩa than cho đôi tai chậm." en="Mặt B — a vinyl record shop for unhurried ears." />}
      width="max-w-4xl"
    />
    <div className="mx-auto w-full max-w-4xl px-6 pb-20 pt-2 md:px-12">
      <section id="cau-chuyen" aria-labelledby="story-heading" className={section}>
        <h2 id="story-heading" className={h2}>Câu chuyện của tiệm</h2>
        <div className="mt-5 space-y-4 leading-relaxed text-cream/90">
          <p>
            Mỗi tấm đĩa than có hai mặt. Mặt A là bài hát cả thế giới đã thuộc; Mặt B là những ca khúc nằm phía sau, ít được
            nhắc đến nhưng thường là nơi người nghe tìm thấy điều riêng của mình. Tiệm mang tên Mặt B vì thế.
          </p>
          <p>
            Chúng tôi chọn đĩa theo cách một người bạn chọn quà: từ nhạc Việt thập niên cũ, jazz, rock, lofi cho đến
            những bản không lời để làm việc. Mỗi đĩa đều được kiểm tra, nghe thử, ghi rõ tình trạng bìa và đĩa trước khi lên kệ.
          </p>
          <p>
            Ở đây bạn có thể nghe thử từng bản ngay trên website, rồi mang về nhà tấm đĩa mình thật sự muốn nghe.
          </p>
        </div>
      </section>

      <section id="doi-tra" aria-labelledby="returns-heading" className={section}>
        <h2 id="returns-heading" className={h2}>Chính sách đổi trả</h2>
        <ul className="mt-5 list-disc space-y-2 pl-5 leading-relaxed text-cream/90 marker:text-gold">
          <li>Đổi trả trong 7 ngày kể từ khi nhận hàng nếu đĩa lỗi, trầy xước nặng hoặc không đúng mô tả.</li>
          <li>Đĩa cần còn nguyên bìa, túi lót và hộp bảo vệ; vui lòng giữ lại hộp vận chuyển.</li>
          <li>Không áp dụng đổi trả với đĩa đã bóc seal vì lý do đổi ý. Đĩa lỗi từ nhà sản xuất vẫn được đổi.</li>
          <li>Hoàn tiền về hình thức thanh toán ban đầu trong 3–5 ngày làm việc sau khi tiệm nhận lại đĩa.</li>
        </ul>
      </section>

      <section id="van-chuyen" aria-labelledby="shipping-heading" className={section}>
        <h2 id="shipping-heading" className={h2}>Vận chuyển &amp; đóng gói</h2>
        <div className="mt-5 space-y-4 leading-relaxed text-cream/90">
          <p>
            Giao tiêu chuẩn 30.000 ₫ (miễn phí cho đơn từ 1.500.000 ₫), giao nhanh 50.000 ₫. Nội thành Hà Nội và TP.HCM nhận
            trong 1–2 ngày, các tỉnh khác 3–5 ngày làm việc.
          </p>
          <p>
            Đĩa than rất dễ cong vênh khi gặp nóng và áp lực. Vì vậy mỗi đơn được đóng phẳng giữa hai tấm bìa cứng chống cong,
            đĩa nằm trong túi lót chống tĩnh điện, bìa đĩa có túi nhựa bảo vệ, bên ngoài là hộp carton dày dán nhãn
            &ldquo;Hàng dễ vỡ — Không bẻ cong&rdquo;.
          </p>
        </div>
      </section>

      <section id="bao-mat" aria-labelledby="privacy-heading" className={section}>
        <h2 id="privacy-heading" className={h2}>Bảo mật</h2>
        <div className="mt-5 space-y-4 leading-relaxed text-cream/90">
          <p>
            Đây là website minh họa cho đồ án môn học. Mọi dữ liệu bạn nhập (tài khoản, giỏ hàng, danh sách yêu thích, đơn hàng,
            lời nhắn liên hệ) chỉ được lưu cục bộ trong trình duyệt của bạn bằng localStorage và không được gửi tới bất kỳ máy chủ nào.
          </p>
          <p>
            Vì là bản demo, mật khẩu chỉ lưu thô trên máy bạn: vui lòng không dùng mật khẩu thật của bất kỳ dịch vụ nào.
            Xóa dữ liệu trình duyệt là toàn bộ thông tin sẽ biến mất.
          </p>
        </div>
      </section>

      <section id="lien-he" aria-labelledby="contact-heading" className={section}>
        <h2 id="contact-heading" className={h2}>Liên hệ</h2>
        <div className="mt-6 grid gap-10 md:grid-cols-2">
          <div>
            <address className="space-y-2 not-italic leading-relaxed text-cream/90">
              <p>27 Hàng Bồ, Hoàn Kiếm, Hà Nội</p>
              <p>Hotline: <a className={link} href="tel:0243999888">024 3999 888</a></p>
              <p>Email: <a className={link} href="mailto:xinchao@matb.example">xinchao@matb.example</a></p>
              <p>Mở cửa 9:00 – 21:00, mỗi ngày</p>
            </address>
            <StoreMap />
          </div>
          <ContactForm />
        </div>
      </section>
    </div>
    </>
  );
}
