function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) resolve(window.Razorpay);
      else {
        script.remove();
        reject(new Error('Razorpay checkout did not initialize.'));
      }
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Could not load Razorpay checkout. Check your connection and try again.'));
    };
    document.body.appendChild(script);
  });
}

export function openRazorpayCheckout(payment, verify, paymentMethod) {
  const storeName = import.meta.env.VITE_STORE_ID === '11' ? 'MedShopee Pharmacy' : 'Grocery Store';
  return loadRazorpayCheckout().then((Razorpay) => new Promise((resolve, reject) => {
    const checkout = new Razorpay({
      key: payment.gateway.keyId,
      order_id: payment.gateway.orderId,
      amount: payment.gateway.amount,
      currency: payment.gateway.currency,
      ...(paymentMethod === 'UPI' ? {
        method: {
          upi: true,
          card: false,
          netbanking: false,
          wallet: false,
          emi: false,
          paylater: false,
        },
      } : {}),
      name: storeName,
      description: `${storeName} order payment`,
      handler: async (response) => {
        try {
          resolve(await verify(response));
        } catch (error) {
          reject(error);
        }
      },
      modal: {
        ondismiss: () => reject(new Error('Payment was not completed. The order remains recorded.')),
      },
    });
    checkout.on('payment.failed', (event) => {
      reject(new Error(event.error?.description || 'Razorpay could not complete the payment.'));
    });
    checkout.open();
  }));
}
