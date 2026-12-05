import React, { useState } from 'react';
import {
  ActivationCodeRecord,
  AppUpdateRecord,
  approvePaymentOrder,
  createFreeAccountWithApi,
  deleteAdminUpdate,
  fetchAdminCodes,
  fetchAdminOrders,
  fetchAdminUpdates,
  generateAdminCode,
  PaymentOrder,
  publishAdminUpdate,
  rejectPaymentOrder,
} from '../utils/accountStore';

type AdminOrder = PaymentOrder & { userId: string };
type FreeAccountForm = {
  fullName: string;
  email: string;
  password: string;
};

export const AdminDashboard: React.FC = () => {
  const [secretInput, setSecretInput] = useState('');
  const [adminSecret, setAdminSecret] = useState('');
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [workingOrderId, setWorkingOrderId] = useState<string | null>(null);
  const [freeAccountForm, setFreeAccountForm] = useState<FreeAccountForm>({
    fullName: '',
    email: '',
    password: '',
  });
  const [isCreatingFreeAccount, setIsCreatingFreeAccount] = useState(false);
  const [freeAccountError, setFreeAccountError] = useState<string | null>(null);
  const [freeAccountResult, setFreeAccountResult] = useState<{
    email: string;
    key: string;
  } | null>(null);
  const [activationCodes, setActivationCodes] = useState<ActivationCodeRecord[]>([]);
  const [codeForm, setCodeForm] = useState<{ email: string; note: string }>({
    email: '',
    note: '',
  });
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [lastGeneratedCode, setLastGeneratedCode] = useState<{
    code: string;
    activatedAccount: boolean;
  } | null>(null);
  const [updateHistory, setUpdateHistory] = useState<AppUpdateRecord[]>([]);
  const [updateForm, setUpdateForm] = useState({
    version: '',
    title: '',
    notes: '',
    url: 'https://github.com/harzhe3n/syncrobyt/releases/latest/download/SyncroBytSetup.exe',
    minVersion: '',
    notify: true,
  });
  const [isPublishingUpdate, setIsPublishingUpdate] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [updateSuccess, setUpdateSuccess] = useState<string | null>(null);
  const [copiedValue, setCopiedValue] = useState<string | null>(null);

  const handleCopy = (val: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(val).catch(() => {});
    }
    setCopiedValue(val);
    window.setTimeout(() => setCopiedValue(null), 1600);
  };

  const loadOrders = async (secret: string) => {
    setIsLoading(true);
    setError(null);
    const [ordersResult, codesResult, updatesResult] = await Promise.all([
      fetchAdminOrders(secret),
      fetchAdminCodes(secret),
      fetchAdminUpdates(secret),
    ]);
    setIsLoading(false);
    if (!ordersResult.ok || !ordersResult.orders) {
      setError(ordersResult.error ?? 'Could not load payment requests.');
      return false;
    }
    setOrders(ordersResult.orders);
    if (codesResult.ok && codesResult.codes) {
      setActivationCodes(codesResult.codes);
    }
    if (updatesResult.ok && updatesResult.history) {
      setUpdateHistory(updatesResult.history);
    }
    setAdminSecret(secret);
    return true;
  };

  const handlePublishUpdate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isPublishingUpdate) return;
    setIsPublishingUpdate(true);
    setUpdateError(null);
    setUpdateSuccess(null);
    const result = await publishAdminUpdate(
      {
        version: updateForm.version.trim(),
        title: updateForm.title.trim() || undefined,
        notes: updateForm.notes.trim(),
        url: updateForm.url.trim() || undefined,
        minVersion: updateForm.minVersion.trim() || undefined,
        notify: updateForm.notify,
      },
      adminSecret
    );
    setIsPublishingUpdate(false);
    if (!result.ok || !result.release) {
      setUpdateError(result.error ?? 'Could not publish update notification.');
      return;
    }
    setUpdateHistory(result.history ?? []);
    setUpdateSuccess(
      `Published v${result.release.version}. SyncroByt desktop apps will notify users automatically.`
    );
    setUpdateForm((prev) => ({
      ...prev,
      version: '',
      title: '',
      notes: '',
      minVersion: '',
    }));
  };

  const handleDeleteUpdate = async (id: string) => {
    const result = await deleteAdminUpdate(id, adminSecret);
    if (!result.ok) {
      setUpdateError(result.error ?? 'Could not remove release entry.');
      return;
    }
    setUpdateHistory(result.history ?? []);
  };

  const handleGenerateCode = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isGeneratingCode) return;
    setIsGeneratingCode(true);
    setCodeError(null);
    setLastGeneratedCode(null);
    const result = await generateAdminCode(
      {
        email: codeForm.email.trim() || undefined,
        note: codeForm.note.trim() || undefined,
      },
      adminSecret
    );
    setIsGeneratingCode(false);
    if (!result.ok || !result.code) {
      setCodeError(result.error ?? 'Could not generate activation code.');
      return;
    }
    setLastGeneratedCode({
      code: result.code.code,
      activatedAccount: Boolean(result.activatedAccount),
    });
    setCodeForm({ email: '', note: '' });
    await loadOrders(adminSecret);
  };

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    await loadOrders(secretInput.trim());
  };

  const handleDecision = async (order: AdminOrder, action: 'approve' | 'reject') => {
    if (
      action === 'approve' &&
      !window.confirm(`Confirm that payment ${order.referenceCode} has arrived, then issue this buyer's key?`)
    ) {
      return;
    }
    if (action === 'reject' && !window.confirm(`Reject payment request ${order.referenceCode}?`)) {
      return;
    }

    setWorkingOrderId(order.id);
    setError(null);
    const result =
      action === 'approve'
        ? await approvePaymentOrder(order.id, adminSecret)
        : await rejectPaymentOrder(order.id, adminSecret);
    setWorkingOrderId(null);
    if (!result.ok) {
      setError(result.error ?? `Could not ${action} payment request.`);
      return;
    }
    await loadOrders(adminSecret);
  };

  const handleCreateFreeAccount = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isCreatingFreeAccount) return;
    if (
      !window.confirm(
        `Create a free licensed account for ${freeAccountForm.email}?`
      )
    ) {
      return;
    }

    setIsCreatingFreeAccount(true);
    setFreeAccountError(null);
    setFreeAccountResult(null);
    const result = await createFreeAccountWithApi(
      freeAccountForm,
      adminSecret
    );
    setIsCreatingFreeAccount(false);
    if (!result.ok || !result.account?.license) {
      setFreeAccountError(result.error ?? 'Could not create the free account and license.');
      return;
    }

    setFreeAccountResult({
      email: result.account.email,
      key: result.account.license.key,
    });
    setFreeAccountForm({ fullName: '', email: '', password: '' });
  };

  const pendingOrders = orders.filter((order) => order.status === 'pending');
  const completedOrders = orders.filter((order) => order.status !== 'pending');

  return (
    <main className="min-h-screen bg-[#08070d] px-4 py-10 text-white sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-violet-300">
            SyncroByt · Private
          </p>
          <h1 className="mt-2 text-3xl font-semibold">Payment approvals</h1>
          <p className="mt-2 text-sm text-white/60">
            Payments sent via FIB auto-approve when matched by the webhook, or you can manually approve pending requests below.
          </p>
        </header>

        {!adminSecret ? (
          <form
            onSubmit={handleLogin}
            className="max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-5"
          >
            <label htmlFor="admin-secret" className="mb-2 block text-sm text-white/70">
              Admin secret
            </label>
            <input
              id="admin-secret"
              type="password"
              autoComplete="current-password"
              value={secretInput}
              onChange={(event) => setSecretInput(event.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm outline-none focus:border-violet-400"
              required
            />
            <button
              type="submit"
              disabled={isLoading}
              className="mt-4 w-full rounded-full bg-violet-500 px-4 py-2.5 text-sm font-semibold hover:bg-violet-400 disabled:opacity-60"
            >
              {isLoading ? 'Checking…' : 'Open approvals'}
            </button>
          </form>
        ) : (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-white/65">
              {pendingOrders.length} pending request{pendingOrders.length === 1 ? '' : 's'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void loadOrders(adminSecret)}
                disabled={isLoading}
                className="rounded-full border border-white/15 px-4 py-2 text-sm hover:bg-white/10 disabled:opacity-60"
              >
                {isLoading ? 'Refreshing…' : 'Refresh'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminSecret('');
                  setSecretInput('');
                  setOrders([]);
                  setActivationCodes([]);
                  setUpdateHistory([]);
                  setUpdateError(null);
                  setUpdateSuccess(null);
                  setCodeForm({ email: '', note: '' });
                  setCodeError(null);
                  setLastGeneratedCode(null);
                  setFreeAccountForm({ fullName: '', email: '', password: '' });
                  setFreeAccountError(null);
                  setFreeAccountResult(null);
                }}
                className="rounded-full border border-white/15 px-4 py-2 text-sm hover:bg-white/10"
              >
                Lock
              </button>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="mb-5 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">
            {error}
          </p>
        )}

        {adminSecret && (
          <div className="space-y-8">
            <section className="rounded-2xl border border-rose-400/25 bg-rose-500/[0.05] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold">App Update Notifications</h2>
                  <p className="mt-1 text-sm text-white/55">
                    Push a new version notification directly to all installed SyncroByt desktop apps.
                  </p>
                </div>
                {updateHistory[0] && (
                  <span className="rounded-full border border-rose-300/30 bg-rose-500/15 px-3 py-1 font-mono text-xs text-rose-200">
                    Live: v{updateHistory[0].version}
                  </span>
                )}
              </div>

              <form onSubmit={handlePublishUpdate} className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-white/65">
                  New version
                  <input
                    type="text"
                    required
                    value={updateForm.version}
                    onChange={(event) =>
                      setUpdateForm({ ...updateForm, version: event.target.value })
                    }
                    placeholder="e.g. 2.1.0"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 font-mono text-sm text-white outline-none focus:border-rose-400"
                  />
                </label>
                <label className="text-xs text-white/65">
                  Notification title (optional)
                  <input
                    type="text"
                    value={updateForm.title}
                    onChange={(event) =>
                      setUpdateForm({ ...updateForm, title: event.target.value })
                    }
                    placeholder="e.g. Christmas Update — 5 New Styles"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-rose-400"
                  />
                </label>
                <label className="text-xs text-white/65 sm:col-span-2">
                  Release notes / notification message
                  <textarea
                    required
                    rows={2}
                    value={updateForm.notes}
                    onChange={(event) =>
                      setUpdateForm({ ...updateForm, notes: event.target.value })
                    }
                    placeholder="What's new in this update..."
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-rose-400"
                  />
                </label>
                <label className="text-xs text-white/65">
                  Installer URL
                  <input
                    type="url"
                    value={updateForm.url}
                    onChange={(event) =>
                      setUpdateForm({ ...updateForm, url: event.target.value })
                    }
                    placeholder="https://github.com/harzhe3n/syncrobyt/releases/latest/download/SyncroBytSetup.exe"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-rose-400"
                  />
                </label>
                <label className="text-xs text-white/65">
                  Minimum required version (optional)
                  <input
                    type="text"
                    value={updateForm.minVersion}
                    onChange={(event) =>
                      setUpdateForm({ ...updateForm, minVersion: event.target.value })
                    }
                    placeholder="Leave blank if optional"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 font-mono text-sm text-white outline-none focus:border-rose-400"
                  />
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-white/75 sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={updateForm.notify}
                    onChange={(event) =>
                      setUpdateForm({ ...updateForm, notify: event.target.checked })
                    }
                    className="h-4 w-4 accent-rose-500"
                  />
                  Notify desktop app users immediately
                </label>
                <button
                  type="submit"
                  disabled={isPublishingUpdate}
                  className="rounded-full bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-400 disabled:opacity-60 sm:col-span-2 sm:justify-self-start cursor-pointer"
                >
                  {isPublishingUpdate ? 'Publishing…' : 'Publish Update Notification'}
                </button>
              </form>

              {updateError && (
                <p role="alert" className="mt-3 text-sm text-rose-300">
                  {updateError}
                </p>
              )}
              {updateSuccess && (
                <p role="status" className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200">
                  {updateSuccess}
                </p>
              )}

              {updateHistory.length > 0 && (
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-white/45">
                    Published releases ({updateHistory.length})
                  </p>
                  <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                    {updateHistory.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-rose-200">v{item.version}</span>
                            <span className="font-semibold text-white">{item.title}</span>
                            {idx === 0 && (
                              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                                Active
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-white/55 truncate">{item.notes}</p>
                        </div>
                        {updateHistory.length > 1 && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteUpdate(item.id)}
                            className="rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] text-white/70 hover:text-rose-300 hover:border-rose-300/40 cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.04] p-5">
              <h2 className="text-lg font-semibold">Generate activation code</h2>
              <p className="mt-1 text-sm text-white/55">
                Generate a ready-to-use activation code (or enter a user’s email to activate their account directly).
              </p>
              <form onSubmit={handleGenerateCode} className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-white/65">
                  Buyer email (optional)
                  <input
                    type="email"
                    value={codeForm.email}
                    onChange={(event) =>
                      setCodeForm({ ...codeForm, email: event.target.value })
                    }
                    placeholder="Leave blank for standalone code"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400"
                  />
                </label>
                <label className="text-xs text-white/65">
                  Note (optional)
                  <input
                    type="text"
                    value={codeForm.note}
                    onChange={(event) =>
                      setCodeForm({ ...codeForm, note: event.target.value })
                    }
                    placeholder="e.g. FIB transfer / VIP gift"
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-emerald-400"
                  />
                </label>
                <button
                  type="submit"
                  disabled={isGeneratingCode}
                  className="rounded-full bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-black hover:bg-emerald-300 disabled:opacity-60 sm:col-span-2 sm:justify-self-start cursor-pointer"
                >
                  {isGeneratingCode ? 'Generating…' : 'Generate activation code'}
                </button>
              </form>
              {codeError && (
                <p role="alert" className="mt-3 text-sm text-rose-300">
                  {codeError}
                </p>
              )}
              {lastGeneratedCode && (
                <div role="status" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-300/25 bg-black/50 p-4 text-sm">
                  <div>
                    <p className="font-semibold text-emerald-200">
                      {lastGeneratedCode.activatedAccount
                        ? 'Activation code generated & account activated.'
                        : 'Activation code generated (ready to redeem).'}
                    </p>
                    <p className="mt-1 font-mono text-base text-white">{lastGeneratedCode.code}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(lastGeneratedCode.code)}
                    className="rounded-full border border-emerald-400/35 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-400/15 cursor-pointer"
                  >
                    {copiedValue === lastGeneratedCode.code ? 'Copied' : 'Copy code'}
                  </button>
                </div>
              )}
              {activationCodes.length > 0 && (
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-white/45">
                    Generated codes ({activationCodes.length})
                  </p>
                  <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                    {activationCodes.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 px-3.5 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono font-semibold text-violet-200">{entry.code}</span>
                          {entry.note && <span className="text-white/45">· {entry.note}</span>}
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className={entry.redeemedByEmail ? 'text-white/55' : 'text-emerald-300'}>
                            {entry.redeemedByEmail ? `Used by ${entry.redeemedByEmail}` : 'Unused'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(entry.code)}
                            className="rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] text-white/80 hover:bg-white/10 cursor-pointer"
                          >
                            {copiedValue === entry.code ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-violet-300/20 bg-violet-300/[0.04] p-5">
              <h2 className="text-lg font-semibold">Create a free account and license</h2>
              <p className="mt-1 text-sm text-white/55">
                This admin-only action skips payment and activates the account immediately.
              </p>
              <form onSubmit={handleCreateFreeAccount} className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-white/65">
                  Customer name
                  <input
                    value={freeAccountForm.fullName}
                    onChange={(event) =>
                      setFreeAccountForm({ ...freeAccountForm, fullName: event.target.value })
                    }
                    autoComplete="name"
                    required
                    minLength={2}
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
                  />
                </label>
                <label className="text-xs text-white/65">
                  Customer email
                  <input
                    type="email"
                    value={freeAccountForm.email}
                    onChange={(event) =>
                      setFreeAccountForm({ ...freeAccountForm, email: event.target.value })
                    }
                    autoComplete="email"
                    required
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
                  />
                </label>
                <label className="text-xs text-white/65 sm:col-span-2">
                  Temporary password
                  <input
                    type="password"
                    value={freeAccountForm.password}
                    onChange={(event) =>
                      setFreeAccountForm({ ...freeAccountForm, password: event.target.value })
                    }
                    autoComplete="new-password"
                    required
                    minLength={6}
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
                  />
                </label>
                <button
                  type="submit"
                  disabled={isCreatingFreeAccount}
                  className="rounded-full bg-violet-500 px-4 py-2.5 text-sm font-semibold text-black hover:bg-violet-400 disabled:opacity-60 sm:col-span-2 sm:justify-self-start"
                >
                  {isCreatingFreeAccount ? 'Creating…' : 'Create free account and issue key'}
                </button>
              </form>
              {freeAccountError && (
                <p role="alert" className="mt-3 text-sm text-rose-300">
                  {freeAccountError}
                </p>
              )}
              {freeAccountResult && (
                <div role="status" className="mt-4 rounded-xl border border-emerald-300/20 bg-emerald-400/[0.06] p-4 text-sm">
                  <p className="font-semibold text-emerald-200">Free account and activation key created.</p>
                  <p className="mt-2 text-white/65">Account: {freeAccountResult.email}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <p className="break-all font-mono text-emerald-100">{freeAccountResult.key}</p>
                    <button
                      type="button"
                      onClick={() => handleCopy(freeAccountResult.key)}
                      className="rounded-full border border-emerald-400/35 px-3 py-1 text-xs font-semibold text-emerald-200 hover:bg-emerald-400/15 cursor-pointer"
                    >
                      {copiedValue === freeAccountResult.key ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-white/50">
                    Give the customer their login details and this key through a secure channel.
                  </p>
                </div>
              )}
            </section>

            <section>
              <h2 className="mb-3 text-lg font-semibold">Pending</h2>
              {pendingOrders.length === 0 ? (
                <p className="rounded-xl border border-white/10 p-5 text-sm text-white/50">
                  No payment requests are waiting for review.
                </p>
              ) : (
                <div className="space-y-3">
                  {pendingOrders.map((order) => (
                    <article key={order.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="font-semibold">{order.fullName}</p>
                          <p className="text-sm text-white/60">{order.email}</p>
                          <p className="mt-3 text-xs text-white/50">Payment reference</p>
                          <p className="font-mono font-bold text-violet-200">{order.referenceCode}</p>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="font-semibold">{order.priceDisplay}</p>
                          <p className="text-xs text-white/50">
                            {new Date(order.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <dl className="mt-4 grid gap-3 rounded-xl bg-black/40 p-3 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-xs text-white/45">Activation type</dt>
                          <dd className="mt-1 break-all font-mono">{order.computerId || 'Account License'}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-white/45">Sender phone</dt>
                          <dd className="mt-1 font-mono">{order.senderPhone}</dd>
                        </div>
                      </dl>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDecision(order, 'approve')}
                          disabled={workingOrderId === order.id}
                          className="rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-black hover:bg-emerald-400 disabled:opacity-60"
                        >
                          {workingOrderId === order.id ? 'Working…' : 'Payment received — approve & issue key'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDecision(order, 'reject')}
                          disabled={workingOrderId === order.id}
                          className="rounded-full border border-rose-300/30 px-4 py-2 text-sm text-rose-200 hover:bg-rose-500/10 disabled:opacity-60"
                        >
                          Reject
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {completedOrders.length > 0 && (
              <section>
                <h2 className="mb-3 text-lg font-semibold">Reviewed</h2>
                <div className="space-y-2">
                  {completedOrders.map((order) => (
                    <article key={order.id} className="rounded-xl border border-white/10 px-4 py-3 text-sm">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span>
                          {order.fullName} · <span className="font-mono text-violet-200">{order.referenceCode}</span>
                        </span>
                        <span className={order.status === 'approved' ? 'text-emerald-300' : 'text-rose-300'}>
                          {order.status}
                        </span>
                      </div>
                      {order.licenseKey && (
                        <p className="mt-2 break-all font-mono text-xs text-white/60">{order.licenseKey}</p>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
};
