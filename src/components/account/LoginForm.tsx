'use client';

import { useId, useState } from 'react';
import { useAuth } from '@/store/auth';
import { validateLogin, type FieldErrors } from '@/lib/forms';
import FormField, { ErrorSummary, fieldProps, primaryButton } from '@/components/ui/FormField';

type Keys = 'email' | 'password';

/** Đăng nhập giả lập; chuyển trang do AuthTabs xử lý khi `user` có giá trị. */
export default function LoginForm({ onSuccess }: { onSuccess?: () => void }) {
  const uid = useId();
  const login = useAuth((s) => s.login);
  const [v, setV] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors<Keys>>({});
  const [serverError, setServerError] = useState('');
  const id = (k: Keys) => `${uid}-login-${k}`;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError('');
    const errs = validateLogin(v);
    setErrors(errs);
    const first = (['email', 'password'] as const).find((k) => errs[k]);
    if (first) return document.getElementById(id(first))?.focus();
    const res = login(v.email, v.password);
    if (res.ok) {
      setV({ email: '', password: '' }); // trang được Next giữ lại ở nền: không để mật khẩu nằm lại trong form
      setErrors({});
      onSuccess?.();
    } else {
      setServerError(res.error ?? 'Đăng nhập không thành công');
      document.getElementById(id('email'))?.focus();
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4">
      {Object.keys(errors).length > 0 && <ErrorSummary>Vui lòng kiểm tra lại các ô được đánh dấu</ErrorSummary>}
      {serverError && <ErrorSummary>{serverError}</ErrorSummary>}
      <FormField id={id('email')} label="Email" error={errors.email}>
        <input
          {...fieldProps(id('email'), errors.email)}
          type="email"
          autoComplete="email"
          value={v.email}
          onChange={(e) => setV({ ...v, email: e.target.value })}
        />
      </FormField>
      <FormField id={id('password')} label="Mật khẩu" error={errors.password}>
        <input
          {...fieldProps(id('password'), errors.password)}
          type="password"
          autoComplete="current-password"
          value={v.password}
          onChange={(e) => setV({ ...v, password: e.target.value })}
        />
      </FormField>
      <div>
        <button type="submit" className={primaryButton}>Đăng nhập</button>
      </div>
    </form>
  );
}
