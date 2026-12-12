'use client';

import { useId, useMemo, useState } from 'react';
import { useAuth } from '@/store/auth';
import { useModeration } from '@/store/moderation';
import { useHydrated } from '@/hooks/useHydrated';
import { useL } from '@/hooks/useLocale';

export default function AlbumReviews({
  albumSlug,
  albumTitle,
}: {
  albumSlug: string;
  albumTitle: string;
}) {
  const uid = useId();
  const hydrated = useHydrated();
  const l = useL();
  const user = useAuth((s) => s.user);
  const allReviews = useModeration((s) => s.reviews);
  const submitReview = useModeration((s) => s.submitReview);

  const [authorName, setAuthorName] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState('');
  const [error, setError] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const effectiveAuthor = authorName ?? (hydrated ? user?.name ?? '' : '');

  const approved = useMemo(() => {
    if (!hydrated) return [];
    return allReviews.filter((r) => r.albumSlug === albumSlug && r.status === 'approved');
  }, [hydrated, allReviews, albumSlug]);

  const avgRating = useMemo(() => {
    if (approved.length === 0) return null;
    const sum = approved.reduce((acc, r) => acc + r.rating, 0);
    return (sum / approved.length).toFixed(1);
  }, [approved]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const name = effectiveAuthor.trim();
    const body = content.trim();
    if (!name) {
      setError(l('Vui lòng nhập tên hiển thị của bạn.', 'Please enter your display name.'));
      return;
    }
    if (body.length < 10) {
      setError(l('Cảm nhận cần ít nhất 10 ký tự.', 'Your review needs at least 10 characters.'));
      return;
    }
    setError('');
    const saved = submitReview({ albumSlug, albumTitle, authorName: name, rating, content: body });
    setContent('');
    setSubmittedNotice(
      saved.status === 'flagged'
        ? l(
            'Cảm nhận của bạn đã được ghi nhận và đang được hệ thống kiểm duyệt thủ công.',
            'Your review has been recorded and queued for manual moderation.',
          )
        : l(
            'Cảm ơn bạn! Đánh giá đã được gửi vào hàng chờ kiểm duyệt trước khi hiển thị công khai.',
            'Thank you! Your review has been submitted for moderation before publishing.',
          ),
    );
  }

  return (
    <section aria-labelledby="reviews-heading" className="mt-14 max-w-3xl border-t border-amber/30 pt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="reviews-heading" className="font-serif text-2xl text-cream">
          {l('Cảm nhận người nghe', 'Listener Reviews')}
        </h2>
        {avgRating && (
          <p className="text-sm text-gold">
            ★ {avgRating} / 5{' '}
            <span className="text-cream/70">
              ({approved.length} {l('đánh giá đã duyệt', approved.length === 1 ? 'approved review' : 'approved reviews')})
            </span>
          </p>
        )}
      </div>

      {!hydrated ? (
        <p className="mt-4 text-sm text-cream/70">{l('Đang tải đánh giá…', 'Loading reviews…')}</p>
      ) : approved.length === 0 ? (
        <p className="mt-4 text-sm text-cream/75">
          {l(
            'Chưa có cảm nhận công khai nào cho đĩa này. Hãy là người đầu tiên chia sẻ sau khi nghe thử.',
            'No public reviews yet for this pressing. Be the first to share your thoughts.',
          )}
        </p>
      ) : (
        <ul className="mt-5 space-y-4">
          {approved.map((r) => (
            <li key={r.id} className="rounded-md border border-amber/30 bg-umber/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium text-cream">{r.authorName}</p>
                <p className="text-xs text-gold" aria-label={`Đánh giá ${r.rating} trên 5 sao`}>
                  {'★'.repeat(r.rating)}
                  <span className="text-cream/30">{'★'.repeat(5 - r.rating)}</span>
                </p>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-cream/85">{r.content}</p>
              <p className="mt-2 text-xs text-cream/60">
                {new Date(r.createdAt).toLocaleDateString('vi-VN')}
              </p>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={onSubmit} noValidate className="mt-8 rounded-md border border-amber/35 bg-umber/40 p-5">
        <h3 className="font-serif text-xs tracking-[0.26em] text-gold uppercase">
          {l('Gửi cảm nhận của bạn', 'Write a review')}
        </h3>
        <p className="mt-1 text-xs text-cream/70">
          {l(
            'Mọi bình luận đều đi qua khâu kiểm duyệt nội dung để giữ không gian nghe nhạc sạch sẽ.',
            'All reviews pass through moderation to keep our listening room clean.',
          )}
        </p>

        {submittedNotice && (
          <p role="status" className="mt-4 rounded-sm border border-gold/50 bg-gold/10 px-4 py-3 text-sm text-gold">
            {submittedNotice}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-sm border border-[#ff9a8a]/50 bg-velvet/40 px-4 py-2.5 text-sm text-[#ff9a8a]">
            {error}
          </p>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${uid}-name`} className="block text-sm text-cream/85">
              {l('Tên hiển thị', 'Display name')}
            </label>
            <input
              id={`${uid}-name`}
              type="text"
              value={effectiveAuthor}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder={l('Ví dụ: Minh Khôi', 'e.g. Alex Nguyen')}
              className="mt-1.5 w-full rounded-sm border border-amber/50 bg-ink px-3.5 py-2 text-sm text-cream placeholder:text-cream/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            />
          </div>

          <fieldset>
            <legend className="block text-sm text-cream/85">{l('Đánh giá', 'Rating')}</legend>
            <div className="mt-1.5 flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  aria-pressed={rating === n}
                  aria-label={`${n} ${l('sao', 'stars')}`}
                  className={`rounded-sm border px-2.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                    n <= rating
                      ? 'border-gold bg-gold/15 text-gold'
                      : 'border-amber/40 bg-ink text-cream/50 hover:text-cream'
                  }`}
                >
                  ★
                </button>
              ))}
              <span className="ml-2 text-xs text-cream/70">{rating}/5</span>
            </div>
          </fieldset>
        </div>

        <div className="mt-4">
          <label htmlFor={`${uid}-content`} className="block text-sm text-cream/85">
            {l('Nội dung cảm nhận', 'Your review')}
          </label>
          <textarea
            id={`${uid}-content`}
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={l('Chất lượng bản ép, cảm xúc khi nghe Mặt B...', 'Pressing quality, sound warmth, favorite Side B track...')}
            className="mt-1.5 w-full rounded-sm border border-amber/50 bg-ink px-3.5 py-2 text-sm text-cream placeholder:text-cream/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          />
        </div>

        <div className="mt-4">
          <button
            type="submit"
            className="rounded-sm bg-gold px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            {l('Gửi kiểm duyệt', 'Submit for review')}
          </button>
        </div>
      </form>
    </section>
  );
}
