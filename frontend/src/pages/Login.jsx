import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Alert, Button, Input } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const { login, loginError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ defaultValues: { email: '', password: '' } });

  const onSubmit = async (v) => {
    if (await login({ email: v.email.trim(), password: v.password })) {
      navigate(location.state?.from?.pathname || '/', { replace: true });
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to see your projects and tasks."
      footer={<>New here? <Link to="/register" className="font-medium text-teal-700 hover:underline">Create an account</Link></>}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {loginError && <Alert>{loginError.msg}</Alert>}
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email', { required: 'Email is required', pattern: { value: EMAIL_PATTERN, message: 'Enter a valid email address' } })}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password', { required: 'Password is required' })}
        />
        <Button type="submit" className="w-full" loading={isSubmitting}>Log in</Button>
      </form>
    </AuthShell>
  );
}
