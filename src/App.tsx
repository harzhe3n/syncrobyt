/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { Navbar } from './components/Navbar';
import { HeroFramedStage } from './components/HeroFramedStage';
import { ModesAndPlatformsSection } from './components/ModesAndPlatformsSection';
import { FaqAndClosingSection } from './components/FaqAndClosingSection';
import { Footer } from './components/StudioModalsAndFooter';
import { AccountModal, PortalTab } from './components/AccountModal';
import { AdminDashboard } from './components/AdminDashboard';
import { UiProvider } from './utils/i18n';
import {
  DEMO_TRACKS,
  MusicSource,
  OsPlatform,
  WallpaperModeId,
} from './utils/lyricsEngine';
import {
  AuthHashSign,
  PaymentOrder,
  SyncroBytAccount,
  createPaymentOrderWithApi,
  fetchCurrentSession,
  fetchMyPaymentOrder,
  loadAuthHashSign,
  loadAuthToken,
  loginWithApi,
  logoutWithApi,
  redeemActivationCodeWithApi,
  registerWithApi,
  saveAuthHashSign,
  saveAuthToken,
  saveSessionEmail,
} from './utils/accountStore';

function SyncroBytShell() {
  const [activeMode, setActiveMode] = useState<WallpaperModeId>('luminous-vine');
  const [activeSource, setActiveSource] = useState<MusicSource>('spotify');

  const [isPortalOpen, setIsPortalOpen] = useState<boolean>(false);
  const [portalTab, setPortalTab] = useState<PortalTab>('signup');
  const [checkoutOs, setCheckoutOs] = useState<OsPlatform>('windows');

  const [currentUser, setCurrentUser] = useState<SyncroBytAccount | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(() => loadAuthToken());
  const [authHashSign, setAuthHashSign] = useState<AuthHashSign | null>(() => loadAuthHashSign());

  useEffect(() => {
    const rawHash = window.location.hash.replace(/^#/, '').trim().toLowerCase();
    if (
      rawHash === 'signup' ||
      rawHash === 'login' ||
      rawHash === 'checkout' ||
      rawHash === 'account'
    ) {
      setPortalTab(rawHash);
      setIsPortalOpen(true);
      window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }
  }, []);
  useEffect(() => {
    let active = true;
    const storedToken = loadAuthToken();
    fetchCurrentSession(storedToken).then((res) => {
      if (!active) return;
      if (res.ok && res.account) {
        setCurrentUser(res.account);
        if (res.token) {
          setAuthToken(res.token);
          saveAuthToken(res.token);
        }
        if (res.hashSign) {
          setAuthHashSign(res.hashSign);
          saveAuthHashSign(res.hashSign);
        }
        saveSessionEmail(res.account.email);
      } else {
        setCurrentUser(null);
        setAuthToken(null);
        setAuthHashSign(null);
        saveAuthToken(null);
        saveAuthHashSign(null);
        saveSessionEmail(null);
      }
    });
    const handleRedeemCode = async (
    code: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const result = await redeemActivationCodeWithApi(code, authToken);
    if (!result.ok || !result.account) {
      return { ok: false, error: result.error };
    }
    setCurrentUser(result.account);
    if (result.hashSign) {
      setAuthHashSign(result.hashSign);
      saveAuthHashSign(result.hashSign);
    }
    return { ok: true };
  };

  return () => {
      active = false;
    };
  }, []);

  const currentTrack = DEMO_TRACKS[activeSource];

  const handleSelectSource = (source: MusicSource) => {
    setActiveSource(source);
  };

  const handleSelectModeAndPreview = (mode: WallpaperModeId) => {
    setActiveMode(mode);
  };

  const handleOpenPortal = (tab: PortalTab, os: OsPlatform = 'windows') => {
    setCheckoutOs(os);
    setPortalTab(tab);
    setIsPortalOpen(true);
  };

  const handleOpenCheckout = (os: OsPlatform = 'windows') => {
    handleOpenPortal('checkout', os);
  };

  const handleSignup = async (input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<{ ok: boolean; error?: string; errors?: Record<string, string> }> => {
    const result = await registerWithApi(input);

    if (!result.ok || !result.account) {
      return { ok: false, error: result.error, errors: result.errors };
    }

    setCurrentUser(result.account);
    setAuthToken(result.token ?? null);
    setAuthHashSign(result.hashSign ?? null);
    saveAuthToken(result.token ?? null);
    saveAuthHashSign(result.hashSign ?? null);
    saveSessionEmail(result.account.email);
    return { ok: true };
  };

  const handleLogin = async (input: {
    email: string;
    password: string;
  }): Promise<{ ok: boolean; error?: string; errors?: Record<string, string> }> => {
    const result = await loginWithApi(input);
    if (!result.ok || !result.account) {
      return { ok: false, error: result.error, errors: result.errors };
    }

    setCurrentUser(result.account);
    setAuthToken(result.token ?? null);
    setAuthHashSign(result.hashSign ?? null);
    saveAuthToken(result.token ?? null);
    saveAuthHashSign(result.hashSign ?? null);
    saveSessionEmail(result.account.email);
    return { ok: true };
  };

  const handleSignOut = () => {
    void logoutWithApi();
    setCurrentUser(null);
    setAuthToken(null);
    setAuthHashSign(null);
    saveAuthToken(null);
    saveAuthHashSign(null);
    saveSessionEmail(null);
  };

  const handleLicensePurchased = async (
    input: { senderPhone: string }
  ): Promise<PaymentOrder> => {
    if (!currentUser) {
      throw new Error('Sign in before creating a payment request.');
    }

    const result = await createPaymentOrderWithApi(input, authToken);
    if (!result.ok || !result.order) {
      throw new Error(result.error ?? 'Could not create payment request.');
    }
    return result.order;
  };

  const handleRefreshPaymentOrder = async (): Promise<PaymentOrder | null> => {
    const result = await fetchMyPaymentOrder(authToken);
    if (!result.ok) {
      throw new Error(result.error ?? 'Could not check payment status.');
    }
    if (result.account) setCurrentUser(result.account);
    if (result.hashSign) {
      setAuthHashSign(result.hashSign);
      saveAuthHashSign(result.hashSign);
    }
    return result.order ?? null;
  };

  const handleRedeemCode = async (
    code: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const result = await redeemActivationCodeWithApi(code, authToken);
    if (!result.ok || !result.account) {
      return { ok: false, error: result.error };
    }
    setCurrentUser(result.account);
    if (result.hashSign) {
      setAuthHashSign(result.hashSign);
      saveAuthHashSign(result.hashSign);
    }
    return { ok: true };
  };

  return (
    <MotionConfig reducedMotion="never">
      <div className="min-h-screen bg-[#FAFAFC] dark:bg-black text-zinc-950 dark:text-white flex flex-col transition-colors duration-300">
        <Navbar onOpenPortal={(tab) => handleOpenPortal(tab)} />

        <main className="flex-1">
          <HeroFramedStage
            activeSource={activeSource}
            onSelectSource={handleSelectSource}
            currentTrack={currentTrack}
            currentUser={currentUser}
            onOpenCheckout={handleOpenCheckout}
            onOpenAccount={(tab) =>
              handleOpenPortal(currentUser ? 'account' : tab ?? 'signup')
            }
          />

          <ModesAndPlatformsSection
            activeMode={activeMode}
            currentUser={currentUser}
            onSelectModeAndPreview={handleSelectModeAndPreview}
            onOpenCheckout={handleOpenCheckout}
          />

          <FaqAndClosingSection />
        </main>

        <Footer />

        <AccountModal
          isOpen={isPortalOpen}
          initialTab={portalTab}
          defaultOs={checkoutOs}
          currentUser={currentUser}
          authHashSign={authHashSign}
          onClose={() => setIsPortalOpen(false)}
          onSignup={handleSignup}
          onLogin={handleLogin}
          onSignOut={handleSignOut}
          onLicensePurchased={handleLicensePurchased}
          onRefreshPaymentOrder={handleRefreshPaymentOrder}
          onRedeemCode={handleRedeemCode}
        />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <UiProvider>
      {window.location.pathname === '/admin' ? <AdminDashboard /> : <SyncroBytShell />}
    </UiProvider>
  );
}
