/**
 * Contact Fields — reusable Mocks component.
 *
 * Shared controls keep the provider simulation and receiver experience consistent across inboxes.
 */

export default function ContactFields({
  city,
  customerName,
  email,
  phone,
  setCity,
  setCustomerName,
  setEmail,
  setPhone,
}) {
  return (
    <>
      <label>
        <span>
          Name <em>*</em>
        </span>
        <input
          type="text"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder=""
          autoComplete="name"
        />
      </label>
      <label>
        <span>
          Email <em>*</em>
        </span>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </label>
      <label>
        <span>
          Phone <em>*</em>
        </span>
        <div className="phone-input">
          <span>IN&nbsp; +91</span>
          <input
            value={phone.replace(/^\+91/, '')}
            onChange={(e) => setPhone('+91' + e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="98765 43210"
            inputMode="numeric"
          />
        </div>
      </label>
      <label>
        <span>
          City <em>*</em>
        </span>
        <input
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder=""
          autoComplete="address-level2"
        />
      </label>
    </>
  );
}
