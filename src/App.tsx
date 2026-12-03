/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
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
  SyncroBytAccount,
  SyncroBytLicense,
  attachLicenseInList,
  authenticateAccountInList,
  loadSessionEmail,
  loadStoredAccounts,
  normalizeEmail,
  registerAccountInList,
  saveSessionEmail,
  saveStoredAccounts,
} from './utils/accountStore';

function SyncroBytShell() {
  const [activeMode, setActiveMode] = useState<WallpaperModeId>('luminous-vine');
  const [activeSource, setActiveSource] = useState<MusicSource>('spotify');

  const [isPortalOpen, setIsPortalOpen] = useState<boolean>(false);
  const [portalTab, setPortalTab] = useState<PortalTab>('signup');
  const [checkoutOs, setCheckoutOs] = useState<OsPlatform>('windows');

  const [accounts, setAccounts] = useState<SyncroBytAccount[]>(() => loadStoredAccounts());
  const [sessionEmail, setSessionEmail] = useState<string | null>(() => loadSessionEmail());
  const [pendingGuestLicense, setPendingGuestLicense] = useState<{
    email: string;
    license: SyncroBytLicense;
  } | null>(null);

  const currentUser = sessionEmail
    ? accounts.find((acc) => normalizeEmail(acc.email) === normalizeEmail(sessionEmail)) ?? null
    : null;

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

  const handleSignup = (input: {
    fullName: string;
    email: string;
    password: string;
  }): { ok: boolean; error?: string } => {
    const result = registerAccountInList(accounts, input);
    if (!result.ok || !result.account) {
      return { ok: false, error: result.error };
    }

    let nextAccounts = result.accounts;
    const cleanEmail = normalizeEmail(result.account.email);

    if (pendingGuestLicense && normalizeEmail(pendingGuestLicense.email) === cleanEmail) {
      nextAccounts = nextAccounts.map((acc) =>
        normalizeEmail(acc.email) === cleanEmail
          ? { ...acc, license: pendingGuestLicense.license }
          : acc
      );
      setPendingGuestLicense(null);
    }

    setAccounts(nextAccounts);
    saveStoredAccounts(nextAccounts);
    setSessionEmail(cleanEmail);
    saveSessionEmail(cleanEmail);
    return { ok: true };
  };

  const handleLogin = (input: {
    email: string;
    password: string;
  }): { ok: boolean; error?: string } => {
    const result = authenticateAccountInList(accounts, input);
    if (!result.ok || !result.account) {
      return { ok: false, error: result.error };
    }
    const cleanEmail = normalizeEmail(result.account.email);
    setSessionEmail(cleanEmail);
    saveSessionEmail(cleanEmail);
    return { ok: true };
  };

  const handleSignOut = () => {
    setSessionEmail(null);
    saveSessionEmail(null);
  };

  const handleLicensePurchased = (
    email: string,
    osPlatform: OsPlatform
  ): SyncroBytLicense => {
    const targetEmail = currentUser?.email ?? email;
    const attached = attachLicenseInList(accounts, targetEmail, osPlatform, LICENSE_PRICE_DISPLAY);

    if (attached.updatedAccount) {
      setAccounts(attached.accounts);
      saveStoredAccounts(attached.accounts);
    } else {
      setPendingGuestLicense({
        email: normalizeEmail(email),
        license: attached.license,
      });
    }

    return attached.license;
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
