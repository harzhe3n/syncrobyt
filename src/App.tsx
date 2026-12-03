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
import { UiProvider } from './utils/i18n';
import {
  DEMO_TRACKS,
  LICENSE_PRICE_DISPLAY,
  MusicSource,
  OsPlatform,
  WallpaperModeId,
} from './utils/lyricsEngine';
import {
  AuthHashSign,
  SyncroBytAccount,
  SyncroBytLicense,
  fetchCurrentSession,
  generateLicenseKey,
  loadAuthHashSign,
  loadAuthToken,
  loginWithApi,
  logoutWithApi,
  normalizeEmail,
  purchaseLicenseWithApi,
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
  const [pendingGuestLicense, setPendingGuestLicense] = useState<{
    email: string;
    license: SyncroBytLicense;
  } | null>(null);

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
    password: string;
  }): Promise<{ ok: boolean; error?: string; errors?: Record<string, string> }> => {
    const cleanEmail = normalizeEmail(input.email);
    const matchingGuestLicense =
      pendingGuestLicense && normalizeEmail(pendingGuestLicense.email) === cleanEmail
        ? pendingGuestLicense.license
        : null;

    const result = await registerWithApi({
      ...input,
      pendingLicense: matchingGuestLicense,
    });

    if (!result.ok || !result.account) {
      return { ok: false, error: result.error, errors: result.errors };
    }

    if (matchingGuestLicense) {
      setPendingGuestLicense(null);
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
    email: string,
    osPlatform: OsPlatform
  ): Promise<SyncroBytLicense> => {
    if (currentUser) {
      const res = await purchaseLicenseWithApi(osPlatform, LICENSE_PRICE_DISPLAY, authToken);
      if (res.ok && res.license && res.account) {
        setCurrentUser(res.account);
        if (res.hashSign) {
          setAuthHashSign(res.hashSign);
          saveAuthHashSign(res.hashSign);
        }
        return res.license;
      }
      throw new Error(res.error ?? 'Could not complete license checkout.');
    }

    const fallbackLicense: SyncroBytLicense = {
      key: generateLicenseKey(email, osPlatform),
      osPlatform,
      purchasedAt: new Date().toISOString(),
      priceDisplay: LICENSE_PRICE_DISPLAY,
    };
    setPendingGuestLicense({
      email: normalizeEmail(email),
      license: fallbackLicense,
    });
    return fallbackLicense;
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
        />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <UiProvider>
      <SyncroBytShell />
    </UiProvider>
  );
}
