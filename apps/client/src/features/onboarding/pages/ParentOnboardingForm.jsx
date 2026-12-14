/**
 * Parent Onboarding Form — client onboarding flow.
 *
 * Onboarding steps share one route and retain progress locally while secure tokens and persisted completion remain API-controlled.
 */

import React from 'react';
import { ArrowRight } from 'lucide-react';
import Brand from '../../../shared/components/Brand.jsx';
import FlowProgress from '../../../shared/components/FlowProgress.jsx';

export default function ParentOnboardingForm({
  step,
  busy,
  error,
  stored,
  persist,
  submitParent,
  submitStudent,
}) {
  const parentStep = step === 'Student details' ? 1 : 0;
  return (
    <main className="onboarding-page parent-form">
      <Brand />
      <FlowProgress items={['Parent info', 'Student details', 'Complete']} active={parentStep} />
      <h1>{parentStep === 0 ? 'Parent information' : 'Student details'}</h1>
      <p>
        {parentStep === 0
          ? 'Let’s start with your details.'
          : 'Tell us a little about your student.'}
      </p>
      <img
        className="hero-illustration"
        src={
          parentStep === 0 ? '/illustrations/parent-info.png' : '/illustrations/student-details.png'
        }
        alt=""
      />
      <form onSubmit={parentStep === 0 ? submitParent : submitStudent}>
        {parentStep === 0 ? (
          <>
            <label>
              Name <em>*</em>
              <input
                required
                value={stored('Parent Name')}
                onChange={(e) => persist('Parent Name', e.target.value)}
                placeholder="Enter your name"
              />
            </label>
            <label>
              Email <em>*</em>
              <input
                required
                type="email"
                value={stored('Parent Email')}
                onChange={(e) => persist('Parent Email', e.target.value)}
                placeholder="Enter your email"
              />
            </label>
            <label>
              Relationship <em>*</em>
              <select
                required
                value={stored('Relationship')}
                onChange={(e) => persist('Relationship', e.target.value)}
              >
                <option value="">Select relationship</option>
                <option>Mother</option>
                <option>Father</option>
                <option>Guardian</option>
                <option>Other</option>
              </select>
            </label>
          </>
        ) : (
          <>
            <label>
              Full Name <em>*</em>
              <input
                required
                value={stored('Student Name')}
                onChange={(e) => persist('Student Name', e.target.value)}
                placeholder="Enter student's full name"
              />
            </label>
            <label>
              Grade / Year <em>*</em>
              <select
                required
                value={stored('Grade')}
                onChange={(e) => persist('Grade', e.target.value)}
              >
                <option value="">Select grade / year</option>
                {[
                  'Grade 6',
                  'Grade 7',
                  'Grade 8',
                  'Grade 9',
                  'Grade 10',
                  'Grade 11',
                  'Grade 12',
                  'College',
                ].map((grade) => (
                  <option key={grade}>{grade}</option>
                ))}
              </select>
            </label>
            <label>
              Student Mobile <span className="optional">Optional</span>
              <div className="phone-input">
                <span>🇮🇳 +91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[6-9][0-9]{9}"
                  value={stored('Student Mobile')}
                  onChange={(e) => persist('Student Mobile', e.target.value)}
                  placeholder="00000 00000"
                />
              </div>
            </label>
            <label className="consent">
              <input type="checkbox" required />
              <span>
                I confirm that I am the parent or guardian and consent to creating this student
                account.
              </span>
            </label>
          </>
        )}
        <button className="primary wide" disabled={busy}>
          {busy ? 'Saving…' : parentStep === 0 ? 'Continue' : 'Submit'} <ArrowRight size={19} />
        </button>
      </form>
      {error && <p className="form-error">{error}</p>}
    </main>
  );
}
