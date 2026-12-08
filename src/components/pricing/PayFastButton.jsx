import React, { useState } from 'react';
import { prince } from '@/api/princeClient';
import { getApiBaseUrl } from '@/api/client';
import { Button } from '@/components/ui/button';
import { ArrowRight, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/AuthContext';

export default function PayFastButton({ grade, tier, highlighted, color }) {
  const [loading, setLoading] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const { isAuthenticated, isLoadingAuth } = useAuth();

  const handlePayment = async () => {
    let paymentWindow = null;
    let checkoutUrl = null;
    let paymentUrl = null;
    const paymentWindowName = 'payfast-payment';
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    try {
      setLoading(true);
      setPaymentError(null);

      if (isLoadingAuth) {
        toast.error('Please wait while we finish checking your account.');
        setLoading(false);
        return;
      }


      if (!isAuthenticated) {
        sessionStorage.setItem('pendingFeature', '/Pricing');
        window.location.href = '/Register';
        return;
      }

      checkoutUrl = new URL(`${getApiBaseUrl()}/payfast-checkout`, window.location.href).href;

      if (isIOS) {
        paymentWindow = window.open('about:blank', paymentWindowName);
        if (!paymentWindow) {
          throw new Error('Safari blocked the payment window. Allow pop-ups for this site, then try again.');
        }
        paymentWindow.document.title = 'Connecting to PayFast';
        paymentWindow.document.body.textContent = 'Connecting securely to PayFast...';
      }

      const response = await prince.functions.invoke('createPayFastPayment', {
        grade,
        tier,
      });

      // Handle both { paymentData } and { data: { paymentData } }.
      const result = response?.data || response;
      const { paymentData } = result;
      paymentUrl = result?.paymentUrl || null;

      if (!paymentData || !paymentUrl) {
        throw new Error('Invalid payment response from server');
      }

      // Post to our own API, which returns a minimal page that submits to PayFast.
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = checkoutUrl;
      form.target = isIOS ? paymentWindowName : '_top';
      form.acceptCharset = 'UTF-8';
      form.style.display = 'none';

      Object.entries(paymentData).forEach(([key, value]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = key;
        input.value = String(value);
        form.appendChild(input);
      });

      document.body.appendChild(form);
      form.submit();
    } catch (error) {
      const message = error?.message || 'Please try again.';
      const redirectUrl = paymentUrl || checkoutUrl || 'Payment redirect was not reached.';
      console.error('Payment checkout failed:', { message, checkoutUrl, paymentUrl, redirectUrl });
      setPaymentError({ message, redirectUrl });
      toast.error(`Payment failed: ${message}`);
      if (paymentWindow && !paymentWindow.closed) paymentWindow.close();
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        onClick={handlePayment}
        disabled={loading}
        className={`w-full h-11 md:h-12 ${
          highlighted
            ? 'bg-white text-slate-800 hover:bg-white/90 font-semibold'
            : `bg-gradient-to-r ${color} text-white hover:opacity-90`
        }`}
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            <span className="text-sm md:text-base">Processing...</span>
          </>
        ) : (
          <>
            <span className="text-sm md:text-base">Pay with Your Bank</span>
            <ArrowRight className="w-4 h-4 ml-1 md:ml-2" />
          </>
        )}
      </Button>
      {paymentError && (
        <div role="alert" className="mt-3 break-words rounded-md border border-red-200 bg-red-50 p-3 text-left text-sm text-red-800">
          <p className="font-semibold">Payment could not be started.</p>
          <p className="mt-1">{paymentError.message}</p>
          <p className="mt-2 text-xs">Last payment/checkout URL: {paymentError.redirectUrl}</p>
        </div>
      )}
    </>
  );
}