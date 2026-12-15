/**
 * Razorpay Payment Page — standalone simulated checkout.
 *
 * This screen lets operators inspect or trigger simulated provider activity while all delivered messages and payment records come from the backend.
 */

import ContactFields from '../components/ContactFields.jsx';
import {
  Mail as MailIcon,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  X,
  CreditCard,
  Landmark,
  Wallet,
  ShieldCheck,
  Check,
  Smartphone,
  Mail,
} from 'lucide-react';
export default function RazorpayPaymentPage({
  brandMark,
  completePayment,
  city,
  customerName,
  delivery,
  email,
  mobileStep,
  paymentId,
  paymentStatus,
  retryPayment,
  phone,
  result,
  selectedMethod,
  setMobileStep,
  setCity,
  setCustomerName,
  setEmail,
  setPhone,
  setPaymentStatus,
  setResult,
  setSelectedMethod,
  startPayment,
}) {
  return (
    <div className="sales-shell">
      <main className="sales-main">
        <div className="payment-layout">
          <div className="pay-intro">
            <div className="sales-merchant">{brandMark}</div>
            <h1>Alcovia Launchpad</h1>
            <div className="sales-accent" />
            <h2>
              Mentorship and hands-on learning
              <br />
              for teens
            </h2>
            <p className="sales-benefit-title">What students get:</p>
            <ul>
              <li>One-on-one mentor sessions</li>
              <li>Personal study plans</li>
              <li>Daily study and wellness logs</li>
              <li>A guided business project</li>
              <li>Progress updates for parents</li>
            </ul>
            <div className="sales-share">
              <b>Share this on:</b>
              <div>
                <a className="social facebook" aria-label="Facebook" />
                <a className="social x-social" aria-label="X" />
                <a className="social whatsapp" aria-label="WhatsApp" />
              </div>
            </div>
            <div className="sales-contact">
              <b>Contact Us:</b>
              <span>
                <MailIcon size={15} /> support@alcovia.in
              </span>
            </div>
            <div className="sales-terms">
              <b>Terms &amp; Conditions:</b>
              <p>
                You agree to share information entered on this page with ALCOVIA (owner of this
                page) and Razorpay, adhering to applicable laws.
              </p>
            </div>
            <footer className="razorpay-footer">
              <img src="/razorpay-logo.svg" alt="Razorpay" />
              <p>
                Want to create a page like this for your Business? Visit
                <br />
                <a>Razorpay Payment Pages</a> to get started!
              </p>
              <a className="report-page">⚑ &nbsp;Report Page</a>
            </footer>
          </div>
          <section className="pay-card">
            <div className="pay-head">
              <div>
                <h2>Payment Details</h2>
                <i className="sales-accent" />
              </div>
              <span className="test">Test Mode</span>
            </div>
            <div className="desktop-amount">
              <div className="amount-label">
                Amount <em>*</em>
              </div>
              <div className="amount">₹ 25,000.00</div>
            </div>
            {
              <ContactFields
                {...{
                  city,
                  customerName,
                  email,
                  phone,
                  setCity,
                  setCustomerName,
                  setEmail,
                  setPhone,
                }}
              />
            }
            {result && (
              <div className={'result ' + (result.startsWith('Payment successful') ? 'ok' : 'bad')}>
                {result.startsWith('Payment successful') && <CheckCircle2 size={16} />}
                {result}
              </div>
            )}
            <div className="pay-actions">
              <img
                className="payment-brands"
                src="/payment-methods.png"
                alt="UPI, Visa, Mastercard, RuPay and PCI compliant"
              />
              <div className="pay-buttons">
                <button onClick={startPayment}>Pay ₹25,000.00</button>
              </div>
            </div>
          </section>
        </div>
        <section className={'mobile-sales-intro ' + (mobileStep === 'intro' ? 'active' : '')}>
          <div className="mobile-sales-brand">{brandMark}</div>
          <div className="mobile-sales-content">
            <div className="launch-tag">ALCOVIA LAUNCHPAD</div>
            <h1>Mentorship and hands-on learning for teens</h1>
            <p>
              One-on-one mentorship and a practical learning plan to help your teen build
              confidence, skills and momentum.
            </p>
            <h3>What your student gets</h3>
            <ul>
              <li>One-on-one mentor sessions</li>
              <li>Personal study plans</li>
              <li>Daily study and wellness logs</li>
              <li>A guided business project</li>
              <li>Progress updates for parents</li>
            </ul>
            <div className="mobile-how">
              <b>How it works</b>
              <p>
                After payment, we’ll send a secure onboarding link to the parent by SMS and email.
              </p>
            </div>
          </div>
          <button
            className="mobile-bottom-btn"
            onClick={() => {
              setMobileStep('payment');
              setResult('');
            }}
          >
            NEXT <ArrowRight size={16} />
          </button>
        </section>
        <section className={'mobile-payment-screen ' + (mobileStep === 'payment' ? 'active' : '')}>
          <header>
            <button aria-label="Back" onClick={() => setMobileStep('intro')}>
              <ArrowLeft />
            </button>
            <b>Payment details</b>
            <span>TEST MODE</span>
          </header>
          <div className="mobile-payment-content">
            <div className="mobile-merchant">{brandMark}</div>
            <small>ALCOVIA LAUNCHPAD</small>
            <h1>₹25,000</h1>
            <p>Mentorship program enrollment</p>
            <ContactFields
              {...{
                city,
                customerName,
                email,
                phone,
                setCity,
                setCustomerName,
                setEmail,
                setPhone,
              }}
            />
            {result && <div className="result bad">{result}</div>}
          </div>
          <button className="mobile-bottom-btn" onClick={startPayment}>
            PAY ₹25,000
          </button>
        </section>
        {paymentStatus && (
          <div className="payment-overlay">
            <section className="payment-modal">
              <header className="modal-head">
                <div>
                  {brandMark}
                  <span>TEST MODE</span>
                </div>
                <button aria-label="Close" onClick={() => setPaymentStatus('')}>
                  <X />
                </button>
              </header>
              {paymentStatus === 'choosing' ? (
                <>
                  <h2>Choose a payment method</h2>
                  <div className="modal-amount">
                    Amount <b>₹25,000.00</b>
                  </div>
                  <div className="method-list">
                    {['UPI', 'Cards', 'Netbanking', 'Wallets'].map((m) => (
                      <button
                        key={m}
                        className={selectedMethod === m ? 'selected' : ''}
                        onClick={() => setSelectedMethod(m)}
                      >
                        <span className="method-radio">{selectedMethod === m && <i />}</span>
                        <span className={'method-icon ' + m.toLowerCase()}>
                          {m === 'UPI' ? (
                            <i />
                          ) : m === 'Cards' ? (
                            <CreditCard />
                          ) : m === 'Netbanking' ? (
                            <Landmark />
                          ) : (
                            <Wallet />
                          )}
                        </span>
                        <b>{m}</b>
                      </button>
                    ))}
                  </div>
                  <div className="test-notice">
                    <ShieldCheck size={18} />
                    <span>Test payment only. No money will be charged.</span>
                  </div>
                  <div className="modal-actions">
                    <button onClick={() => completePayment(true)}>Simulate success</button>
                    <button className="decline" onClick={() => completePayment(false)}>
                      Simulate failure
                    </button>
                  </div>
                </>
              ) : paymentStatus === 'failed' ? (
                <div className="payment-outcome failed">
                  <div className="outcome-icon">
                    <X />
                  </div>
                  <h2>Payment failed</h2>
                  <div className="success-amount">₹ 25,000.00</div>
                  <p>The test payment was declined. No money was charged.</p>
                  <div className="outcome-details">
                    <span>
                      Payment method<b>{selectedMethod}</b>
                    </span>
                    <span>
                      Reference<b>{paymentId || 'Failed payment'}</b>
                    </span>
                  </div>
                  <p>Your onboarding link will be sent after successful payment.</p>
                  <button className="outcome-primary" onClick={retryPayment}>
                    Retry payment
                  </button>
                  <button className="outcome-secondary" onClick={() => setPaymentStatus('')}>
                    Change payment method
                  </button>
                </div>
              ) : (
                <div className="payment-outcome succeeded">
                  <div className="outcome-icon">
                    <Check />
                  </div>
                  <h2>Payment successful</h2>
                  <div className="success-amount">₹25,000.00</div>
                  <p>
                    Payment ID&nbsp; <b>{paymentId || 'Recorded'}</b>
                  </p>
                  <div className="onboarding-sent">
                    <b>
                      <CheckCircle2 />{' '}
                      {delivery.length && delivery.every((item) => item.status === 'delivered')
                        ? 'Parent onboarding link sent'
                        : 'Parent onboarding notifications queued'}
                    </b>
                    <span>
                      <Smartphone /> SMS <b>{phone}</b>
                    </span>
                    <span>
                      <Mail /> Email <b>{email}</b>
                    </span>
                    <small>Open the link to complete parent onboarding.</small>
                  </div>
                  <button className="outcome-primary" onClick={() => setPaymentStatus('')}>
                    Done
                  </button>
                </div>
              )}
              <footer className="modal-powered">
                <span>Powered by</span>
                <img src="/razorpay-logo.svg" alt="Razorpay" />
              </footer>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
