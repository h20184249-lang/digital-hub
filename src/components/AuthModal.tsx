import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Phone,
  ShieldCheck,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react';
import { AuthMethod, AuthUser, Language, SiteSettings, UserProfile } from '../types/marketplace';
import {
  AuthApiError,
  loginWithEmail,
  loginWithPhone,
  normalizeEmailAddressClient,
  normalizePhoneForCountryClient,
  registerWithEmail,
  registerWithPhone,
  resetPasswordWithRecoveryCode,
} from '../lib/authClient';
import { GLOBAL_COUNTRIES, getCountryInfo } from '../lib/globalCatalog';
import { useGlobalPreferences } from '../lib/currencyContext';
import { DigitalHubLogo } from './DigitalHubLogo';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  settings?: SiteSettings;
  initialMode?: 'login' | 'register';
  initialReferralCode?: string;
  onReferralCapture: (code: string) => void;
  onAuthSuccess: (user: AuthUser, profile: UserProfile, isNewAccount: boolean, keepModalOpen?: boolean) => void;
  supportTelegramUrl?: string;
  supportWhatsappUrl?: string;
}

type ModalMode = 'login' | 'register' | 'reset';

function getPasswordStrength(password: string, lang: Language): {
  score: number;
  label: string;
  color: string;
} {
  if (!password) {
    return { score: 0, label: '', color: 'bg-gray-200' };
  }
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) {
    return {
      score: 1,
      label: lang === 'bn' ? 'দুর্বল' : 'Weak',
      color: 'bg-[#DC2626]',
    };
  }
  if (score === 2) {
    return {
      score: 2,
      label: lang === 'bn' ? 'মাঝারি' : 'Fair',
      color: 'bg-amber-500',
    };
  }
  if (score === 3) {
    return {
      score: 3,
      label: lang === 'bn' ? 'ভালো' : 'Good',
      color: 'bg-emerald-500',
    };
  }
  return {
    score: 4,
    label: lang === 'bn' ? 'শক্তিশালী' : 'Strong',
    color: 'bg-[#16A34A]',
  };
}

