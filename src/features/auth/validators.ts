import { lazyValidator } from '../../lib/forms';

const validators = () => import('../../lib/validators.gen');
export const LoginRequest = lazyValidator(() => validators().then((m) => m.LoginRequest));
export const RegisterRequest = lazyValidator(() => validators().then((m) => m.RegisterRequest));
if (typeof window !== 'undefined') (window.requestIdleCallback ?? setTimeout)(() => void LoginRequest.load());
