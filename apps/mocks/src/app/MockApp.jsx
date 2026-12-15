/**
 * Mock App — Mocks application shell.
 *
 * This shell separates the standalone Razorpay payment page from the operator tools.
 */

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  X,
  Mail as MailIcon,
  CreditCard,
  Landmark,
  Wallet,
  Mail,
  MessageCircle,
  MoreVertical,
  Paperclip,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Smile,
} from 'lucide-react';
import { ALL_ACCOUNTS, channels } from '../constants/channels.js';
import {
  createMockPayment,
  listMockPayments,
  listMockAccounts,
  markMockInboxRead,
  readMockInbox,
} from '../services/mockApi.js';
import MockSidebar from '../components/MockSidebar.jsx';
import RazorpayPaymentPage from '../pages/RazorpayPaymentPage.jsx';
import PaymentsPage from '../pages/PaymentsPage.jsx';
import InboxPage from '../pages/InboxPage.jsx';
function App() {
  // This shell switches between simulated checkout, payment history, and channel-specific receivers.
  const paymentPage = /^\/razorpay\/?$/.test(window.location.pathname);
  const legacyPage = /^\/sales\/?$/.test(window.location.pathname);
  const [tab, setTab] = useState('Payments');
  useEffect(() => {
    // Keep previously shared checkout links working, including their query string.
    if (legacyPage) window.location.replace(`/razorpay${window.location.search}${window.location.hash}`);
  }, [legacyPage]);
  const [channel, setChannel] = useState('Email');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [city, setCity] = useState('');
  const [account, setAccount] = useState(ALL_ACCOUNTS);
  const [result, setResult] = useState('');
  const [mobileStep, setMobileStep] = useState('intro');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [selectedMethod, setSelectedMethod] = useState('UPI');
  const [inboxes, setInboxes] = useState({
    Email: [],
    SMS: [],
    WhatsApp: [],
  });
  const [accounts, setAccounts] = useState({
    Email: [],
    SMS: [],
    WhatsApp: [],
  });
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentId, setPaymentId] = useState('');
  const [delivery, setDelivery] = useState([]);
  const [checkoutKey, setCheckoutKey] = useState('');
  const [inboxRefresh, setInboxRefresh] = useState(0);
  const [paymentRows, setPaymentRows] = useState([]);
  const openChannel = (name) => {
    setChannel(name);
    setTab(name);
  };
  const markMessagesRead = React.useCallback(
    async (messageIds, recipientAddress = account) => {
      // Persist read state so unread badges agree across refreshes and other open mock tabs.
      if (!recipientAddress || recipientAddress === ALL_ACCOUNTS || !messageIds.length) return;
      try {
        await markMockInboxRead(channel.toLowerCase(), recipientAddress, messageIds);
        setInboxRefresh((value) => value + 1);
      } catch {
        // Reading is best-effort in the demo receiver; the next inbox refresh retries state sync.
      }
    },
    [account, channel],
  );
  const startPayment = () => {
    // Validate before opening checkout so the backend receives complete contact data.
    if (!customerName.trim()) {
      setResult('Enter your name.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setResult('Enter a valid email address.');
      return;
    }
    if (!/^\+91[6-9]\d{9}$/.test(phone)) {
      setResult('Enter a valid Indian mobile number with +91.');
      return;
    }
    if (!city.trim()) {
      setResult('Enter your city.');
      return;
    }
    setResult('');
    setCheckoutKey(crypto.randomUUID());
    setPaymentStatus('choosing');
  };
  const retryPayment = () => {
    // A declined attempt is a completed event. A new attempt needs its own key;
    // network retries of the same attempt continue to use the existing key.
    setCheckoutKey(crypto.randomUUID());
    setPaymentStatus('choosing');
  };
  const completePayment = async (success) => {
    // The backend owns payment status and resulting notifications; the UI only selects the outcome.
    setPaymentBusy(true);
    try {
      const data = await createMockPayment({
        idempotencyKey: checkoutKey,
        status: success ? 'captured' : 'failed',
        amount: 2500000,
        parent: {
          name: customerName,
          email,
          phone,
          city,
        },
      });
      setPaymentId(data.payment?._id || '');
      setDelivery(data.delivery || []);
      setAccount(email);
      setResult('');
      if (!['captured', 'failed'].includes(data.payment?.status)) {
        throw new Error('The payment has not completed. Check its status before retrying.');
      }
      setPaymentStatus(data.payment.status === 'captured' ? 'success' : 'failed');
    } catch (error) {
      setResult(error.message);
    } finally {
      setPaymentBusy(false);
    }
  };
  useEffect(() => {
    if (paymentPage || legacyPage || tab !== 'Payments') return;
    let active = true;
    const refreshPayments = () =>
      listMockPayments()
        .then((rows) => {
          if (active) setPaymentRows(rows);
        })
        .catch(() => {});
    refreshPayments();
    const timer = setInterval(refreshPayments, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [tab, paymentPage, legacyPage]);
  useEffect(() => {
    if (paymentPage || legacyPage) return;
    // Delivery can create receiver accounts asynchronously, so poll while the operator workspace is open.
    let active = true;
    const refreshAccounts = async () => {
      const nextAccounts = await Promise.all(
        channels.map(async (name) => [name, await listMockAccounts(name.toLowerCase())]),
      ).catch(() => []);
      if (active && nextAccounts.length)
        setAccounts((previous) => ({ ...previous, ...Object.fromEntries(nextAccounts) }));
    };
    refreshAccounts();
    const timer = setInterval(refreshAccounts, 2500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [tab, paymentPage, legacyPage]);
  useEffect(() => {
    if (paymentPage || legacyPage || tab === 'Payments') return;
    // Refresh the selected inbox only and cancel its timer when the user changes screens.
    let active = true;
    const refresh = async () => {
      const channelKey = channel.toLowerCase();
      try {
        const accountList = await listMockAccounts(channelKey);
        if (!active) return;
        setAccounts((previous) => ({
          ...previous,
          [channel]: accountList,
        }));
        const chosen =
          account === ALL_ACCOUNTS || accountList.some((item) => item.address === account)
            ? account
            : ALL_ACCOUNTS;
        if (chosen !== account) setAccount(chosen);
        if (!accountList.length) {
          setInboxes((previous) => ({
            ...previous,
            [channel]: [],
          }));
          return;
        }
        const inbox = await readMockInbox(
          channelKey,
          chosen === ALL_ACCOUNTS ? '' : chosen,
        );
        const combinedMessages = (inbox.messages || []).map((message) => {
          if (message.recipientAddress) return message;
          const recipient = accountList.find((item) => item.address === chosen);
          return {
            ...message,
            recipientAddress: recipient?.address || chosen,
            recipientName: recipient?.displayName || recipient?.address || chosen,
          };
        });
        if (active)
          setInboxes((previous) => ({
            ...previous,
            [channel]: combinedMessages,
          }));
      } catch {
        if (active)
          setInboxes((previous) => ({
            ...previous,
            [channel]: [],
          }));
      }
    };
    refresh();
    const timer = setInterval(refresh, 2500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [tab, channel, account, inboxRefresh, paymentPage, legacyPage]);
  const brandMark = <img src="/alcovia-horizontal.svg" alt="Alcovia" />;
  const nav = (
    <MockSidebar
      {...{
        accounts,
        openChannel,
        setTab,
        tab,
      }}
    />
  );
  const razorpayPage = (
    <RazorpayPaymentPage
      {...{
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
        setCity,
        setCustomerName,
        setEmail,
        setMobileStep,
        setPaymentStatus,
        setPhone,
        setResult,
        setSelectedMethod,
        startPayment,
      }}
    />
  );
  const paymentsView = (
    <PaymentsPage
      {...{
        paymentRows,
      }}
    />
  );
  const inboxView = (
    <InboxPage
      {...{
        account,
        accounts,
        channel,
        inboxes,
        markMessagesRead,
        setAccount,
        setInboxRefresh,
      }}
    />
  );
  if (legacyPage) return null;
  return paymentPage ? (
    razorpayPage
  ) : (
    <div className={`mock-app ${tab !== 'Payments' ? 'mock-app-inbox' : ''}`}>
      {nav}
      <main className="mock-main">
        <header className="mock-top">
          <div className="crumb">
            Alcovia demo <span>/</span> <b>{tab === 'Payments' ? 'Payments' : tab + ' inbox'}</b>
          </div>
          <span className="mode">SANDBOX</span>
        </header>
        {tab === 'Payments' ? paymentsView : inboxView}
      </main>
    </div>
  );
}
export default App;
