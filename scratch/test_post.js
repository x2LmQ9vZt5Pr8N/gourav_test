async function run() {
  try {
    const res = await fetch('http://localhost:3000/api/buy/order', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: "Test User",
        phone: "9876543210",
        address: "123 St",
        city: "Ranchi",
        pincode: "834001",
        variantId: "G1-BASIC-MIDNIGHTBLACK-2Y",
        paymentPlan: "full",
        paymentGateway: "razorpay",
        checkoutToken: "token_test_1"
      })
    });
    console.log("Status:", res.status);
    const body = await res.text();
    console.log("Body:", body);
  } catch (err) {
    console.error("Error:", err);
  }
}
run();
