'use client';

import { useId, useState } from 'react';
import { useAuth } from '@/store/auth';
import { MIN_PASSWORD, validateRegister, type FieldErrors } from '@/lib/forms';
import FormField, { ErrorSummary, fieldProps, primaryButton } from '@/components/ui/FormField';

type Keys = 'name' | 'email' | 'password';
const ORDER: Keys[] = ['name', 'email', 'password'];

/** Đăng ký giả lập (lưu cục bộ); chuyển trang do AuthTabs xử lý khi `user` có giá trị. */
export default function RegisterForm({ onSuccess }: { onSuccess?: () => void }) {
  const uid = useId();
  const register = useAuth((s) => s.register);
  const [v, setV] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors<Keys>>({});
  const id = (k: Keys) => `${uid}-reg-${k}`;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    let errs = validateRegister(v);
    if (Object.keys(errs).length === 0) {
      const res = register(v.name, v.email, v.password);
      if (res.ok) {
        setV({ name: '', email: '', password: '' }); // trang được Next giữ lại ở nền: không để mật khẩu nằm lại trong form
        setErrors({});
        onSuccess?.();
        return;
      }
      errs = { email: res.error ?? 'Không đăng ký được' };
    }
    setErrors(errs);
    const first = ORDER.find((k) => errs[k]);
    if (first) document.getElementById(id(first))?.focus();
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4">
      {Object.keys(errors).length > 0 && <ErrorSummary>Vui lòng kiểm tra lại các ô được đánh dấu</ErrorSummary>}
      <FormField id={id('name')} label="Họ và tên" error={errors.name}>
        <input
          {...fieldProps(id('name'), errors.name)}
          autoComplete="name"
          value={v.name}
          onChange={(e) => setV({ ...v, name: e.target.value })}
        />
      </FormField>
      <FormField id={id('email')} label="Email" error={errors.email}>
        <input
          {...fieldProps(id('email'), errors.email)}
          type="email"
          autoComplete="email"
          value={v.email}
          onChange={(e) => setV({ ...v, email: e.target.value })}
        />
      </FormField>
      <FormField id={id('password')} label={`Mật khẩu (ít nhất ${MIN_PASSWORD} ký tự)`} error={errors.password}>
        <input
          {...fieldProps(id('password'), errors.password)}
          type="password"
          autoComplete="new-password"
          value={v.password}
          onChange={(e) => setV({ ...v, password: e.target.value })}
        />
      </FormField>
      <div>
        <button type="submit" className={primaryButton}>Tạo tài khoản</button>
      </div>
    </form>
  );
}
