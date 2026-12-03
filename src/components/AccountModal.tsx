import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  Download,
  KeyRound,
  LogOut,
  Monitor,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  LICENSE_PRICE_DISPLAY,
  OsPlatform,
  validateCheckoutForm,
} from '../utils/lyricsEngine';
import {
  AuthHashSign,
  PaymentOrder,
  PublicPaymentConfig,
  PortalTab,
  SyncroBytAccount,
  SyncroBytLicense,
  fetchPaymentConfig,
  formatIraqPhoneLocal,
  getVisiblePortalTabs,
  normalizeIraqPhone,
  resolvePortalTab,
  validateLoginInput,
  validateSignupInput,
} from '../utils/accountStore';
import { WINDOWS_INSTALLER_DOWNLOAD_URL } from '../utils/downloads';
import { useUi } from '../utils/i18n';

export type { PortalTab };

interface AccountModalProps {
  isOpen: boolean;
  initialTab: PortalTab;
  defaultOs: OsPlatform;
  currentUser: SyncroBytAccount | null;
  authHashSign?: AuthHashSign | null;
  onClose: () => void;
  onSignup: (input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; errors?: Record<string, string> }> | { ok: boolean; error?: string; errors?: Record<string, string> };
  onLogin: (input: {
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string; errors?: Record<string, string> }> | { ok: boolean; error?: string; errors?: Record<string, string> };
  onSignOut: () => void;
  onLicensePurchased: (
    input: { senderPhone: string }
  ) => Promise<PaymentOrder>;
  onRefreshPaymentOrder: () => Promise<PaymentOrder | null>;
  onRedeemCode?: (code: string) => Promise<{ ok: boolean; error?: string }>;
  onDisconnectDevice?: () => Promise<{ ok: boolean; error?: string }>;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  initialTab,
  defaultOs,
  currentUser,
  authHashSign,
  onClose,
  onSignup,
  onLogin,
  onSignOut,
  onLicensePurchased,
  onRefreshPaymentOrder,
  onRedeemCode,
  onDisconnectDevice,
}) => {
  const { t } = useUi();
  const [activeTab, setActiveTab] = useState<PortalTab>(() =>
    resolvePortalTab(initialTab, Boolean(currentUser))
  );
  const [pendingCheckoutAfterAuth, setPendingCheckoutAfterAuth] =
    useState<boolean>(() => initialTab === 'checkout' && !currentUser);

  // Auth fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [authErrors, setAuthErrors] = useState<Record<string, string>>({});
  const [authFormError, setAuthFormError] = useState<string | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  // Checkout fields
  const [checkoutName, setCheckoutName] = useState('');
  const [checkoutEmail, setCheckoutEmail] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [osPlatform, setOsPlatform] = useState<OsPlatform>(defaultOs);
  const [checkoutErrors, setCheckoutErrors] = useState<Record<string, string>>({});
  const [checkoutFormError, setCheckoutFormError] = useState<string | null>(null);
  const [isSubmittingCheckout, setIsSubmittingCheckout] = useState(false);
  const [issuedLicense, setIssuedLicense] = useState<SyncroBytLicense | null>(null);
  const [paymentOrder, setPaymentOrder] = useState<PaymentOrder | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PublicPaymentConfig | null>(null);
  const [paymentConfigError, setPaymentConfigError] = useState<string | null>(null);
  const [isRefreshingPayment, setIsRefreshingPayment] = useState(false);

  // Copy & download feedback
  const [copiedKey, setCopiedKey] = useState(false);
  const [redeemCodeInput, setRedeemCodeInput] = useState('');
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [isRedeemingCode, setIsRedeemingCode] = useState(false);
  const [isDisconnectingDevice, setIsDisconnectingDevice] = useState(false);

  useEffect(() => {
    setOsPlatform(defaultOs);
  }, [defaultOs]);

  // Reset modal state ONLY when the modal opens (not when currentUser updates mid-flow)
  useEffect(() => {
    if (isOpen) {
      setActiveTab(resolvePortalTab(initialTab, Boolean(currentUser)));
      setPendingCheckoutAfterAuth(initialTab === 'checkout' && !currentUser);
      setAuthErrors({});
      setAuthFormError(null);
      setCheckoutErrors({});
      setCheckoutFormError(null);
      setIsSubmittingAuth(false);
      setIsSubmittingCheckout(false);
      setPassword('');
      setIssuedLicense(null);
      setPaymentOrder(null);
      setSenderPhone(currentUser?.phone ? formatIraqPhoneLocal(currentUser.phone) : '');
      setPaymentConfig(null);
      setPaymentConfigError(null);
      setRedeemCodeInput('');
      setRedeemError(null);
      setIsRedeemingCode(false);
      if (currentUser) {
        setCheckoutName(currentUser.fullName);
        setCheckoutEmail(currentUser.email);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialTab]);

  // Keep checkout prefilled if a user logs in / signs up inside the open modal
  useEffect(() => {
    if (currentUser) {
      setCheckoutName(currentUser.fullName);
      setCheckoutEmail(currentUser.email);
      if (currentUser.phone) {
        setSenderPhone(formatIraqPhoneLocal(currentUser.phone));
      }
      if (pendingCheckoutAfterAuth) {
        setActiveTab('checkout');
        setPendingCheckoutAfterAuth(false);
      }
    } else if (activeTab === 'checkout' || activeTab === 'account') {
      setActiveTab('login');
    }
  }, [currentUser?.email, currentUser?.fullName, currentUser?.phone, currentUser, activeTab, pendingCheckoutAfterAuth]);

  useEffect(() => {
    if (!isOpen || !currentUser || activeTab !== 'checkout') return;
    let active = true;

    fetchPaymentConfig().then((result) => {
      if (!active) return;
      if (result.ok && result.payment) {
        setPaymentConfig(result.payment);
        setPaymentConfigError(null);
      } else {
        setPaymentConfigError(result.error ?? 'Payment instructions are unavailable.');
      }
    });

    onRefreshPaymentOrder()
      .then((order) => {
        if (!active || !order) return;
        setPaymentOrder(order);
        if (order.status === 'approved' && order.licenseKey) {
          setIssuedLicense({
            key: order.licenseKey,
            osPlatform: 'windows',
            purchasedAt: order.reviewedAt ?? order.createdAt,
            priceDisplay: order.priceDisplay,
            computerId: order.computerId,
          });
        }
      })
      .catch(() => {
        if (active) setCheckoutFormError('Could not load your payment request.');
      });

    return () => {
      active = false;
    };
  }, [isOpen, activeTab, currentUser?.id]);

  useEffect(() => {
    if (!isOpen || !currentUser || paymentOrder?.status !== 'pending') return;
    const timer = window.setInterval(() => {
      setIsRefreshingPayment(true);
      onRefreshPaymentOrder()
        .then((order) => {
          if (!order) return;
          setPaymentOrder(order);
          if (order.status === 'approved' && order.licenseKey) {
            setIssuedLicense({
              key: order.licenseKey,
              osPlatform: 'windows',
              purchasedAt: order.reviewedAt ?? order.createdAt,
              priceDisplay: order.priceDisplay,
              computerId: order.computerId,
            });
          }
        })
        .catch(() => setCheckoutFormError('Could not refresh payment status.'))
        .finally(() => setIsRefreshingPayment(false));
    }, 4000);
    return () => window.clearInterval(timer);
  }, [isOpen, currentUser?.id, paymentOrder?.status]);

  const handleTabSwitch = (nextTab: PortalTab) => {
    if (nextTab === 'checkout' && !currentUser) return;
    setActiveTab(nextTab);
    setAuthErrors({});
    setAuthFormError(null);
    setCheckoutErrors({});
    if (nextTab === 'checkout' && currentUser) {
      setCheckoutName(currentUser.fullName);
      setCheckoutEmail(currentUser.email);
      if (currentUser.phone) {
        setSenderPhone(formatIraqPhoneLocal(currentUser.phone));
      }
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingAuth) return;
    setAuthFormError(null);

    if (activeTab === 'signup') {
      const validation = validateSignupInput({ fullName, email, phone, password });
      if (!validation.valid) {
        setAuthErrors(validation.errors);
        return;
      }
      setAuthErrors({});
      setIsSubmittingAuth(true);
      try {
        const result = await onSignup({ fullName, email, phone, password });
        if (!result.ok) {
          if (result.errors) setAuthErrors(result.errors);
          setAuthFormError(result.error ?? 'Could not create account.');
        } else {
          setPassword('');
          setCheckoutName(fullName.trim());
          setCheckoutEmail(email.trim());
          setSenderPhone(formatIraqPhoneLocal(phone));
          setActiveTab(pendingCheckoutAfterAuth ? 'checkout' : 'account');
          setPendingCheckoutAfterAuth(false);
        }
      } finally {
        setIsSubmittingAuth(false);
      }
    } else {
      const validation = validateLoginInput({ email, password });
      if (!validation.valid) {
        setAuthErrors(validation.errors);
        return;
      }
      setAuthErrors({});
      setIsSubmittingAuth(true);
      try {
        const result = await onLogin({ email, password });
        if (!result.ok) {
          if (result.errors) setAuthErrors(result.errors);
          setAuthFormError(result.error ?? 'Could not sign in.');
        } else {
          setPassword('');
          setActiveTab(pendingCheckoutAfterAuth ? 'checkout' : 'account');
          setPendingCheckoutAfterAuth(false);
        }
      } finally {
        setIsSubmittingAuth(false);
      }
    }
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingCheckout) return;
    setCheckoutFormError(null);
    const validation = validateCheckoutForm({
      fullName: checkoutName,
      email: checkoutEmail,
      osPlatform,
    });
    if (!validation.valid) {
      setCheckoutErrors(validation.errors);
      return;
    }
    const accountLockedPhone = currentUser?.phone ? normalizeIraqPhone(currentUser.phone) : null;
    const effectivePhone = accountLockedPhone
      ? formatIraqPhoneLocal(accountLockedPhone)
      : senderPhone;
    const normalizedSender = normalizeIraqPhone(effectivePhone);
    if (!normalizedSender) {
      setCheckoutErrors({ senderPhone: 'Enter the Iraqi mobile number used to send payment.' });
      return;
    }
    setCheckoutErrors({});
    setIsSubmittingCheckout(true);
    try {
      const order = await onLicensePurchased({
        senderPhone: effectivePhone,
      });
      setPaymentOrder(order);
    } catch (err) {
      setCheckoutFormError(
        err instanceof Error ? err.message : 'Could not complete license checkout.'
      );
    } finally {
      setIsSubmittingCheckout(false);
    }
  };

  const handleRefreshPayment = async () => {
    setCheckoutFormError(null);
    setIsRefreshingPayment(true);
    try {
      const order = await onRefreshPaymentOrder();
      setPaymentOrder(order);
      if (order?.status === 'approved' && order.licenseKey) {
        setIssuedLicense({
          key: order.licenseKey,
          osPlatform: 'windows',
          purchasedAt: order.reviewedAt ?? order.createdAt,
          priceDisplay: order.priceDisplay,
          computerId: order.computerId,
        });
      }
    } catch (err) {
      setCheckoutFormError(err instanceof Error ? err.message : 'Could not refresh payment status.');
    } finally {
      setIsRefreshingPayment(false);
    }
  };

  const handleCopyKey = (keyToCopy: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(keyToCopy).catch(() => {});
    }
    setCopiedKey(true);
    window.setTimeout(() => setCopiedKey(false), 1800);
  };

  const handleDownloadInstaller = (os: OsPlatform) => {
    if (os === 'windows') {
      window.location.assign(WINDOWS_INSTALLER_DOWNLOAD_URL);
    }
  };

  const handleRedeemCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRedeemCode || isRedeemingCode) return;
    const trimmed = redeemCodeInput.trim();
    if (!trimmed) {
      setRedeemError('Enter an activation code.');
      return;
    }
    setRedeemError(null);
    setIsRedeemingCode(true);
    try {
      const res = await onRedeemCode(trimmed);
      if (!res.ok) {
        setRedeemError(res.error ?? 'Could not redeem activation code.');
      } else {
        setRedeemCodeInput('');
      }
    } finally {
      setIsRedeemingCode(false);
    }
  };

  const tabLabels: Record<PortalTab, string> = {
    signup: t.modal.createAccount,
    login: t.modal.signIn,
    checkout: t.modal.checkout,
    account: t.modal.myAccount,
  };

  const tabs = getVisiblePortalTabs(Boolean(currentUser));

  const headerTitle =
    activeTab === 'checkout' && currentUser
      ? issuedLicense
        ? t.modal.activeLicense
        : t.modal.checkout
      : currentUser
      ? t.modal.myAccount
      : activeTab === 'signup'
      ? t.modal.createAccount
      : t.modal.signIn;

  const headerSubtitle =
    activeTab === 'checkout' && currentUser
      ? `${LICENSE_PRICE_DISPLAY} ${t.licenseSection.oneTime} · Windows 10/11`
      : currentUser
      ? t.modal.oneTimeLicense
      : pendingCheckoutAfterAuth
      ? t.modal.needAccountCheckout
      : t.modal.oneTimeLicense;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="portal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/88 backdrop-blur-sm p-4"
        >
          {/* Outer Luminous Rim Container */}
          <motion.div
            key="portal-card"
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="relative w-full max-w-[460px] rounded-[28px] p-[1px] bg-gradient-to-b from-[#A855F7]/55 via-black/15 dark:via-white/15 to-black/5 dark:to-white/6 shadow-[0_32px_100px_rgba(0,0,0,0.45),0_0_72px_rgba(139,92,246,0.22)] dark:shadow-[0_32px_100px_rgba(0,0,0,0.94),0_0_72px_rgba(139,92,246,0.28)]"
          >
            <div className="relative overflow-hidden rounded-[27px] bg-white dark:bg-[#08080D] p-7 text-zinc-950 dark:text-white">
              {/* Top Ambient Glow Inside Modal */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-44 w-72 rounded-full blur-3xl opacity-30 dark:opacity-45"
                style={{
                  background:
                    'radial-gradient(circle, rgba(168,85,247,0.55) 0%, transparent 72%)',
                }}
              />

              {/* Header */}
              <div className="relative z-10 flex items-center justify-between pb-5 mb-5 border-b border-black/10 dark:border-white/10">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-black/10 dark:border-white/15 bg-zinc-100 dark:bg-white/[0.04] shadow-[0_0_24px_rgba(168,85,247,0.2)]">
                    <img
                      src="/SyncroByt.png"
                      alt="SyncroByt logo"
                      referrerPolicy="no-referrer"
                      className="h-5 w-5 object-contain brightness-0 dark:invert"
                    />
                  </div>
                  <div>
                    <h3
                      id="account-modal-title"
                      className="text-base sm:text-lg font-bold tracking-tight text-zinc-950 dark:text-white"
                    >
                      {headerTitle}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-white/52">{headerSubtitle}</p>
                  </div>
                </div>
                <motion.button
                  type="button"
                  onClick={onClose}
                  aria-label="Close modal"
                  whileHover={{ scale: 1.08, rotate: 90 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 24 }}
                  className="p-1.5 rounded-full text-zinc-500 dark:text-white/50 hover:text-zinc-950 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </motion.button>
              </div>

              {/* Premium Tab Bar */}
              <div
                role="tablist"
                aria-label="SyncroByt Portal Tabs"
                className={`relative z-10 mb-6 grid gap-1 p-1 rounded-full border border-black/10 dark:border-white/12 bg-zinc-100 dark:bg-black/80 ${
                  tabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
                }`}
              >
                {tabs.map((tab) => {
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => handleTabSwitch(tab.id)}
                      className={`py-2 px-2 rounded-full text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'bg-zinc-950 dark:bg-white text-white dark:text-black shadow-sm'
                          : 'text-zinc-600 dark:text-white/65 hover:text-zinc-950 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      {tabLabels[tab.id]}
                    </button>
                  );
                })}
              </div>

              {/* TAB 1: Signed-In My Account Portal */}
              {activeTab === 'account' && currentUser && (
                <div
                  key="tab-account"
                  data-testid="account-portal"
                  className="relative z-10 space-y-5 animate-stage-enter"
                >
                  {/* User Profile Row */}
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#9333EA] to-[#6D28D9] text-sm font-bold text-white shadow-[0_0_22px_rgba(147,51,234,0.45)]">
                        {currentUser.fullName.trim().charAt(0).toUpperCase() || 'S'}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {currentUser.fullName}
                        </p>
                        <p className="text-xs text-white/52 truncate">
                          {currentUser.email}
                        </p>
                        {currentUser.phone && (
                          <p className="text-[11px] font-mono text-white/45 truncate">
                            {formatIraqPhoneLocal(currentUser.phone)}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSignOut();
                        setIssuedLicense(null);
                        setPendingCheckoutAfterAuth(false);
                        setActiveTab('login');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/12 px-3 py-1.5 text-xs font-medium text-white/70 hover:text-white hover:border-white/25 transition-colors cursor-pointer shrink-0"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>

                  {authHashSign && (
                    <div
                      data-testid="account-hash-signature"
                      className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] px-3.5 py-2 text-[11px]"
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        <span>{authHashSign.algorithm} Verified</span>
                      </span>
                      <span
                        title={authHashSign.signature}
                        className="font-mono text-white/55 truncate max-w-[180px]"
                      >
                        sig:{authHashSign.signature.slice(0, 14)}…
                      </span>
                    </div>
                  )}

                  {/* Active License or Upgrade Card */}
                  {currentUser.license ? (
                    <div
                      data-testid="account-active-license"
                      className="rounded-2xl border border-[#A855F7]/40 bg-gradient-to-b from-[#8B5CF6]/14 to-black/90 p-5 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#E9D5FF]">
                          <ShieldCheck className="h-4 w-4 text-[#C084FC]" />
                          <span>Active Lifetime License</span>
                        </div>
                        <span className="font-mono text-xs text-white/60">
                          {currentUser.license.priceDisplay} paid
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-black/85 px-3.5 py-2.5 font-mono text-sm text-[#E9D5FF]">
                        <div className="flex items-center gap-2 min-w-0">
                          <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#A855F7]" />
                          <span className="truncate">{currentUser.license.key}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyKey(currentUser.license!.key)}
                          className="inline-flex items-center gap-1 text-xs font-sans font-medium text-[#C084FC] hover:text-white transition-colors cursor-pointer shrink-0"
                        >
                          {copiedKey ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/55 px-3.5 py-2 text-xs">
                        <div className="min-w-0">
                          <p className="text-white/55">1 device at a time — signing in on a new PC signs out the old one</p>
                          <p className="font-mono text-white/90 truncate">
                            {currentUser.activeDevice
                              ? `Active: ${currentUser.activeDevice.deviceName}`
                              : 'No PC signed in right now'}
                          </p>
                        </div>
                        {currentUser.activeDevice && onDisconnectDevice && (
                          <button
                            type="button"
                            disabled={isDisconnectingDevice}
                            onClick={async () => {
                              if (isDisconnectingDevice) return;
                              setIsDisconnectingDevice(true);
                              try {
                                await onDisconnectDevice();
                              } finally {
                                setIsDisconnectingDevice(false);
                              }
                            }}
                            className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-medium text-white/80 hover:text-white hover:border-white/30 disabled:opacity-60 cursor-pointer shrink-0"
                          >
                            {isDisconnectingDevice ? 'Signing out…' : 'Sign out PC'}
                          </button>
                        )}
                      </div>

                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => handleDownloadInstaller('windows')}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-white hover:bg-[#E9D5FF] text-black py-2.5 px-3 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{t.licenseSection.getWin}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      data-testid="account-no-license"
                      className="rounded-2xl border border-white/12 bg-white/[0.025] p-5 text-center space-y-3.5"
                    >
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl border border-[#A855F7]/30 bg-[#8B5CF6]/15 text-[#D8B4FE]">
                        <Sparkles className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">
                          No active license yet
                        </p>
                        <p className="mt-1 text-xs text-white/55 leading-relaxed">
                          {t.licenseSection.downloadBeforePayment}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTabSwitch('checkout')}
                        className="w-full py-2.5 rounded-full bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold transition-colors cursor-pointer shadow-[0_0_24px_rgba(139,92,246,0.38)]"
                      >
                        Go to Checkout — {LICENSE_PRICE_DISPLAY}
                      </button>

                      {onRedeemCode && (
                        <form
                          onSubmit={handleRedeemCodeSubmit}
                          className="pt-2 border-t border-white/10 space-y-2 text-start"
                        >
                          <label
                            htmlFor="account-redeem-code"
                            className="block text-[11px] font-medium text-white/60"
                          >
                            Have an activation code?
                          </label>
                          <div className="flex gap-2">
                            <input
                              id="account-redeem-code"
                              type="text"
                              value={redeemCodeInput}
                              onChange={(e) => setRedeemCodeInput(e.target.value.toUpperCase())}
                              placeholder="SYNC-2026-XXXX-XXXX"
                              className="flex-1 min-w-0 rounded-xl border border-white/14 bg-black/90 px-3 py-2 font-mono text-xs text-white placeholder:text-white/28 focus:border-[#8B5CF6] focus:outline-none"
                            />
                            <button
                              type="submit"
                              disabled={isRedeemingCode}
                              className="rounded-xl border border-[#A855F7]/45 bg-[#8B5CF6]/20 hover:bg-[#8B5CF6]/35 px-3.5 py-2 text-xs font-semibold text-[#E9D5FF] transition-colors cursor-pointer disabled:opacity-60"
                            >
                              {isRedeemingCode ? 'Activating…' : 'Activate'}
                            </button>
                          </div>
                          {redeemError && (
                            <p role="alert" className="text-xs text-rose-400">
                              {redeemError}
                            </p>
                          )}
                        </form>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Create Account / Sign In */}
              {(activeTab === 'signup' || activeTab === 'login') && !currentUser && (
                <form
                  key={`tab-auth-${activeTab}`}
                  onSubmit={handleAuthSubmit}
                  className="relative z-10 space-y-4 animate-stage-enter"
                  noValidate
                >
                  {pendingCheckoutAfterAuth && (
                    <div
                      data-testid="checkout-auth-gate-note"
                      className="rounded-xl border border-[#A855F7]/30 bg-[#8B5CF6]/12 px-3.5 py-2.5 text-xs text-[#E9D5FF]"
                    >
                      Sign in or create your SyncroByt account to unlock {LICENSE_PRICE_DISPLAY} checkout.
                    </div>
                  )}
                  {activeTab === 'signup' && (
                    <div>
                      <label
                        htmlFor="account-fullname"
                        className="block text-xs text-zinc-600 dark:text-white/60 mb-1.5"
                      >
                        {t.modal.fullName}
                      </label>
                      <input
                        id="account-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={t.modal.fullName}
                        autoComplete="name"
                        className="w-full rounded-xl border border-black/15 dark:border-white/14 bg-zinc-50 dark:bg-black/90 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-white/28 focus:border-[#8B5CF6] focus:outline-none transition-colors"
                      />
                      {authErrors.fullName && (
                        <p role="alert" className="mt-1 text-xs text-rose-500 dark:text-rose-400">
                          {authErrors.fullName}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="account-email"
                      className="block text-xs text-zinc-600 dark:text-white/60 mb-1.5"
                    >
                      {t.modal.email}
                    </label>
                    <input
                      id="account-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full rounded-xl border border-black/15 dark:border-white/14 bg-zinc-50 dark:bg-black/90 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-white/28 focus:border-[#8B5CF6] focus:outline-none transition-colors"
                    />
                    {authErrors.email && (
                      <p role="alert" className="mt-1 text-xs text-rose-500 dark:text-rose-400">
                        {authErrors.email}
                      </p>
                    )}
                  </div>

                  {activeTab === 'signup' && (
                    <div>
                      <label
                        htmlFor="account-phone"
                        className="block text-xs text-zinc-600 dark:text-white/60 mb-1.5"
                      >
                        {t.modal.phoneNumber}
                      </label>
                      <input
                        id="account-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0750 123 4567"
                        autoComplete="tel"
                        className="w-full rounded-xl border border-black/15 dark:border-white/14 bg-zinc-50 dark:bg-black/90 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-white/28 focus:border-[#8B5CF6] focus:outline-none transition-colors"
                      />
                      {authErrors.phone && (
                        <p role="alert" className="mt-1 text-xs text-rose-500 dark:text-rose-400">
                          {authErrors.phone}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="account-password"
                      className="block text-xs text-zinc-600 dark:text-white/60 mb-1.5"
                    >
                      {t.modal.password}
                    </label>
                    <input
                      id="account-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete={
                        activeTab === 'signup'
                          ? 'new-password'
                          : 'current-password'
                      }
                      className="w-full rounded-xl border border-black/15 dark:border-white/14 bg-zinc-50 dark:bg-black/90 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-white/28 focus:border-[#8B5CF6] focus:outline-none transition-colors"
                    />
                    {authErrors.password && (
                      <p role="alert" className="mt-1 text-xs text-rose-500 dark:text-rose-400">
                        {authErrors.password}
                      </p>
                    )}
                  </div>

                  {authFormError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300"
                    >
                      {authFormError}
                    </p>
                  )}

                  <motion.button
                    type="submit"
                    disabled={isSubmittingAuth}
                    whileHover={isSubmittingAuth ? undefined : { scale: 1.018 }}
                    whileTap={isSubmittingAuth ? undefined : { scale: 0.97 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                    className="w-full mt-1 inline-flex items-center justify-center gap-2 py-3 rounded-full bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer shadow-[0_0_28px_rgba(139,92,246,0.4)]"
                  >
                    {activeTab === 'signup' ? (
                      <>
                        <UserPlus className="h-4 w-4" />
                        <span>{isSubmittingAuth ? 'Creating Account…' : t.modal.createAccount}</span>
                      </>
                    ) : (
                      <span>{isSubmittingAuth ? 'Signing In…' : t.modal.signIn}</span>
                    )}
                  </motion.button>
                </form>
              )}

              {/* TAB 3: Dedicated Premium $3 Checkout Tab — strictly logged-in only */}
              {activeTab === 'checkout' && currentUser && (
                <div
                  key="tab-checkout"
                  data-testid="checkout-tab-panel"
                  className="relative z-10 animate-stage-enter"
                >
                  {!issuedLicense && paymentOrder?.status === 'pending' ? (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-[#A855F7]/35 bg-[#8B5CF6]/10 p-4 space-y-3">
                        <div>
                          <p className="text-sm font-semibold text-white">Payment request created</p>
                          <p className="mt-1 text-xs text-white/65">
                            Send the exact amount below from your registered phone number. Include the reference in the transfer note if FIB allows it.
                          </p>
                        </div>
                        <div className="grid gap-2 text-sm">
                          <div className="flex justify-between gap-3">
                            <span className="text-white/55">Send with</span>
                            <span className="text-white">{paymentConfig?.provider ?? 'FIB'}</span>
                          </div>
                          <div className="flex justify-between gap-3">
                            <span className="text-white/55">Amount</span>
                            <span className="font-semibold text-white">{paymentOrder.priceDisplay}</span>
                          </div>
                          <div className="flex justify-between gap-3 items-center">
                            <span className="text-white/55">Receiver</span>
                            <button
                              type="button"
                              onClick={() => paymentConfig?.receiverPhone && handleCopyKey(paymentConfig.receiverPhone)}
                              className="inline-flex items-center gap-1.5 font-mono text-white hover:text-[#E9D5FF] cursor-pointer"
                              title="Copy receiver phone"
                            >
                              <span>{paymentConfig?.receiverPhone ?? 'Loading…'}</span>
                              {paymentConfig?.receiverPhone && <Copy className="h-3 w-3 text-[#C084FC]" />}
                            </button>
                          </div>
                          <div className="flex justify-between gap-3 items-center">
                            <span className="text-white/55">Payment reference</span>
                            <button
                              type="button"
                              onClick={() => handleCopyKey(paymentOrder.referenceCode)}
                              className="inline-flex items-center gap-1.5 font-mono font-bold text-[#E9D5FF] hover:text-white cursor-pointer"
                              title="Copy payment reference"
                            >
                              <span>{paymentOrder.referenceCode}</span>
                              <Copy className="h-3 w-3 text-[#C084FC]" />
                            </button>
                          </div>
                          <div className="flex justify-between gap-3">
                            <span className="text-white/55">Registered phone</span>
                            <span className="font-mono text-white">
                              {formatIraqPhoneLocal(paymentOrder.senderPhone)}
                            </span>
                          </div>
                        </div>
                        <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.07] px-3 py-2.5 text-xs space-y-1">
                          <p className="font-semibold text-amber-300">
                            Status: Pending — please wait up to 24 hours
                          </p>
                          <p className="text-white/65 leading-relaxed">
                            After paying via FIB, allow up to 24 hours for admin verification. Once activated, your license key &amp; Windows download will unlock here automatically.
                          </p>
                        </div>
                      </div>
                      {checkoutFormError && (
                        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400">
                          {checkoutFormError}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={handleRefreshPayment}
                        disabled={isRefreshingPayment}
                        className="w-full rounded-full bg-white py-3 text-sm font-semibold text-black transition-colors hover:bg-[#E9D5FF] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isRefreshingPayment ? 'Checking…' : 'Check payment status'}
                      </button>
                    </div>
                  ) : !issuedLicense ? (
                    <form
                      onSubmit={handleCheckoutSubmit}
                      className="space-y-4"
                      noValidate
                    >
                      {/* Premium Order Summary Strip */}
                      <div className="flex items-center justify-between rounded-2xl border border-[#A855F7]/28 bg-gradient-to-r from-[#8B5CF6]/14 via-white/[0.03] to-transparent px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#8B5CF6]/20 text-[#D8B4FE]">
                            <Monitor className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-white">
                              SyncroByt Lifetime License
                            </p>
                            <p className="text-[11px] text-white/50">
                              Windows 10/11 · Lifetime PC License
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="font-mono text-lg font-extrabold text-white">
                            {paymentConfig?.priceDisplay ?? LICENSE_PRICE_DISPLAY}
                          </span>
                          <p className="text-[10px] text-[#C084FC]">one-time</p>
                        </div>
                      </div>

                      {paymentConfig?.configured && (
                        <div className="rounded-xl border border-white/10 bg-black/50 px-3.5 py-3 text-xs space-y-1.5">
                          <p className="font-semibold text-white">
                            Pay {paymentConfig.priceDisplay} with {paymentConfig.provider}
                          </p>
                          <div className="flex items-center justify-between gap-2 text-white/60">
                            <span>
                              Transfer to{' '}
                              <span className="font-mono text-[#E9D5FF]">{paymentConfig.receiverPhone}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyKey(paymentConfig.receiverPhone)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C084FC] hover:text-white cursor-pointer shrink-0"
                            >
                              {copiedKey ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                              <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>
                          <p className="text-white/45">
                            Create a request below first to receive your payment reference.
                          </p>
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="checkout-sender-phone"
                          className="block text-xs text-white/60 mb-1.5"
                        >
                          Registered phone number for subscription
                        </label>
                        <input
                          id="checkout-sender-phone"
                          type="tel"
                          value={currentUser.phone ? formatIraqPhoneLocal(currentUser.phone) : senderPhone}
                          readOnly={Boolean(currentUser.phone)}
                          onChange={(e) => {
                            if (!currentUser.phone) setSenderPhone(e.target.value);
                          }}
                          placeholder="07XX XXX XXXX"
                          autoComplete="tel"
                          className={`w-full rounded-xl border border-white/14 bg-black/90 px-3.5 py-2.5 text-sm font-mono text-white placeholder:text-white/28 focus:border-[#A855F7] focus:outline-none transition-colors ${
                            currentUser.phone ? 'opacity-80 cursor-not-allowed' : ''
                          }`}
                        />
                        {checkoutErrors.senderPhone && (
                          <p role="alert" className="mt-1 text-xs text-rose-400">
                            {checkoutErrors.senderPhone}
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-white/45">
                          Only your registered account phone number can be used to purchase a subscription.
                        </p>
                      </div>

                      {paymentOrder?.status === 'rejected' && (
                        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                          Your previous payment request was declined. Check your payment details or contact support before submitting again.
                        </p>
                      )}

                      {paymentConfigError && (
                        <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                          {paymentConfigError}
                        </p>
                      )}
                      {paymentConfig?.configured && (
                        <p className="text-xs text-white/55">
                          After sending {paymentConfig.priceDisplay} to the FIB number above, submit this request and please wait up to 24 hours for admin activation.
                        </p>
                      )}

                      {checkoutFormError && (
                        <p
                          role="alert"
                          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400"
                        >
                          {checkoutFormError}
                        </p>
                      )}

                      <motion.button
                        type="submit"
                        disabled={
                          isSubmittingCheckout ||
                          !paymentConfig?.configured ||
                          Boolean(paymentConfigError)
                        }
                        whileHover={isSubmittingCheckout ? undefined : { scale: 1.018 }}
                        whileTap={isSubmittingCheckout ? undefined : { scale: 0.97 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                        className="w-full mt-1 inline-flex items-center justify-center gap-2 py-3 rounded-full bg-white hover:bg-[#E9D5FF] disabled:opacity-60 disabled:cursor-not-allowed text-black text-sm font-bold transition-colors cursor-pointer shadow-[0_0_32px_rgba(168,85,247,0.34)]"
                      >
                        <CreditCard className="h-4 w-4" />
                        <span>
                          {isSubmittingCheckout
                            ? 'Creating payment request…'
                            : `Create payment request — ${paymentConfig?.priceDisplay ?? LICENSE_PRICE_DISPLAY}`}
                        </span>
                      </motion.button>
                    </form>
                  ) : (
                    /* Checkout Success Certificate */
                    <div
                      data-testid="license-success-certificate"
                      className="space-y-4 animate-stage-enter"
                    >
                      <div className="rounded-2xl border border-[#A855F7]/45 bg-gradient-to-b from-[#8B5CF6]/16 to-black/90 p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#E9D5FF]">
                            <ShieldCheck className="h-4 w-4 text-[#C084FC]" />
                            <span>SyncroByt Unlocked</span>
                          </div>
                          <span className="font-mono text-xs text-white/60">
                            Windows 10/11
                          </span>
                        </div>

                        <p className="text-xs text-white/65 leading-relaxed">
                          {currentUser
                            ? 'Your license key is now saved to your SyncroByt account.'
                            : `Receipt sent to ${checkoutEmail}. Create an account to keep your key saved.`}
                        </p>

                        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black px-3.5 py-2.5 font-mono text-sm text-[#E9D5FF]">
                          <span className="truncate">{issuedLicense.key}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyKey(issuedLicense.key)}
                            className="inline-flex items-center gap-1 text-xs font-sans font-medium text-[#C084FC] hover:text-white cursor-pointer shrink-0"
                          >
                            {copiedKey ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>

                        <div>
                          <button
                            type="button"
                            onClick={() => handleDownloadInstaller('windows')}
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-white hover:bg-[#E9D5FF] text-black py-2.5 px-3 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>{t.licenseSection.getWin}</span>
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (currentUser) {
                            setIssuedLicense(null);
                            setActiveTab('account');
                          } else {
                            setFullName(checkoutName);
                            setEmail(checkoutEmail);
                            setIssuedLicense(null);
                            setActiveTab('signup');
                          }
                        }}
                        className="w-full py-3 rounded-full bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold transition-colors cursor-pointer shadow-[0_0_24px_rgba(139,92,246,0.35)]"
                      >
                        {currentUser
                          ? 'View in My Account'
                          : 'Create Account to Save License Key'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
