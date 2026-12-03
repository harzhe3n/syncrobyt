import React, { useState } from 'react';
import {
  approvePaymentOrder,
  createFreeAccountWithApi,
  fetchAdminOrders,
  PaymentOrder,
  rejectPaymentOrder,
} from '../utils/accountStore';

type AdminOrder = PaymentOrder & { userId: string };
type FreeAccountForm = {
  fullName: string;
  email: string;
  password: string;
  computerId: string;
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
    computerId: '',
  });
  const [isCreatingFreeAccount, setIsCreatingFreeAccount] = useState(false);
  const [freeAccountError, setFreeAccountError] = useState<string | null>(null);
  const [freeAccountResult, setFreeAccountResult] = useState<{
    email: string;
    computerId: string;
    key: string;
  } | null>(null);

  const loadOrders = async (secret: string) => {
    setIsLoading(true);
    setError(null);
    const result = await fetchAdminOrders(secret);
    setIsLoading(false);
    if (!result.ok || !result.orders) {
      setError(result.error ?? 'Could not load payment requests.');
      return false;
    }
    setOrders(result.orders);
    setAdminSecret(secret);
    return true;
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
    const computerId = freeAccountForm.computerId.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    if (!/^(?:SB)?[A-HJ-NP-Z2-9]{16}$/.test(computerId)) {
      setFreeAccountError('Enter a valid SyncroByt Computer ID.');
      return;
    }
    if (
      !window.confirm(
        `Create a free account and issue a license for ${freeAccountForm.email} on ${computerId}?`
      )
    ) {
      return;
    }

    setIsCreatingFreeAccount(true);
    setFreeAccountError(null);
    setFreeAccountResult(null);
    const result = await createFreeAccountWithApi(
      { ...freeAccountForm, computerId },
      adminSecret
    );
    setIsCreatingFreeAccount(false);
    if (!result.ok || !result.account?.license) {
      setFreeAccountError(result.error ?? 'Could not create the free account and license.');
      return;
    }

    setFreeAccountResult({
      email: result.account.email,
      computerId: result.account.license.computerId ?? computerId,
      key: result.account.license.key,
    });
    setFreeAccountForm({ fullName: '', email: '', password: '', computerId: '' });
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
            Verify the transfer in FIB before approving. Approval issues a key bound to the buyer’s Computer ID.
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
                  setFreeAccountForm({ fullName: '', email: '', password: '', computerId: '' });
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
            <section className="rounded-2xl border border-violet-300/20 bg-violet-300/[0.04] p-5">
              <h2 className="text-lg font-semibold">Create a free account and license</h2>
              <p className="mt-1 text-sm text-white/55">
                This admin-only action skips payment and binds the free activation key to the supplied Computer ID.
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
                <label className="text-xs text-white/65">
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
                <label className="text-xs text-white/65">
                  SyncroByt Computer ID
                  <input
                    value={freeAccountForm.computerId}
                    onChange={(event) =>
                      setFreeAccountForm({ ...freeAccountForm, computerId: event.target.value.toUpperCase() })
                    }
                    placeholder="SB-ABCD-EFGH-JKLM-NPQR"
                    autoComplete="off"
                    required
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-black px-3 py-2.5 font-mono text-sm text-white outline-none focus:border-violet-400"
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
                  <p className="text-white/65">Computer ID: <span className="font-mono">{freeAccountResult.computerId}</span></p>
                  <p className="mt-2 break-all font-mono text-emerald-100">{freeAccountResult.key}</p>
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
                          <dt className="text-xs text-white/45">Computer ID</dt>
                          <dd className="mt-1 break-all font-mono">{order.computerId}</dd>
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
