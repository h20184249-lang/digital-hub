import { FormEvent, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { Language } from '../../types/marketplace';
import type {
  GameZonePackage,
  GameZonePaymentMethod,
  GameZonePaymentRecord,
} from '../../types/gameZone';
import { submitGameZonePayment } from '../../lib/gameZoneApi';
import { PaymentProviderLogo } from '../BrandLogos';

interface GameZoneCheckoutModalProps {
  open: boolean;
  lang: Language;
  packages: GameZonePackage[];
  initialPackageId?: string;
  paymentMethods: GameZonePaymentMethod[];
  onClose: () => void;
  onSubmitted: (payment: GameZonePaymentRecord) => void;
}

export function GameZoneCheckoutModal({
  open,
  lang,
  packages,
  initialPackageId,
  paymentMethods,
  onClose,
  onSubmitted,
}: GameZoneCheckoutModalProps) {
  const [selectedPkgId, setSelectedPkgId] = useState(initialPackageId || packages[1]?.id || packages[0]?.id || '');
  const [selectedMethod, setSelectedMethod] = useState<string>(paymentMethods[0]?.code || 'bkash');
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [note, setNote] = useState('');
  const [copiedNum, setCopiedNum] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedRecord, setSubmittedRecord] = useState<GameZonePaymentRecord | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialPackageId) {
      setSelectedPkgId(initialPackageId);
    } else if (!selectedPkgId && packages.length > 0) {
      setSelectedPkgId(packages[1]?.id || packages[0].id);
    }
    if (!selectedMethod && paymentMethods.length > 0) {
      setSelectedMethod(paymentMethods[0].code);
    }
    setErrorMsg('');
    setSubmittedRecord(null);
  }, [open, initialPackageId, packages, paymentMethods]);

  if (!open) return null;

  const activePkg = packages.find((p) => p.id === selectedPkgId) || packages[0];
  const activePm =
    paymentMethods.find((m) => m.code === selectedMethod) ||
    paymentMethods[0] || {
      id: 'pm_bkash',
      code: 'bkash',
      name: 'bKash',
      accountNumber: '01727936180',
      accountName: 'Personal',
      instructionsBn: 'বিকাশ অ্যাপ থেকে Send Money করে সঠিক TrxID দিন।',
      instructionsEn: 'Send Money via bKash app and submit exact TrxID.',
    };

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(activePm.accountNumber);
      setCopiedNum(true);
      setTimeout(() => setCopiedNum(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePkg) return;
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await submitGameZonePayment({
        packageId: activePkg.id,
        paymentMethod: activePm.code,
        senderNumber: senderNumber.trim(),
        transactionId: transactionId.trim(),
        screenshotUrl: screenshotUrl.trim(),
        note: note.trim(),
      });
      setSubmittedRecord(res.payment);
      onSubmitted(res.payment);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'পেমেন্ট জমা দেওয়া যায়নি। অনুগ্রহ করে তথ্য যাচাই করুন।'
            : 'Could not submit payment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#040C1D]/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#0B1933] border border-[#D5E0F2] dark:border-[#263752] text-[#06142F] dark:text-white shadow-2xl overflow-hidden my-auto">
        <div className="px-5 py-4 bg-[#06142F] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FF9000] text-white flex items-center justify-center shrink-0">
              <CreditCard className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold truncate">
                {lang === 'bn' ? 'প্রিমিয়াম গেম পাস সাবস্ক্রিপশন' : 'Upgrade Game Zone Pass'}
              </h3>
              <p className="text-[11px] text-[#AAB4C5] truncate">
                {lang === 'bn'
                  ? 'bKash, Nagad বা Rocket-এ Send Money করে TrxID জমা দিন'
                  : 'Pay via bKash, Nagad or Rocket & verify with TrxID'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="w-9 h-9 rounded-xl bg-[#192943] hover:bg-[#FF9000] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {submittedRecord ? (
            <div className="py-4 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-500 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h4 className="text-lg font-extrabold text-[#06142F] dark:text-white">
                  {lang === 'bn' ? 'পেমেন্ট তথ্য জমা হয়েছে!' : 'Payment Submitted for Verification'}
                </h4>
                <p className="text-xs text-[#52627A] dark:text-[#AAB4C5] max-w-md mx-auto">
                  {lang === 'bn'
                    ? `আপনার TrxID (${submittedRecord.transactionId}) অ্যাডমিন যাচাইয়ের জন্য পেন্ডিং আছে। অনুমোদনের সাথে সাথে গেম পাস সক্রিয় হবে।`
                    : `Your TrxID (${submittedRecord.transactionId}) is pending admin verification. Access unlocks automatically once approved.`}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] p-3.5 text-left text-xs space-y-1.5 font-mono-num">
                <div className="flex justify-between">
                  <span className="text-[#52627A] dark:text-[#AAB4C5]">Package:</span>
                  <span className="font-bold">{submittedRecord.packageName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52627A] dark:text-[#AAB4C5]">Amount:</span>
                  <span className="font-extrabold text-[#FF9000]">৳{submittedRecord.amountBdt}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52627A] dark:text-[#AAB4C5]">Method:</span>
                  <span className="font-bold uppercase">{submittedRecord.paymentMethod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52627A] dark:text-[#AAB4C5]">Status:</span>
                  <span className="font-extrabold text-amber-500 uppercase">{submittedRecord.status}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 rounded-xl bg-[#FF9000] hover:bg-[#FFAA24] text-white text-xs font-extrabold cursor-pointer"
              >
                {lang === 'bn' ? 'গেম জোনে ফিরে যান' : 'Return to Game Zone'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Package Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#06142F] dark:text-white">
                  {lang === 'bn' ? '১. সাবস্ক্রিপশন প্যাকেজ নির্বাচন করুন' : '1. Choose Subscription Package'}
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {packages.map((pkg) => {
                    const selected = pkg.id === activePkg?.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setSelectedPkgId(pkg.id)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#FFF7EE] dark:bg-[#192943] border-[#FF9000] ring-1 ring-[#FF9000]'
                            : 'bg-[#F5F8FD] dark:bg-[#06142F] border-[#D5E0F2] dark:border-[#263752] hover:border-[#FF9000]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-extrabold truncate">
                            {lang === 'bn' ? pkg.nameBn : pkg.nameEn}
                          </span>
                          {pkg.badgeTextEn && (
                            <span className="text-[10px] font-bold text-[#FF9000] shrink-0">
                              {lang === 'bn' ? pkg.badgeTextBn : pkg.badgeTextEn}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex items-baseline justify-between">
                          <span className="text-base font-extrabold font-mono-num text-[#FF9000]">
                            ৳{pkg.priceBdt}
                          </span>
                          <span className="text-[11px] font-semibold text-[#52627A] dark:text-[#AAB4C5]">
                            {pkg.durationDays} {lang === 'bn' ? 'দিন' : 'Days'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Payment Method Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#06142F] dark:text-white">
                  {lang === 'bn' ? '২. পেমেন্ট মেথড নির্বাচন করুন' : '2. Select Payment Method'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['bkash', 'nagad', 'rocket'] as const).map((code) => {
                    const pm = paymentMethods.find((m) => m.code === code);
                    const disabled = !pm;
                    const selected = activePm.code === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        disabled={disabled}
                        onClick={() => setSelectedMethod(code)}
                        className={`p-2.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-extrabold transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#FFF7EE] dark:bg-[#192943] border-[#FF9000] ring-1 ring-[#FF9000]'
                            : 'bg-[#F5F8FD] dark:bg-[#06142F] border-[#D5E0F2] dark:border-[#263752]'
                        } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                      >
                        <PaymentProviderLogo method={code} compact />
                        <span className="uppercase">{pm?.name || code}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Account Number Card */}
              <div className="rounded-2xl p-3.5 bg-[#F5F8FD] dark:bg-[#192943] border border-[#D5E0F2] dark:border-[#263752] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5] font-semibold">
                      {activePm.name} ({activePm.accountName}) — {lang === 'bn' ? 'Send Money নম্বর' : 'Send Money Number'}
                    </p>
                    <p className="text-base font-extrabold font-mono-num text-[#06142F] dark:text-white">
                      {activePm.accountNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyNumber()}
                    className="px-3 py-2 rounded-xl bg-[#06142F] dark:bg-[#FF9000] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedNum ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedNum ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'কপি' : 'Copy'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
                  {lang === 'bn' ? activePm.instructionsBn : activePm.instructionsEn}{' '}
                  <strong className="text-[#FF9000]">
                    {lang === 'bn' ? `সঠিক পরিমাণ: ৳${activePkg?.priceBdt || 0}` : `Exact Amount: ৳${activePkg?.priceBdt || 0}`}
                  </strong>
                </p>
              </div>

              {/* Verification Form */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#52627A] dark:text-[#AAB4C5]">
                    {lang === 'bn' ? 'যে নম্বর থেকে টাকা পাঠিয়েছেন *' : 'Sender Mobile Number *'}
                  </label>
                  <input
                    type="tel"
                    required
                    value={senderNumber}
                    onChange={(e) => setSenderNumber(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num focus:outline-none focus:border-[#FF9000]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#52627A] dark:text-[#AAB4C5]">
                    {lang === 'bn' ? 'Transaction ID (TrxID) *' : 'Transaction ID (TrxID) *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder="BKA8X92J10"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs font-mono-num uppercase focus:outline-none focus:border-[#FF9000]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#52627A] dark:text-[#AAB4C5]">
                    {lang === 'bn' ? 'স্ক্রিনশট লিংক (ঐচ্ছিক)' : 'Receipt Link (Optional HTTPS)'}
                  </label>
                  <input
                    type="url"
                    value={screenshotUrl}
                    onChange={(e) => setScreenshotUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs focus:outline-none focus:border-[#FF9000]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#52627A] dark:text-[#AAB4C5]">
                    {lang === 'bn' ? 'নোট (ঐচ্ছিক)' : 'Note (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={lang === 'bn' ? 'পেমেন্ট রেফারেন্স...' : 'Optional reference...'}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F5F8FD] dark:bg-[#06142F] border border-[#D5E0F2] dark:border-[#263752] text-xs focus:outline-none focus:border-[#FF9000]"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center gap-2 text-[11px] text-[#52627A] dark:text-[#AAB4C5]">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? 'অ্যাডমিন TrxID যাচাই করে অনুমোদন দেওয়ার পরই প্রিমিয়াম গেম আনলক হবে।'
                    : 'Premium Game Zone unlocks immediately once an admin verifies your TrxID.'}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting || !activePkg}
                className="w-full py-3 rounded-xl bg-[#FF9000] hover:bg-[#FFAA24] disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{lang === 'bn' ? 'জমা হচ্ছে...' : 'Submitting...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {lang === 'bn'
                        ? `৳${activePkg?.priceBdt || 0} পেমেন্ট ভেরিফিকেশনের জন্য জমা দিন`
                        : `Submit ৳${activePkg?.priceBdt || 0} Payment for Verification`}
                    </span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
