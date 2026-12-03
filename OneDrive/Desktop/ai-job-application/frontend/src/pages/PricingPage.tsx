import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BadgeCheck, CreditCard, ShieldCheck } from 'lucide-react';
import api from '../lib/api';
import { getApiError } from '../utils/apiError';

interface Plan {
  id: 'starter' | 'career_plus' | 'premium_ai';
  name: string;
  amount: number;
  currency: string;
  interval: 'month';
}

interface PaymentStatus {
  subscription: {
    subscription_plan: string;
    subscription_status: string;
    subscription_updated_at: string | null;
  };
  payments: Array<{
    id: string;
    plan_id: string;
    amount: number;
    currency: string;
    status: string;
    created_at: string;
  }>;
}

interface CheckoutResponse {
  url: string;
  fields: Record<string, string>;
  testMode: boolean;
}

export default function PricingPage() {
  const [searchParams] = useSearchParams();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkoutPlan, setCheckoutPlan] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/api/payments/plans'),
      api.get('/api/payments/status')
    ]).then(([planResponse, statusResponse]) => {
      setPlans(planResponse.data.data || []);
      setPaymentStatus(statusResponse.data.data);
    }).catch(loadError => {
      setError(getApiError(loadError, 'Could not load plans and billing status.'));
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const outcome = searchParams.get('payment');
    if (outcome === 'returned') {
      setNotice('PayFast returned you to Talentra. Your plan changes only after the server verifies the payment notification.');
    } else if (outcome === 'cancelled') {
      setNotice('Checkout was cancelled. No paid plan was activated.');
    }
  }, [searchParams]);

  async function checkout(planId: Plan['id']) {
    setCheckoutPlan(planId);
    setError('');
    try {
      const response = await api.post('/api/payments/checkout', { planId });
      const checkoutData: CheckoutResponse = response.data.data;
      const target = new URL(checkoutData.url);
      if (!['sandbox.payfast.co.za', 'www.payfast.co.za'].includes(target.hostname)) {
        throw new Error('The payment provider returned an unexpected checkout address.');
      }

      const form = document.createElement('form');
      form.method = 'POST';
      form.action = target.toString();
      form.style.display = 'none';
      Object.entries(checkoutData.fields).forEach(([name, value]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = name;
        input.value = value;
        form.appendChild(input);
      });
      document.body.appendChild(form);
      form.submit();
    } catch (checkoutError) {
      setError(getApiError(checkoutError, 'Could not start PayFast checkout.'));
      setCheckoutPlan('');
    }
  }

  const currentPlan = paymentStatus?.subscription.subscription_plan || 'free';
  const currentStatus = paymentStatus?.subscription.subscription_status || 'free';

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <h1>Plans & billing</h1>
          <p className="muted">South African monthly subscriptions, securely checked out on PayFast. Your plan activates only after the server verifies PayFast’s notification.</p>
        </div>
        <span className="badge primary"><ShieldCheck size={14} /> PayFast hosted checkout</span>
      </div>

      {notice && <div className="info" role="status">{notice}</div>}
      {error && <div className="danger" role="alert">{error}</div>}
      {paymentStatus && (
        <div className="card row-between">
          <div>
            <strong>Current plan: {currentPlan.replace('_', ' ')}</strong>
            <div className="muted">Subscription status: {currentStatus}</div>
          </div>
          {paymentStatus.subscription.subscription_updated_at && (
            <small>Updated {new Date(paymentStatus.subscription.subscription_updated_at).toLocaleDateString()}</small>
          )}
        </div>
      )}

      <div className="grid2">
        {plans.map(plan => {
          const isCurrent = currentPlan === plan.id && currentStatus === 'active';
          return (
            <div key={plan.id} className="card stack card-3d">
              <span className="eyebrow">{plan.name}</span>
              <h2>R{plan.amount}<small> / month</small></h2>
              <p className="muted">{plan.id === 'starter'
                ? 'More job searches and saved opportunities.'
                : plan.id === 'career_plus'
                  ? 'CV tailoring, enhanced reminders, and career tools.'
                  : 'Advanced AI interview and career preparation tools.'}</p>
              <button type="button" className={isCurrent ? 'secondary' : ''} disabled={loading || isCurrent || Boolean(checkoutPlan)} onClick={() => void checkout(plan.id)}>
                {isCurrent ? <><BadgeCheck size={16} /> Current plan</> : <><CreditCard size={16} /> {checkoutPlan === plan.id ? 'Connecting to PayFast…' : 'Subscribe with PayFast'}</>}
              </button>
              <small>Recurring monthly payment. Review and manage the subscription through PayFast.</small>
            </div>
          );
        })}
      </div>

      {paymentStatus && paymentStatus.payments.length > 0 && (
        <div className="card stack">
          <h2>Recent payment attempts</h2>
          <div className="list">
            {paymentStatus.payments.map(payment => (
              <div key={payment.id} className="list-item row-between">
                <span>{payment.plan_id.replace('_', ' ')} · {payment.currency} {Number(payment.amount).toFixed(2)}</span>
                <span className={`badge ${payment.status === 'complete' ? 'success' : payment.status === 'pending' ? 'warning' : ''}`}>{payment.status}</span>
                <small>{new Date(payment.created_at).toLocaleString()}</small>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && plans.length === 0 && <div className="muted">No paid plans are available.</div>}
      <div className="warning">PayFast must be configured on the server before checkout can run. Test mode is enabled by default; live payments require your PayFast credentials and a public HTTPS notification URL.</div>
    </div>
  );
}