export function AuthModal({
  open,
  onClose,
  lang,
  settings,
  initialMode = 'login',
  initialReferralCode = '',
  onReferralCapture,
  onAuthSuccess,
  supportTelegramUrl = 'https://t.me/zenvoofficial',
  supportWhatsappUrl = 'https://wa.me/8801352838945',
}: AuthModalProps) {
  const globalPrefs = useGlobalPreferences();
  const registrationAllowed = settings?.registrationEnabled !== false;
  const phoneAuthAllowed = settings?.phoneAuthEnabled !== false;
  const emailAuthAllowed = settings?.emailAuthEnabled !== false;

  const [mode, setMode] = useState<ModalMode>(initialMode);
  const [authMethod, setAuthMethod] = useState<AuthMethod>(() =>
    !phoneAuthAllowed && emailAuthAllowed ? 'email' : 'phone'
  );
  const [phoneCountryCode, setPhoneCountryCode] = useState<string>(globalPrefs.countryCode || 'BD');
  const [fullName, setFullName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorCode, setErrorCode] = useState('');

  // Post-registration or post-reset one-time recovery code display
  const [issuedRecoveryCode, setIssuedRecoveryCode] = useState('');
  const [issuedKind, setIssuedKind] = useState<'register' | 'reset' | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode === 'register' && !registrationAllowed ? 'login' : initialMode);
      if (!phoneAuthAllowed && emailAuthAllowed) {
        setAuthMethod('email');
      } else if (phoneAuthAllowed && !emailAuthAllowed) {
        setAuthMethod('phone');
      }
      setPhoneCountryCode(globalPrefs.countryCode || 'BD');
      setErrorMsg('');
      setErrorCode('');
      setIssuedRecoveryCode('');
      setIssuedKind(null);
      setCopiedCode(false);
      setPassword('');
      setConfirmPassword('');
      setRecoveryCodeInput('');
      setShowPassword(false);
      setShowConfirmPassword(false);
      if (initialReferralCode) {
        setReferralCode(initialReferralCode);
      }
    }
  }, [open, initialMode, initialReferralCode, registrationAllowed, phoneAuthAllowed, emailAuthAllowed, globalPrefs.countryCode]);

  const selectedCountryInfo = useMemo(() => getCountryInfo(phoneCountryCode), [phoneCountryCode]);
  const normalizedPhone = useMemo(
    () => normalizePhoneForCountryClient(phoneInput, selectedCountryInfo.dialCode),
    [phoneInput, selectedCountryInfo.dialCode]
  );
  const normalizedEmail = useMemo(() => normalizeEmailAddressClient(emailInput), [emailInput]);
  const strength = useMemo(() => getPasswordStrength(password, lang), [password, lang]);

  if (!open) return null;

  const switchMode = (next: ModalMode) => {
    setMode(next);
    setErrorMsg('');
    setErrorCode('');
    setPassword('');
    setConfirmPassword('');
    setRecoveryCodeInput('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const switchMethod = (next: AuthMethod) => {
    if (next === authMethod) return;
    setAuthMethod(next);
    setErrorMsg('');
    setErrorCode('');
  };

  const handleCopyRecoveryCode = () => {
    if (!issuedRecoveryCode) return;
    navigator.clipboard.writeText(issuedRecoveryCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setErrorCode('');

    if (authMethod === 'email') {
      const normalized = normalizeEmailAddressClient(emailInput);
      if (!normalized) {
        setErrorMsg(
          lang === 'bn'
            ? 'সঠিক ইমেইল ঠিকানা লিখুন (যেমন: name@gmail.com)।'
            : 'Please enter a valid email address (e.g. name@gmail.com).'
        );
        setErrorCode('auth/invalid-email');
        return;
      }
      if (!password) {
        setErrorMsg(lang === 'bn' ? 'আপনার পাসওয়ার্ড লিখুন।' : 'Please enter your password.');
        return;
      }

      setBusy(true);
      try {
        const res = await loginWithEmail({
          email: normalized,
          password,
        });
        onAuthSuccess(res.user, res.profile, false, false);
        onClose();
      } catch (err) {
        if (err instanceof AuthApiError) {
          setErrorCode(err.code);
          setErrorMsg(err.message);
        } else {
          setErrorMsg(
            lang === 'bn'
              ? 'লগইন সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
              : 'Unable to sign in. Please try again.'
          );
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    const normalized = normalizePhoneForCountryClient(phoneInput, selectedCountryInfo.dialCode);
    if (!normalized) {
      setErrorMsg(
        selectedCountryInfo.code === 'BD'
          ? lang === 'bn'
            ? 'সঠিক ১১-ডিজিট বাংলাদেশি মোবাইল নম্বর লিখুন (যেমন: 017XXXXXXXX)।'
            : 'Please enter a valid 11-digit Bangladesh mobile number (e.g. 017XXXXXXXX).'
          : lang === 'bn'
            ? `সঠিক মোবাইল নম্বর লিখুন (${selectedCountryInfo.dialCode} সহ)।`
            : `Please enter a valid mobile number for ${selectedCountryInfo.nameEn} (${selectedCountryInfo.dialCode}).`
      );
      setErrorCode('auth/invalid-phone-number');
      return;
    }
    if (!password) {
      setErrorMsg(lang === 'bn' ? 'আপনার পাসওয়ার্ড লিখুন।' : 'Please enter your password.');
      return;
    }

    setBusy(true);
    try {
      const res = await loginWithPhone({
        phone: normalized,
        password,
        countryCode: selectedCountryInfo.code,
      });
      onAuthSuccess(res.user, res.profile, false, false);
      onClose();
    } catch (err) {
      if (err instanceof AuthApiError) {
        setErrorCode(err.code);
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          lang === 'bn'
            ? 'লগইন সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Unable to sign in. Please try again.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setErrorCode('');

    const cleanName = fullName.trim();
    if (cleanName.length < 2) {
      setErrorMsg(
        lang === 'bn'
          ? 'অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।'
          : 'Please enter your full name (at least 2 characters).'
      );
      return;
    }

    if (authMethod === 'email') {
      const normalized = normalizeEmailAddressClient(emailInput);
      if (!normalized) {
        setErrorMsg(
          lang === 'bn'
            ? 'সঠিক ইমেইল ঠিকানা লিখুন (যেমন: name@gmail.com)।'
            : 'Please enter a valid email address (e.g. name@gmail.com).'
        );
        setErrorCode('auth/invalid-email');
        return;
      }
      if (password.length < 6) {
        setErrorMsg(
          lang === 'bn'
            ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
            : 'Password must be at least 6 characters long.'
        );
        return;
      }
      if (strength.score < 2) {
        setErrorMsg(
          lang === 'bn'
            ? 'আরও শক্তিশালী পাসওয়ার্ড দিন (কমপক্ষে ৮ অক্ষর অথবা অক্ষর ও সংখ্যার সমন্বয়ে ৬+ অক্ষর)।'
            : 'Please use a stronger password (at least 8 characters, or 6+ characters with letters and numbers).'
        );
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg(
          lang === 'bn'
            ? 'পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মেলেনি।'
            : 'Password and Confirm Password do not match.'
        );
        return;
      }

      if (referralCode.trim()) {
        onReferralCapture(referralCode.trim().toUpperCase());
      }

      setBusy(true);
      try {
        const res = await registerWithEmail({
          fullName: cleanName,
          email: normalized,
          password,
          confirmPassword,
          referralCode: referralCode.trim().toUpperCase(),
          language: lang,
          countryCode: selectedCountryInfo.code,
          preferredCurrency: globalPrefs.currencyCode || selectedCountryInfo.defaultCurrency,
        });
        onAuthSuccess(res.user, res.profile, true, true);
        setIssuedRecoveryCode(res.recoveryCode);
        setIssuedKind('register');
      } catch (err) {
        if (err instanceof AuthApiError) {
          setErrorCode(err.code);
          setErrorMsg(err.message);
        } else {
          setErrorMsg(
            lang === 'bn'
              ? 'অ্যাকাউন্ট তৈরি করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
              : 'Could not create account. Please try again.'
          );
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    const normalized = normalizePhoneForCountryClient(phoneInput, selectedCountryInfo.dialCode);
    if (!normalized) {
      setErrorMsg(
        selectedCountryInfo.code === 'BD'
          ? lang === 'bn'
            ? 'সঠিক ১১-ডিজিট বাংলাদেশি মোবাইল নম্বর লিখুন (যেমন: 017XXXXXXXX বা +88017XXXXXXXX)।'
            : 'Please enter a valid Bangladesh mobile number (e.g. 017XXXXXXXX or +88017XXXXXXXX).'
          : lang === 'bn'
            ? `সঠিক আন্তর্জাতিক মোবাইল নম্বর লিখুন (${selectedCountryInfo.dialCode})।`
            : `Please enter a valid mobile number for ${selectedCountryInfo.nameEn} (${selectedCountryInfo.dialCode}).`
      );
      setErrorCode('auth/invalid-phone-number');
      return;
    }

    if (password.length < 6) {
      setErrorMsg(
        lang === 'bn'
          ? 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
          : 'Password must be at least 6 characters long.'
      );
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg(
        lang === 'bn'
          ? 'পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মেলেনি।'
          : 'Password and Confirm Password do not match.'
      );
      return;
    }

    if (referralCode.trim()) {
      onReferralCapture(referralCode.trim().toUpperCase());
    }

    setBusy(true);
    try {
      const res = await registerWithPhone({
        fullName: cleanName,
        phone: normalized,
        password,
        confirmPassword,
        referralCode: referralCode.trim().toUpperCase(),
        language: lang,
        countryCode: selectedCountryInfo.code,
        preferredCurrency: globalPrefs.currencyCode || selectedCountryInfo.defaultCurrency,
      });
      // Immediately sync authenticated user into parent app state while keeping modal open for backup code
      onAuthSuccess(res.user, res.profile, true, true);
      setIssuedRecoveryCode(res.recoveryCode);
      setIssuedKind('register');
    } catch (err) {
      if (err instanceof AuthApiError) {
        setErrorCode(err.code);
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          lang === 'bn'
            ? 'অ্যাকাউন্ট তৈরি করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Could not create account. Please try again.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setErrorCode('');

    let normalizedPhoneVal = '';
    let normalizedEmailVal = '';

    if (authMethod === 'email') {
      const normalized = normalizeEmailAddressClient(emailInput);
      if (!normalized) {
        setErrorMsg(
          lang === 'bn'
            ? 'সঠিক ইমেইল ঠিকানা লিখুন।'
            : 'Please enter a valid email address.'
        );
        return;
      }
      normalizedEmailVal = normalized;
    } else {
      const normalized = normalizePhoneForCountryClient(phoneInput, selectedCountryInfo.dialCode);
      if (!normalized) {
        setErrorMsg(
          lang === 'bn'
            ? `সঠিক মোবাইল নম্বর লিখুন (${selectedCountryInfo.dialCode})।`
            : `Please enter a valid mobile number (${selectedCountryInfo.dialCode}).`
        );
        return;
      }
      normalizedPhoneVal = normalized;
    }

    if (recoveryCodeInput.trim().length < 6) {
      setErrorMsg(
        lang === 'bn'
          ? 'সঠিক ব্যাকআপ রিকভারি কোড (যেমন: DH-XXXX-XXXX) লিখুন।'
          : 'Please enter your valid backup recovery code (e.g. DH-XXXX-XXXX).'
      );
      return;
    }

    if (password.length < 6) {
      setErrorMsg(
        lang === 'bn'
          ? 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
          : 'New password must be at least 6 characters long.'
      );
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg(
        lang === 'bn'
          ? 'নতুন পাসওয়ার্ড দুটি মেলেনি।'
          : 'New passwords do not match.'
      );
      return;
    }

    setBusy(true);
    try {
      const res = await resetPasswordWithRecoveryCode({
        authMethod,
        phone: normalizedPhoneVal || undefined,
        email: normalizedEmailVal || undefined,
        recoveryCode: recoveryCodeInput.trim().toUpperCase(),
        newPassword: password,
        confirmPassword,
      });
      setIssuedRecoveryCode(res.newRecoveryCode);
      setIssuedKind('reset');
    } catch (err) {
      if (err instanceof AuthApiError) {
        setErrorCode(err.code);
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          lang === 'bn'
            ? 'পাসওয়ার্ড রিসেট করা যায়নি। রিকভারি কোড যাচাই করে আবার চেষ্টা করুন।'
            : 'Could not reset password. Please verify your recovery code and try again.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#06142F]/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-[440px] bg-white dark:bg-[#192943] rounded-3xl shadow-2xl border border-[#CBD5E1] dark:border-[#263752] overflow-hidden my-auto">
        {/* Header Bar */}
        <div className="px-5 py-4 bg-slate-50 dark:bg-[#0B1933] border-b border-[#CBD5E1] dark:border-[#263752] flex items-center justify-between">
          <DigitalHubLogo compact siteName={settings?.siteName} logoUrl={settings?.logoUrl} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="w-8 h-8 rounded-xl bg-white dark:bg-[#192943] border border-[#CBD5E1] dark:border-[#263752] text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto text-slate-900 dark:text-[#FFFFFF]">
          {/* Post-Registration / Post-Reset Recovery Code Screen */}
          {issuedRecoveryCode && issuedKind ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    {issuedKind === 'register'
                      ? lang === 'bn'
                        ? 'অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে!'
                        : 'Account Created Successfully!'
                      : lang === 'bn'
                        ? 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!'
                        : 'Password Reset Successfully!'}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    {issuedKind === 'register'
                      ? lang === 'bn'
                        ? 'আপনি এখন সরাসরি লগইন অবস্থায় আছেন। ভবিষ্যতে পাসওয়ার্ড ভুলে গেলে নিচের ব্যাকআপ কোডটি কাজে লাগবে।'
                        : 'You are now signed in. Save the backup recovery code below in case you ever forget your password.'
                      : lang === 'bn'
                        ? 'আপনার নতুন পাসওয়ার্ড সক্রিয় হয়েছে। ভবিষ্যতের জন্য নতুন ব্যাকআপ কোডটি সংরক্ষণ করুন।'
                        : 'Your new password is active. Save your newly rotated backup recovery code safely.'}
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B1933] border-2 border-dashed border-[#FF9000]/50 text-center space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#AAB4C5] flex items-center justify-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#FF9000]" />
                  <span>
                    {lang === 'bn' ? 'আপনার এককালীন ব্যাকআপ রিকভারি কোড' : 'One-Time Backup Recovery Code'}
                  </span>
                </p>
                <p className="text-2xl font-mono-num font-extrabold tracking-widest text-slate-900 dark:text-white select-all">
                  {issuedRecoveryCode}
                </p>
                <button
                  type="button"
                  onClick={handleCopyRecoveryCode}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-white dark:bg-[#192943] border border-[#CBD5E1] dark:border-[#263752] hover:border-[#FF9000] text-xs font-bold text-slate-900 dark:text-white transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#FF9000]" />
                  <span>
                    {copiedCode
                      ? lang === 'bn'
                        ? 'কপি হয়েছে!'
                        : 'Copied!'
                      : lang === 'bn'
                        ? 'রিকভারি কোড কপি করুন'
                        : 'Copy Recovery Code'}
                  </span>
                </button>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-[#AAB4C5] text-center leading-relaxed">
                {lang === 'bn'
                  ? 'নিরাপত্তার কারণে এই কোডটি আর দ্বিতীয়বার দেখানো হবে না। স্ক্রিনশট নিন বা নিরাপদ স্থানে লিখে রাখুন।'
                  : 'For security, this recovery code will not be shown again. Take a screenshot or store it safely.'}
              </p>

              {issuedKind === 'register' ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-3 rounded-xl dh-accent-gradient text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <span>{lang === 'bn' ? 'কোড সংরক্ষণ করেছি — এগিয়ে যান' : 'I Saved It — Continue to Dashboard'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIssuedRecoveryCode('');
                    setIssuedKind(null);
                    switchMode('login');
                  }}
                  className="w-full py-3 rounded-xl dh-accent-gradient text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'নতুন পাসওয়ার্ড দিয়ে লগইন করুন' : 'Sign In With New Password'}</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Top Mode Switcher (Login / Create Account) */}
              {mode !== 'reset' ? (
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752]">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className={`py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      mode === 'login'
                        ? 'bg-[#FF9000] text-white shadow-sm'
                        : 'text-slate-500 dark:text-[#AAB4C5] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'লগইন' : 'Login'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className={`py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      mode === 'register'
                        ? 'bg-[#FF9000] text-white shadow-sm'
                        : 'text-slate-500 dark:text-[#AAB4C5] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'নতুন অ্যাকাউন্ট' : 'Register'}</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-[#AAB4C5] hover:text-[#FF9000] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'লগইনে ফিরে যান' : 'Back to Login'}</span>
                </button>
              )}

              {/* Title & Subtitle */}
              <div className="space-y-1">
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {mode === 'login'
                    ? lang === 'bn'
                      ? 'আপনার অ্যাকাউন্টে লগইন করুন'
                      : 'Sign In to DIGITAL HUB'
                    : mode === 'register'
                      ? lang === 'bn'
                        ? 'নতুন অ্যাকাউন্ট তৈরি করুন'
                        : 'Create Your Account'
                      : lang === 'bn'
                        ? 'পাসওয়ার্ড রিসেট করুন'
                        : 'Reset Your Password'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#AAB4C5] leading-relaxed">
                  {mode === 'login'
                    ? authMethod === 'email'
                      ? lang === 'bn'
                        ? 'আপনার ইমেইল ঠিকানা ও পাসওয়ার্ড দিয়ে নিরাপদে লগইন করুন।'
                        : 'Sign in securely using your email address and password.'
                      : lang === 'bn'
                        ? `আপনার মোবাইল নম্বর (${selectedCountryInfo.dialCode}) ও পাসওয়ার্ড দিয়ে নিরাপদে লগইন করুন।`
                        : `Sign in securely using your mobile number (${selectedCountryInfo.dialCode}) and password.`
                    : mode === 'register'
                      ? authMethod === 'email'
                        ? lang === 'bn'
                          ? 'আপনার ইমেইল ঠিকানা ও পাসওয়ার্ড দিয়ে মুহূর্তেই DIGITAL HUB অ্যাকাউন্ট খুলুন।'
                          : 'Create your DIGITAL HUB account with your email address and password.'
                        : lang === 'bn'
                          ? `আপনার মোবাইল নম্বর (${selectedCountryInfo.dialCode}) দিয়ে মুহূর্তেই DIGITAL HUB অ্যাকাউন্ট খুলুন।`
                          : `Register quickly with your mobile number (${selectedCountryInfo.dialCode}) and password.`
                      : authMethod === 'email'
                        ? lang === 'bn'
                          ? 'আপনার ইমেইল ঠিকানা এবং ব্যাকআপ রিকভারি কোড ব্যবহার করে নতুন পাসওয়ার্ড সেট করুন।'
                          : 'Use your registered email address and backup recovery code to set a new password.'
                        : lang === 'bn'
                          ? 'আপনার মোবাইল নম্বর এবং ব্যাকআপ রিকভারি কোড ব্যবহার করে নতুন পাসওয়ার্ড সেট করুন।'
                          : 'Use your registered mobile number and backup recovery code to set a new password.'}
                </p>
              </div>

              {/* Method Switcher (Phone / Email) */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => switchMethod('phone')}
                  disabled={!phoneAuthAllowed && mode === 'register'}
                  className={`py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border transition-all disabled:opacity-45 cursor-pointer ${
                    authMethod === 'phone'
                      ? 'bg-[#FFF7EE] dark:bg-[#FF9000]/15 border-[#FF9000] text-slate-900 dark:text-white shadow-xs'
                      : 'bg-slate-50 dark:bg-[#0B1933] border-[#CBD5E1] dark:border-[#263752] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Phone className={`w-3.5 h-3.5 shrink-0 ${authMethod === 'phone' ? 'text-[#FF9000]' : ''}`} />
                  <span>{lang === 'bn' ? 'ফোন নম্বর দিয়ে' : 'With Phone'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMethod('email')}
                  disabled={!emailAuthAllowed && mode === 'register'}
                  className={`py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border transition-all disabled:opacity-45 cursor-pointer ${
                    authMethod === 'email'
                      ? 'bg-[#FFF7EE] dark:bg-[#FF9000]/15 border-[#FF9000] text-slate-900 dark:text-white shadow-xs'
                      : 'bg-slate-50 dark:bg-[#0B1933] border-[#CBD5E1] dark:border-[#263752] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Mail className={`w-3.5 h-3.5 shrink-0 ${authMethod === 'email' ? 'text-[#FF9000]' : ''}`} />
                  <span>{lang === 'bn' ? 'ইমেইল দিয়ে' : 'With Email'}</span>
                </button>
              </div>

              {mode === 'register' && !registrationAllowed && (
                <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  {lang === 'bn'
                    ? 'নতুন পাবলিক রেজিস্ট্রেশন বর্তমানে অ্যাডমিন দ্বারা সাময়িকভাবে বন্ধ রাখা হয়েছে।'
                    : 'New public registration is currently paused by the administrator.'}
                </div>
              )}

              {/* Error Banner */}
              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/60 space-y-2.5">
                  <div className="flex items-start gap-2 text-xs font-semibold text-red-600 dark:text-red-400">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                  {(errorCode === 'auth/phone-already-in-use' || errorCode === 'auth/email-already-in-use') &&
                    mode === 'register' && (
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="px-3.5 py-1.5 rounded-xl dh-accent-gradient text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>
                          {errorCode === 'auth/email-already-in-use'
                            ? lang === 'bn'
                              ? 'এই ইমেইল দিয়ে লগইন করুন'
                              : 'Login with this email'
                            : lang === 'bn'
                              ? 'এই নম্বর দিয়ে লগইন করুন'
                              : 'Login with this number'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  {errorCode === 'auth/user-not-found' && mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="px-3.5 py-1.5 rounded-xl dh-accent-gradient text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{lang === 'bn' ? 'নতুন অ্যাকাউন্ট খুলুন' : 'Create New Account'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* LOGIN FORM */}
              {mode === 'login' && (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  {authMethod === 'phone' ? (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                        {lang === 'bn' ? 'মোবাইল নম্বর (দেশ ও কোড)' : 'Mobile Number (Country & Dial Code)'}
                      </label>
                      <div className="flex items-center rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus-within:border-[#FF9000] transition-colors overflow-hidden">
                        <select
                          aria-label="Country dial code"
                          value={phoneCountryCode}
                          onChange={(e) => setPhoneCountryCode(e.target.value)}
                          className="px-2.5 py-2.5 bg-slate-100 dark:bg-[#0B1933] text-slate-900 dark:text-white text-xs font-mono-num font-bold border-r border-[#CBD5E1] dark:border-[#263752] focus:outline-none max-w-[115px] shrink-0"
                        >
                          {GLOBAL_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.flag} {c.dialCode}
                            </option>
                          ))}
                        </select>
                        <input
                          type="tel"
                          required
                          autoComplete="tel"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder={selectedCountryInfo.code === 'BD' ? '017XXXXXXXX' : 'Phone number'}
                          className="w-full px-3 py-2.5 bg-transparent text-sm font-mono-num text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                        />
                      </div>
                      {normalizedPhone && (
                        <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 font-mono-num">
                          ✓ {lang === 'bn' ? 'সঠিক নম্বর:' : 'Normalized:'} {normalizedPhone}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                        {lang === 'bn' ? 'ইমেইল ঠিকানা' : 'Email Address'}
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#FF9000] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          autoComplete="email"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="name@gmail.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus:border-[#FF9000] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
                        />
                      </div>
                      {normalizedEmail && (
                        <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 font-mono-num truncate">
                          ✓ {lang === 'bn' ? 'ইমেইল:' : 'Email:'} {normalizedEmail}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                        {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
                      </label>
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="text-[11px] font-bold text-[#FF9000] hover:text-[#FFAA24] hover:underline cursor-pointer"
                      >
                        {lang === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot Password?'}
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={lang === 'bn' ? 'আপনার পাসওয়ার্ড লিখুন' : 'Enter your password'}
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus:border-[#FF9000] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 rounded-xl dh-accent-gradient text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>
                      {busy
                        ? lang === 'bn'
                          ? 'লগইন হচ্ছে...'
                          : 'Signing in...'
                        : authMethod === 'email'
                          ? lang === 'bn'
                            ? 'ইমেইল দিয়ে লগইন করুন'
                            : 'Login with Email'
                          : lang === 'bn'
                            ? 'ফোন নম্বর দিয়ে লগইন করুন'
                            : 'Login with Phone'}
                    </span>
                  </button>

                  <p className="text-center text-xs text-slate-500 dark:text-[#AAB4C5]">
                    {lang === 'bn' ? 'নতুন ব্যবহারকারী?' : "Don't have an account?"}{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-extrabold text-[#FF9000] hover:text-[#FFAA24] hover:underline cursor-pointer"
                    >
                      {lang === 'bn' ? 'নতুন অ্যাকাউন্ট খুলুন' : 'Create Account'}
                    </button>
                  </p>
                </form>
              )}

              {/* REGISTER FORM */}
              {mode === 'register' && (
                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                      {lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={100}
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={lang === 'bn' ? 'আপনার পূর্ণ নাম লিখুন' : 'Enter your full name'}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus:border-[#FF9000] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  {authMethod === 'phone' ? (
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                        {lang === 'bn'
                          ? `মোবাইল নম্বর (${selectedCountryInfo.nameBn} ${selectedCountryInfo.dialCode})`
                          : `Mobile Number (${selectedCountryInfo.nameEn} ${selectedCountryInfo.dialCode})`}
                      </label>
                      <div className="flex items-center rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus-within:border-[#FF9000] transition-colors overflow-hidden">
                        <select
                          aria-label="Country dial code"
                          value={phoneCountryCode}
                          onChange={(e) => setPhoneCountryCode(e.target.value)}
                          className="px-2.5 py-2.5 bg-slate-100 dark:bg-[#0B1933] text-slate-900 dark:text-white text-xs font-mono-num font-bold border-r border-[#CBD5E1] dark:border-[#263752] focus:outline-none max-w-[115px] shrink-0"
                        >
                          {GLOBAL_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.flag} {c.dialCode}
                            </option>
                          ))}
                        </select>
                        <input
                          type="tel"
                          required
                          autoComplete="tel"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder={selectedCountryInfo.code === 'BD' ? '017XXXXXXXX' : 'Phone number'}
                          className="w-full px-3 py-2.5 bg-transparent text-sm font-mono-num text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                        />
                      </div>
                      {phoneInput.trim() && (
                        <p
                          className={`text-[11px] font-semibold font-mono-num ${
                            normalizedPhone ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'
                          }`}
                        >
                          {normalizedPhone
                            ? `✓ ${lang === 'bn' ? 'ভেরিফায়েড ফরম্যাট:' : 'Format OK:'} ${normalizedPhone}`
                            : selectedCountryInfo.code === 'BD'
                              ? lang === 'bn'
                                ? 'সঠিক ১১-ডিজিট নম্বর দিন (013–019 দিয়ে শুরু)'
                                : 'Enter a valid 11-digit BD number (starts with 013–019)'
                              : lang === 'bn'
                                ? `সঠিক নম্বর দিন (${selectedCountryInfo.dialCode})`
                                : `Enter a valid number for ${selectedCountryInfo.nameEn}`}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                        {lang === 'bn' ? 'ইমেইল ঠিকানা (Gmail বা যেকোনো বৈধ ইমেইল)' : 'Email Address'}
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#FF9000] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          autoComplete="email"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="name@gmail.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus:border-[#FF9000] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
                        />
                      </div>
                      {emailInput.trim() && (
                        <p
                          className={`text-[11px] font-semibold font-mono-num truncate ${
                            normalizedEmail ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'
                          }`}
                        >
                          {normalizedEmail
                            ? `✓ ${lang === 'bn' ? 'সঠিক ইমেইল:' : 'Valid email:'} ${normalizedEmail}`
                            : lang === 'bn'
                              ? 'সঠিক ইমেইল ঠিকানা লিখুন (যেমন: name@gmail.com)'
                              : 'Please enter a valid email address (e.g. name@gmail.com)'}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                      {authMethod === 'email'
                        ? lang === 'bn'
                          ? 'পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর বা অক্ষর+সংখ্যা ৬+)'
                          : 'Password (min 8 chars, or 6+ with letters & numbers)'
                        : lang === 'bn'
                          ? 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)'
                          : 'Password (min 6 characters)'}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={lang === 'bn' ? 'শক্তিশালী পাসওয়ার্ড দিন' : 'Create a password'}
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus:border-[#FF9000] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {password && (
                      <div className="space-y-1 pt-0.5">
                        <div className="grid grid-cols-4 gap-1">
                          {[1, 2, 3, 4].map((idx) => (
                            <div
                              key={idx}
                              className={`h-1 rounded-full transition-colors ${
                                idx <= strength.score ? strength.color : 'bg-slate-200 dark:bg-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-[#AAB4C5] font-semibold">
                          {lang === 'bn' ? 'পাসওয়ার্ডের শক্তি:' : 'Password strength:'}{' '}
                          <span className="text-slate-900 dark:text-white">{strength.label}</span>
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                      {lang === 'bn' ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm Password'}
                    </label>
                    <div className="relative">
                      <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder={lang === 'bn' ? 'পুনরায় পাসওয়ার্ড লিখুন' : 'Re-enter your password'}
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus:border-[#FF9000] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {confirmPassword && (
                      <p
                        className={`text-[11px] font-semibold ${
                          password === confirmPassword ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'
                        }`}
                      >
                        {password === confirmPassword
                          ? lang === 'bn'
                            ? '✓ পাসওয়ার্ড মিলেছে'
                            : '✓ Passwords match'
                          : lang === 'bn'
                            ? 'পাসওয়ার্ড মেলেনি'
                            : 'Passwords do not match'}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-900 dark:text-slate-200 flex items-center gap-1">
                      <Gift className="w-3.5 h-3.5 text-[#FF9000]" />
                      <span>{lang === 'bn' ? 'রেফারেল কোড (ঐচ্ছিক)' : 'Referral Code (Optional)'}</span>
                    </label>
                    <input
                      type="text"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      placeholder={lang === 'bn' ? 'থাকলে কোড দিন (যেমন: DHXXXXXX)' : 'Optional code (e.g. DHXXXXXX)'}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus:border-[#FF9000] text-xs font-mono-num uppercase text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-colors"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 rounded-xl dh-accent-gradient text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>
                      {busy
                        ? lang === 'bn'
                          ? 'অ্যাকাউন্ট তৈরি হচ্ছে...'
                          : 'Creating Account...'
                        : lang === 'bn'
                          ? 'অ্যাকাউন্ট তৈরি করুন'
                          : 'Create Account'}
                    </span>
                  </button>

                  <p className="text-center text-xs text-slate-500 dark:text-[#AAB4C5]">
                    {lang === 'bn' ? 'ইতিমধ্যে অ্যাকাউন্ট আছে?' : 'Already have an account?'}{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-extrabold text-[#FF9000] hover:text-[#FFAA24] hover:underline cursor-pointer"
                    >
                      {lang === 'bn' ? 'লগইন করুন' : 'Login'}
                    </button>
                  </p>
                </form>
              )}

              {/* FORGOT PASSWORD / RECOVERY RESET FORM */}
              {mode === 'reset' && (
                <form onSubmit={handleResetSubmit} className="space-y-3.5">
                  {authMethod === 'phone' ? (
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                        {lang === 'bn' ? 'নিবন্ধিত মোবাইল নম্বর' : 'Registered Mobile Number'}
                      </label>
                      <div className="flex items-center rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus-within:border-[#FF9000] overflow-hidden">
                        <select
                          aria-label="Country dial code"
                          value={phoneCountryCode}
                          onChange={(e) => setPhoneCountryCode(e.target.value)}
                          className="px-2.5 py-2.5 bg-slate-100 dark:bg-[#0B1933] text-slate-900 dark:text-white text-xs font-mono-num font-bold border-r border-[#CBD5E1] dark:border-[#263752] focus:outline-none max-w-[115px] shrink-0"
                        >
                          {GLOBAL_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.flag} {c.dialCode}
                            </option>
                          ))}
                        </select>
                        <input
                          type="tel"
                          required
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder={selectedCountryInfo.code === 'BD' ? '017XXXXXXXX' : 'Phone number'}
                          className="w-full px-3 py-2.5 bg-transparent text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                        {lang === 'bn' ? 'নিবন্ধিত ইমেইল ঠিকানা' : 'Registered Email Address'}
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#FF9000] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="name@gmail.com"
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus:border-[#FF9000] text-sm text-slate-900 dark:text-white focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                      {lang === 'bn' ? 'ব্যাকআপ রিকভারি কোড' : 'Backup Recovery Code'}
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#FF9000] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={recoveryCodeInput}
                        onChange={(e) => setRecoveryCodeInput(e.target.value.toUpperCase())}
                        placeholder="DH-XXXX-XXXX"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus:border-[#FF9000] text-sm font-mono-num uppercase text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                      {lang === 'bn' ? 'নতুন পাসওয়ার্ড' : 'New Password'}
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={lang === 'bn' ? 'কমপক্ষে ৬ অক্ষরের নতুন পাসওয়ার্ড' : 'New password (min 6 chars)'}
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus:border-[#FF9000] text-sm text-slate-900 dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-900 dark:text-slate-200">
                      {lang === 'bn' ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm New Password'}
                    </label>
                    <div className="relative">
                      <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder={lang === 'bn' ? 'পুনরায় নতুন পাসওয়ার্ড লিখুন' : 'Re-enter new password'}
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-[#06142F] border border-[#CBD5E1] dark:border-[#263752] focus:border-[#FF9000] text-sm text-slate-900 dark:text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 rounded-xl dh-accent-gradient text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-60 cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {busy
                        ? lang === 'bn'
                          ? 'রিসেট হচ্ছে...'
                          : 'Resetting...'
                        : lang === 'bn'
                          ? 'পাসওয়ার্ড রিসেট করুন'
                          : 'Reset Password'}
                    </span>
                  </button>

                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#0B1933] border border-[#CBD5E1] dark:border-[#263752] text-[11px] text-slate-500 dark:text-[#AAB4C5] space-y-1.5">
                    <p className="font-bold text-slate-900 dark:text-white">
                      {lang === 'bn' ? 'রিকভারি কোড হারিয়ে ফেলেছেন?' : 'Lost your recovery code?'}
                    </p>
                    <p>
                      {lang === 'bn'
                        ? 'সরাসরি আমাদের অফিশিয়াল সাপোর্টে যোগাযোগ করে অ্যাকাউন্ট যাচাই করুন:'
                        : 'Contact official support to verify your account:'}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      <a
                        href={supportTelegramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#192943] border border-[#CBD5E1] dark:border-[#263752] text-[#FF9000] font-bold hover:underline"
                      >
                        Telegram Support
                      </a>
                      <a
                        href={supportWhatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#192943] border border-[#CBD5E1] dark:border-[#263752] text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
                      >
                        WhatsApp Support
                      </a>
                    </div>
                  </div>
                </form>
              )}

              {/* Footer Security Note */}
              <div className="pt-2 border-t border-[#CBD5E1] dark:border-[#263752] flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-[#AAB4C5]">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? 'এনক্রিপ্টেড পাসওয়ার্ড ও নিরাপদ HTTP-only সেশন সুরক্ষা'
                    : 'PBKDF2 encrypted credentials & HTTP-only session security'}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
