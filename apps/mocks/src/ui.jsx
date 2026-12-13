import React, { useEffect, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Check, CheckCheck, CheckCircle2, ChevronDown, X, Mail as MailIcon,
  CreditCard, Landmark, Wallet, Mail, MessageCircle, MoreVertical, Paperclip, Plus, Search,
  Send, ShieldCheck, Smartphone, Smile
} from 'lucide-react';

const channels = ['Email', 'SMS', 'WhatsApp'];
function App() {
  const [tab, setTab] = useState(window.location.pathname === '/sales' ? 'Sales page' : 'Payments');
  const [channel, setChannel] = useState('Email');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [city, setCity] = useState('');
  const [account, setAccount] = useState('');
  const [result, setResult] = useState('');
  const [mobileStep, setMobileStep] = useState('intro');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [selectedMethod, setSelectedMethod] = useState('UPI');
  const [inboxes, setInboxes] = useState({ Email: [], SMS: [], WhatsApp: [] });
  const [accounts, setAccounts] = useState({ Email: [], SMS: [], WhatsApp: [] });
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentId, setPaymentId] = useState('');
  const [delivery, setDelivery] = useState([]);
  const [checkoutKey, setCheckoutKey] = useState('');
  const [inboxRefresh, setInboxRefresh] = useState(0);
  const [paymentRows, setPaymentRows] = useState([]);

  const openChannel = name => { setChannel(name); setTab(name); };
  const startPayment = () => {
    if (!customerName.trim()) { setResult('Enter your name.'); return; }
    if (!/^\S+@\S+\.\S+$/.test(email)) { setResult('Enter a valid email address.'); return; }
    if (!/^\+91[6-9]\d{9}$/.test(phone)) { setResult('Enter a valid Indian mobile number with +91.'); return; }
    if (!city.trim()) { setResult('Enter your city.'); return; }
    setResult('');
    setCheckoutKey(crypto.randomUUID());
    setPaymentStatus('choosing');
  };
  const completePayment = async success => {
    setPaymentBusy(true);
    try {
      const response = await fetch('/api/payments/mock', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idempotencyKey: checkoutKey, status: success ? 'captured' : 'failed', amount: 2500000, parent: { name: customerName, email, phone, city } }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'The payment could not be recorded.');
      setPaymentId(data.payment?._id || '');
      setDelivery(data.delivery || []);
      setAccount(email);
      setResult('');
      setPaymentStatus(success ? 'success' : 'failed');
    } catch (error) {
      setResult(error.message);
    } finally { setPaymentBusy(false); }
  };

  useEffect(() => {
    if (tab !== 'Payments') return;
    let active = true;
    const refreshPayments = () => fetch('/api/mock/payments').then(r=>r.ok?r.json():[]).then(rows=>{if(active)setPaymentRows(rows)}).catch(()=>{});
    refreshPayments();
    const timer=setInterval(refreshPayments,3000);
    return()=>{active=false;clearInterval(timer)};
  },[tab]);

  useEffect(() => {
    if (tab === 'Sales page' || tab === 'Payments') return;
    let active = true;
    const refresh = async () => {
      const channelKey = channel.toLowerCase();
      try {
        const accountResponse = await fetch(`/api/mock/accounts?channel=${channelKey}`);
        const accountList = await accountResponse.json();
        if (!active) return;
        setAccounts(previous => ({ ...previous, [channel]: accountList }));
        const chosen = accountList.some(item => item.address === account) ? account : accountList[0]?.address || '';
        if (chosen !== account) setAccount(chosen);
        if (!chosen) { setInboxes(previous => ({ ...previous, [channel]: [] })); return; }
        const inboxResponse = await fetch(`/api/mock/inbox/${channelKey}?address=${encodeURIComponent(chosen)}`);
        const inbox = await inboxResponse.json();
        if (active) setInboxes(previous => ({ ...previous, [channel]: inbox.messages || [] }));
      } catch { if (active) setInboxes(previous => ({ ...previous, [channel]: [] })); }
    };
    refresh();
    const timer = setInterval(refresh, 2500);
    return () => { active = false; clearInterval(timer); };
  }, [tab, channel, account, inboxRefresh]);

  const brandMark = <img src="/alcovia-horizontal.svg" alt="Alcovia" />;
  const contactFields = <>
    <label><span>Name <em>*</em></span><input type="text" value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="" autoComplete="name" /></label>
    <label><span>Email <em>*</em></span><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>
    <label><span>Phone <em>*</em></span><div className="phone-input"><span>IN&nbsp; +91</span><input value={phone.replace(/^\+91/, '')} onChange={e => setPhone('+91' + e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="98765 43210" inputMode="numeric" /></div></label>
    <label><span>City <em>*</em></span><input type="text" value={city} onChange={e => setCity(e.target.value)} placeholder="" autoComplete="address-level2" /></label>
  </>;

  const nav = <aside className="mock-nav">
    <div className="mock-brand"><img src="/alcovia-horizontal.svg" alt="Alcovia" style={{ width: 178, height: 60 }} /></div>
    <span className="nav-label">DEMO SERVICES</span>
    <button className={tab === 'Payments' ? 'sel' : ''} onClick={() => setTab('Payments')}><CreditCard size={18} />Payments</button>
    {channels.map((name, Icon) => <button key={name} className={tab === name ? 'sel' : ''} onClick={() => openChannel(name)}>
      {name === 'Email' ? <Mail size={18} /> : name === 'SMS' ? <Smartphone size={18} /> : <MessageCircle size={18} />}
      {name}{inboxes[name].length > 0 && <i>1</i>}
    </button>)}
    <div className="mock-note"><ShieldCheck size={19} /><b>Safe demo mode</b><span>Payments and delivery are simulated.</span></div>
  </aside>;

  const salesPage = <div className="sales-shell"><main className="sales-main">
    <div className="payment-layout">
      <div className="pay-intro">
        <div className="sales-merchant">{brandMark}</div>
        <h1>Alcovia Launchpad</h1><div className="sales-accent" />
        <h2>Mentorship and hands-on learning<br/>for teens</h2>
        <p className="sales-benefit-title">What students get:</p>
        <ul><li>One-on-one mentor sessions</li><li>Personal study plans</li><li>Daily study and wellness logs</li><li>A guided business project</li><li>Progress updates for parents</li></ul>
        <div className="sales-share"><b>Share this on:</b><div><a className="social facebook" aria-label="Facebook"/><a className="social x-social" aria-label="X"/><a className="social whatsapp" aria-label="WhatsApp"/></div></div>
        <div className="sales-contact"><b>Contact Us:</b><span><MailIcon size={15}/> support@alcovia.in</span></div>
        <div className="sales-terms"><b>Terms &amp; Conditions:</b><p>You agree to share information entered on this page with ALCOVIA (owner of this page) and Razorpay, adhering to applicable laws.</p></div>
        <footer className="razorpay-footer"><img src="/razorpay-logo.svg" alt="Razorpay"/><p>Want to create a page like this for your Business? Visit<br/><a>Razorpay Payment Pages</a> to get started!</p><a className="report-page">⚑ &nbsp;Report Page</a></footer>
      </div>
      <section className="pay-card">
        <div className="pay-head"><div><h2>Payment Details</h2><i className="sales-accent"/></div><span className="test">Test Mode</span></div>
        <div className="desktop-amount"><div className="amount-label">Amount <em>*</em></div><div className="amount">₹ 25,000.00</div></div>
        {contactFields}
        {result && <div className={'result ' + (result.startsWith('Payment successful') ? 'ok' : 'bad')}>{result.startsWith('Payment successful') && <CheckCircle2 size={16} />}{result}</div>}
        <div className="pay-actions"><img className="payment-brands" src="/payment-methods.png" alt="UPI, Visa, Mastercard, RuPay and PCI compliant"/><div className="pay-buttons"><button onClick={startPayment}>Pay ₹25,000.00</button></div></div>
      </section>
    </div>
    <section className={'mobile-sales-intro ' + (mobileStep === 'intro' ? 'active' : '')}>
      <div className="mobile-sales-brand">{brandMark}</div>
      <div className="mobile-sales-content"><div className="launch-tag">ALCOVIA LAUNCHPAD</div><h1>Mentorship and hands-on learning for teens</h1><p>One-on-one mentorship and a practical learning plan to help your teen build confidence, skills and momentum.</p>
        <h3>What your student gets</h3><ul><li>One-on-one mentor sessions</li><li>Personal study plans</li><li>Daily study and wellness logs</li><li>A guided business project</li><li>Progress updates for parents</li></ul>
        <div className="mobile-how"><b>How it works</b><p>After payment, we’ll send a secure onboarding link to the parent by SMS and email.</p></div>
      </div><button className="mobile-bottom-btn" onClick={() => { setMobileStep('payment'); setResult(''); }}>NEXT <ArrowRight size={16} /></button>
    </section>
    <section className={'mobile-payment-screen ' + (mobileStep === 'payment' ? 'active' : '')}>
      <header><button aria-label="Back" onClick={() => setMobileStep('intro')}><ArrowLeft /></button><b>Payment details</b><span>TEST MODE</span></header>
      <div className="mobile-payment-content"><div className="mobile-merchant">{brandMark}</div><small>ALCOVIA LAUNCHPAD</small><h1>₹25,000</h1><p>Mentorship program enrollment</p>{contactFields}{result && <div className="result bad">{result}</div>}</div>
      <button className="mobile-bottom-btn" onClick={startPayment}>PAY ₹25,000</button>
    </section>
    {paymentStatus && <div className="payment-overlay"><section className="payment-modal">
      <header className="modal-head"><div>{brandMark}<span>TEST MODE</span></div><button aria-label="Close" onClick={() => setPaymentStatus('')}><X /></button></header>
      {paymentStatus === 'choosing' ? <><h2>Choose a payment method</h2><div className="modal-amount">Amount <b>₹25,000.00</b></div><div className="method-list">{['UPI','Cards','Netbanking','Wallets'].map(m=><button key={m} className={selectedMethod===m?'selected':''} onClick={()=>setSelectedMethod(m)}><span className="method-radio">{selectedMethod===m&&<i/>}</span><span className={'method-icon ' + m.toLowerCase()}>{m==='UPI'?<i/>:m==='Cards'?<CreditCard/>:m==='Netbanking'?<Landmark/>:<Wallet/>}</span><b>{m}</b></button>)}</div><div className="test-notice"><ShieldCheck size={18}/><span>Test payment only. No money will be charged.</span></div><div className="modal-actions"><button onClick={()=>completePayment(true)}>Simulate success</button><button className="decline" onClick={()=>completePayment(false)}>Simulate failure</button></div></> : paymentStatus === 'failed' ? <div className="payment-outcome failed"><div className="outcome-icon"><X/></div><h2>Payment failed</h2><div className="success-amount">₹ 25,000.00</div><p>The test payment was declined. No money was charged.</p><div className="outcome-details"><span>Payment method<b>{selectedMethod}</b></span><span>Reference<b>{paymentId || 'Failed payment'}</b></span></div><p>Your onboarding link will be sent after successful payment.</p><button className="outcome-primary" onClick={()=>setPaymentStatus('choosing')}>Retry payment</button><button className="outcome-secondary" onClick={()=>setPaymentStatus('')}>Change payment method</button></div> : <div className="payment-outcome succeeded"><div className="outcome-icon"><Check/></div><h2>Payment successful</h2><div className="success-amount">₹25,000.00</div><p>Payment ID&nbsp; <b>{paymentId || 'Recorded'}</b></p><div className="onboarding-sent"><b><CheckCircle2/> {delivery.length && delivery.every(item=>item.status==='delivered')?'Parent onboarding link sent':'Parent onboarding notifications queued'}</b><span><Smartphone/> SMS <b>{phone}</b></span><span><Mail/> Email <b>{email}</b></span><small>Open the link to complete parent onboarding.</small></div><button className="outcome-primary" onClick={()=>setPaymentStatus('')}>Done</button></div>}
      <footer className="modal-powered"><span>Powered by</span><img src="/razorpay-logo.svg" alt="Razorpay"/></footer>
    </section></div>}
  </main></div>;

  const paymentsView = <div className="payments-layout">
    <div className="payments-heading"><div><span className="eyebrow">PAYMENT OPERATIONS</span><h1>Payments</h1><p>Razorpay sales and checkout activity.</p></div><a className="sales-link" href="/sales" target="_blank" rel="noopener noreferrer"><Plus size={16} /> Open Razorpay sales page <ArrowRight size={16} /></a></div>
    <div className="payment-stats"><div><small>Total collected</small><b>₹{(paymentRows.filter(x=>x.status==='captured').reduce((sum,x)=>sum+Number(x.amount||0),0)/100).toLocaleString('en-IN')}</b><span>{paymentRows.filter(x=>x.status==='captured').length} successful payments</span></div><div><small>Pending</small><b>{paymentRows.filter(x=>x.status==='pending').length}</b><span>Awaiting confirmation</span></div><div><small>Failed</small><b>{paymentRows.filter(x=>x.status==='failed').length}</b><span>Recorded attempts</span></div></div>
    <section className="payments-card"><div className="payments-tools"><label><Search size={16} /><input placeholder="Search payments" /></label><button>All statuses <ChevronDown size={14} /></button><button>Last 30 days <ChevronDown size={14} /></button></div>
      <table><thead><tr><th>Payment</th><th>Parent / student</th><th>Contact</th><th>Amount</th><th>Status</th><th>Created</th><th /></tr></thead>
        <tbody>{paymentRows.map(row => <tr key={row._id}><td><b>{row._id}</b><small>Alcovia Launchpad</small></td><td>{row.customer?.name||'—'}</td><td>{row.customer?.email||row.customer?.phone||'—'}</td><td><b>₹{(Number(row.amount||0)/100).toLocaleString('en-IN')}</b></td><td><span className={'payment-status '+row.status}>{row.status}</span></td><td>{new Date(row.createdAt).toLocaleString()}</td><td><MoreVertical size={16}/></td></tr>)}</tbody>
      </table>
    </section>
  </div>;

  const inboxView = <div className="inbox-layout">
    <div className="inbox-head"><div className={'channel-logo ' + channel.toLowerCase()}>{channel === 'Email' ? <Mail /> : channel === 'SMS' ? <Smartphone /> : <MessageCircle />}</div><div><h1>{channel} inbox</h1><p>Select an account to preview received notifications.</p></div><button className="inbox-refresh" onClick={() => setInboxRefresh(value=>value+1)}>Refresh</button></div>
    <div className="inbox-card"><div className="account-bar"><div className="account-label">SIGNED IN AS</div>
      {accounts[channel].length ? <select value={account} onChange={e => setAccount(e.target.value)}>{accounts[channel].map(item=><option key={item._id} value={item.address}>{item.address}</option>)}</select> : <div className="empty-account">No {channel === 'Email' ? 'email' : channel === 'SMS' ? 'mobile' : 'WhatsApp'} accounts yet <ChevronDown size={15} /></div>}
      <button title="Add account" onClick={() => setTab('Sales page')}><Plus size={17} /> Add account</button>
    </div>
      {inboxes[channel].length ? channel === 'Email' ? <div className="email-view"><div className="email-toolbar"><ArrowLeft /><Check size={17} /><MoreVertical /></div><h2>{inboxes.Email[0].subject}</h2><div className="email-from"><div className="sender-avatar">A</div><div><b>{inboxes.Email[0].from}</b><small>to {account}</small></div><span>{new Date(inboxes.Email[0].createdAt).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}</span></div><div className="email-body"><p>{inboxes.Email[0].body}</p>{inboxes.Email[0].actionUrl&&<p><a href={inboxes.Email[0].actionUrl}>Continue secure onboarding <ArrowRight size={14}/></a></p>}</div></div> : <div className="chat-view"><div className="chat-top"><div className="sender-avatar">A</div><div><b>{inboxes[channel][0].from}</b><small>{channel === 'WhatsApp' ? 'Business account · verified' : 'Alcovia notifications'}</small></div><MoreVertical /></div><div className="chat-wall"><div className="day-pill">TODAY</div><div className="bubble">{inboxes[channel][0].body}{inboxes[channel][0].actionUrl&&<a className="message-link" href={inboxes[channel][0].actionUrl}>Open Alcovia link</a>}<small>{new Date(inboxes[channel][0].createdAt).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})} <CheckCheck size={14} /></small></div></div><div className="chat-compose"><Smile /><span>This is a read-only demo inbox</span><Paperclip /><Send /></div></div> : <div className="empty-inbox"><div className="empty-illustration">{channel === 'Email' ? <Mail /> : channel === 'SMS' ? <Smartphone /> : <MessageCircle />}</div><h2>Your {channel} inbox is empty</h2><p>Complete a successful checkout to create a demo account and receive the onboarding message here.</p><button onClick={() => setTab('Sales page')}>Open Razorpay sales page <ArrowRight size={16} /></button></div>}
    </div><div className="inbox-foot"><span><CheckCircle2 size={15} /> Mock receiver · messages appear after notification dispatch</span><span>Preview only</span></div>
  </div>;

  return tab === 'Sales page' ? salesPage : <div className="mock-app">{nav}<main className="mock-main"><header className="mock-top"><div className="crumb">Alcovia demo <span>/</span> <b>{tab === 'Payments' ? 'Payments' : tab + ' inbox'}</b></div><span className="mode">SANDBOX</span></header>{tab === 'Payments' ? paymentsView : inboxView}{tab !== 'Payments' && <div className="channel-shortcuts">{channels.map(name => <button key={name} onClick={() => openChannel(name)} className={tab === name ? 'on' : ''}>{name === 'Email' ? <Mail size={15} /> : name === 'SMS' ? <Smartphone size={15} /> : <MessageCircle size={15} />}{name}</button>)}</div>}</main></div>;
}

export default App;
