import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Alert, Button, Input } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EMAIL_PATTERN } from './Login';

export default function Register() {
  const { register: signUp, registerError } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { full_name: '', email: '', password: '', confirm: '' },
  });

  const onSubmit = async (v) => {
    if (await signUp({ full_name: v.full_name.trim(), email: v.email.trim(), password: v.password })) {
      toast.success('Account created. Welcome aboard!');
      navigate('/', { replace: true });
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start organising projects and tasks with your team."
      footer={<>Already registered? <Link to="/login" className="font-medium text-teal-700 hover:underline">Log in</Link></>}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {registerError && <Alert>{registerError.msg}</Alert>}
        <Input
          label="Full name"
          autoComplete="name"
          error={errors.full_name?.message}
          {...register('full_name', {
            validate: (v) => v.trim().length > 0 || 'Full name is required',
            maxLength: { value: 120, message: 'Name must be 120 characters or fewer' },
          })}
        />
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
          autoComplete="new-password"
          hint="At least 8 characters, with a letter and a number"
          error={errors.password?.message}
          {...register('password', {
            required: 'Password is required',
            minLength: { value: 8, message: 'Password must be at least 8 characters' },
            maxLength: { value: 72, message: 'Password must be 72 characters or fewer' },
            validate: (v) => (/[A-Za-z]/.test(v) && /\d/.test(v)) || 'Password needs at least one letter and one number',
          })}
        />
        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...register('confirm', {
            required: 'Please confirm your password',
            validate: (v) => v === getValues('password') || 'Passwords do not match',
          })}
        />
        <Button type="submit" className="w-full" loading={isSubmitting}>Create account</Button>
      </form>
    </AuthShell>
  );
}
